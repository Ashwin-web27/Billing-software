import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.modules.auth.router import company_router, router as auth_router
from app.modules.company.router import router as company_profile_router
from app.modules.tax_rates.router import router as tax_rates_router
from app.modules.customers.router import router as customers_router
from app.modules.vendors.router import router as vendors_router
from app.modules.products.router import router as products_router
from app.modules.dashboard.router import router as dashboard_router
from app.modules.users.router import router as users_router
from app.modules.inventory.router import router as inventory_router
from app.modules.purchase_orders.router import router as purchase_orders_router
from app.modules.production.router import router as production_router
from app.modules.quotations.router import router as quotations_router
from app.modules.invoices.router import router as invoices_router
from app.modules.notifications.router import router as notifications_router
from app.modules.payments.router import router as payments_router
from app.modules.invoice_returns.router import router as invoice_returns_router
from app.modules.credit_notes.router import router as credit_notes_router
from app.modules.debit_notes.router import router as debit_notes_router
from app.modules.khata.router import router as khata_router
from app.modules.reports.router import router as reports_router
from app.modules.gst.router import router as gst_router
from app.modules.barcode.router import router as barcode_router
from app.modules.eway_bill.router import router as eway_bill_router
from app.modules.vendor_ledger.router import router as vendor_ledger_router

app = FastAPI(
    title="Billing Software API",
    version="1.0.0",
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(company_router)
app.include_router(company_profile_router)
app.include_router(tax_rates_router)
app.include_router(customers_router)
app.include_router(vendors_router)
app.include_router(products_router)
app.include_router(dashboard_router)
app.include_router(users_router)
app.include_router(inventory_router)
app.include_router(purchase_orders_router)
app.include_router(production_router)
app.include_router(quotations_router)
app.include_router(invoices_router)
app.include_router(notifications_router)
app.include_router(payments_router)
app.include_router(invoice_returns_router)
app.include_router(credit_notes_router)
app.include_router(debit_notes_router)
app.include_router(khata_router)
app.include_router(reports_router)
app.include_router(gst_router)
app.include_router(barcode_router)
app.include_router(eway_bill_router)
app.include_router(vendor_ledger_router)


@app.get("/")
def root():
    return {"message": "Billing Software API is running."}


@app.get("/health")
def health():
    return {"status": "healthy"}
