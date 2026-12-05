"""Persist project member availability.

Revision ID: 4c5ab8e1f206
Revises: a7d2c18e4f60
Create Date: 2026-11-22
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "4c5ab8e1f206"
down_revision: Union[str, Sequence[str], None] = "a7d2c18e4f60"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "project_members",
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
    )


def downgrade() -> None:
    op.drop_column("project_members", "is_active")
