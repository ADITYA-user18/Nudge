from typing import Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.reminder import (
    ReminderCreate,
    ReminderListResponse,
    ReminderResponse,
    ReminderStatusUpdate,
    ReminderUpdate,
    SnoozeRequest,
)
from app.services import reminder_service

router = APIRouter(prefix="/reminders", tags=["Reminders"])


@router.post("", response_model=ReminderResponse, status_code=status.HTTP_201_CREATED)
def create_reminder(
    payload: ReminderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReminderResponse:
    rem = reminder_service.create_reminder(db, current_user.id, payload)
    return ReminderResponse.model_validate(rem)


@router.get("", response_model=ReminderListResponse)
def list_reminders(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReminderListResponse:
    items, total = reminder_service.list_reminders(
        db, current_user.id, status_filter=status_filter, limit=limit, offset=offset
    )
    return ReminderListResponse(
        items=[ReminderResponse.model_validate(r) for r in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get("/{reminder_id}", response_model=ReminderResponse)
def get_reminder(
    reminder_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReminderResponse:
    rem = reminder_service.get_reminder(db, current_user.id, reminder_id)
    return ReminderResponse.model_validate(rem)


@router.put("/{reminder_id}", response_model=ReminderResponse)
def update_reminder(
    reminder_id: UUID,
    payload: ReminderUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReminderResponse:
    rem = reminder_service.update_reminder(db, current_user.id, reminder_id, payload)
    return ReminderResponse.model_validate(rem)


@router.patch("/{reminder_id}/status", response_model=ReminderResponse)
def patch_status(
    reminder_id: UUID,
    payload: ReminderStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReminderResponse:
    rem = reminder_service.update_status(db, current_user.id, reminder_id, payload.status)
    return ReminderResponse.model_validate(rem)


@router.delete("/{reminder_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_reminder(
    reminder_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    reminder_service.delete_reminder(db, current_user.id, reminder_id)


@router.post("/{reminder_id}/complete", response_model=ReminderResponse)
def complete_reminder(
    reminder_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReminderResponse:
    rem = reminder_service.update_status(
        db, current_user.id, reminder_id, "completed", action="completed"
    )
    return ReminderResponse.model_validate(rem)


@router.post("/{reminder_id}/snooze", response_model=ReminderResponse)
def snooze_reminder(
    reminder_id: UUID,
    payload: SnoozeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReminderResponse:
    rem = reminder_service.snooze_reminder(
        db, current_user.id, reminder_id, payload.minutes
    )
    return ReminderResponse.model_validate(rem)


@router.post("/{reminder_id}/pause", response_model=ReminderResponse)
def pause_reminder(
    reminder_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReminderResponse:
    rem = reminder_service.update_status(
        db, current_user.id, reminder_id, "paused", action="paused"
    )
    return ReminderResponse.model_validate(rem)


@router.post("/{reminder_id}/resume", response_model=ReminderResponse)
def resume_reminder(
    reminder_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReminderResponse:
    rem = reminder_service.update_status(
        db, current_user.id, reminder_id, "active", action="resumed"
    )
    return ReminderResponse.model_validate(rem)
