"""add users and auth tables

Revision ID: b2a4d91c7e12
Revises: f609d885f5fe
Create Date: 2026-12-09 00:35:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel


# revision identifiers, used by Alembic.
revision: str = 'b2a4d91c7e12'
down_revision: Union[str, Sequence[str], None] = 'f609d885f5fe'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'users',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('email', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('full_name', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('hashed_password', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('headline', sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.Column('phone', sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.Column('location', sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.Column('bio', sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=False),
        sa.Column('is_verified', sa.Boolean(), nullable=False),
        sa.Column('created_at', sqlmodel.sql.sqltypes.UTCDateTime(), nullable=False),
        sa.Column('updated_at', sqlmodel.sql.sqltypes.UTCDateTime(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_users_email'), 'users', ['email'], unique=True)

    op.create_table(
        'password_reset_tokens',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('token_hash', sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column('expires_at', sqlmodel.sql.sqltypes.UTCDateTime(), nullable=False),
        sa.Column('used_at', sqlmodel.sql.sqltypes.UTCDateTime(), nullable=True),
        sa.Column('created_at', sqlmodel.sql.sqltypes.UTCDateTime(), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        op.f('ix_password_reset_tokens_token_hash'),
        'password_reset_tokens',
        ['token_hash'],
        unique=False,
    )
    op.create_index(
        op.f('ix_password_reset_tokens_user_id'),
        'password_reset_tokens',
        ['user_id'],
        unique=False,
    )

    op.add_column('master_profiles', sa.Column('user_id', sa.Integer(), nullable=True))
    op.create_index(
        op.f('ix_master_profiles_user_id'),
        'master_profiles',
        ['user_id'],
        unique=True,
    )
    op.create_foreign_key(
        'fk_master_profiles_user_id_users',
        'master_profiles',
        'users',
        ['user_id'],
        ['id'],
        ondelete='CASCADE',
    )

    op.add_column('job_applications', sa.Column('user_id', sa.Integer(), nullable=True))
    op.create_index(
        op.f('ix_job_applications_user_id'),
        'job_applications',
        ['user_id'],
        unique=False,
    )
    op.create_foreign_key(
        'fk_job_applications_user_id_users',
        'job_applications',
        'users',
        ['user_id'],
        ['id'],
        ondelete='CASCADE',
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint('fk_job_applications_user_id_users', 'job_applications', type_='foreignkey')
    op.drop_index(op.f('ix_job_applications_user_id'), table_name='job_applications')
    op.drop_column('job_applications', 'user_id')

    op.drop_constraint('fk_master_profiles_user_id_users', 'master_profiles', type_='foreignkey')
    op.drop_index(op.f('ix_master_profiles_user_id'), table_name='master_profiles')
    op.drop_column('master_profiles', 'user_id')

    op.drop_index(op.f('ix_password_reset_tokens_user_id'), table_name='password_reset_tokens')
    op.drop_index(op.f('ix_password_reset_tokens_token_hash'), table_name='password_reset_tokens')
    op.drop_table('password_reset_tokens')

    op.drop_index(op.f('ix_users_email'), table_name='users')
    op.drop_table('users')
