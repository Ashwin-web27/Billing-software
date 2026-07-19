from datetime import UTC, datetime
from sqlalchemy import DateTime, ForeignKey, Numeric, String, Index
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from uuid6 import uuid7
from app.db.base import Base

class CreditNote(Base):
    __tablename__ = "credit_notes"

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

    invoice_id: Mapped[UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("invoices.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )

    invoice_return_id: Mapped[UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("invoice_returns.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )

    credit_note_number: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    credit_note_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )

    type: Mapped[str] = mapped_column(
        String(50),
        nullable=False,  # return, overpayment, manual
    )

    status: Mapped[str] = mapped_column(
        String(50),
        default="open",
        nullable=False,  # open, partially_applied, fully_applied
    )

    total_amount: Mapped[float] = mapped_column(
        Numeric(15, 2),
        nullable=False,
    )

    applied_amount: Mapped[float] = mapped_column(
        Numeric(15, 2),
        default=0.00,
        nullable=False,
    )

    balance_amount: Mapped[float] = mapped_column(
        Numeric(15, 2),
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
    customer: Mapped["Customer"] = relationship("Customer")
    invoice: Mapped["Invoice"] = relationship("Invoice")
    invoice_return: Mapped["InvoiceReturn"] = relationship("InvoiceReturn")

    __table_args__ = (
        Index("idx_credit_notes_company", "company_id"),
        Index("idx_credit_notes_customer", "customer_id"),
        Index("idx_credit_notes_invoice", "invoice_id"),
    )
