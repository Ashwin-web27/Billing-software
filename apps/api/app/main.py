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

app = FastAPI(
    title="Billing Software API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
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


@app.get("/")
def root():
    return {"message": "Billing Software API is running."}


@app.get("/health")
def health():
    return {"status": "healthy"}
