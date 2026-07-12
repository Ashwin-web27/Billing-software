"""merge heads

Revision ID: 08e00a8348f2
Revises: ('add_user_visible_pages', 'e324ef28cb7a')
Create Date: 2026-07-09 09:49:05.815710

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '08e00a8348f2'
down_revision: Union[str, None] = ('add_user_visible_pages', 'e324ef28cb7a')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
