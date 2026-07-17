"""change role to string

Revision ID: 0005
Revises: 0004
Create Date: 2026-07-16 18:05:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0005'
down_revision: Union[str, Sequence[str], None] = '0004'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column('user_companies', 'role',
               type_=sa.String(length=100),
               postgresql_using="role::varchar",
               existing_nullable=False)


def downgrade() -> None:
    op.alter_column('user_companies', 'role',
               type_=sa.Enum('ADMIN', 'MANAGER', 'ACCOUNTANT', 'STAFF', name='userrole'),
               postgresql_using="role::userrole",
               existing_nullable=False)
