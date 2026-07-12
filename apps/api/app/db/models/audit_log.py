"""
AuditLog SQLAlchemy model.

Stores an immutable record of security-relevant and business-critical actions
performed in the system (login, CRUD operations, invoice finalization, etc.).
"""

import uuid
from datetime import datetime, timezone

from sqlalchemy import (
    Column,
    DateTime,
    Enum,
    ForeignKey,
    String,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import UUID, JSONB

from app.db.base import Base


class AuditLog(Base):
    """
    Immutable audit trail entry.

    Attributes:
        id: Primary key (UUID v4).
        user_id: The authenticated user who performed the action (nullable for system events).
        company_id: Company scope of the action.
        action: Machine-readable action name (e.g. LOGIN, CREATE, UPDATE, DELETE).
        entity_type: The type of entity acted upon (e.g. Invoice, Product).
        entity_id: The primary key of the affected entity.
        details: Freeform JSON payload with before/after values or context.
        ip_address: Client IP address at the time of the action.
        user_agent: Client User-Agent header.
        created_at: Timestamp (UTC) when the action occurred.
    """

    __tablename__ = "audit_logs"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )
    user_id = Column(UUID(as_uuid=True), nullable=True, index=True)
    company_id = Column(UUID(as_uuid=True), nullable=True, index=True)
    action = Column(String(50), nullable=False, index=True)
    entity_type = Column(String(100), nullable=True, index=True)
    entity_id = Column(String(100), nullable=True)
    details = Column(JSONB, nullable=True)
    ip_address = Column(String(45), nullable=True)
    user_agent = Column(Text, nullable=True)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        index=True,
    )
