from typing import Tuple
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from app.models.device import DeviceToken
from app.models.notification import NotificationLog
from app.models.reminder import Reminder
from app.schemas.notification import DeviceRegisterRequest


def register_device(
    db: Session, user_id: UUID, payload: DeviceRegisterRequest
) -> DeviceToken:
    existing = db.scalar(
        select(DeviceToken).where(DeviceToken.device_id == payload.device_id)
    )
    if existing:
        existing.user_id = user_id
        existing.platform = payload.platform
        existing.push_token = payload.push_token
        existing.active = True
        db.commit()
        db.refresh(existing)
        return existing

    token = DeviceToken(
        user_id=user_id,
        device_id=payload.device_id,
        platform=payload.platform,
        push_token=payload.push_token,
        active=True,
    )
    db.add(token)
    db.commit()
    db.refresh(token)
    return token


def deactivate_device(db: Session, user_id: UUID, token_id: UUID) -> None:
    token = db.scalar(
        select(DeviceToken).where(
            DeviceToken.id == token_id, DeviceToken.user_id == user_id
        )
    )
    if not token:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Device token not found",
        )
    token.active = False
    db.commit()


def get_notification_history(
    db: Session, user_id: UUID, limit: int = 100, offset: int = 0
) -> Tuple[list[NotificationLog], int]:
    base_query = (
        select(NotificationLog)
        .join(Reminder, NotificationLog.reminder_id == Reminder.id)
        .where(Reminder.user_id == user_id)
    )
    total = db.scalar(select(func.count()).select_from(base_query.subquery())) or 0
    items = list(
        db.scalars(
            base_query.order_by(NotificationLog.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
    )
    return items, total
