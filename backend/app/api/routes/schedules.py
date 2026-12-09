from uuid import UUID
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.schedule import ScheduleCreate, ScheduleResponse
from app.services import scheduling_service

router = APIRouter(prefix="/reminders/{reminder_id}/schedule", tags=["Schedules"])


@router.post("", response_model=ScheduleResponse, status_code=status.HTTP_201_CREATED)
def create_schedule(
    reminder_id: UUID,
    payload: ScheduleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ScheduleResponse:
    sched = scheduling_service.upsert_schedule_for_reminder(
        db, current_user.id, reminder_id, payload
    )
    return ScheduleResponse.model_validate(sched)


@router.get("", response_model=ScheduleResponse)
def get_schedule(
    reminder_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ScheduleResponse:
    sched = scheduling_service.get_schedule_for_reminder(
        db, current_user.id, reminder_id
    )
    return ScheduleResponse.model_validate(sched)


@router.put("", response_model=ScheduleResponse)
def update_schedule(
    reminder_id: UUID,
    payload: ScheduleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ScheduleResponse:
    sched = scheduling_service.upsert_schedule_for_reminder(
        db, current_user.id, reminder_id, payload
    )
    return ScheduleResponse.model_validate(sched)
