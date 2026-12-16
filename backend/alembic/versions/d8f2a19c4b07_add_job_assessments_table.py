"""add job assessments table

Revision ID: d8f2a19c4b07
Revises: c7e3b4a91d20
Create Date: 2026-12-16 00:45:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel


# revision identifiers, used by Alembic.
revision: str = 'd8f2a19c4b07'
down_revision: Union[str, Sequence[str], None] = 'c7e3b4a91d20'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'job_assessments',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('application_id', sa.Integer(), nullable=True),
        sa.Column('company_name', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('role_title', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('job_url', sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.Column('job_description', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('source_type', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('cv_filename_snapshot', sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.Column('match_score', sa.Integer(), nullable=False),
        sa.Column('fit_verdict', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('overall_summary', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('key_expectations', sa.JSON(), nullable=True),
        sa.Column('matched_skills', sa.JSON(), nullable=True),
        sa.Column('missing_skills', sa.JSON(), nullable=True),
        sa.Column('competitive_advantages', sa.JSON(), nullable=True),
        sa.Column('actual_gaps', sa.JSON(), nullable=True),
        sa.Column('actionable_steps', sa.JSON(), nullable=True),
        sa.Column('analysis_mode', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('created_at', sqlmodel.sql.sqltypes.UTCDateTime(), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['application_id'], ['job_applications.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_job_assessments_user_id'), 'job_assessments', ['user_id'], unique=False)
    op.create_index(op.f('ix_job_assessments_application_id'), 'job_assessments', ['application_id'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_job_assessments_application_id'), table_name='job_assessments')
    op.drop_index(op.f('ix_job_assessments_user_id'), table_name='job_assessments')
    op.drop_table('job_assessments')
