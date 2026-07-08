"""
Company module SQLAlchemy models.

Maps to existing PostgreSQL tables:
- ``company``
- ``users``
- ``vendors``
- ``expenses``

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
    Numeric,
    String,
    Text,
    UniqueConstraint,
    text,
    Boolean,
    Integer,
)
from sqlalchemy.dialects.postgresql import CITEXT, TIMESTAMP, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import (
    Base,
    ExpenseCategory,
    ExpenseStatus,
    UserRole,
    UserStatus,
)

if TYPE_CHECKING:
    from app.models.inventory import PurchaseOrder, Product
    from app.models.invoicing import (
        Customer,
        EWayBill,
        Invoice,
        Quotation,
        TaxRate,
        WhatsAppNotification,
    )


class Company(Base):
    """
    Maps to the ``company`` table.

    Central entity representing a registered Indian business with
    GST and PAN identifiers.
    """

    __tablename__ = "company"
    __table_args__ = (
        UniqueConstraint("gstin", name="uq_company_gstin"),
        UniqueConstraint("pan", name="uq_company_pan"),
        UniqueConstraint("email", name="uq_company_email"),
        CheckConstraint("LENGTH(gstin) = 15", name="chk_company_gstin"),
        CheckConstraint("LENGTH(pan) = 10", name="chk_company_pan"),
        CheckConstraint(r"pincode ~ '^\d{6}$'", name="chk_company_pincode"),
        Index("idx_company_state", "state"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    company_name: Mapped[str] = mapped_column(String(255), nullable=False)
    gstin: Mapped[str] = mapped_column(String(15), nullable=False)
    pan: Mapped[str] = mapped_column(String(10), nullable=False)
    address: Mapped[str] = mapped_column(Text, nullable=False)
    city: Mapped[str] = mapped_column(String(100), nullable=False)
    state: Mapped[str] = mapped_column(String(100), nullable=False)
    pincode: Mapped[str] = mapped_column(String(6), nullable=False)
    phone: Mapped[str] = mapped_column(String(15), nullable=False)
    email: Mapped[str] = mapped_column(CITEXT, nullable=False)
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
    subscription_plan: Mapped[str] = mapped_column(String(50), nullable=False, server_default="FREE")
    subscription_status: Mapped[str] = mapped_column(String(30), nullable=False, server_default="ACTIVE")
    trial_ends_at: Mapped[Optional[datetime]] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
    logo_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    website: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # --- Relationships ---
    users: Mapped[List["User"]] = relationship(
        "User", back_populates="company", lazy="selectin"
    )
    vendors: Mapped[List["Vendor"]] = relationship(
        "Vendor", back_populates="company", lazy="selectin"
    )
    products: Mapped[List["Product"]] = relationship(
        "Product", back_populates="company", lazy="selectin"
    )
    expenses: Mapped[List["Expense"]] = relationship(
        "Expense", back_populates="company", lazy="selectin"
    )
    tax_rates: Mapped[List["TaxRate"]] = relationship(
        "TaxRate", back_populates="company", lazy="selectin"
    )
    customers: Mapped[List["Customer"]] = relationship(
        "Customer", back_populates="company", lazy="selectin"
    )
    quotations: Mapped[List["Quotation"]] = relationship(
        "Quotation", back_populates="company", lazy="selectin"
    )
    invoices: Mapped[List["Invoice"]] = relationship(
        "Invoice", back_populates="company", lazy="selectin"
    )
    whatsapp_notifications: Mapped[List["WhatsAppNotification"]] = relationship(
        "WhatsAppNotification", back_populates="company", lazy="selectin"
    )

    def __repr__(self) -> str:
        return f"<Company(id={self.id}, name={self.company_name!r})>"


class User(Base):
    """
    Maps to the ``users`` table.

    Users belong to a company and are assigned a role (ADMIN, MANAGER,
    ACCOUNTANT, STAFF) that governs API access control.
    """

    __tablename__ = "users"
    __table_args__ = (
        UniqueConstraint("email", name="uq_users_email"),
        CheckConstraint(
            r"email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'",
            name="chk_users_email",
        ),
        Index("idx_users_company_id", "company_id"),
        Index("idx_users_role", "role"),
        Index("idx_users_status", "status"),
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
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    email: Mapped[str] = mapped_column(CITEXT, nullable=False)
    phone: Mapped[Optional[str]] = mapped_column(String(15), nullable=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(
        Enum(UserRole, name="user_role", create_type=False),
        nullable=False,
        server_default="STAFF",
    )
    status: Mapped[UserStatus] = mapped_column(
        Enum(UserStatus, name="user_status", create_type=False),
        nullable=False,
        server_default="ACTIVE",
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
    email_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    phone_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    last_login_at: Mapped[Optional[datetime]] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
    failed_login_attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    account_locked_until: Mapped[Optional[datetime]] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
    password_changed_at: Mapped[Optional[datetime]] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
    password_reset_token: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    password_reset_expires_at: Mapped[Optional[datetime]] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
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

    # --- Relationships ---
    company: Mapped["Company"] = relationship(
        "Company", back_populates="users"
    )

    def __repr__(self) -> str:
        return f"<User(id={self.id}, email={self.email!r}, role={self.role})>"


class Vendor(Base):
    """
    Maps to the ``vendors`` table.

    Suppliers/vendors associated with a company, used in purchase orders
    and expense tracking.
    """

    __tablename__ = "vendors"
    __table_args__ = (
        CheckConstraint(
            "gstin IS NULL OR LENGTH(gstin) = 15",
            name="chk_vendors_gstin",
        ),
        CheckConstraint(
            "pan IS NULL OR LENGTH(pan) = 10",
            name="chk_vendors_pan",
        ),
        CheckConstraint(
            r"pincode ~ '^\d{6}$'",
            name="chk_vendors_pincode",
        ),
        CheckConstraint(
            "credit_days >= 0",
            name="chk_vendors_credit_days",
        ),
        CheckConstraint(
            "vendor_type IN ('Manufacturer', 'Distributor', 'Wholesaler', 'Retailer', 'Service Provider', 'Individual')",
            name="chk_vendors_vendor_type",
        ),
        CheckConstraint(
            "status IN ('ACTIVE', 'INACTIVE')",
            name="chk_vendors_status",
        ),
        # Scoped uniqueness constraints (unique within a company)
        UniqueConstraint("company_id", "vendor_code", name="uq_vendors_company_code"),
        UniqueConstraint("company_id", "gstin", name="uq_vendors_company_gstin"),
        UniqueConstraint("company_id", "phone", name="uq_vendors_company_phone"),
        UniqueConstraint("company_id", "email", name="uq_vendors_company_email"),

        # Indexes for searching, filtering, and company isolation
        Index("idx_vendors_company_id", "company_id"),
        Index("idx_vendors_vendor_code", "vendor_code"),
        Index("idx_vendors_vendor_name", "vendor_name"),
        Index("idx_vendors_gstin", "gstin"),
        Index("idx_vendors_email", "email"),
        Index("idx_vendors_phone", "phone"),
        Index("idx_vendors_status", "status"),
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
    vendor_code: Mapped[str] = mapped_column(
        String(100), nullable=False, default=lambda: f"TEMP-{uuid.uuid4().hex[:8]}"
    )
    vendor_name: Mapped[str] = mapped_column(String(255), nullable=False)
    business_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    contact_person: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    # Contact Details
    phone: Mapped[Optional[str]] = mapped_column(String(15), nullable=True)
    alternate_phone: Mapped[Optional[str]] = mapped_column(String(15), nullable=True)
    email: Mapped[Optional[str]] = mapped_column(CITEXT, nullable=True)
    website: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    # Tax Details
    gstin: Mapped[Optional[str]] = mapped_column(String(15), nullable=True)
    pan: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    vendor_type: Mapped[str] = mapped_column(
        String(50), nullable=False, server_default="Distributor", default="Distributor"
    )
    gst_treatment: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    msme_registered: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    reverse_charge: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )

    # Address
    address_line1: Mapped[str] = mapped_column(
        String(255), nullable=False, default="Unknown Address"
    )
    address_line2: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    city: Mapped[str] = mapped_column(String(100), nullable=False, default="Unknown")
    district: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    state: Mapped[str] = mapped_column(String(100), nullable=False, default="Maharashtra")
    pincode: Mapped[str] = mapped_column(String(6), nullable=False, default="400001")
    country: Mapped[str] = mapped_column(
        String(100), nullable=False, server_default="India", default="India"
    )

    # Bank Details
    account_holder_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    bank_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    account_number: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    ifsc_code: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    branch_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    upi_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)

    # Financial Details
    opening_balance: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, default=Decimal("0.00"), server_default="0.00"
    )
    outstanding_balance: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, default=Decimal("0.00"), server_default="0.00"
    )
    credit_days: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    payment_terms: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)

    # Business Details
    preferred_vendor: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    supply_category: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    internal_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Status
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="ACTIVE", server_default="ACTIVE"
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
        "Company", back_populates="vendors"
    )
    purchase_orders: Mapped[List["PurchaseOrder"]] = relationship(
        "PurchaseOrder", back_populates="vendor", lazy="selectin"
    )
    expenses: Mapped[List["Expense"]] = relationship(
        "Expense", back_populates="vendor", lazy="selectin"
    )

    def __repr__(self) -> str:
        return f"<Vendor(id={self.id}, name={self.vendor_name!r})>"


class Expense(Base):
    """
    Maps to the ``expenses`` table.

    Tracks company expenditures with GST amounts and approval workflows.
    """

    __tablename__ = "expenses"
    __table_args__ = (
        CheckConstraint("amount >= 0", name="chk_expenses_amount"),
        CheckConstraint("gst_amount >= 0", name="chk_expenses_gst_amount"),
        Index("idx_expenses_company_id", "company_id"),
        Index("idx_expenses_vendor_id", "vendor_id"),
        Index("idx_expenses_category", "category"),
        Index("idx_expenses_status", "status"),
        Index("idx_expenses_expense_date", "expense_date"),
        Index("idx_expenses_company_date", "company_id", "expense_date"),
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
    vendor_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("vendors.id", onupdate="CASCADE", ondelete="SET NULL"),
        nullable=True,
    )
    category: Mapped[ExpenseCategory] = mapped_column(
        Enum(ExpenseCategory, name="expense_category", create_type=False),
        nullable=False,
    )
    description: Mapped[str] = mapped_column(Text, nullable=False)
    amount: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False
    )
    gst_amount: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, server_default="0.00"
    )
    expense_date: Mapped[date] = mapped_column(
        Date, nullable=False, server_default=text("CURRENT_DATE")
    )
    status: Mapped[ExpenseStatus] = mapped_column(
        Enum(ExpenseStatus, name="expense_status", create_type=False),
        nullable=False,
        server_default="DRAFT",
    )
    reference_number: Mapped[Optional[str]] = mapped_column(
        String(100), nullable=True
    )
    receipt_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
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
        "Company", back_populates="expenses"
    )
    vendor: Mapped[Optional["Vendor"]] = relationship(
        "Vendor", back_populates="expenses"
    )

    def __repr__(self) -> str:
        return (
            f"<Expense(id={self.id}, category={self.category}, "
            f"amount={self.amount})>"
        )
