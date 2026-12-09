from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple
from uuid import UUID
import uuid as uuid_lib
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload
from app.models.history import ReminderHistory
from app.models.reminder import Reminder
from app.models.schedule import ReminderSchedule
from app.schemas.reminder import ReminderCreate, ReminderUpdate


def _record_history(
    db: Session,
    reminder_id: UUID,
    action: str,
    previous_status: Optional[str],
    new_status: Optional[str],
) -> None:
    entry = ReminderHistory(
        reminder_id=reminder_id,
        action=action,
        previous_status=previous_status,
        new_status=new_status,
    )
    db.add(entry)


def list_reminders(
    db: Session,
    user_id: UUID,
    status_filter: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
) -> Tuple[list[Reminder], int]:
    base_query = select(Reminder).where(Reminder.user_id == user_id)
    if status_filter:
        base_query = base_query.where(Reminder.status == status_filter)
    else:
        base_query = base_query.where(Reminder.status != "deleted")

    total = db.scalar(select(func.count()).select_from(base_query.subquery())) or 0
    items = list(
        db.scalars(
            base_query.options(joinedload(Reminder.schedule))
            .order_by(Reminder.created_at.desc())
            .limit(limit)
            .offset(offset)
        ).unique()
    )
    return items, total


def get_reminder(db: Session, user_id: UUID, reminder_id: UUID) -> Reminder:
    reminder = db.scalar(
        select(Reminder)
        .options(joinedload(Reminder.schedule))
        .where(Reminder.id == reminder_id, Reminder.user_id == user_id)
    )
    if not reminder:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reminder not found",
        )
    return reminder


def create_reminder(
    db: Session, user_id: UUID, payload: ReminderCreate
) -> Reminder:
    reminder_id = payload.id or uuid_lib.uuid4()
    reminder = Reminder(
        id=reminder_id,
        user_id=user_id,
        title=payload.title.strip(),
        description=payload.description,
        category=payload.category,
        priority=payload.priority,
        status=payload.status,
        start_at=payload.start_at,
        end_at=payload.end_at,
        timezone=payload.timezone,
        recurrence_enabled=payload.recurrence_enabled,
    )
    db.add(reminder)

    if payload.recurrence_enabled and payload.schedule:
        s = payload.schedule
        schedule = ReminderSchedule(
            id=s.id or uuid_lib.uuid4(),
            reminder_id=reminder_id,
            frequency=s.frequency,
            interval=s.interval,
            weekdays=s.weekdays,
            month_day=s.month_day,
            notification_times=s.notification_times,
            start_date=s.start_date,
            end_date=s.end_date,
            recurrence_rule=s.recurrence_rule,
        )
        db.add(schedule)

    _record_history(db, reminder_id, "created", None, payload.status)
    db.commit()
    return get_reminder(db, user_id, reminder_id)


def update_reminder(
    db: Session, user_id: UUID, reminder_id: UUID, payload: ReminderUpdate
) -> Reminder:
    reminder = get_reminder(db, user_id, reminder_id)
    prev_status = reminder.status

    update_data = payload.model_dump(exclude_unset=True, exclude={"schedule"})
    for field, value in update_data.items():
        setattr(reminder, field, value)

    if payload.recurrence_enabled is False:
        if reminder.schedule:
            db.delete(reminder.schedule)
    elif payload.schedule is not None:
        s = payload.schedule
        if reminder.schedule:
            reminder.schedule.frequency = s.frequency
            reminder.schedule.interval = s.interval
            reminder.schedule.weekdays = s.weekdays
            reminder.schedule.month_day = s.month_day
            reminder.schedule.notification_times = s.notification_times
            reminder.schedule.start_date = s.start_date
            reminder.schedule.end_date = s.end_date
            reminder.schedule.recurrence_rule = s.recurrence_rule
        else:
            db.add(
                ReminderSchedule(
                    id=s.id or uuid_lib.uuid4(),
                    reminder_id=reminder.id,
                    frequency=s.frequency,
                    interval=s.interval,
                    weekdays=s.weekdays,
                    month_day=s.month_day,
                    notification_times=s.notification_times,
                    start_date=s.start_date,
                    end_date=s.end_date,
                    recurrence_rule=s.recurrence_rule,
                )
            )

    reminder.version += 1
    _record_history(db, reminder.id, "updated", prev_status, reminder.status)
    db.commit()
    return get_reminder(db, user_id, reminder_id)


def update_status(
    db: Session, user_id: UUID, reminder_id: UUID, new_status: str, action: Optional[str] = None
) -> Reminder:
    reminder = get_reminder(db, user_id, reminder_id)
    prev_status = reminder.status
    reminder.status = new_status
    if new_status == "completed":
        reminder.completed_at = datetime.now(timezone.utc)
        reminder.snoozed_until = None
    elif new_status == "active":
        reminder.completed_at = None
        reminder.snoozed_until = None
    reminder.version += 1
    _record_history(db, reminder.id, action or new_status, prev_status, new_status)
    db.commit()
    return get_reminder(db, user_id, reminder_id)


def snooze_reminder(
    db: Session, user_id: UUID, reminder_id: UUID, minutes: int
) -> Reminder:
    reminder = get_reminder(db, user_id, reminder_id)
    prev_status = reminder.status
    reminder.status = "snoozed"
    reminder.snoozed_until = datetime.now(timezone.utc) + timedelta(minutes=minutes)
    reminder.version += 1
    _record_history(db, reminder.id, "snoozed", prev_status, "snoozed")
    db.commit()
    return get_reminder(db, user_id, reminder_id)


def delete_reminder(db: Session, user_id: UUID, reminder_id: UUID) -> None:
    reminder = get_reminder(db, user_id, reminder_id)
    prev_status = reminder.status
    reminder.status = "deleted"
    reminder.version += 1
    _record_history(db, reminder.id, "deleted", prev_status, "deleted")
    db.commit()
