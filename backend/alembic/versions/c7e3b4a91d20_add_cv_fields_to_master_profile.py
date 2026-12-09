"""add cv fields to master profile

Revision ID: c7e3b4a91d20
Revises: b2a4d91c7e12
Create Date: 2026-12-09 01:05:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel


# revision identifiers, used by Alembic.
revision: str = 'c7e3b4a91d20'
down_revision: Union[str, Sequence[str], None] = 'b2a4d91c7e12'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        'master_profiles',
        sa.Column(
            'created_from_cv',
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
        ),
    )
    op.add_column(
        'master_profiles',
        sa.Column('cv_filename', sqlmodel.sql.sqltypes.AutoString(), nullable=True),
    )
    op.add_column(
        'master_profiles',
        sa.Column('cv_uploaded_at', sqlmodel.sql.sqltypes.UTCDateTime(), nullable=True),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('master_profiles', 'cv_uploaded_at')
    op.drop_column('master_profiles', 'cv_filename')
    op.drop_column('master_profiles', 'created_from_cv')
