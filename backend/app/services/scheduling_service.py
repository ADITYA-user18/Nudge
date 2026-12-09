from uuid import UUID
import uuid as uuid_lib
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.models.schedule import ReminderSchedule
from app.schemas.schedule import ScheduleCreate
from app.services.reminder_service import get_reminder


def get_schedule_for_reminder(
    db: Session, user_id: UUID, reminder_id: UUID
) -> ReminderSchedule:
    reminder = get_reminder(db, user_id, reminder_id)
    if not reminder.schedule:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Schedule not found for reminder",
        )
    return reminder.schedule


def upsert_schedule_for_reminder(
    db: Session, user_id: UUID, reminder_id: UUID, payload: ScheduleCreate
) -> ReminderSchedule:
    reminder = get_reminder(db, user_id, reminder_id)
    reminder.recurrence_enabled = payload.frequency != "none"

    if reminder.schedule:
        s = reminder.schedule
        s.frequency = payload.frequency
        s.interval = payload.interval
        s.weekdays = payload.weekdays
        s.month_day = payload.month_day
        s.notification_times = payload.notification_times
        s.start_date = payload.start_date
        s.end_date = payload.end_date
        s.recurrence_rule = payload.recurrence_rule
    else:
        s = ReminderSchedule(
            id=payload.id or uuid_lib.uuid4(),
            reminder_id=reminder.id,
            frequency=payload.frequency,
            interval=payload.interval,
            weekdays=payload.weekdays,
            month_day=payload.month_day,
            notification_times=payload.notification_times,
            start_date=payload.start_date,
            end_date=payload.end_date,
            recurrence_rule=payload.recurrence_rule,
        )
        db.add(s)

    reminder.version += 1
    db.commit()
    db.refresh(s)
    return s
