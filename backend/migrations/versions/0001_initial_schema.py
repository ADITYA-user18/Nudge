"""Initial schema for Nudge

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-09
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("username", sa.String(64), nullable=False, unique=True),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("timezone", sa.String(64), nullable=False, server_default="UTC"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_users_username", "users", ["username"], unique=True)

    op.create_table(
        "reminders",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("category", sa.String(32), nullable=False, server_default="personal"),
        sa.Column("priority", sa.String(16), nullable=False, server_default="medium"),
        sa.Column("status", sa.String(20), nullable=False, server_default="active"),
        sa.Column("start_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("end_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("snoozed_until", sa.DateTime(timezone=True), nullable=True),
        sa.Column("timezone", sa.String(64), nullable=False, server_default="UTC"),
        sa.Column("recurrence_enabled", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_reminders_user_id", "reminders", ["user_id"])
    op.create_index("ix_reminders_status", "reminders", ["status"])
    op.create_index("ix_reminders_start_at", "reminders", ["start_at"])

    op.create_table(
        "reminder_schedules",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("reminder_id", sa.Uuid(as_uuid=True), sa.ForeignKey("reminders.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("frequency", sa.String(32), nullable=False, server_default="none"),
        sa.Column("interval", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("weekdays", sa.JSON(), nullable=False),
        sa.Column("month_day", sa.Integer(), nullable=True),
        sa.Column("notification_times", sa.JSON(), nullable=False),
        sa.Column("start_date", sa.String(16), nullable=False),
        sa.Column("end_date", sa.String(16), nullable=True),
        sa.Column("recurrence_rule", sa.String(255), nullable=True),
    )
    op.create_index("ix_reminder_schedules_reminder_id", "reminder_schedules", ["reminder_id"])

    op.create_table(
        "notification_logs",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("reminder_id", sa.Uuid(as_uuid=True), sa.ForeignKey("reminders.id", ondelete="CASCADE"), nullable=False),
        sa.Column("scheduled_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("notification_type", sa.String(32), nullable=False, server_default="push"),
        sa.Column("delivery_status", sa.String(32), nullable=False, server_default="pending"),
        sa.Column("notification_identifier", sa.String(128), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_notification_logs_reminder_id", "notification_logs", ["reminder_id"])
    op.create_index("ix_notification_logs_scheduled_at", "notification_logs", ["scheduled_at"])

    op.create_table(
        "device_tokens",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("device_id", sa.String(128), nullable=False, unique=True),
        sa.Column("platform", sa.String(16), nullable=False),
        sa.Column("push_token", sa.String(255), nullable=False),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_device_tokens_user_id", "device_tokens", ["user_id"])
    op.create_index("ix_device_tokens_device_id", "device_tokens", ["device_id"])

    op.create_table(
        "reminder_history",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("reminder_id", sa.Uuid(as_uuid=True), sa.ForeignKey("reminders.id", ondelete="CASCADE"), nullable=False),
        sa.Column("action", sa.String(32), nullable=False),
        sa.Column("previous_status", sa.String(20), nullable=True),
        sa.Column("new_status", sa.String(20), nullable=True),
        sa.Column("action_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_reminder_history_reminder_id", "reminder_history", ["reminder_id"])
    op.create_index("ix_reminder_history_action_at", "reminder_history", ["action_at"])


def downgrade() -> None:
    op.drop_table("reminder_history")
    op.drop_table("device_tokens")
    op.drop_table("notification_logs")
    op.drop_table("reminder_schedules")
    op.drop_table("reminders")
    op.drop_table("users")
