"""
API v1 aggregated router.

Includes routers for auth, company, users, vendors, expenses,
products, inventory, purchase-orders, and stock-ledger.
"""

from fastapi import APIRouter

router = APIRouter()

from app.api.v1.auth import router as auth_router
from app.api.v1.company import router as company_router
from app.api.v1.setup import router as setup_router
from app.api.v1.users import router as users_router
from app.api.v1.vendors import router as vendors_router
from app.api.v1.expenses import router as expenses_router
from app.api.v1.products import router as products_router, inventory_router
from app.api.v1.purchase_orders import router as purchase_orders_router
from app.api.v1.stock_ledger import router as stock_ledger_router
from app.api.v1.customers import router as customers_router
from app.api.v1.quotations import router as quotations_router
from app.api.v1.invoices import router as invoices_router
from app.api.v1.payments import router as payments_router
from app.api.v1.eway_bills import router as eway_bills_router
from app.api.v1.dashboard import router as dashboard_router
from app.api.v1.reports import router as reports_router
from app.api.v1.audit import router as audit_router
from app.api.v1.uploads import router as uploads_router
from app.api.v1.taxes import router as taxes_router

router.include_router(auth_router, prefix="/auth", tags=["Authentication"])
router.include_router(setup_router, prefix="/setup", tags=["Setup"])
router.include_router(company_router, prefix="/company", tags=["Company"])
router.include_router(users_router, prefix="/users", tags=["Users"])
router.include_router(vendors_router, prefix="/vendors", tags=["Vendors"])
router.include_router(expenses_router, prefix="/expenses", tags=["Expenses"])
router.include_router(products_router, prefix="/products", tags=["Products"])
router.include_router(inventory_router, prefix="/inventory", tags=["Inventory"])
router.include_router(purchase_orders_router, prefix="/purchase-orders", tags=["Purchase Orders"])
router.include_router(stock_ledger_router, prefix="/stock-ledger", tags=["Stock Ledger"])
router.include_router(customers_router, prefix="/customers", tags=["Customers"])
router.include_router(quotations_router, prefix="/quotations", tags=["Quotations"])
router.include_router(invoices_router, prefix="/invoices", tags=["Invoices"])
router.include_router(payments_router, prefix="/payments", tags=["Payments"])
router.include_router(eway_bills_router, prefix="/eway-bills", tags=["E-Way Bills"])
router.include_router(dashboard_router, prefix="/dashboard", tags=["Dashboard"])
router.include_router(reports_router, prefix="/reports", tags=["Reports & Analytics"])
router.include_router(audit_router, prefix="/audit-logs", tags=["Audit Logs"])
router.include_router(uploads_router, prefix="/uploads", tags=["File Uploads"])
router.include_router(taxes_router, prefix="/taxes", tags=["Tax Configuration"])


