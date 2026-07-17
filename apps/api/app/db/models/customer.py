from datetime import UTC, datetime

from sqlalchemy import DateTime, ForeignKey, Numeric, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from uuid6 import uuid7

from app.db.base import Base


class Customer(Base):
    __tablename__ = "customers"

    id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid7,
    )

    company_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("companies.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    name: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    gstin: Mapped[str | None] = mapped_column(
        String(15),
        nullable=True,
    )

    state: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    contact: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
    )

    billing_address: Mapped[str] = mapped_column(
        String(500),
        nullable=False,
    )

    shipping_address: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
    )

    credit_terms: Mapped[str | None] = mapped_column(
        String(100),
        default="Due on Receipt",
        nullable=True,
    )

    credit_limit: Mapped[float] = mapped_column(
        Numeric(15, 2),
        default=0.00,
        nullable=False,
    )

    opening_balance: Mapped[float] = mapped_column(
        Numeric(15, 2),
        default=0.00,
        nullable=False,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
        nullable=False,
    )

    deleted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
