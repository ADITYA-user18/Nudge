from datetime import datetime
from typing import List, Literal, Optional
from uuid import UUID
from pydantic import BaseModel, Field


class DeviceRegisterRequest(BaseModel):
    device_id: str = Field(..., min_length=1, max_length=128)
    platform: Literal["ios", "android", "web", "web_push"]
    push_token: str = Field(..., min_length=1, max_length=4096)


class DeviceTokenResponse(BaseModel):
    id: UUID
    device_id: str
    platform: str
    push_token: str
    active: bool
    updated_at: datetime

    model_config = {"from_attributes": True}


class NotificationLogResponse(BaseModel):
    id: UUID
    reminder_id: UUID
    scheduled_at: datetime
    notification_type: str
    delivery_status: str
    notification_identifier: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class NotificationHistoryResponse(BaseModel):
    items: List[NotificationLogResponse]
    total: int
