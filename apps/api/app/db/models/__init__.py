"""
Central model registry.

Importing this module ensures all SQLAlchemy models are registered with the
declarative ``Base.metadata``. This is required for:
- Alembic autogenerate to detect all tables.
- Relationship resolution across modules.

Usage::

    from app.db.models import Company, User, Product, Invoice  # etc.
"""

# --- Company Module ---
from app.db.models.company import Company, Expense, User, Vendor  # noqa: F401
from app.db.models.tax_configuration import TaxConfiguration  # noqa: F401

# --- Inventory Module ---
from app.db.models.inventory import (  # noqa: F401
    PoItem,
    Product,
    PurchaseOrder,
    StockLedger,
)

# --- Invoicing Module ---
from app.db.models.invoicing import (  # noqa: F401
    Customer,
    EWayBill,
    Invoice,
    InvoiceItem,
    Payment,
    Quotation,
    QuotationItem,
    TaxRate,
    WhatsAppNotification,
)

# --- Audit Logging Module ---
from app.db.models.audit_log import AuditLog  # noqa: F401

# --- Enterprise Auth Module ---
from app.db.models.enterprise_auth import (  # noqa: F401
    RefreshToken,
    EmailVerification,
    PasswordResetRequest,
    UserActivityLog,
)

__all__ = [
    # Company
    "Company",
    "User",
    "Vendor",
    "Expense",
    "TaxConfiguration",
    # Inventory
    "Product",
    "PurchaseOrder",
    "PoItem",
    "StockLedger",
    # Invoicing
    "TaxRate",
    "Customer",
    "Quotation",
    "QuotationItem",
    "Invoice",
    "InvoiceItem",
    "Payment",
    "EWayBill",
    "WhatsAppNotification",
    # Audit
    "AuditLog",
    # Enterprise Auth
    "RefreshToken",
    "EmailVerification",
    "PasswordResetRequest",
    "UserActivityLog",
]

