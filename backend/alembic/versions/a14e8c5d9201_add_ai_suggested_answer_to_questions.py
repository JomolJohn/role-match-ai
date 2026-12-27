"""add ai suggested answer to interview questions

Revision ID: a14e8c5d9201
Revises: f9a3c7e12d05
Create Date: 2026-12-27 02:56:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel


# revision identifiers, used by Alembic.
revision: str = 'a14e8c5d9201'
down_revision: Union[str, Sequence[str], None] = 'f9a3c7e12d05'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        'interview_questions',
        sa.Column('ai_suggested_answer', sa.Text(), nullable=True),
    )
    op.add_column(
        'interview_questions',
        sa.Column('ai_answer_generated_at', sqlmodel.sql.sqltypes.UTCDateTime(), nullable=True),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('interview_questions', 'ai_answer_generated_at')
    op.drop_column('interview_questions', 'ai_suggested_answer')
