"""
Inventory module SQLAlchemy models.

Maps to existing PostgreSQL tables:
- ``products``
- ``purchase_orders``
- ``po_items``
- ``stock_ledger``

All column names, types, constraints, and defaults match the existing DDL.
"""

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import TYPE_CHECKING, List, Optional

from sqlalchemy import (
    CheckConstraint,
    Date,
    Enum,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import CITEXT, TIMESTAMP, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import (
    Base,
    PoStatus,
    StockReferenceType,
    StockTransactionType,
)

if TYPE_CHECKING:
    from app.db.models.company import Vendor, Company, User
    from app.db.models.invoicing import InvoiceItem, QuotationItem


class Product(Base):
    """
    Maps to the ``products`` table.

    Product catalogue with SKU, HSN/SAC code, GST rate, pricing, and stock status.
    Scoped by company.
    """

    __tablename__ = "products"
    __table_args__ = (
        # Scoped uniqueness constraints (unique within a company)
        UniqueConstraint("company_id", "sku", name="uq_products_company_sku"),
        UniqueConstraint("company_id", "barcode", name="uq_products_company_barcode"),
        UniqueConstraint("company_id", "product_code", name="uq_products_company_code"),
        
        # Check constraints
        CheckConstraint("gst_rate >= 0 AND gst_rate <= 100", name="chk_products_gst_rate"),
        CheckConstraint("purchase_price >= 0", name="chk_products_purchase_price"),
        CheckConstraint("cost_price >= 0", name="chk_products_cost_price"),
        CheckConstraint("selling_price >= 0", name="chk_products_sell_price"),
        CheckConstraint("mrp >= 0", name="chk_products_mrp"),
        CheckConstraint("discount_percentage >= 0 AND discount_percentage <= 100", name="chk_products_discount_pct"),
        CheckConstraint("reorder_level >= 0", name="chk_products_reorder"),
        CheckConstraint("opening_stock >= 0", name="chk_products_opening_stock"),
        CheckConstraint("minimum_stock >= 0", name="chk_products_min_stock"),
        CheckConstraint("maximum_stock >= 0", name="chk_products_max_stock"),

        # Indexes for searching, filtering, and company isolation
        Index("idx_products_company_id", "company_id"),
        Index("idx_products_product_code", "product_code"),
        Index("idx_products_product_name", "product_name"),
        Index("idx_products_hsn_sac_code", "hsn_sac_code"),
        Index("idx_products_gst_rate", "gst_rate"),
        Index("idx_products_status", "status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    company_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("company.id", onupdate="CASCADE", ondelete="RESTRICT"),
        nullable=False,
    )
    product_code: Mapped[str] = mapped_column(
        String(100), nullable=False, default=lambda: f"TEMP-{uuid.uuid4().hex[:8]}"
    )
    sku: Mapped[str] = mapped_column(CITEXT, nullable=False)
    barcode: Mapped[Optional[str]] = mapped_column(CITEXT, nullable=True)
    qr_code: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    
    # Information
    product_name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    product_type: Mapped[str] = mapped_column(
        String(50), nullable=False, server_default="Product", default="Product"
    )
    category: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    sub_category: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    brand: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)

    # Taxes
    hsn_sac_code: Mapped[str] = mapped_column(String(10), nullable=False)
    gst_rate: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)

    # Pricing
    purchase_price: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False, server_default="0.00", default=Decimal("0.00")
    )
    cost_price: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False, server_default="0.00", default=Decimal("0.00")
    )
    selling_price: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False, server_default="0.00", default=Decimal("0.00")
    )
    mrp: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False, server_default="0.00", default=Decimal("0.00")
    )
    discount_percentage: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), nullable=False, server_default="0.00", default=Decimal("0.00")
    )

    # Stock Metrics
    unit_of_measure: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default="PCS", default="PCS"
    )
    opening_stock: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0", default=0)
    current_stock: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0", default=0)
    reserved_stock: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0", default=0)
    damaged_stock: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0", default=0)
    reorder_level: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0", default=0)
    minimum_stock: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0", default=0)
    maximum_stock: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0", default=0)

    # Warehouse locations
    warehouse_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    rack_number: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    shelf_number: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)

    # Vendor & Status
    preferred_vendor_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("vendors.id", onupdate="CASCADE", ondelete="SET NULL"),
        nullable=True,
    )
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default="ACTIVE", default="ACTIVE"
    )

    # Audit Trail
    created_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", onupdate="CASCADE", ondelete="SET NULL"),
        nullable=True,
    )
    updated_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", onupdate="CASCADE", ondelete="SET NULL"),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True),
        nullable=False,
        server_default="NOW()",
    )
    updated_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True),
        nullable=False,
        server_default="NOW()",
    )

    # --- Relationships ---
    company: Mapped["Company"] = relationship(
        "Company", back_populates="products"
    )
    preferred_vendor: Mapped[Optional["Vendor"]] = relationship(
        "Vendor"
    )
    creator: Mapped[Optional["User"]] = relationship(
        "User", foreign_keys=[created_by]
    )
    updater: Mapped[Optional["User"]] = relationship(
        "User", foreign_keys=[updated_by]
    )

    # --- Relationships ---
    po_items: Mapped[List["PoItem"]] = relationship(
        "PoItem", back_populates="product", lazy="selectin"
    )
    stock_entries: Mapped[List["StockLedger"]] = relationship(
        "StockLedger", back_populates="product", lazy="selectin"
    )
    quotation_items: Mapped[List["QuotationItem"]] = relationship(
        "QuotationItem", back_populates="product", lazy="selectin"
    )
    invoice_items: Mapped[List["InvoiceItem"]] = relationship(
        "InvoiceItem", back_populates="product", lazy="selectin"
    )

    def __repr__(self) -> str:
        return (
            f"<Product(id={self.id}, sku={self.sku!r}, "
            f"name={self.product_name!r})>"
        )


class PurchaseOrder(Base):
    """
    Maps to the ``purchase_orders`` table.

    Purchase orders issued to vendors with GST tax breakdown
    (CGST/SGST for intra-state, IGST for inter-state).
    """

    __tablename__ = "purchase_orders"
    __table_args__ = (
        UniqueConstraint("po_number", name="uq_po_number"),
        CheckConstraint("subtotal >= 0", name="chk_po_subtotal"),
        CheckConstraint("cgst >= 0", name="chk_po_cgst"),
        CheckConstraint("sgst >= 0", name="chk_po_sgst"),
        CheckConstraint("igst >= 0", name="chk_po_igst"),
        CheckConstraint("total_amount >= 0", name="chk_po_total_amount"),
        Index("idx_po_vendor_id", "vendor_id"),
        Index("idx_po_po_date", "po_date"),
        Index("idx_po_status", "status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    vendor_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("vendors.id", onupdate="CASCADE", ondelete="RESTRICT"),
        nullable=False,
    )
    po_number: Mapped[str] = mapped_column(String(50), nullable=False)
    po_date: Mapped[date] = mapped_column(
        Date, nullable=False, server_default=text("CURRENT_DATE")
    )
    status: Mapped[PoStatus] = mapped_column(
        Enum(PoStatus, name="po_status", create_type=False),
        nullable=False,
        server_default="DRAFT",
    )
    subtotal: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, server_default="0.00"
    )
    cgst: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, server_default="0.00"
    )
    sgst: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, server_default="0.00"
    )
    igst: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, server_default="0.00"
    )
    total_amount: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, server_default="0.00"
    )
    created_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True),
        nullable=False,
        server_default="NOW()",
    )

    # --- Relationships ---
    vendor: Mapped["Vendor"] = relationship(
        "Vendor", back_populates="purchase_orders"
    )
    items: Mapped[List["PoItem"]] = relationship(
        "PoItem",
        back_populates="purchase_order",
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    def __repr__(self) -> str:
        return (
            f"<PurchaseOrder(id={self.id}, po_number={self.po_number!r}, "
            f"status={self.status})>"
        )


class PoItem(Base):
    """
    Maps to the ``po_items`` table.

    Line items within a purchase order, each referencing a product.
    The ``gst_rate_snapshot`` preserves the GST rate at the time of the PO.
    """

    __tablename__ = "po_items"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="chk_poi_quantity"),
        CheckConstraint("unit_price >= 0", name="chk_poi_unit_price"),
        CheckConstraint(
            "gst_rate_snapshot >= 0 AND gst_rate_snapshot <= 100",
            name="chk_poi_gst_snapshot",
        ),
        CheckConstraint("tax_amount >= 0", name="chk_poi_tax_amount"),
        CheckConstraint("line_total >= 0", name="chk_poi_line_total"),
        Index("idx_poi_po_product", "purchase_order_id", "product_id"),
        Index("idx_poi_purchase_order", "purchase_order_id"),
        Index("idx_poi_product", "product_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    purchase_order_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey(
            "purchase_orders.id", onupdate="CASCADE", ondelete="CASCADE"
        ),
        nullable=False,
    )
    product_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("products.id", onupdate="CASCADE", ondelete="RESTRICT"),
        nullable=False,
    )
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    unit_price: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False
    )
    gst_rate_snapshot: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), nullable=False
    )
    tax_amount: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False, server_default="0.00"
    )
    line_total: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, server_default="0.00"
    )

    # --- Relationships ---
    purchase_order: Mapped["PurchaseOrder"] = relationship(
        "PurchaseOrder", back_populates="items"
    )
    product: Mapped["Product"] = relationship(
        "Product", back_populates="po_items"
    )

    def __repr__(self) -> str:
        return (
            f"<PoItem(id={self.id}, product_id={self.product_id}, "
            f"qty={self.quantity})>"
        )


class StockLedger(Base):
    """
    Maps to the ``stock_ledger`` table.

    Immutable ledger of all stock movements (purchases, sales, adjustments).
    Positive ``quantity_change`` = stock in; negative = stock out.
    """

    __tablename__ = "stock_ledger"
    __table_args__ = (
        CheckConstraint(
            "quantity_change <> 0", name="chk_sl_quantity_nonzero"
        ),
        Index("idx_sl_product_id", "product_id"),
        Index("idx_sl_reference", "reference_type", "reference_id"),
        Index("idx_sl_created_at", "created_at"),
        Index("idx_sl_transaction_type", "transaction_type"),
        Index("idx_sl_product_time", "product_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    product_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("products.id", onupdate="CASCADE", ondelete="RESTRICT"),
        nullable=False,
    )
    transaction_type: Mapped[StockTransactionType] = mapped_column(
        Enum(
            StockTransactionType,
            name="stock_transaction_type",
            create_type=False,
        ),
        nullable=False,
    )
    reference_type: Mapped[StockReferenceType] = mapped_column(
        Enum(
            StockReferenceType,
            name="stock_reference_type",
            create_type=False,
        ),
        nullable=False,
    )
    reference_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), nullable=True
    )
    quantity_change: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True),
        nullable=False,
        server_default="NOW()",
    )

    # --- Relationships ---
    product: Mapped["Product"] = relationship(
        "Product", back_populates="stock_entries"
    )

    def __repr__(self) -> str:
        return (
            f"<StockLedger(id={self.id}, product_id={self.product_id}, "
            f"type={self.transaction_type}, qty={self.quantity_change})>"
        )
