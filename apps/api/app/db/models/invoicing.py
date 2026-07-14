"""
Invoicing module SQLAlchemy models.

Maps to existing PostgreSQL tables:
- ``tax_rates``
- ``customers``
- ``quotations``
- ``quotation_items``
- ``invoices``
- ``invoice_items``
- ``payments``
- ``e_way_bills``
- ``whatsapp_notifications``

All column names, types, constraints, and defaults match the existing DDL.
"""

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import TYPE_CHECKING, List, Optional

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    Enum,
    ForeignKey,
    Index,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    text,
    Integer,
)
from sqlalchemy.dialects.postgresql import CITEXT, JSONB, TIMESTAMP, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import (
    Base,
    EwayBillStatus,
    InvoiceStatus,
    PaymentMethod,
    QuotationStatus,
    WhatsappMessageStatus,
)

if TYPE_CHECKING:
    from app.db.models.company import Company, User
    from app.db.models.inventory import Product


class TaxRate(Base):
    """
    Maps to the ``tax_rates`` table.

    Company-specific tax rate definitions with HSN/SAC code association.
    """

    __tablename__ = "tax_rates"
    __table_args__ = (
        CheckConstraint(
            "rate_percentage >= 0 AND rate_percentage <= 100",
            name="chk_tax_rate_percentage",
        ),
        Index("idx_tax_rates_company_id", "company_id"),
        Index("idx_tax_rates_active", "is_active"),
        Index("idx_tax_rates_hsn", "hsn_sac_code"),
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
    rate_name: Mapped[str] = mapped_column(String(100), nullable=False)
    rate_percentage: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), nullable=False
    )
    hsn_sac_code: Mapped[Optional[str]] = mapped_column(
        String(10), nullable=True
    )
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default="true"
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
        "Company", back_populates="tax_rates"
    )

    def __repr__(self) -> str:
        return (
            f"<TaxRate(id={self.id}, name={self.rate_name!r}, "
            f"rate={self.rate_percentage}%)>"
        )


class Customer(Base):
    """
    Maps to the ``customers`` table.
    Enforces GSTIN, PAN, Pincode, and other validations, along with
    uniqueness of customer_code, gstin, phone, and email within the company.
    """

    __tablename__ = "customers"
    __table_args__ = (
        CheckConstraint(
            "gstin IS NULL OR LENGTH(gstin) = 15",
            name="chk_customers_gstin",
        ),
        CheckConstraint(
            "pan IS NULL OR LENGTH(pan) = 10",
            name="chk_customers_pan",
        ),
        CheckConstraint(
            r"billing_pincode ~ '^\d{6}$'",
            name="chk_customers_billing_pincode",
        ),
        CheckConstraint(
            r"shipping_pincode IS NULL OR shipping_pincode ~ '^\d{6}$'",
            name="chk_customers_shipping_pincode",
        ),
        CheckConstraint(
            "credit_limit >= 0",
            name="chk_customers_credit_limit",
        ),
        CheckConstraint(
            "credit_days >= 0",
            name="chk_customers_credit_days",
        ),
        CheckConstraint(
            "customer_type IN ('Business', 'Individual')",
            name="chk_customers_customer_type",
        ),
        CheckConstraint(
            "customer_category IN ('B2B', 'B2C', 'Export', 'SEZ')",
            name="chk_customers_customer_category",
        ),
        CheckConstraint(
            "status IN ('ACTIVE', 'INACTIVE')",
            name="chk_customers_status",
        ),
        # Scoped uniqueness constraints (unique within a company)
        UniqueConstraint("company_id", "customer_code", name="uq_customers_company_code"),
        UniqueConstraint("company_id", "gstin", name="uq_customers_company_gstin"),
        UniqueConstraint("company_id", "phone", name="uq_customers_company_phone"),
        UniqueConstraint("company_id", "email", name="uq_customers_company_email"),
        
        # Indexes for searching, filtering, and company isolation
        Index("idx_customers_company_id", "company_id"),
        Index("idx_customers_customer_code", "customer_code"),
        Index("idx_customers_customer_name", "customer_name"),
        Index("idx_customers_gstin", "gstin"),
        Index("idx_customers_billing_state", "billing_state"),
        Index("idx_customers_email", "email"),
        Index("idx_customers_phone", "phone"),
        Index("idx_customers_status", "status"),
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
    customer_code: Mapped[str] = mapped_column(String(100), nullable=False, default=lambda: f"TEMP-{uuid.uuid4().hex[:8]}")
    customer_name: Mapped[str] = mapped_column(String(255), nullable=False)
    business_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    contact_person: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    
    # Contact Information
    phone: Mapped[Optional[str]] = mapped_column(String(15), nullable=True)
    alternate_phone: Mapped[Optional[str]] = mapped_column(String(15), nullable=True)
    email: Mapped[Optional[str]] = mapped_column(CITEXT, nullable=True)
    website: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    
    # Tax Information
    gstin: Mapped[Optional[str]] = mapped_column(String(15), nullable=True)
    pan: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    customer_type: Mapped[str] = mapped_column(String(50), nullable=False, server_default="Business", default="Business")
    customer_category: Mapped[str] = mapped_column(String(50), nullable=False, server_default="B2B", default="B2B")
    gst_treatment: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    reverse_charge: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    
    # Billing Address
    billing_address_line1: Mapped[str] = mapped_column(String(255), nullable=False, default="Unknown Address")
    billing_address_line2: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    billing_city: Mapped[str] = mapped_column(String(100), nullable=False, default="Unknown")
    billing_district: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    billing_state: Mapped[str] = mapped_column(String(100), nullable=False, default="Maharashtra")
    billing_pincode: Mapped[str] = mapped_column(String(6), nullable=False, default="400001")
    billing_country: Mapped[str] = mapped_column(String(100), nullable=False, server_default="India", default="India")
    
    # Shipping Address
    same_as_billing: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default="true")
    shipping_address_line1: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    shipping_address_line2: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    shipping_city: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    shipping_district: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    shipping_state: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    shipping_pincode: Mapped[Optional[str]] = mapped_column(String(6), nullable=True)
    shipping_country: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, server_default="India")
    
    # Financial Information
    credit_limit: Mapped[Optional[Decimal]] = mapped_column(
        Numeric(14, 2), nullable=True, server_default="0.00"
    )
    credit_days: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    opening_balance: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, default=Decimal("0.00"), server_default="0.00"
    )
    outstanding_balance: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, default=Decimal("0.00"), server_default="0.00"
    )
    payment_terms: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    
    # Other Information
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    internal_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Status
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="ACTIVE", server_default="ACTIVE")
    
    # Audit Fields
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
        "Company", back_populates="customers"
    )
    creator: Mapped[Optional["User"]] = relationship(
        "User", foreign_keys=[created_by]
    )
    updater: Mapped[Optional["User"]] = relationship(
        "User", foreign_keys=[updated_by]
    )
    quotations: Mapped[List["Quotation"]] = relationship(
        "Quotation", back_populates="customer", lazy="selectin"
    )
    invoices: Mapped[List["Invoice"]] = relationship(
        "Invoice", back_populates="customer", lazy="selectin"
    )

    def __repr__(self) -> str:
        return (
            f"<Customer(id={self.id}, code={self.customer_code!r}, name={self.customer_name!r}, "
            f"state={self.billing_state!r})>"
        )

    @property
    def billing_address(self) -> str:
        return self.billing_address_line1

    @billing_address.setter
    def billing_address(self, value: str) -> None:
        self.billing_address_line1 = value

    @property
    def state(self) -> str:
        return self.billing_state

    @state.setter
    def state(self, value: str) -> None:
        self.billing_state = value

    @property
    def pincode(self) -> Optional[str]:
        return self.billing_pincode

    @pincode.setter
    def pincode(self, value: Optional[str]) -> None:
        self.billing_pincode = value or ""

    @property
    def city(self) -> Optional[str]:
        return self.billing_city

    @city.setter
    def city(self, value: Optional[str]) -> None:
        self.billing_city = value or ""


class Quotation(Base):
    """
    Maps to the ``quotations`` table.

    Sales quotations issued to customers, convertible to invoices.
    """

    __tablename__ = "quotations"
    __table_args__ = (
        UniqueConstraint("quotation_number", name="uq_quotation_number"),
        CheckConstraint("subtotal >= 0", name="chk_quotations_subtotal"),
        CheckConstraint("discount_amount >= 0", name="chk_quotations_discount_amount"),
        CheckConstraint("tax_amount >= 0", name="chk_quotations_tax_amount"),
        CheckConstraint("cgst >= 0", name="chk_quotations_cgst"),
        CheckConstraint("sgst >= 0", name="chk_quotations_sgst"),
        CheckConstraint("igst >= 0", name="chk_quotations_igst"),
        CheckConstraint("grand_total >= 0", name="chk_quotations_grand_total"),
        Index("idx_quotations_company_id", "company_id"),
        Index("idx_quotations_customer_id", "customer_id"),
        Index("idx_quotations_status", "status"),
        Index("idx_quotations_quotation_date", "quotation_date"),
        Index("idx_quotations_quotation_number", "quotation_number"),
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
    customer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("customers.id", onupdate="CASCADE", ondelete="RESTRICT"),
        nullable=False,
    )
    quotation_number: Mapped[str] = mapped_column(String(50), nullable=False)
    quotation_date: Mapped[date] = mapped_column(
        Date, nullable=False, server_default=text("CURRENT_DATE")
    )
    valid_until: Mapped[Optional[date]] = mapped_column(
        Date, nullable=True
    )
    reference_number: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    sales_person: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    subtotal: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, server_default="0.00"
    )
    discount_type: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    discount_value: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, server_default="0.00"
    )
    discount_amount: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, server_default="0.00"
    )
    tax_amount: Mapped[Decimal] = mapped_column(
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
    round_off: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False, server_default="0.00"
    )
    grand_total: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, server_default="0.00"
    )
    status: Mapped[QuotationStatus] = mapped_column(
        Enum(QuotationStatus, name="quotation_status", create_type=False),
        nullable=False,
        server_default="DRAFT",
    )
    invoice_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("invoices.id", onupdate="CASCADE", ondelete="SET NULL"),
        nullable=True,
    )
    converted_at: Mapped[Optional[datetime]] = mapped_column(
        TIMESTAMP(timezone=True),
        nullable=True,
    )
    converted_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", onupdate="CASCADE", ondelete="SET NULL"),
        nullable=True,
    )
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    terms_conditions: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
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
        "Company", back_populates="quotations"
    )
    customer: Mapped["Customer"] = relationship(
        "Customer", back_populates="quotations"
    )
    items: Mapped[List["QuotationItem"]] = relationship(
        "QuotationItem",
        back_populates="quotation",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    invoices: Mapped[List["Invoice"]] = relationship(
        "Invoice", back_populates="quotation", foreign_keys="[Invoice.quotation_id]", lazy="selectin"
    )
    invoice: Mapped[Optional["Invoice"]] = relationship(
        "Invoice", foreign_keys=[invoice_id], post_update=True
    )
    creator: Mapped[Optional["User"]] = relationship(
        "User", foreign_keys=[created_by]
    )
    updater: Mapped[Optional["User"]] = relationship(
        "User", foreign_keys=[updated_by]
    )
    converter: Mapped[Optional["User"]] = relationship(
        "User", foreign_keys=[converted_by]
    )

    @property
    def invoice_number(self) -> Optional[str]:
        return self.invoice.invoice_number if self.invoice else None

    @property
    def invoice_status(self) -> Optional[str]:
        return self.invoice.status.value if self.invoice else None

    @property
    def converted_by_name(self) -> Optional[str]:
        return self.converter.full_name if self.converter else None

    def __repr__(self) -> str:
        return (
            f"<Quotation(id={self.id}, number={self.quotation_number!r}, "
            f"status={self.status})>"
        )


class QuotationItem(Base):
    """
    Maps to the ``quotation_items`` table.

    Line items within a quotation. Uses ``NUMERIC(12,3)`` for quantity
    to support fractional units.
    """

    __tablename__ = "quotation_items"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="chk_qi_quantity"),
        CheckConstraint("unit_price >= 0", name="chk_qi_unit_price"),
        CheckConstraint("discount_percentage >= 0 AND discount_percentage <= 100", name="chk_qi_discount_percentage"),
        CheckConstraint("discount_amount >= 0", name="chk_qi_discount_amount"),
        CheckConstraint(
            "gst_rate >= 0 AND gst_rate <= 100",
            name="chk_qi_gst_rate",
        ),
        CheckConstraint("tax_amount >= 0", name="chk_qi_tax_amount"),
        CheckConstraint("line_total >= 0", name="chk_qi_line_total"),
        Index("idx_qi_quotation_id", "quotation_id"),
        Index("idx_qi_product_id", "product_id"),
        Index("idx_qi_quotation_product", "quotation_id", "product_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    quotation_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("quotations.id", onupdate="CASCADE", ondelete="CASCADE"),
        nullable=False,
    )
    product_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("products.id", onupdate="CASCADE", ondelete="RESTRICT"),
        nullable=False,
    )
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    quantity: Mapped[Decimal] = mapped_column(
        Numeric(12, 3), nullable=False
    )
    unit: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    unit_price: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False
    )
    discount_percentage: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), nullable=False, server_default="0.00"
    )
    discount_amount: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False, server_default="0.00"
    )
    gst_rate: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), nullable=False, server_default="0.00"
    )
    tax_amount: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False, server_default="0.00"
    )
    line_total: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, server_default="0.00"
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
    quotation: Mapped["Quotation"] = relationship(
        "Quotation", back_populates="items"
    )
    product: Mapped["Product"] = relationship(
        "Product", back_populates="quotation_items"
    )

    def __repr__(self) -> str:
        return (
            f"<QuotationItem(id={self.id}, product_id={self.product_id}, "
            f"qty={self.quantity})>"
        )


class Invoice(Base):
    """
    Maps to the ``invoices`` table.

    GST-compliant invoices with intra/inter-state tax splits,
    payment tracking, and optional link to a source quotation.
    """

    __tablename__ = "invoices"
    __table_args__ = (
        UniqueConstraint("invoice_number", name="uq_invoice_number"),
        CheckConstraint("subtotal >= 0", name="chk_invoices_subtotal"),
        CheckConstraint("cgst >= 0", name="chk_invoices_cgst"),
        CheckConstraint("sgst >= 0", name="chk_invoices_sgst"),
        CheckConstraint("igst >= 0", name="chk_invoices_igst"),
        CheckConstraint("discount >= 0", name="chk_invoices_discount"),
        CheckConstraint("total_amount >= 0", name="chk_invoices_total"),
        CheckConstraint(
            "amount_paid >= 0", name="chk_invoices_amount_paid"
        ),
        CheckConstraint(
            "balance_due >= 0", name="chk_invoices_balance_due"
        ),
        Index("idx_invoices_company_id", "company_id"),
        Index("idx_invoices_customer_id", "customer_id"),
        Index("idx_invoices_quotation_id", "quotation_id"),
        Index("idx_invoices_status", "status"),
        Index("idx_invoices_invoice_date", "invoice_date"),
        Index("idx_invoices_invoice_number", "invoice_number"),
        Index("idx_invoices_due_date", "due_date"),
        Index("idx_invoices_company_date", "company_id", "invoice_date"),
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
    customer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("customers.id", onupdate="CASCADE", ondelete="RESTRICT"),
        nullable=False,
    )
    quotation_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey(
            "quotations.id", onupdate="CASCADE", ondelete="SET NULL"
        ),
        nullable=True,
    )
    invoice_number: Mapped[str] = mapped_column(String(50), nullable=False)
    invoice_date: Mapped[date] = mapped_column(
        Date, nullable=False, server_default=text("CURRENT_DATE")
    )
    due_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    status: Mapped[InvoiceStatus] = mapped_column(
        Enum(InvoiceStatus, name="invoice_status", create_type=False),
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
    discount: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, server_default="0.00"
    )
    total_amount: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, server_default="0.00"
    )
    amount_paid: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, server_default="0.00"
    )
    balance_due: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, server_default="0.00"
    )
    place_of_supply: Mapped[Optional[str]] = mapped_column(
        String(100), nullable=True
    )
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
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
        "Company", back_populates="invoices"
    )
    customer: Mapped["Customer"] = relationship(
        "Customer", back_populates="invoices"
    )
    quotation: Mapped[Optional["Quotation"]] = relationship(
        "Quotation", back_populates="invoices", foreign_keys=[quotation_id], lazy="joined"
    )
    items: Mapped[List["InvoiceItem"]] = relationship(
        "InvoiceItem",
        back_populates="invoice",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    payments: Mapped[List["Payment"]] = relationship(
        "Payment", back_populates="invoice", lazy="selectin"
    )
    e_way_bills: Mapped[List["EWayBill"]] = relationship(
        "EWayBill", back_populates="invoice", lazy="selectin"
    )

    @property
    def quotation_number(self) -> Optional[str]:
        return self.quotation.quotation_number if self.quotation else None

    @property
    def quotation_date(self) -> Optional[date]:
        return self.quotation.quotation_date if self.quotation else None

    @property
    def sales_person(self) -> Optional[str]:
        return self.quotation.sales_person if self.quotation else None

    def __repr__(self) -> str:
        return (
            f"<Invoice(id={self.id}, number={self.invoice_number!r}, "
            f"status={self.status})>"
        )



class InvoiceItem(Base):
    """
    Maps to the ``invoice_items`` table.

    Line items within an invoice. Uses ``NUMERIC(12,3)`` for quantity
    to support fractional units.
    """

    __tablename__ = "invoice_items"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="chk_ii_quantity"),
        CheckConstraint("unit_price >= 0", name="chk_ii_unit_price"),
        CheckConstraint(
            "gst_rate_snapshot >= 0 AND gst_rate_snapshot <= 100",
            name="chk_ii_gst_snapshot",
        ),
        CheckConstraint("tax_amount >= 0", name="chk_ii_tax_amount"),
        CheckConstraint("line_total >= 0", name="chk_ii_line_total"),
        Index("idx_ii_invoice_id", "invoice_id"),
        Index("idx_ii_product_id", "product_id"),
        Index("idx_ii_invoice_product", "invoice_id", "product_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    invoice_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("invoices.id", onupdate="CASCADE", ondelete="CASCADE"),
        nullable=False,
    )
    product_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("products.id", onupdate="CASCADE", ondelete="RESTRICT"),
        nullable=False,
    )
    quantity: Mapped[Decimal] = mapped_column(
        Numeric(12, 3), nullable=False
    )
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
    invoice: Mapped["Invoice"] = relationship(
        "Invoice", back_populates="items"
    )
    product: Mapped["Product"] = relationship(
        "Product", back_populates="invoice_items"
    )

    def __repr__(self) -> str:
        return (
            f"<InvoiceItem(id={self.id}, product_id={self.product_id}, "
            f"qty={self.quantity})>"
        )


class Payment(Base):
    """
    Maps to the ``payments`` table.

    Payment records against invoices. Multiple payments can be made
    against a single invoice (partial payments).
    """

    __tablename__ = "payments"
    __table_args__ = (
        CheckConstraint("amount > 0", name="chk_payments_amount"),
        Index("idx_payments_invoice_id", "invoice_id"),
        Index("idx_payments_payment_date", "payment_date"),
        Index("idx_payments_method", "method"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    invoice_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("invoices.id", onupdate="CASCADE", ondelete="RESTRICT"),
        nullable=False,
    )
    amount: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False
    )
    payment_date: Mapped[date] = mapped_column(
        Date, nullable=False, server_default=text("CURRENT_DATE")
    )
    method: Mapped[PaymentMethod] = mapped_column(
        Enum(PaymentMethod, name="payment_method", create_type=False),
        nullable=False,
    )
    reference_number: Mapped[Optional[str]] = mapped_column(
        String(100), nullable=True
    )
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True),
        nullable=False,
        server_default="NOW()",
    )

    # --- Relationships ---
    invoice: Mapped["Invoice"] = relationship(
        "Invoice", back_populates="payments"
    )

    def __repr__(self) -> str:
        return (
            f"<Payment(id={self.id}, invoice_id={self.invoice_id}, "
            f"amount={self.amount}, method={self.method})>"
        )


class EWayBill(Base):
    """
    Maps to the ``e_way_bills`` table.

    E-Way Bill records required for goods transportation above
    the legal threshold value under Indian GST law.
    """

    __tablename__ = "e_way_bills"
    __table_args__ = (
        CheckConstraint(
            "distance_km IS NULL OR distance_km > 0",
            name="chk_ewb_distance",
        ),
        CheckConstraint(
            r"from_pincode IS NULL OR from_pincode ~ '^\d{6}$'",
            name="chk_ewb_from_pin",
        ),
        CheckConstraint(
            r"to_pincode IS NULL OR to_pincode ~ '^\d{6}$'",
            name="chk_ewb_to_pin",
        ),
        Index("idx_ewb_invoice_id", "invoice_id"),
        Index("idx_ewb_status", "status"),
        Index("idx_ewb_ewb_number", "ewb_number"),
        Index("idx_ewb_generated", "generated_date"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    invoice_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("invoices.id", onupdate="CASCADE", ondelete="RESTRICT"),
        nullable=False,
    )
    ewb_number: Mapped[Optional[str]] = mapped_column(
        String(20), nullable=True
    )
    generated_date: Mapped[Optional[date]] = mapped_column(
        Date, nullable=True
    )
    valid_until: Mapped[Optional[date]] = mapped_column(
        Date, nullable=True
    )
    status: Mapped[EwayBillStatus] = mapped_column(
        Enum(EwayBillStatus, name="eway_bill_status", create_type=False),
        nullable=False,
        server_default="PENDING",
    )
    transporter_id: Mapped[Optional[str]] = mapped_column(
        String(15), nullable=True
    )
    transporter_name: Mapped[Optional[str]] = mapped_column(
        String(255), nullable=True
    )
    vehicle_number: Mapped[Optional[str]] = mapped_column(
        String(20), nullable=True
    )
    distance_km: Mapped[Optional[Decimal]] = mapped_column(
        Numeric(8, 2), nullable=True
    )
    from_state: Mapped[Optional[str]] = mapped_column(
        String(100), nullable=True
    )
    to_state: Mapped[Optional[str]] = mapped_column(
        String(100), nullable=True
    )
    from_pincode: Mapped[Optional[str]] = mapped_column(
        String(6), nullable=True
    )
    to_pincode: Mapped[Optional[str]] = mapped_column(
        String(6), nullable=True
    )
    error_message: Mapped[Optional[str]] = mapped_column(
        Text, nullable=True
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
    invoice: Mapped["Invoice"] = relationship(
        "Invoice", back_populates="e_way_bills"
    )

    def __repr__(self) -> str:
        return (
            f"<EWayBill(id={self.id}, ewb_number={self.ewb_number!r}, "
            f"status={self.status})>"
        )


class WhatsAppNotification(Base):
    """
    Maps to the ``whatsapp_notifications`` table.

    Tracks WhatsApp message delivery for invoices, quotations, and
    other business documents sent to customers/vendors.
    """

    __tablename__ = "whatsapp_notifications"
    __table_args__ = (
        Index("idx_wa_company_id", "company_id"),
        Index("idx_wa_status", "status"),
        Index("idx_wa_reference", "reference_type", "reference_id"),
        Index("idx_wa_recipient", "recipient_phone"),
        Index("idx_wa_created_at", "created_at"),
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
    recipient_phone: Mapped[str] = mapped_column(
        String(15), nullable=False
    )
    template_name: Mapped[str] = mapped_column(
        String(100), nullable=False
    )
    parameters: Mapped[Optional[dict]] = mapped_column(
        JSONB, nullable=True, server_default=text("'{}'"),
    )
    status: Mapped[WhatsappMessageStatus] = mapped_column(
        Enum(
            WhatsappMessageStatus,
            name="whatsapp_message_status",
            create_type=False,
        ),
        nullable=False,
        server_default="QUEUED",
    )
    reference_type: Mapped[Optional[str]] = mapped_column(
        String(50), nullable=True
    )
    reference_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), nullable=True
    )
    error_message: Mapped[Optional[str]] = mapped_column(
        Text, nullable=True
    )
    sent_at: Mapped[Optional[datetime]] = mapped_column(
        TIMESTAMP(timezone=True), nullable=True
    )
    delivered_at: Mapped[Optional[datetime]] = mapped_column(
        TIMESTAMP(timezone=True), nullable=True
    )
    read_at: Mapped[Optional[datetime]] = mapped_column(
        TIMESTAMP(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True),
        nullable=False,
        server_default="NOW()",
    )

    # --- Relationships ---
    company: Mapped["Company"] = relationship(
        "Company", back_populates="whatsapp_notifications"
    )

    def __repr__(self) -> str:
        return (
            f"<WhatsAppNotification(id={self.id}, "
            f"recipient={self.recipient_phone!r}, status={self.status})>"
        )
