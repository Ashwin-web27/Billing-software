"""convert_user_role_to_string

Revision ID: bb620631a90f
Revises: 143a439935e8
Create Date: 2026-07-09 02:08:08.352366

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'bb620631a90f'
down_revision: Union[str, None] = '143a439935e8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Convert role column to VARCHAR(100)
    op.execute("ALTER TABLE users ALTER COLUMN role TYPE VARCHAR(100) USING role::VARCHAR")
    op.alter_column('users', 'role', server_default='STAFF')


def downgrade() -> None:
    # Sanitize custom values to STAFF before converting back to Enum
    op.execute("UPDATE users SET role = 'STAFF' WHERE role NOT IN ('ADMIN', 'MANAGER', 'ACCOUNTANT', 'STAFF')")
    op.execute("ALTER TABLE users ALTER COLUMN role TYPE user_role USING role::user_role")
    op.alter_column('users', 'role', server_default='STAFF')
