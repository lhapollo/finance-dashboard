"""categories: categories I created, and which ones are fixed costs

Only categories I created or changed get a row. The built-in ones and which of them are
fixed by default live in app/services/category_list.py.

Revision ID: c5f1e8a3d907
Revises: b4e9d2f7a1c3
Create Date: 2026-12-22 12:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "c5f1e8a3d907"
down_revision: str | Sequence[str] | None = "b4e9d2f7a1c3"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "categories",
        sa.Column("name", sa.String(50), primary_key=True),
        sa.Column("fixed", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table("categories")
