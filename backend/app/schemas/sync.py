from datetime import datetime
from typing import List, Optional
from uuid import UUID
from pydantic import BaseModel
from app.schemas.reminder import ReminderResponse
from app.schemas.schedule import ScheduleCreate


class SyncReminderItem(BaseModel):
    id: UUID
    title: str
    description: Optional[str] = None
    category: str = "personal"
    priority: str = "medium"
    status: str = "active"
    start_at: datetime
    end_at: Optional[datetime] = None
    snoozed_until: Optional[datetime] = None
    timezone: str = "UTC"
    recurrence_enabled: bool = False
    version: int = 1
    created_at: datetime
    updated_at: datetime
    completed_at: Optional[datetime] = None
    schedule: Optional[ScheduleCreate] = None


class SyncRequest(BaseModel):
    last_synced_at: Optional[datetime] = None
    changes: List[SyncReminderItem] = []


class SyncConflict(BaseModel):
    reminder_id: UUID
    reason: str
    server_record: ReminderResponse


class SyncResponse(BaseModel):
    server_time: datetime
    applied_ids: List[UUID]
    conflicts: List[SyncConflict]
    server_changes: List[ReminderResponse]
