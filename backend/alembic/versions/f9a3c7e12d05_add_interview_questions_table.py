"""add interview questions table

Revision ID: f9a3c7e12d05
Revises: e4b91c2a7f30
Create Date: 2026-12-23 16:42:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel


# revision identifiers, used by Alembic.
revision: str = 'f9a3c7e12d05'
down_revision: Union[str, Sequence[str], None] = 'e4b91c2a7f30'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'interview_questions',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('round_id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('question_text', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column(
            'category',
            sa.Enum(
                'BEHAVIORAL',
                'TECHNICAL',
                'SYSTEM_DESIGN',
                'CODING',
                'ROLE_DOMAIN',
                'CULTURE_FIT',
                'OTHER',
                name='questioncategory',
            ),
            nullable=True,
        ),
        sa.Column('my_answer_notes', sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.Column('created_at', sqlmodel.sql.sqltypes.UTCDateTime(), nullable=False),
        sa.ForeignKeyConstraint(['round_id'], ['interview_rounds.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_interview_questions_round_id'), 'interview_questions', ['round_id'], unique=False)
    op.create_index(op.f('ix_interview_questions_user_id'), 'interview_questions', ['user_id'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_interview_questions_user_id'), table_name='interview_questions')
    op.drop_index(op.f('ix_interview_questions_round_id'), table_name='interview_questions')
    op.drop_table('interview_questions')
    sa.Enum(name='questioncategory').drop(op.get_bind(), checkfirst=True)
