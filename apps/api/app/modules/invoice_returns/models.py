from datetime import UTC, datetime
from sqlalchemy import DateTime, ForeignKey, Numeric, String, Index
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from uuid6 import uuid7
from app.db.base import Base

class InvoiceReturn(Base):
    __tablename__ = "invoice_returns"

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

    invoice_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("invoices.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    return_number: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    return_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )

    return_type: Mapped[str] = mapped_column(
        String(50),
        nullable=False,  # saleable, defective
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

    # Relationships
    invoice: Mapped["Invoice"] = relationship("Invoice")
    items: Mapped[list["InvoiceReturnItem"]] = relationship(
        "InvoiceReturnItem",
        back_populates="invoice_return",
        cascade="all, delete-orphan",
    )

    __table_args__ = (
        Index("idx_invoice_returns_company", "company_id"),
        Index("idx_invoice_returns_invoice", "invoice_id"),
    )


class InvoiceReturnItem(Base):
    __tablename__ = "invoice_return_items"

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

    invoice_return_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("invoice_returns.id", ondelete="CASCADE"),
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
    invoice_return: Mapped[InvoiceReturn] = relationship(
        "InvoiceReturn",
        back_populates="items",
    )
    product: Mapped["Product"] = relationship("Product")

    __table_args__ = (
        Index("idx_invoice_return_items_company", "company_id"),
        Index("idx_invoice_return_items_return", "invoice_return_id"),
    )
