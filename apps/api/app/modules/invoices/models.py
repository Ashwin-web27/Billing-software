from datetime import UTC, datetime
from sqlalchemy import DateTime, ForeignKey, Numeric, String, Index, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from uuid6 import uuid7

from app.db.base import Base


class Invoice(Base):
    __tablename__ = "invoices"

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

    quotation_id: Mapped[UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("quotations.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    invoice_number: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
    )

    invoice_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )

    due_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )

    status: Mapped[str] = mapped_column(
        String(50),
        default="draft",
        nullable=False,
    )

    place_of_supply: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    subtotal: Mapped[float] = mapped_column(
        Numeric(15, 2),
        default=0.00,
        nullable=False,
    )

    discount: Mapped[float] = mapped_column(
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

    deleted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    # Relationships
    items: Mapped[list["InvoiceItem"]] = relationship(
        "InvoiceItem",
        back_populates="invoice",
        cascade="all, delete-orphan",
    )
    customer: Mapped["Customer"] = relationship("Customer")
    quotation: Mapped["Quotation"] = relationship("Quotation")

    __table_args__ = (
        Index("idx_invoices_company", "company_id"),
        Index("idx_invoices_active", "company_id", postgresql_where=(deleted_at.is_(None))),
        # Ensure sequential invoice numbers are unique per company for non-drafts
        Index("uq_invoice_company_number", "company_id", "invoice_number", unique=True, postgresql_where=(status != "draft")),
    )


class InvoiceItem(Base):
    __tablename__ = "invoice_items"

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
        ForeignKey("invoices.id", ondelete="CASCADE"),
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
    invoice: Mapped[Invoice] = relationship(
        "Invoice",
        back_populates="items",
    )
    product: Mapped["Product"] = relationship(
        "Product",
        foreign_keys=[product_id],
    )

    __table_args__ = (
        Index("idx_invoice_items_company", "company_id"),
    )
