from datetime import UTC, datetime

from sqlalchemy import DateTime, ForeignKey, Integer, Numeric, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from uuid6 import uuid7

from app.db.base import Base


class Product(Base):
    __tablename__ = "products"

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

    sku: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    hsn_sac_code: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
    )

    gst_rate: Mapped[float] = mapped_column(
        Numeric(5, 2),
        nullable=False,
    )

    cost_price: Mapped[float | None] = mapped_column(
        Numeric(15, 2),
        nullable=True,
    )

    selling_price: Mapped[float] = mapped_column(
        Numeric(15, 2),
        nullable=False,
    )

    barcode: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
    )

    reorder_level: Mapped[int] = mapped_column(
        Integer,
        default=0,
        nullable=False,
    )

    unit_of_measure: Mapped[str] = mapped_column(
        String(50),
        default="pcs",
        nullable=False,
    )

    opening_stock: Mapped[float] = mapped_column(
        Numeric(15, 2),
        default=0.00,
        nullable=False,
    )
    product_type: Mapped[str] = mapped_column(String(30), default="trading_good", nullable=False)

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

    __table_args__ = (
        UniqueConstraint("company_id", "sku", name="uq_product_company_sku"),
    )
