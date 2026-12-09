from typing import List, Literal, Optional
from uuid import UUID
from pydantic import BaseModel, Field, field_validator

RecurrenceFrequency = Literal[
    "none",
    "hourly",
    "every_x_hours",
    "daily",
    "every_x_days",
    "weekly",
    "every_x_weeks",
    "monthly",
    "yearly",
    "custom",
]


class ScheduleBase(BaseModel):
    frequency: RecurrenceFrequency = "none"
    interval: int = Field(default=1, ge=1, le=365)
    weekdays: List[int] = Field(default_factory=list)
    month_day: Optional[int] = Field(default=None, ge=1, le=31)
    notification_times: List[str] = Field(default_factory=list)
    start_date: str = Field(..., min_length=10, max_length=16)
    end_date: Optional[str] = Field(default=None, max_length=16)
    recurrence_rule: Optional[str] = Field(default=None, max_length=255)

    @field_validator("weekdays")
    @classmethod
    def validate_weekdays(cls, v: List[int]) -> List[int]:
        for d in v:
            if d < 0 or d > 6:
                raise ValueError("Weekdays must be between 0 (Sun) and 6 (Sat)")
        return sorted(set(v))


class ScheduleCreate(ScheduleBase):
    id: Optional[UUID] = None


class ScheduleResponse(ScheduleBase):
    id: UUID
    reminder_id: UUID

    model_config = {"from_attributes": True}
