from datetime import datetime, timezone
from typing import List
from uuid import UUID
import uuid as uuid_lib
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload
from app.models.reminder import Reminder
from app.models.schedule import ReminderSchedule
from app.schemas.reminder import ReminderResponse
from app.schemas.sync import SyncConflict, SyncRequest, SyncResponse


def process_sync(db: Session, user_id: UUID, payload: SyncRequest) -> SyncResponse:
    now = datetime.now(timezone.utc)
    applied_ids: List[UUID] = []
    conflicts: List[SyncConflict] = []

    for item in payload.changes:
        existing = db.scalar(
            select(Reminder)
            .options(joinedload(Reminder.schedule))
            .where(Reminder.id == item.id, Reminder.user_id == user_id)
        )

        if existing is None:
            new_rem = Reminder(
                id=item.id,
                user_id=user_id,
                title=item.title,
                description=item.description,
                category=item.category,
                priority=item.priority,
                status=item.status,
                start_at=item.start_at,
                end_at=item.end_at,
                snoozed_until=item.snoozed_until,
                timezone=item.timezone,
                recurrence_enabled=item.recurrence_enabled,
                version=item.version,
                created_at=item.created_at,
                updated_at=item.updated_at,
                completed_at=item.completed_at,
            )
            db.add(new_rem)
            if item.recurrence_enabled and item.schedule:
                s = item.schedule
                db.add(
                    ReminderSchedule(
                        id=s.id or uuid_lib.uuid4(),
                        reminder_id=item.id,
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
            applied_ids.append(item.id)
            continue

        # Conflict check: server has a newer version and newer updated_at
        server_updated = existing.updated_at
        if server_updated.tzinfo is None:
            server_updated = server_updated.replace(tzinfo=timezone.utc)
        client_updated = item.updated_at
        if client_updated.tzinfo is None:
            client_updated = client_updated.replace(tzinfo=timezone.utc)

        if existing.version > item.version and server_updated > client_updated:
            conflicts.append(
                SyncConflict(
                    reminder_id=existing.id,
                    reason="Server has a newer version",
                    server_record=ReminderResponse.model_validate(existing),
                )
            )
            continue

        existing.title = item.title
        existing.description = item.description
        existing.category = item.category
        existing.priority = item.priority
        existing.status = item.status
        existing.start_at = item.start_at
        existing.end_at = item.end_at
        existing.snoozed_until = item.snoozed_until
        existing.timezone = item.timezone
        existing.recurrence_enabled = item.recurrence_enabled
        existing.version = max(existing.version + 1, item.version)
        existing.updated_at = item.updated_at
        existing.completed_at = item.completed_at

        if not item.recurrence_enabled and existing.schedule:
            db.delete(existing.schedule)
        elif item.recurrence_enabled and item.schedule:
            s = item.schedule
            if existing.schedule:
                existing.schedule.frequency = s.frequency
                existing.schedule.interval = s.interval
                existing.schedule.weekdays = s.weekdays
                existing.schedule.month_day = s.month_day
                existing.schedule.notification_times = s.notification_times
                existing.schedule.start_date = s.start_date
                existing.schedule.end_date = s.end_date
                existing.schedule.recurrence_rule = s.recurrence_rule
            else:
                db.add(
                    ReminderSchedule(
                        id=s.id or uuid_lib.uuid4(),
                        reminder_id=existing.id,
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

        applied_ids.append(item.id)

    db.commit()

    # Fetch server changes since last_synced_at (excluding items just applied by client)
    query = (
        select(Reminder)
        .options(joinedload(Reminder.schedule))
        .where(Reminder.user_id == user_id)
    )
    if payload.last_synced_at:
        query = query.where(Reminder.updated_at > payload.last_synced_at)

    server_rows = list(db.scalars(query).unique())
    applied_set = set(applied_ids)
    server_changes = [
        ReminderResponse.model_validate(r)
        for r in server_rows
        if r.id not in applied_set
    ]

    return SyncResponse(
        server_time=now,
        applied_ids=applied_ids,
        conflicts=conflicts,
        server_changes=server_changes,
    )
