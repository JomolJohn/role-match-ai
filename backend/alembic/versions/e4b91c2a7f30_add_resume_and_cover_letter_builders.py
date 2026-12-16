"""add resume and cover letter builders

Revision ID: e4b91c2a7f30
Revises: bc7332141ee3
Create Date: 2026-12-16 01:40:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel


# revision identifiers, used by Alembic.
revision: str = 'e4b91c2a7f30'
down_revision: Union[str, Sequence[str], None] = 'bc7332141ee3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        'master_profiles',
        sa.Column('work_experiences', sa.JSON(), nullable=True),
    )
    op.add_column(
        'master_profiles',
        sa.Column('educations', sa.JSON(), nullable=True),
    )

    op.create_table(
        'tailored_resumes',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('assessment_id', sa.Integer(), nullable=True),
        sa.Column('application_id', sa.Integer(), nullable=True),
        sa.Column('company_name', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('role_title', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('job_url', sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.Column('job_description', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('version_label', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('tailored_headline', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('tailored_summary', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('skills', sa.JSON(), nullable=True),
        sa.Column('experiences', sa.JSON(), nullable=True),
        sa.Column('educations', sa.JSON(), nullable=True),
        sa.Column('adjustments_summary', sa.JSON(), nullable=True),
        sa.Column('analysis_mode', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('created_at', sqlmodel.sql.sqltypes.UTCDateTime(), nullable=False),
        sa.Column('updated_at', sqlmodel.sql.sqltypes.UTCDateTime(), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['assessment_id'], ['job_assessments.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['application_id'], ['job_applications.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_tailored_resumes_user_id'), 'tailored_resumes', ['user_id'], unique=False)
    op.create_index(op.f('ix_tailored_resumes_assessment_id'), 'tailored_resumes', ['assessment_id'], unique=False)
    op.create_index(op.f('ix_tailored_resumes_application_id'), 'tailored_resumes', ['application_id'], unique=False)

    op.create_table(
        'cover_letter_drafts',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('assessment_id', sa.Integer(), nullable=True),
        sa.Column('application_id', sa.Integer(), nullable=True),
        sa.Column('company_name', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('role_title', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('job_url', sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.Column('job_description', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('version_label', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('tone', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('length', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('focus_points', sa.JSON(), nullable=True),
        sa.Column('subject_line', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('greeting', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('opening_paragraph', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('body_paragraphs', sa.JSON(), nullable=True),
        sa.Column('closing_paragraph', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('sign_off', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('analysis_mode', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('created_at', sqlmodel.sql.sqltypes.UTCDateTime(), nullable=False),
        sa.Column('updated_at', sqlmodel.sql.sqltypes.UTCDateTime(), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['assessment_id'], ['job_assessments.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['application_id'], ['job_applications.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_cover_letter_drafts_user_id'), 'cover_letter_drafts', ['user_id'], unique=False)
    op.create_index(op.f('ix_cover_letter_drafts_assessment_id'), 'cover_letter_drafts', ['assessment_id'], unique=False)
    op.create_index(op.f('ix_cover_letter_drafts_application_id'), 'cover_letter_drafts', ['application_id'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_cover_letter_drafts_application_id'), table_name='cover_letter_drafts')
    op.drop_index(op.f('ix_cover_letter_drafts_assessment_id'), table_name='cover_letter_drafts')
    op.drop_index(op.f('ix_cover_letter_drafts_user_id'), table_name='cover_letter_drafts')
    op.drop_table('cover_letter_drafts')

    op.drop_index(op.f('ix_tailored_resumes_application_id'), table_name='tailored_resumes')
    op.drop_index(op.f('ix_tailored_resumes_assessment_id'), table_name='tailored_resumes')
    op.drop_index(op.f('ix_tailored_resumes_user_id'), table_name='tailored_resumes')
    op.drop_table('tailored_resumes')

    op.drop_column('master_profiles', 'educations')
    op.drop_column('master_profiles', 'work_experiences')
