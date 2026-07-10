# ARCHITECTURE.md
> Billing & Inventory Software — Phase 1 + SaaS Foundation
> **Every developer must read this before writing a single line of code.**

---

## Table of Contents
1. [Tech Stack](#1-tech-stack)
2. [Project Structure](#2-project-structure)
3. [Environment Configuration](#3-environment-configuration)
4. [Multi-Tenancy Strategy](#4-multi-tenancy-strategy)
5. [SOLID Principles — Applied to This Project](#5-solid-principles--applied-to-this-project)
6. [Design Patterns](#6-design-patterns)
7. [Code Principles & Non-Negotiables](#7-code-principles--non-negotiables)
8. [Error Handling Standard](#8-error-handling-standard)
9. [Logging Standard](#9-logging-standard)
10. [Database Rules](#10-database-rules)
11. [API Conventions](#11-api-conventions)
12. [Mobile App Guidelines](#12-mobile-app-guidelines)
13. [Testing Strategy](#13-testing-strategy)
14. [Git Branching Strategy](#14-git-branching-strategy)
15. [CI/CD Pipeline](#15-cicd-pipeline)
16. [Third-Party Integration Rules](#16-third-party-integration-rules)
17. [Security Rules](#17-security-rules)

---

## 1. Tech Stack

These decisions are **locked**. Do not introduce alternatives without an architectural decision discussed and approved first.

### Backend
| Layer | Choice | Reason |
|---|---|---|
| Language | Python 3.12 | Team familiarity, rich ecosystem for billing/financial logic |
| Framework | FastAPI | Async, fast, automatic OpenAPI docs, Pydantic validation built-in |
| ORM | SQLAlchemy 2.0 + Alembic | Industry standard Python ORM, Alembic for migrations |
| Validation | Pydantic v2 | Built into FastAPI, type-safe, fast |
| Job queue | Celery + Redis | Mature Python async job queue, retry logic, scheduling |
| PDF generation | WeasyPrint | HTML/CSS to PDF, best for GST invoice templates in Python |
| Barcode | python-barcode + Pillow | Code128/EAN-13 generation, server-side |
| Testing | Pytest + httpx | Standard Python testing, httpx for async API testing |
| Logging | structlog | Structured JSON logging for Python |
| Error tracking | Sentry (Python SDK) | Catches unhandled exceptions in production |

### Frontend (Web)
| Layer | Choice | Reason |
|---|---|---|
| Framework | React 18 | Component model, large ecosystem |
| Language | TypeScript (strict mode) | Type safety, catches bugs at compile time |
| State management | React Query + Zustand | React Query for server state, Zustand for UI state |
| Validation | Zod | TypeScript-first, mirrors Pydantic schemas on the backend |
| Testing | Vitest + React Testing Library | Fast, modern |
| E2E testing | Playwright | Cross-browser, reliable |

### Mobile App (Android + iOS)
| Layer | Choice | Reason |
|---|---|---|
| Framework | React Native (Expo) | Single codebase for Android and iOS, shares logic with web |
| Language | TypeScript | Same language as web frontend — shared types and utilities |
| State management | React Query + Zustand | Same libraries as web — shared hooks where possible |
| Navigation | React Navigation v6 | Standard React Native navigation |
| Barcode scanning | expo-camera + expo-barcode-scanner | Hardware camera barcode scan for invoicing/PO screens |
| Secure storage | expo-secure-store | Keychain (iOS) / Keystore (Android) — never AsyncStorage for tokens |
| Push notifications | Expo Notifications | Low-stock alerts, payment reminders |
| PDF viewer | react-native-pdf | View generated invoice PDFs in-app |
| Testing | Jest + React Native Testing Library | Unit and component tests |

### Infrastructure
| Layer | Choice | Reason |
|---|---|---|
| Database | PostgreSQL 15 | Relational integrity critical for billing data |
| Cache / Queue broker | Redis | Celery broker + API response caching |
| Containerisation | Docker + Docker Compose | Single VPS deployment on Hostinger |
| Reverse proxy | Nginx | SSL termination, static file serving, API routing |
| CI/CD | GitHub Actions | Free, integrates with repo |
| File storage | Hostinger Object Storage (S3-compatible) | Invoice PDFs, receipt attachments, barcode labels |

---

## 2. Project Structure

```
billing-software/
├── apps/
│   ├── api/                            # Python FastAPI backend
│   │   ├── app/
│   │   │   ├── modules/                # Feature modules (one per domain)
│   │   │   │   ├── auth/
│   │   │   │   │   ├── router.py       # FastAPI routes
│   │   │   │   │   ├── service.py      # Business logic
│   │   │   │   │   ├── repository.py   # DB queries only
│   │   │   │   │   └── schemas.py      # Pydantic request/response models
│   │   │   │   ├── invoices/
│   │   │   │   │   ├── router.py
│   │   │   │   │   ├── service.py
│   │   │   │   │   ├── repository.py
│   │   │   │   │   └── schemas.py
│   │   │   │   ├── purchase_orders/
│   │   │   │   ├── inventory/
│   │   │   │   ├── products/
│   │   │   │   ├── customers/
│   │   │   │   ├── vendors/
│   │   │   │   ├── expenses/
│   │   │   │   ├── quotations/
│   │   │   │   ├── gst/
│   │   │   │   ├── eway_bill/
│   │   │   │   ├── whatsapp/
│   │   │   │   └── reports/
│   │   │   ├── shared/                 # Shared across modules
│   │   │   │   ├── middleware/
│   │   │   │   │   ├── authenticate.py # JWT validation dependency
│   │   │   │   │   ├── authorize.py    # RBAC role check dependency
│   │   │   │   │   └── rate_limiter.py
│   │   │   │   ├── adapters/           # Third-party wrappers
│   │   │   │   │   ├── gsp_adapter.py      # E-way bill GSP
│   │   │   │   │   └── whatsapp_adapter.py # Meta Cloud API
│   │   │   │   ├── utils/
│   │   │   │   │   ├── gst_calculator.py   # ONE place for GST logic
│   │   │   │   │   ├── pdf_generator.py
│   │   │   │   │   └── barcode_generator.py
│   │   │   │   ├── errors/
│   │   │   │   │   ├── app_error.py
│   │   │   │   │   └── error_handler.py
│   │   │   │   └── events/             # Internal event bus
│   │   │   │       └── event_bus.py
│   │   │   ├── jobs/                   # Celery task handlers
│   │   │   │   ├── whatsapp_job.py
│   │   │   │   ├── eway_bill_job.py
│   │   │   │   └── pdf_job.py
│   │   │   ├── db/
│   │   │   │   ├── base.py             # SQLAlchemy base model
│   │   │   │   ├── session.py          # DB session management
│   │   │   │   └── models/             # SQLAlchemy ORM models
│   │   │   ├── config.py               # All env vars loaded + validated here
│   │   │   └── main.py                 # FastAPI app entry point
│   │   ├── alembic/
│   │   │   ├── env.py
│   │   │   └── versions/               # Migration files — never edit manually
│   │   ├── tests/
│   │   │   ├── unit/
│   │   │   └── integration/
│   │   └── requirements.txt
│   │
│   ├── web/                            # React web frontend
│   │   ├── src/
│   │   │   ├── modules/                # Mirrors API module structure
│   │   │   ├── components/             # Shared UI components
│   │   │   ├── hooks/                  # React Query hooks
│   │   │   ├── store/                  # Zustand stores
│   │   │   ├── types/                  # Shared TypeScript types
│   │   │   └── lib/
│   │   │       └── api.ts              # Axios instance with interceptors
│   │   └── tests/
│   │
│   └── mobile/                         # React Native (Expo) mobile app
│       ├── src/
│       │   ├── modules/                # Mirrors API module structure
│       │   ├── components/             # Shared mobile components
│       │   ├── hooks/                  # Shared React Query hooks (reused from web where possible)
│       │   ├── store/                  # Zustand stores
│       │   ├── navigation/             # React Navigation stack/tab config
│       │   ├── types/                  # Shared TypeScript types
│       │   └── lib/
│       │       ├── api.ts              # Axios instance (same as web, different base URL config)
│       │       └── secureStorage.ts    # expo-secure-store wrapper for tokens
│       ├── android/                    # Android-specific config
│       ├── ios/                        # iOS-specific config
│       ├── app.json                    # Expo config
│       └── tests/
│
├── packages/                           # Shared code across web and mobile
│   └── shared/
│       ├── types/                      # Shared TypeScript interfaces (Invoice, Customer, etc.)
│       ├── validators/                 # Shared Zod schemas
│       └── constants/                  # GST rates, status enums, etc.
│
├── docker/
│   ├── docker-compose.yml
│   ├── docker-compose.prod.yml
│   └── nginx/
│       └── nginx.conf
├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── deploy.yml
├── ARCHITECTURE.md                     # This file
├── CONTRIBUTING.md
└── .env.example
```

### Rule: one module, one folder, four files (Python)

| File | Responsibility |
|---|---|
| `router.py` | FastAPI route definitions, calls service, returns HTTP response |
| `service.py` | Business logic only — no HTTP concerns, no raw SQL |
| `repository.py` | All SQLAlchemy queries for this module, nothing else |
| `schemas.py` | Pydantic models for request/response validation |

---

## 3. Environment Configuration

All configuration comes from environment variables. Never hardcode values.

```bash
# .env.example — commit this. Never commit .env

# App
ENV=development                        # development | staging | production
PORT=8000
API_BASE_URL=https://api.yourdomain.com

# Database
DATABASE_URL=postgresql+asyncpg://user:password@localhost:5432/billing_db
DATABASE_URL_TEST=postgresql+asyncpg://user:password@localhost:5432/billing_db_test

# Auth
JWT_PRIVATE_KEY=...                    # RS256 private key (PEM format)
JWT_PUBLIC_KEY=...                     # RS256 public key (PEM format)
JWT_ACCESS_EXPIRY_MINUTES=15
JWT_REFRESH_EXPIRY_DAYS=30

# Redis
REDIS_URL=redis://localhost:6379/0

# Celery
CELERY_BROKER_URL=redis://localhost:6379/1
CELERY_RESULT_BACKEND=redis://localhost:6379/2

# GSP (E-Way Bill)
GSP_PROVIDER=cleartax                  # or mastergst
GSP_API_KEY=...
GSP_API_URL=...

# WhatsApp
META_WA_ACCESS_TOKEN=...
META_WA_PHONE_NUMBER_ID=...
META_WA_BUSINESS_ACCOUNT_ID=...

# GST
COMPANY_STATE_CODE=27                  # Maharashtra

# File Storage (S3-compatible)
STORAGE_ENDPOINT=...
STORAGE_ACCESS_KEY=...
STORAGE_SECRET_KEY=...
STORAGE_BUCKET=billing-files

# Sentry
SENTRY_DSN=...
```

### Rules
- Load and validate all env vars in `app/config.py` using Pydantic `BaseSettings`. If a required variable is missing, **crash on startup** with a clear error. Never let a missing config cause a mysterious runtime failure.
- Production secrets go in Docker secrets or Hostinger environment variables — never in `.env` files committed to the repo.
- `.env` is in `.gitignore`. If you ever accidentally commit it, rotate all secrets immediately.

```python
# app/config.py
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    ENV: str
    DATABASE_URL: str
    JWT_PRIVATE_KEY: str
    JWT_PUBLIC_KEY: str
    GSP_API_KEY: str
    META_WA_ACCESS_TOKEN: str
    # ... all other vars

    class Config:
        env_file = ".env"

settings = Settings()  # Crashes at startup if any required var is missing
```

---

## 4. Multi-Tenancy Strategy

### Current model — Shared DB + Row Level Security (RLS)

All tenants share one PostgreSQL database and one application. Data isolation is enforced at **two layers**:

**Layer 1 — Application layer:** Every query filters by `company_id` extracted from the JWT.

**Layer 2 — Database layer (PostgreSQL RLS):** Even if the application forgets the filter, the database enforces it automatically. This is the safety net.

```sql
-- Enable RLS on every financial table
ALTER TABLE invoices          ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_items     ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_orders   ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_ledger      ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers         ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendors           ENABLE ROW LEVEL SECURITY;
ALTER TABLE products          ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses          ENABLE ROW LEVEL SECURITY;
-- (apply to all tables with company_id)

-- Policy: app sets the current tenant at session start
-- Row is visible only if its company_id matches the session setting
CREATE POLICY tenant_isolation ON invoices
  USING (company_id = current_setting('app.current_tenant')::uuid);

-- In SQLAlchemy, set this at the start of every request:
-- EXECUTE "SET app.current_tenant = '{company_id}'"
```

**How to set the tenant in FastAPI:**

```python
# shared/middleware/tenant.py
async def set_tenant(db: AsyncSession, company_id: str):
    await db.execute(
        text("SET app.current_tenant = :company_id"),
        {"company_id": company_id}
    )

# In every route dependency, after JWT validation:
# 1. Extract company_id from JWT
# 2. Call set_tenant(db, company_id)
# 3. All subsequent queries in that request are automatically scoped
```

### File storage — always tenant-namespaced

```
s3://billing-files/{company_id}/invoices/invoice-{id}.pdf
s3://billing-files/{company_id}/receipts/receipt-{id}.jpg
s3://billing-files/{company_id}/barcodes/{sku}.png
```

Never store files in a flat bucket structure. Always prefix with `company_id`.

### Hybrid model — for future scale

When a single large tenant consumes >30% of DB resources, or an enterprise customer contractually requires dedicated infrastructure:

```
Small/medium tenants  → shared DB (current model)
Large/enterprise      → dedicated PostgreSQL container, same app codebase
```

Your codebase already supports this. Since every query is scoped by `company_id` and the DB connection is injected via dependency injection, swapping to a per-tenant DB connection is a **config change, not a code change**.

```python
# db/session.py — tenant-aware connection routing (for future hybrid model)
def get_db_url(company_id: str) -> str:
    # Check if this tenant has a dedicated DB configured
    dedicated_url = tenant_config.get(company_id)
    return dedicated_url or settings.DATABASE_URL  # fallback to shared
```

### What we deliberately did NOT do

| Approach | Why we rejected it |
|---|---|
| Separate DB container per tenant | 50 tenants = 150 containers. Unmanageable ops overhead. |
| Separate backend container per tenant | Every deploy touches 50 services. Defeats the purpose of a shared codebase. |
| Separate frontend per tenant | White-labelling (custom domain/logo) is a config feature, not a deployment model. |

---

## 5. SOLID Principles — Applied to This Project

### S — Single Responsibility
Every class/module does **one thing**.

```
✅ InvoiceService     — creates and manages invoices
✅ GSTCalculator      — calculates tax breakdowns
✅ StockLedgerService — writes and reads stock movements
✅ WhatsAppAdapter    — sends WhatsApp messages

❌ Do NOT put GST calculation inside InvoiceService
❌ Do NOT put stock updates inside InvoiceService
❌ Do NOT put WhatsApp sending inside InvoiceService
```

The invoice service **orchestrates** — it delegates to specialists.

---

### O — Open/Closed
Open for extension, closed for modification.

```python
# Define an abstract base (interface)
from abc import ABC, abstractmethod

class EwayBillProvider(ABC):
    @abstractmethod
    async def generate(self, data: EwayBillInput) -> EwayBillResult: ...

    @abstractmethod
    async def cancel(self, ewb_number: str) -> None: ...

    @abstractmethod
    async def get_status(self, ewb_number: str) -> EwayBillStatus: ...

# Add new GSP without touching existing code
class ClearTaxAdapter(EwayBillProvider): ...
class MasterGSTAdapter(EwayBillProvider): ...

# EwayBillService depends on the abstraction
class EwayBillService:
    def __init__(self, provider: EwayBillProvider):
        self.provider = provider
```

Tax rates change frequently — they must be **data** (database config table), not code.

---

### L — Liskov Substitution
Any implementation of an abstract class must be fully substitutable.

```python
# Both adapters work identically from EwayBillService's perspective
service = EwayBillService(provider=ClearTaxAdapter())
service = EwayBillService(provider=MasterGSTAdapter())
```

If swapping an implementation requires changing the calling code, the interface is badly designed.

---

### I — Interface Segregation
Keep abstract base classes small and focused. Do not force subclasses to implement methods they do not need.

```python
# ❌ Wrong — one fat interface
class UserActions(ABC):
    def create_invoice(self): ...
    def delete_user(self): ...    # staff should never have this
    def manage_roles(self): ...   # staff should never have this

# ✅ Correct — segregated
class InvoiceActions(ABC):
    def create_invoice(self): ...

class UserManagement(ABC):
    def delete_user(self): ...
    def manage_roles(self): ...
```

---

### D — Dependency Inversion
High-level modules depend on abstractions, not concrete implementations.

```python
# ❌ Wrong — InvoiceService is tightly coupled to ClearTax
from app.shared.adapters.cleartax import ClearTaxAdapter

class InvoiceService:
    def __init__(self):
        self.gsp = ClearTaxAdapter()  # cannot swap, cannot test

# ✅ Correct — inject the abstraction via FastAPI dependency injection
class InvoiceService:
    def __init__(
        self,
        repo: InvoiceRepository,
        eway_bill_provider: EwayBillProvider,   # abstraction
        notifier: NotificationAdapter,           # abstraction
    ):
        self.repo = repo
        self.eway_bill_provider = eway_bill_provider
        self.notifier = notifier
```

Use FastAPI's `Depends()` for dependency injection throughout the app.

---

## 6. Design Patterns

### Repository Pattern — mandatory on all modules

```python
# invoices/repository.py
class InvoiceRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def find_by_id(self, id: UUID, company_id: UUID) -> Invoice | None:
        result = await self.db.execute(
            select(Invoice).where(Invoice.id == id, Invoice.company_id == company_id)
        )
        return result.scalar_one_or_none()

    async def create(self, data: InvoiceCreate) -> Invoice:
        invoice = Invoice(**data.dict())
        self.db.add(invoice)
        await self.db.commit()
        return invoice

# invoices/service.py
class InvoiceService:
    def __init__(self, repo: InvoiceRepository):
        self.repo = repo

    async def get_invoice(self, id: UUID, company_id: UUID) -> Invoice:
        invoice = await self.repo.find_by_id(id, company_id)
        if not invoice:
            raise AppError("INVOICE_NOT_FOUND", 404, "Invoice does not exist")
        return invoice
```

---

### Adapter Pattern — mandatory for all third-party integrations

```python
# shared/adapters/whatsapp_adapter.py
from abc import ABC, abstractmethod

class NotificationAdapter(ABC):
    @abstractmethod
    async def send(self, to: str, template_name: str, params: dict) -> None: ...

class MetaWhatsAppAdapter(NotificationAdapter):
    async def send(self, to: str, template_name: str, params: dict) -> None:
        # Meta Cloud API call isolated here — nowhere else
        ...
```

---

### Strategy Pattern — for GST calculation

```python
# shared/utils/gst_calculator.py
from abc import ABC, abstractmethod
from dataclasses import dataclass

@dataclass
class GSTBreakdown:
    cgst: float
    sgst: float
    igst: float

class GSTStrategy(ABC):
    @abstractmethod
    def calculate(self, amount: float, rate: float) -> GSTBreakdown: ...

class IntraStateStrategy(GSTStrategy):
    def calculate(self, amount: float, rate: float) -> GSTBreakdown:
        tax = amount * (rate / 100)
        return GSTBreakdown(cgst=tax / 2, sgst=tax / 2, igst=0)

class InterStateStrategy(GSTStrategy):
    def calculate(self, amount: float, rate: float) -> GSTBreakdown:
        tax = amount * (rate / 100)
        return GSTBreakdown(cgst=0, sgst=0, igst=tax)

class GSTCalculator:
    @staticmethod
    def calculate(
        amount: float,
        rate: float,
        seller_state: str,
        buyer_state: str
    ) -> GSTBreakdown:
        strategy = (
            IntraStateStrategy()
            if seller_state == buyer_state
            else InterStateStrategy()
        )
        return strategy.calculate(amount, rate)
```

---

### Observer / Event Pattern — for stock ledger updates

```python
# shared/events/event_bus.py
from collections import defaultdict
from typing import Callable

class EventBus:
    def __init__(self):
        self._listeners = defaultdict(list)

    def on(self, event: str, handler: Callable):
        self._listeners[event].append(handler)

    async def emit(self, event: str, payload: dict):
        for handler in self._listeners[event]:
            await handler(payload)

event_bus = EventBus()

# invoices/service.py — emits, doesn't know about stock
await event_bus.emit("invoice.finalized", {"invoice_id": id, "items": items})

# inventory/service.py — listens, doesn't know about invoices
@event_bus.on("invoice.finalized")
async def on_invoice_finalized(payload):
    await stock_ledger_service.decrement_stock(payload["items"])
```

---

### Queue Pattern — for all external API calls

```python
# Any operation calling a third-party API goes through Celery
# Never block the HTTP request waiting for an external API

# invoices/service.py
async def finalize_invoice(self, invoice_id: UUID):
    await self.repo.update_status(invoice_id, "finalized")

    # Queue — do not await
    send_whatsapp_invoice.delay(str(invoice_id))
    generate_eway_bill.delay(str(invoice_id))

    return {"success": True, "invoice_id": str(invoice_id)}

# jobs/whatsapp_job.py
@celery_app.task(bind=True, max_retries=3)
def send_whatsapp_invoice(self, invoice_id: str):
    try:
        whatsapp_adapter.send(...)
    except Exception as exc:
        raise self.retry(exc=exc, countdown=2 ** self.request.retries)
```

---

## 7. Code Principles & Non-Negotiables

### Never hardcode values that can change
```python
# ❌ Wrong
if invoice_total > 50000:
    generate_eway_bill()

# ✅ Correct
threshold = settings.EWAY_BILL_THRESHOLD  # from env / DB config
if invoice_total > threshold:
    generate_eway_bill()
```

### Soft deletes everywhere — never hard delete financial records
```python
# ❌ Wrong
await db.delete(invoice)

# ✅ Correct
invoice.deleted_at = datetime.utcnow()
invoice.deleted_by = current_user.id
await db.commit()
```

Add `deleted_at` and `deleted_by` to every financial SQLAlchemy model. All queries must filter `where(Model.deleted_at == None)`.

### Audit trail on all financial records
Every table that touches money or stock must have:
```python
class AuditMixin:
    created_at  = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at  = Column(DateTime, onupdate=datetime.utcnow)
    created_by  = Column(UUID, nullable=False)   # user_id from JWT
    updated_by  = Column(UUID)                   # user_id from JWT
    deleted_at  = Column(DateTime)
    deleted_by  = Column(UUID)
```

Inherit this mixin on every financial model: `class Invoice(Base, AuditMixin)`.

### One source of truth for business logic

| Logic | Lives in | Nowhere else |
|---|---|---|
| GST calculation | `gst_calculator.py` | ✅ |
| Stock increment/decrement | `StockLedgerService` | ✅ |
| Invoice number generation | `InvoiceService` | ✅ |
| JWT validation | `authenticate` dependency | ✅ |
| RBAC checks | `authorize` dependency | ✅ |

### No silent failures
```python
# ❌ Wrong
try:
    await whatsapp_adapter.send(...)
except Exception:
    pass  # silent — user never knows it failed

# ✅ Correct
try:
    await whatsapp_adapter.send(...)
except Exception as e:
    logger.error("WhatsApp send failed", invoice_id=invoice_id, error=str(e))
    await notification_repo.mark_failed(notification_id, str(e))
    # User sees "WhatsApp delivery failed" status in the app
```

### Validate at the boundary, trust inside
- Validate all incoming data using Pydantic schemas at the router layer
- Once inside the service layer, data is trusted — do not re-validate
- Never let unvalidated data reach the repository layer

---

## 8. Error Handling Standard

All API errors must follow this exact shape:

```json
{
  "success": false,
  "error": {
    "code": "INVOICE_NOT_FOUND",
    "message": "Invoice with the specified ID does not exist.",
    "field": null
  }
}
```

For validation errors:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "customer_id must be a valid UUID.",
    "field": "customer_id"
  }
}
```

```python
# shared/errors/app_error.py
class AppError(Exception):
    def __init__(
        self,
        code: str,
        status_code: int,
        message: str,
        field: str | None = None
    ):
        self.code = code
        self.status_code = status_code
        self.message = message
        self.field = field

# Usage
raise AppError("INVOICE_NOT_FOUND", 404, "Invoice does not exist")
raise AppError("VALIDATION_ERROR", 400, "Invalid UUID", "customer_id")
```

### Standard error codes

| Code | HTTP Status | When |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Pydantic schema validation fails |
| `UNAUTHORIZED` | 401 | Missing or invalid JWT |
| `TOKEN_EXPIRED` | 401 | JWT has expired |
| `FORBIDDEN` | 403 | Insufficient role/permission |
| `NOT_FOUND` | 404 | Resource does not exist |
| `DUPLICATE` | 409 | Unique constraint violation |
| `RATE_LIMITED` | 429 | Too many requests |
| `EXTERNAL_API_ERROR` | 502 | GSP or WhatsApp API call failed |
| `INTERNAL_ERROR` | 500 | Unhandled exception |

---

## 9. Logging Standard

Use **structlog** for all logging. All logs are structured JSON. Never use `print()` in production code.

### Log levels

| Level | When |
|---|---|
| `error` | Unhandled exceptions, external API failures, DB errors |
| `warn` | Retryable failures, approaching limits |
| `info` | Request received, job completed, invoice finalized |
| `debug` | Detailed flow — disabled in production |

### What to always log
```python
# Every API request (FastAPI middleware handles this automatically)
logger.info("request", method=method, path=path, status=status, duration_ms=ms, user_id=uid)

# Every error
logger.error("error", exc=e, user_id=uid, company_id=cid, context="InvoiceService.finalize")

# Every external API call
logger.info("external_api", provider="cleartax", action="generate_ewb", invoice_id=id, duration_ms=ms)

# Every Celery job
logger.info("job", name="whatsapp.send", invoice_id=id, status="completed")
```

### Never log
- Passwords
- JWT tokens
- API keys or secrets
- Full request bodies with sensitive financial or personal data

---

## 10. Database Rules

### Migrations (Alembic)
- All schema changes go through Alembic: `alembic revision --autogenerate -m "description"`
- Never edit the database directly, even in development
- Migration files are committed to the repo alongside the code change that needs them
- Migrations run automatically on deploy before the server starts: `alembic upgrade head`

### Queries
- Always filter by `company_id` — from JWT, never from request body
- Always filter by `deleted_at == None` — never return soft-deleted records
- All queries go in the `repository.py` — never in service or router files
- RLS handles the second line of defence at DB level (see Section 4)

### Stock ledger
- Never store `current_stock` as a mutable column on the products table
- Current stock = `SUM(quantity_change)` from `stock_ledger` grouped by product
- Use a PostgreSQL view for all stock-level reads:

```sql
CREATE VIEW current_stock AS
SELECT
  product_id,
  company_id,
  SUM(quantity_change) AS current_stock
FROM stock_ledger
WHERE deleted_at IS NULL
GROUP BY product_id, company_id;
```

### Naming conventions
- Table names: `snake_case`, plural (`invoices`, `invoice_items`, `stock_ledger`)
- Column names: `snake_case` (`invoice_number`, `created_at`, `company_id`)
- SQLAlchemy model names: `PascalCase` (`Invoice`, `InvoiceItem`)
- Python variables/fields: `snake_case` (`invoice_number`, `created_at`)

---

## 11. API Conventions

### URL structure
```
GET    /v1/invoices              # list
POST   /v1/invoices              # create
GET    /v1/invoices/{id}         # get one
PUT    /v1/invoices/{id}         # update (full)
PATCH  /v1/invoices/{id}         # update (partial)
DELETE /v1/invoices/{id}         # soft delete
POST   /v1/invoices/{id}/finalize # action
```

### Query parameters — all list endpoints must support
```
?page=1          # pagination, starts at 1
?limit=20        # items per page, max 100
?search=abc      # full-text search where applicable
?status=draft    # filter by status
?start_date=...  # date range filter
?end_date=...
```

### Success response shape
```json
{
  "success": true,
  "data": { },
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 145
  }
}
```

### Versioning rule
- All endpoints under `/v1/`
- Breaking change (removing a field, changing a type, changing behaviour) → `/v2/`
- Adding a new optional field or endpoint → stays on `/v1/`

---

## 12. Mobile App Guidelines

### One codebase, two platforms
React Native with Expo targets both Android and iOS from a single codebase. Platform-specific code should be minimal — only where native behaviour genuinely differs (e.g., file picker, push notification permissions).

### Shared code with web
The `packages/shared` folder contains types, Zod validators, and constants shared between web and mobile. Do not duplicate these — if you're copy-pasting a type from web to mobile, it belongs in `packages/shared`.

React Query hooks can often be shared directly between web and mobile since they only depend on the API, not the UI framework.

### Token storage — non-negotiable
```typescript
// ✅ Always use expo-secure-store
import * as SecureStore from 'expo-secure-store';

await SecureStore.setItemAsync('access_token', token);
const token = await SecureStore.getItemAsync('access_token');

// ❌ Never use AsyncStorage for tokens
import AsyncStorage from '@react-native-async-storage/async-storage';
// AsyncStorage is unencrypted — anyone with device access can read it
```

### Barcode scanning
The mobile app is the primary barcode scanning interface. Use `expo-barcode-scanner` on the invoice and PO screens to scan product barcodes and add line items directly. The same `GET /v1/products/search?barcode=` API endpoint serves both web (manual input) and mobile (camera scan).

```typescript
// mobile/src/modules/invoices/BarcodeScanner.tsx
import { BarCodeScanner } from 'expo-barcode-scanner';

const handleScan = async ({ data: barcode }) => {
  const product = await api.get(`/v1/products/search?barcode=${barcode}`);
  addLineItem(product.data);
};
```

### Offline considerations — Phase 1 scope
Phase 1 does **not** require offline mode. The mobile app requires an internet connection. Display a clear "No internet connection" message when offline rather than showing stale or broken data. Offline support (local SQLite cache, sync on reconnect) is a Phase 2 feature.

### Push notifications
Use Expo Notifications for:
- Low stock alerts (server triggers push via Expo Push API)
- Payment received confirmation
- Invoice overdue reminder

Never use push notifications for marketing in Phase 1.

### App store submission checklist (before go-live)
- Google Play: app signing, content rating, privacy policy URL
- Apple App Store: provisioning profiles, App Store Connect setup, Apple's 30-day review buffer
- Both stores require a privacy policy — create one before submission
- Plan for **4–6 weeks** lead time for first-time App Store submission and review

### Deep linking
Set up deep links so WhatsApp invoice links open directly in the mobile app if installed:
```
https://app.yourdomain.com/invoices/123
→ opens InvoiceDetailScreen in mobile app if installed
→ falls back to web browser if not
```

---

## 13. Testing Strategy

### What to test

| Layer | Tool | Coverage target |
|---|---|---|
| Unit — business logic | Pytest | 80% of service layer |
| Unit — GST calculator | Pytest | 100% — compliance critical |
| Unit — stock ledger | Pytest | 100% — financial critical |
| Integration — API endpoints | Pytest + httpx | All happy paths + key error paths |
| Mobile — component tests | Jest + RNTL | Core screens: invoice creation, PO receipt |
| E2E — critical flows | Playwright (web) | Create invoice, record payment, receive PO |

### Non-negotiable unit tests

These must exist before a feature is considered done:

- `GSTCalculator` — intra-state produces CGST+SGST, inter-state produces IGST, exempt products produce zero tax
- `StockLedgerService` — PO receipt increments stock, invoice finalization decrements stock, manual adjustment correct
- `InvoiceService.finalize()` — invoice number is sequential, stock event emitted, duplicate finalization rejected
- `authenticate` middleware — valid JWT passes, expired JWT returns 401, missing JWT returns 401
- `authorize` middleware — correct role passes, wrong role returns 403

### Test database
```python
# conftest.py
@pytest.fixture
async def db():
    # Use DATABASE_URL_TEST — never the dev or prod DB
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield test_session
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
```

---

## 14. Git Branching Strategy

```
main        ← production only. Protected. No direct pushes.
develop     ← integration branch. All features merge here first.
feature/*   ← one branch per task e.g. feature/invoice-creation
fix/*       ← bug fixes e.g. fix/gst-calculation-rounding
mobile/*    ← mobile-specific features e.g. mobile/barcode-scanner
```

### Rules
- `main` and `develop` are protected — no direct pushes, ever
- Every feature/fix starts from `develop`, not `main`
- Pull requests required to merge into `develop` — at least one reviewer
- PR title: `[MODULE] Short description` e.g. `[INVOICE] Add GST tax breakdown to line items`
- Delete the feature branch after merging
- Commit messages: Conventional Commits — `feat:`, `fix:`, `chore:`, `docs:`, `test:`

---

## 15. CI/CD Pipeline

### On every pull request → `develop`
```
1. Install Python deps (pip install -r requirements.txt)
2. Run mypy type checks
3. Run Pydantic schema validation tests
4. Run unit tests (pytest)
5. Run integration tests (test DB)
6. Install JS deps (npm ci)
7. Run TypeScript type check (web + mobile)
8. Run frontend unit tests
9. Block merge if any step fails
```

### On merge to `develop` → auto deploy to staging
```
1. Run full test suite
2. Build Docker images
3. Push to registry
4. SSH into staging VPS
5. docker compose pull
6. alembic upgrade head   ← migrations before server starts
7. docker compose up -d
```

### On merge to `main` → deploy to production
```
Same as staging, against production VPS.
Requires manual approval step in GitHub Actions before proceeding.
```

### Mobile — separate release pipeline
```
On tag v*.*.* on main:
1. Run full mobile test suite
2. expo build:android → .aab for Google Play
3. expo build:ios → .ipa for App Store
4. Upload to respective store consoles
```

---

## 16. Third-Party Integration Rules

### The golden rule
**No third-party API call ever happens synchronously in the request/response cycle.**

All external calls — GSP (e-way bill), Meta WhatsApp, PDF generation — go through Celery. The API responds immediately with `202 Accepted`.

### Retry policy

| Integration | Max retries | Backoff | On final failure |
|---|---|---|---|
| WhatsApp send | 3 | Exponential (1s, 5s, 30s) | Mark as failed, show in UI |
| E-Way Bill (GSP) | 5 | Exponential (2s, 10s, 60s) | Alert admin, manual retry option |
| PDF generation | 2 | Fixed 5s | Return error to user |

### Adapter rule
Never import third-party SDKs outside of adapter files:

```python
# ❌ Wrong — Meta SDK imported directly in a service
from meta_whatsapp import WhatsAppAPI

# ✅ Correct — always through the adapter
from app.shared.adapters.whatsapp_adapter import NotificationAdapter
```

---

## 17. Security Rules

> The full security specification is in [API_Security_Guidelines.md](./API_Security_Guidelines.md).
> The absolute non-negotiables as a quick reference:

- Every endpoint except `/auth/login` and `/auth/refresh` requires a valid JWT
- `company_id` always comes from the JWT — never from request body or query params
- PostgreSQL RLS enforces tenant isolation at DB level as a second safety net
- RBAC enforced server-side on every route via FastAPI `Depends()` — not just hidden in UI
- Tokens stored in `httpOnly` cookies (web) or `expo-secure-store` (mobile) — never localStorage or AsyncStorage
- All input validated with Pydantic before reaching the service layer
- All SQL via SQLAlchemy parameterised queries — no string concatenation
- All financial records use soft delete — never `DELETE` from the database
- HTTPS only — HTTP redirects to HTTPS via Nginx
- Rate limit: 5 login attempts per 15 minutes per IP

---

## Questions?

Raise architectural questions **before** implementation, not after. An architectural mistake caught in discussion takes 5 minutes to fix. The same mistake caught after 2 weeks of code takes days to unwind.

> *"The Architect defines the rules. The Team Lead enforces them. Every developer follows them."*
