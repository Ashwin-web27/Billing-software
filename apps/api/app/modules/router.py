"""
API v1 aggregated router — imports from all feature modules.
"""

from fastapi import APIRouter

router = APIRouter()

from app.modules.auth.router import router as auth_router
from app.modules.company.router import router as company_router
from app.modules.setup.router import router as setup_router
from app.modules.users.router import router as users_router
from app.modules.vendors.router import router as vendors_router
from app.modules.expenses.router import router as expenses_router
from app.modules.products.router import router as products_router, inventory_router
from app.modules.purchase_orders.router import router as purchase_orders_router
from app.modules.inventory.router import router as stock_ledger_router
from app.modules.customers.router import router as customers_router
from app.modules.quotations.router import router as quotations_router
from app.modules.invoices.router import router as invoices_router
from app.modules.payments.router import router as payments_router
from app.modules.eway_bill.router import router as eway_bills_router
from app.modules.dashboard.router import router as dashboard_router
from app.modules.reports.router import router as reports_router
from app.modules.audit.router import router as audit_router
from app.modules.uploads.router import router as uploads_router
from app.modules.gst.router import router as taxes_router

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
