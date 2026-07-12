"""
SQLAlchemy declarative base and shared model utilities.

All ORM models inherit from ``Base`` defined here. The ``Base`` metadata
is also used by Alembic for autogenerate support.

PostgreSQL enum types used across the schema are registered here so they are
available to all model modules.
"""

import enum

from sqlalchemy.orm import DeclarativeBase, MappedAsDataclass


# ==========================================================================
# PostgreSQL Enum Types (matching the existing schema exactly)
# ==========================================================================

# --- Company Module ---

class UserRole(str, enum.Enum):
    """Maps to PostgreSQL ``user_role`` enum."""

    ADMIN = "ADMIN"
    MANAGER = "MANAGER"
    ACCOUNTANT = "ACCOUNTANT"
    STAFF = "STAFF"


class UserStatus(str, enum.Enum):
    """Maps to PostgreSQL ``user_status`` enum."""

    ACTIVE = "ACTIVE"
    INACTIVE = "INACTIVE"


class ExpenseStatus(str, enum.Enum):
    """Maps to PostgreSQL ``expense_status`` enum."""

    DRAFT = "DRAFT"
    SUBMITTED = "SUBMITTED"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    PAID = "PAID"


class ExpenseCategory(str, enum.Enum):
    """Maps to PostgreSQL ``expense_category`` enum."""

    RENT = "RENT"
    UTILITIES = "UTILITIES"
    SALARIES = "SALARIES"
    OFFICE_SUPPLIES = "OFFICE_SUPPLIES"
    TRAVEL = "TRAVEL"
    MAINTENANCE = "MAINTENANCE"
    PROFESSIONAL_FEES = "PROFESSIONAL_FEES"
    MARKETING = "MARKETING"
    INSURANCE = "INSURANCE"
    MISCELLANEOUS = "MISCELLANEOUS"


# --- Inventory Module ---

class PoStatus(str, enum.Enum):
    """Maps to PostgreSQL ``po_status`` enum."""

    DRAFT = "DRAFT"
    SENT = "SENT"
    PARTIALLY_RECEIVED = "PARTIALLY_RECEIVED"
    RECEIVED = "RECEIVED"
    CANCELLED = "CANCELLED"


class StockTransactionType(str, enum.Enum):
    """Maps to PostgreSQL ``stock_transaction_type`` enum."""

    PURCHASE = "PURCHASE"
    SALE = "SALE"
    RETURN = "RETURN"
    DAMAGE = "DAMAGE"
    ADJUSTMENT = "ADJUSTMENT"
    OPENING_STOCK = "OPENING_STOCK"


class StockReferenceType(str, enum.Enum):
    """Maps to PostgreSQL ``stock_reference_type`` enum."""

    PURCHASE_ORDER = "PURCHASE_ORDER"
    INVOICE = "INVOICE"
    STOCK_ADJUSTMENT = "STOCK_ADJUSTMENT"
    SALES_RETURN = "SALES_RETURN"
    PURCHASE_RETURN = "PURCHASE_RETURN"


# --- Invoicing Module ---

class QuotationStatus(str, enum.Enum):
    """Maps to PostgreSQL ``quotation_status`` enum."""

    DRAFT = "DRAFT"
    SENT = "SENT"
    ACCEPTED = "ACCEPTED"
    CONVERTED = "CONVERTED"
    EXPIRED = "EXPIRED"


class InvoiceStatus(str, enum.Enum):
    """Maps to PostgreSQL ``invoice_status`` enum."""

    DRAFT = "DRAFT"
    FINALIZED = "FINALIZED"
    PAID = "PAID"
    PARTIALLY_PAID = "PARTIALLY_PAID"
    OVERDUE = "OVERDUE"


class PaymentMethod(str, enum.Enum):
    """Maps to PostgreSQL ``payment_method`` enum."""

    CASH = "CASH"
    BANK_TRANSFER = "BANK_TRANSFER"
    UPI = "UPI"
    CHEQUE = "CHEQUE"
    OTHER = "OTHER"


class EwayBillStatus(str, enum.Enum):
    """Maps to PostgreSQL ``eway_bill_status`` enum."""

    PENDING = "PENDING"
    GENERATED = "GENERATED"
    CANCELLED = "CANCELLED"
    EXPIRED = "EXPIRED"


class WhatsappMessageStatus(str, enum.Enum):
    """Maps to PostgreSQL ``whatsapp_message_status`` enum."""

    QUEUED = "QUEUED"
    SENT = "SENT"
    DELIVERED = "DELIVERED"
    READ = "READ"
    FAILED = "FAILED"


# ==========================================================================
# Declarative Base
# ==========================================================================

class Base(DeclarativeBase):
    """
    Declarative base for all SQLAlchemy ORM models.

    All models should inherit from this class. The shared ``metadata`` object
    is used by Alembic for migration autogeneration.
    """

    pass
