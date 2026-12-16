"""merge migration heads

Revision ID: bc7332141ee3
Revises: 27eea3f04f2d, d8f2a19c4b07
Create Date: 2026-12-16 00:20:05.321962

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel


# revision identifiers, used by Alembic.
revision: str = 'bc7332141ee3'
down_revision: Union[str, Sequence[str], None] = ('27eea3f04f2d', 'd8f2a19c4b07')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
