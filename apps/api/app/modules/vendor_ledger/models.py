from app.db.models import Vendor
from datetime import UTC, datetime
from sqlalchemy import DateTime, ForeignKey, Numeric, String, Index
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from uuid6 import uuid7
from app.db.base import Base


class VendorLedger(Base):
    __tablename__ = "vendor_ledger"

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

    vendor_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("vendors.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    entry_type: Mapped[str] = mapped_column(
        String(50),
        nullable=False,  # opening_balance, purchase_order, payment, debit_note, adjustment
    )

    reference_type: Mapped[str | None] = mapped_column(
        String(50),
        nullable=True,  # purchase_order, payment, debit_note
    )

    reference_id: Mapped[UUID | None] = mapped_column(
        UUID(as_uuid=True),
        nullable=True,
    )

    reference_number: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
    )

    amount: Mapped[float] = mapped_column(
        Numeric(15, 2),
        nullable=False,  # Positive for debit (we owe vendor), negative for credit (paid vendor)
    )

    running_balance: Mapped[float] = mapped_column(
        Numeric(15, 2),
        nullable=False,
    )

    entry_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
    )

    created_by: Mapped[UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    # Relationships
    vendor: Mapped["Vendor"] = relationship("Vendor")

    __table_args__ = (
        Index("idx_vendor_ledger_company", "company_id"),
        Index("idx_vendor_ledger_vendor", "vendor_id"),
        Index("idx_vendor_ledger_date", "entry_date"),
    )
