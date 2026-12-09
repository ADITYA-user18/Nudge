import uuid
from typing import List, Optional
from sqlalchemy import ForeignKey, Integer, JSON, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class ReminderSchedule(Base):
    __tablename__ = "reminder_schedules"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    reminder_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("reminders.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True,
    )
    frequency: Mapped[str] = mapped_column(String(32), nullable=False, default="none")
    interval: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    weekdays: Mapped[List[int]] = mapped_column(JSON, nullable=False, default=list)
    month_day: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    notification_times: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)
    start_date: Mapped[str] = mapped_column(String(16), nullable=False)
    end_date: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)
    recurrence_rule: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    reminder = relationship("Reminder", back_populates="schedule")
