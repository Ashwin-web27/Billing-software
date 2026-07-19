from datetime import UTC, datetime
from sqlalchemy import DateTime, ForeignKey, Numeric, String, UniqueConstraint, Index
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from uuid6 import uuid7

from app.db.base import Base


class PurchaseOrder(Base):
    __tablename__ = "purchase_orders"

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

    po_number: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    po_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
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

    outstanding_amount: Mapped[float] = mapped_column(
        Numeric(15, 2),
        default=0.00,
        nullable=False,
    )

    paid_amount: Mapped[float] = mapped_column(
        Numeric(15, 2),
        default=0.00,
        nullable=False,
    )

    remaining_amount: Mapped[float] = mapped_column(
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
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    closed_by: Mapped[UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    closure_reason: Mapped[str | None] = mapped_column(String(500), nullable=True)

    # Relationships
    items: Mapped[list["POItem"]] = relationship(
        "POItem",
        back_populates="purchase_order",
        cascade="all, delete-orphan",
    )
    vendor: Mapped["Vendor"] = relationship("Vendor")

    __table_args__ = (
        UniqueConstraint("company_id", "po_number", name="uq_po_company_number"),
        Index("idx_purchase_orders_company", "company_id"),
    )


class POItem(Base):
    __tablename__ = "po_items"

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

    purchase_order_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("purchase_orders.id", ondelete="CASCADE"),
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

    gst_rate: Mapped[float] = mapped_column(
        Numeric(5, 2),
        nullable=False,
    )

    hsn_sac_code: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
    )

    quantity_received: Mapped[float] = mapped_column(
        Numeric(15, 2),
        default=0.00,
        nullable=False,
    )

    # Relationships
    purchase_order: Mapped[PurchaseOrder] = relationship(
        "PurchaseOrder",
        back_populates="items",
    )
    product: Mapped["Product"] = relationship(
        "Product",
        foreign_keys=[product_id],
    )

    __table_args__ = (
        Index("idx_po_items_company", "company_id"),
    )
