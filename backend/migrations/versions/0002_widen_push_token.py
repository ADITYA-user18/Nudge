"""Widen device_tokens.push_token to Text for Web Push subscriptions

Revision ID: 0002_widen_push_token
Revises: 0001_initial_schema
Create Date: 2026-12-09
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0002_widen_push_token"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("device_tokens") as batch_op:
        batch_op.alter_column(
            "push_token",
            existing_type=sa.String(255),
            type_=sa.Text(),
            existing_nullable=False,
        )


def downgrade() -> None:
    with op.batch_alter_table("device_tokens") as batch_op:
        batch_op.alter_column(
            "push_token",
            existing_type=sa.Text(),
            type_=sa.String(255),
            existing_nullable=False,
        )
