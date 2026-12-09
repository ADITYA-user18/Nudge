from datetime import datetime
from typing import List, Literal, Optional
from uuid import UUID
from pydantic import BaseModel, Field
from app.schemas.schedule import ScheduleCreate, ScheduleResponse

PriorityType = Literal["low", "medium", "high", "urgent"]
StatusType = Literal["active", "paused", "completed", "deleted", "snoozed"]
CategoryType = Literal["personal", "work", "finance", "health", "follow_up", "other"]


class ReminderBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = Field(default=None, max_length=2000)
    category: CategoryType = "personal"
    priority: PriorityType = "medium"
    start_at: datetime
    end_at: Optional[datetime] = None
    timezone: str = Field(default="UTC", max_length=64)
    recurrence_enabled: bool = False


class ReminderCreate(ReminderBase):
    id: Optional[UUID] = None
    status: StatusType = "active"
    schedule: Optional[ScheduleCreate] = None


class ReminderUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    description: Optional[str] = Field(default=None, max_length=2000)
    category: Optional[CategoryType] = None
    priority: Optional[PriorityType] = None
    status: Optional[StatusType] = None
    start_at: Optional[datetime] = None
    end_at: Optional[datetime] = None
    snoozed_until: Optional[datetime] = None
    timezone: Optional[str] = Field(default=None, max_length=64)
    recurrence_enabled: Optional[bool] = None
    schedule: Optional[ScheduleCreate] = None


class ReminderStatusUpdate(BaseModel):
    status: StatusType


class SnoozeRequest(BaseModel):
    minutes: int = Field(default=10, ge=1, le=1440)


class ReminderResponse(ReminderBase):
    id: UUID
    user_id: UUID
    status: StatusType
    snoozed_until: Optional[datetime] = None
    version: int
    created_at: datetime
    updated_at: datetime
    completed_at: Optional[datetime] = None
    schedule: Optional[ScheduleResponse] = None

    model_config = {"from_attributes": True}


class ReminderListResponse(BaseModel):
    items: List[ReminderResponse]
    total: int
    limit: int
    offset: int
