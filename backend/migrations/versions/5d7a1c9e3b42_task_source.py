"""Track whether tasks came from the assistant or team.

Revision ID: 5d7a1c9e3b42
Revises: 4c5ab8e1f206
Create Date: 2026-11-22
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "5d7a1c9e3b42"
down_revision: Union[str, Sequence[str], None] = "4c5ab8e1f206"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "tasks",
        sa.Column("source", sa.String(), nullable=False, server_default="team"),
    )
    op.create_check_constraint(
        "ck_tasks_source", "tasks", "source IN ('team', 'assistant')"
    )


def downgrade() -> None:
    op.drop_constraint("ck_tasks_source", "tasks", type_="check")
    op.drop_column("tasks", "source")
