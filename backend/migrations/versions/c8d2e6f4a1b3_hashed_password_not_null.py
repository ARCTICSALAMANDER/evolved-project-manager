"""Require a password hash for every user.

Revision ID: c8d2e6f4a1b3
Revises: 7a8b9c0d1e2f
Create Date: 2026-12-20
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c8d2e6f4a1b3"
down_revision: Union[str, Sequence[str], None] = "7a8b9c0d1e2f"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        DO $$
        DECLARE
            null_hash_count BIGINT;
        BEGIN
            SELECT COUNT(*) INTO null_hash_count
            FROM users
            WHERE hashed_password IS NULL;

            IF null_hash_count > 0 THEN
                RAISE EXCEPTION
                    'Cannot require users.hashed_password: % user(s) have no password hash. Set valid password hashes or remove those accounts before retrying this migration.',
                    null_hash_count;
            END IF;
        END
        $$;
        """
    )

    op.alter_column(
        "users",
        "hashed_password",
        existing_type=sa.String(length=255),
        nullable=False,
    )


def downgrade() -> None:
    op.alter_column(
        "users",
        "hashed_password",
        existing_type=sa.String(length=255),
        nullable=True,
    )
