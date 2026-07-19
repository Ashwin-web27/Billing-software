from datetime import UTC, datetime
from sqlalchemy import DateTime, ForeignKey, Numeric, String, UniqueConstraint, Index
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from uuid6 import uuid7

from app.db.base import Base


class Quotation(Base):
    __tablename__ = "quotations"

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

    customer_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("customers.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    quotation_number: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    quotation_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )

    expiry_date: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    subtotal: Mapped[float] = mapped_column(
        Numeric(15, 2),
        default=0.00,
        nullable=False,
    )

    cgst: Mapped[float] = mapped_column(
        Numeric(15, 2),
        default=0.00,
        nullable=False,
    )

    sgst: Mapped[float] = mapped_column(
        Numeric(15, 2),
        default=0.00,
        nullable=False,
    )

    igst: Mapped[float] = mapped_column(
        Numeric(15, 2),
        default=0.00,
        nullable=False,
    )

    total_amount: Mapped[float] = mapped_column(
        Numeric(15, 2),
        default=0.00,
        nullable=False,
    )

    place_of_supply: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    status: Mapped[str] = mapped_column(
        String(50),
        default="draft",
        nullable=False,
    )

    notes: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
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

    # Relationships
    items: Mapped[list["QuotationItem"]] = relationship(
        "QuotationItem",
        back_populates="quotation",
        cascade="all, delete-orphan",
    )
    customer: Mapped["Customer"] = relationship("Customer")

    __table_args__ = (
        UniqueConstraint("company_id", "quotation_number", name="uq_quotation_company_number"),
        Index("idx_quotations_company", "company_id"),
        Index("idx_quotations_active", "company_id", postgresql_where=(deleted_at.is_(None))),
    )


class QuotationItem(Base):
    __tablename__ = "quotation_items"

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

    quotation_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("quotations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    product_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("products.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    quantity: Mapped[float] = mapped_column(
        Numeric(15, 2),
        nullable=False,
    )

    unit_price: Mapped[float] = mapped_column(
        Numeric(15, 2),
        nullable=False,
    )

    discount: Mapped[float] = mapped_column(
        Numeric(15, 2),
        default=0.00,
        nullable=False,
    )

    gst_rate: Mapped[float] = mapped_column(
        Numeric(5, 2),
        nullable=False,
    )

    tax_amount: Mapped[float] = mapped_column(
        Numeric(15, 2),
        default=0.00,
        nullable=False,
    )

    total: Mapped[float] = mapped_column(
        Numeric(15, 2),
        default=0.00,
        nullable=False,
    )

    # Relationships
    quotation: Mapped[Quotation] = relationship(
        "Quotation",
        back_populates="items",
    )
    product: Mapped["Product"] = relationship(
        "Product",
        foreign_keys=[product_id],
    )

    __table_args__ = (
        Index("idx_quotation_items_company", "company_id"),
    )
