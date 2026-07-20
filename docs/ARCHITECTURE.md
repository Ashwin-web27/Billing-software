# ARCHITECTURE.md
> Billing & Inventory Software — Phase 1 + SaaS Foundation
> **Every developer must read this before writing a single line of code.**

---

## Table of Contents
1. [Tech Stack](#1-tech-stack)
2. [Project Structure](#2-project-structure)
3. [Environment Configuration](#3-environment-configuration)
4. [Multi-Tenancy Strategy](#4-multi-tenancy-strategy)
5. [Multi-Account Switching](#5-multi-account-switching)
6. [SOLID Principles](#6-solid-principles--applied-to-this-project)
7. [Design Patterns](#7-design-patterns)
8. [Code Principles & Non-Negotiables](#8-code-principles--non-negotiables)
9. [Error Handling Standard](#9-error-handling-standard)
10. [Logging Standard](#10-logging-standard)
11. [Database Rules](#11-database-rules)
12. [API Conventions](#12-api-conventions)
13. [Mobile App Guidelines](#13-mobile-app-guidelines)
14. [Testing Strategy](#14-testing-strategy)
15. [Git Branching Strategy](#15-git-branching-strategy)
16. [CI/CD Pipeline](#16-cicd-pipeline)
17. [Third-Party Integration Rules](#17-third-party-integration-rules)
18. [Security Rules](#18-security-rules)

---

## 1. Tech Stack

These decisions are **locked**. Do not introduce alternatives without an architectural discussion.

### Backend
| Layer | Choice | Reason |
|---|---|---|
| Language | Python 3.12 | Team familiarity, rich ecosystem |
| Framework | FastAPI | Async, automatic OpenAPI docs, Pydantic built-in |
| ORM | SQLAlchemy 2.0 + Alembic | Industry standard, migrations built-in |
| Validation | Pydantic v2 | Built into FastAPI, type-safe |
| Job queue | Celery + Redis | Mature async jobs, retry logic |
| PDF generation | WeasyPrint | HTML/CSS to PDF, best for GST invoice templates |
| Barcode | python-barcode + Pillow | Code128/EAN-13, server-side |
| Testing | Pytest + httpx | Standard Python testing |
| Logging | structlog | Structured JSON logging |
| Error tracking | Sentry | Production exception monitoring |

### Frontend (Web)
| Layer | Choice | Reason |
|---|---|---|
| Framework | React 18 + TypeScript | Component model, type safety |
| State management | React Query + Zustand | Server state + UI state |
| Validation | Zod | TypeScript-first, mirrors Pydantic schemas |
| Testing | Vitest + React Testing Library | Fast, modern |
| E2E | Playwright | Cross-browser |

### Mobile (Android + iOS)
| Layer | Choice | Reason |
|---|---|---|
| Framework | React Native (Expo) | Single codebase for Android + iOS |
| Language | TypeScript | Shared types with web |
| Navigation | React Navigation v6 | Standard RN navigation |
| Barcode scanning | expo-camera + expo-barcode-scanner | Hardware scan for invoicing/PO |
| Secure storage | expo-secure-store | Keychain (iOS) / Keystore (Android) |
| Push notifications | Expo Notifications | Low-stock alerts, payment reminders |

### Infrastructure
| Layer | Choice |
|---|---|
| Database | PostgreSQL 15 |
| Cache / Queue | Redis |
| Containers | Docker + Docker Compose |
| Reverse proxy | Nginx |
| CI/CD | GitHub Actions |
| File storage | Hostinger Object Storage (S3-compatible) |

---

## 2. Project Structure

```
billing-software/
├── apps/
│   ├── api/                            # Python FastAPI backend
│   │   ├── app/
│   │   │   ├── modules/
│   │   │   │   ├── auth/               # Login, JWT, company switching
│   │   │   │   ├── invoices/           # Sales invoices + returns
│   │   │   │   ├── credit_notes/       # Credit notes (returns, overpayments)
│   │   │   │   ├── debit_notes/        # Debit notes (extra charges)
│   │   │   │   ├── khata/              # Customer credit/debit ledger
│   │   │   │   ├── purchase_orders/
│   │   │   │   ├── inventory/
│   │   │   │   ├── production/         # Production batch and raw material consumption
│   │   │   │   ├── products/
│   │   │   │   ├── customers/
│   │   │   │   ├── vendors/
│   │   │   │   ├── expenses/
│   │   │   │   ├── quotations/
│   │   │   │   ├── gst/
│   │   │   │   ├── eway_bill/
│   │   │   │   ├── whatsapp/
│   │   │   │   └── reports/
│   │   │   ├── shared/
│   │   │   │   ├── middleware/
│   │   │   │   │   ├── authenticate.py
│   │   │   │   │   ├── authorize.py
│   │   │   │   │   └── rate_limiter.py
│   │   │   │   ├── adapters/
│   │   │   │   │   ├── gsp_adapter.py
│   │   │   │   │   └── whatsapp_adapter.py
│   │   │   │   ├── utils/
│   │   │   │   │   ├── gst_calculator.py
│   │   │   │   │   ├── pdf_generator.py
│   │   │   │   │   └── barcode_generator.py
│   │   │   │   ├── errors/
│   │   │   │   └── events/
│   │   │   ├── jobs/
│   │   │   │   ├── whatsapp_job.py
│   │   │   │   ├── eway_bill_job.py
│   │   │   │   └── pdf_job.py
│   │   │   ├── db/
│   │   │   │   ├── base.py
│   │   │   │   ├── session.py          # Tenant-aware DB routing
│   │   │   │   └── models/
│   │   │   ├── config.py
│   │   │   └── main.py
│   │   ├── alembic/
│   │   └── tests/
│   ├── web/                            # React web frontend
│   └── mobile/                         # React Native (Expo)
├── packages/
│   └── shared/                         # Types, validators, constants shared across web + mobile
├── docker/
├── .github/
├── ARCHITECTURE.md
├── WORKFLOWS.md                        # ← Business process flows for every feature
└── .env.example
```

### Rule: one module, one folder, four files

| File | Responsibility |
|---|---|
| `router.py` | FastAPI routes — calls service, returns HTTP response |
| `service.py` | Business logic only — no HTTP, no raw SQL |
| `repository.py` | All DB queries for this module only |
| `schemas.py` | Pydantic request/response models |

---

## 3. Environment Configuration

```bash
# .env.example

# App
ENV=development
PORT=8000
API_BASE_URL=https://api.yourdomain.com

# Database
DATABASE_URL=postgresql+asyncpg://user:password@localhost:5432/billing_db
DATABASE_URL_TEST=postgresql+asyncpg://user:password@localhost:5432/billing_db_test

# Auth
JWT_PRIVATE_KEY=...
JWT_PUBLIC_KEY=...
JWT_ACCESS_EXPIRY_MINUTES=15
JWT_REFRESH_EXPIRY_DAYS=30

# Redis / Celery
REDIS_URL=redis://localhost:6379/0
CELERY_BROKER_URL=redis://localhost:6379/1
CELERY_RESULT_BACKEND=redis://localhost:6379/2

# GSP (E-Way Bill)
GSP_PROVIDER=cleartax
GSP_API_KEY=...
GSP_API_URL=...

# WhatsApp
META_WA_ACCESS_TOKEN=...
META_WA_PHONE_NUMBER_ID=...
META_WA_BUSINESS_ACCOUNT_ID=...

# GST
COMPANY_STATE_CODE=27

# File Storage
STORAGE_ENDPOINT=...
STORAGE_ACCESS_KEY=...
STORAGE_SECRET_KEY=...
STORAGE_BUCKET=billing-files

# Sentry
SENTRY_DSN=...
```

Load and validate all vars in `app/config.py` using Pydantic `BaseSettings`. Crash on startup if any required variable is missing.

---

## 4. Multi-Tenancy Strategy

### Shared DB + PostgreSQL Row Level Security (RLS)

All tenants share one PostgreSQL database. Isolation is enforced at two layers:

**Layer 1 — Application:** Every query filters by `company_id` from the JWT.

**Layer 2 — Database (RLS):** Even if the app forgets the filter, PostgreSQL enforces it automatically.

```sql
-- Enable RLS on every financial table
ALTER TABLE invoices           ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_items      ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_returns    ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_notes       ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_note_items  ENABLE ROW LEVEL SECURITY;
ALTER TABLE debit_notes        ENABLE ROW LEVEL SECURITY;
ALTER TABLE khata_entries      ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_orders    ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_ledger       ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers          ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendors            ENABLE ROW LEVEL SECURITY;
ALTER TABLE products           ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses           ENABLE ROW LEVEL SECURITY;

-- Policy: row visible only if company_id matches session setting
CREATE POLICY tenant_isolation ON invoices
  USING (company_id = current_setting('app.current_tenant')::uuid);
-- Repeat for every table above

-- Set at the start of every request (in FastAPI middleware):
-- SET app.current_tenant = '{company_id}'
```

### Hybrid model — for enterprise tenants

```python
# db/session.py
def get_db_url(company_id: str) -> str:
    dedicated = tenant_config.get(company_id)
    return dedicated.database_url if dedicated else settings.DATABASE_URL
```

Completely transparent to the rest of the codebase. Services never know which DB they're hitting.

### File storage — always tenant-namespaced

```
s3://billing-files/{company_id}/invoices/invoice-{id}.pdf
s3://billing-files/{company_id}/receipts/receipt-{id}.jpg
s3://billing-files/{company_id}/barcodes/{sku}.png
```

---

## 5. Multi-Account Switching

A single user (identified by email) can belong to multiple companies with different roles in each. The app allows switching between companies without logging out.

### Data model

```
USERS (one person, one login)
  ↕ many-to-many via user_companies
COMPANIES (one or many businesses)
```

```sql
CREATE TABLE user_companies (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(id),
  company_id   UUID NOT NULL REFERENCES companies(id),
  role         VARCHAR NOT NULL CHECK (role IN ('admin', 'staff')),
  is_default   BOOLEAN DEFAULT FALSE,
  created_at   TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, company_id)
);
```

**Key rule:** Role is per company, not global. The same person can be `admin` of their own business and `staff` in a partner's business.

### Switch flow

```
POST /auth/login { email, password }
    ↓
Server returns:
{
  "user": { id, name, email },
  "companies": [
    { "id": "...", "name": "Business A", "role": "admin" },
    { "id": "...", "name": "Business B", "role": "staff" }
  ]
}
    ↓
If one company  → auto-issue JWT for that company
If multiple     → client shows company switcher UI
    ↓
User selects company → POST /auth/switch-company { company_id }
    ↓
Server validates membership → issues new JWT { user_id, company_id, role }
    ↓
All subsequent API calls scoped to selected company via RLS
```

### JWT payload (updated)

```json
{
  "user_id":    "550e8400-...",
  "company_id": "b3d9c1a2-...",
  "role":       "admin",
  "exp":        1719999999
}
```

---

## 6. SOLID Principles — Applied to This Project

### S — Single Responsibility
Every module does one thing.

```
✅ InvoiceService      — creates and manages invoices
✅ KhataService        — manages customer credit/debit ledger
✅ CreditNoteService   — creates and applies credit notes
✅ GSTCalculator       — calculates tax breakdowns only
✅ StockLedgerService  — writes and reads stock movements only

❌ Do NOT calculate GST inside InvoiceService
❌ Do NOT update stock inside InvoiceService
❌ Do NOT update Khata inside InvoiceService (emit an event instead)
```

### O — Open/Closed
```python
class EwayBillProvider(ABC):
    @abstractmethod
    async def generate(self, data: EwayBillInput) -> EwayBillResult: ...

class ClearTaxAdapter(EwayBillProvider): ...
class MasterGSTAdapter(EwayBillProvider): ...
# Adding new GSP = new class only, no changes to existing code
```

### L — Liskov Substitution
Any implementation of an abstract class must be fully substitutable without changing calling code.

### I — Interface Segregation
Keep abstract base classes small. Role-specific capabilities should be in separate interfaces.

### D — Dependency Inversion
```python
class InvoiceService:
    def __init__(
        self,
        repo: InvoiceRepository,
        eway_bill_provider: EwayBillProvider,   # abstraction
        notifier: NotificationAdapter,           # abstraction
        khata_service: KhataService,             # injected
    ): ...
```

Use FastAPI `Depends()` for all injection.

---

## 7. Design Patterns

### Repository Pattern — mandatory on all modules
Service layer never writes raw SQL. All DB access goes through repository.

### Adapter Pattern — mandatory for third-party integrations
Never import third-party SDKs outside adapter files. Core code depends on interfaces only.

### Strategy Pattern — for GST calculation
```python
class GSTCalculator:
    @staticmethod
    def calculate(amount, rate, seller_state, buyer_state) -> GSTBreakdown:
        strategy = (
            IntraStateStrategy() if seller_state == buyer_state
            else InterStateStrategy()
        )
        return strategy.calculate(amount, rate)
```

### Observer / Event Pattern — for cross-module side effects
```python
# InvoiceService emits — does not call StockLedgerService or KhataService directly
await event_bus.emit("invoice.finalized",   { invoice_id, items, customer_id, total })
await event_bus.emit("credit_note.applied", { credit_note_id, invoice_id, amount })
await event_bus.emit("payment.recorded",    { invoice_id, customer_id, amount })

# Each service listens for its own events
# StockLedgerService  listens → invoice.finalized → decrement stock
# KhataService        listens → invoice.finalized → debit entry on customer ledger
# KhataService        listens → payment.recorded  → credit entry on customer ledger
# KhataService        listens → credit_note.applied → credit entry on customer ledger
```

### Queue Pattern — for all external API calls
All calls to GSP, Meta WhatsApp, and PDF generation go through Celery. Never synchronous in request/response.

---

## 8. Code Principles & Non-Negotiables

### Never hardcode values that can change
GST rates, e-way bill thresholds, credit limits, WhatsApp template names — all in DB config or `.env`.

### Soft deletes everywhere
```python
# ❌ Never
await db.delete(invoice)

# ✅ Always
invoice.deleted_at = datetime.utcnow()
invoice.deleted_by = current_user.id
```

### Audit trail on all financial records
```python
class AuditMixin:
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, onupdate=datetime.utcnow)
    created_by = Column(UUID, nullable=False)
    updated_by = Column(UUID)
    deleted_at = Column(DateTime)
    deleted_by = Column(UUID)
```

Inherit on every financial model: `Invoice`, `CreditNote`, `DebitNote`, `KhataEntry`, `Payment`, etc.

### One source of truth for business logic

| Logic | Lives in | Nowhere else |
|---|---|---|
| GST calculation | `gst_calculator.py` | ✅ |
| Stock in/out | `StockLedgerService` | ✅ |
| Khata entries | `KhataService` | ✅ |
| Credit note application | `CreditNoteService` | ✅ |
| Invoice number generation | `InvoiceService` | ✅ |
| Credit limit check | `CustomerService` | ✅ |

### No silent failures
Every failed external call must be logged, status updated in DB, and surfaced in the UI.

### Validate at the boundary
Pydantic schemas at the router layer. Inside the service layer, data is trusted.

---

## 9. Error Handling Standard

```json
{
  "success": false,
  "error": {
    "code": "CREDIT_LIMIT_EXCEEDED",
    "message": "This customer has exceeded their credit limit of ₹50,000.",
    "field": null
  }
}
```

### Standard error codes

| Code | HTTP | When |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Pydantic schema fails |
| `CREDIT_LIMIT_EXCEEDED` | 400 | Invoice would exceed customer credit limit |
| `INSUFFICIENT_STOCK` | 400 | Invoice item qty exceeds available stock |
| `INVOICE_ALREADY_FINALIZED` | 400 | Attempt to edit a finalized invoice |
| `UNAUTHORIZED` | 401 | Missing/invalid JWT |
| `TOKEN_EXPIRED` | 401 | JWT expired |
| `FORBIDDEN` | 403 | Insufficient role |
| `COMPANY_ACCESS_DENIED` | 403 | User not a member of requested company |
| `NOT_FOUND` | 404 | Resource not found |
| `DUPLICATE` | 409 | Unique constraint violated |
| `RATE_LIMITED` | 429 | Too many requests |
| `EXTERNAL_API_ERROR` | 502 | GSP or WhatsApp API failed |
| `INTERNAL_ERROR` | 500 | Unhandled exception |

---

## 10. Logging Standard

Use **structlog**. All logs are structured JSON. Never use `print()` in production.

| Level | When |
|---|---|
| `error` | Unhandled exceptions, external API failures, DB errors |
| `warn` | Retryable failures, customer approaching credit limit |
| `info` | Request received, invoice finalized, Khata entry created |
| `debug` | Detailed flow — disabled in production |

Never log: passwords, JWT tokens, API keys, full financial request bodies.

---

## 11. Database Rules

### Schema overview — all tables

| Table | Description |
|---|---|
| `companies` | Business accounts (one per tenant) |
| `users` | Login accounts (people) |
| `user_companies` | Junction: which users belong to which companies + role |
| `customers` | Customer master (with credit limit, opening balance) |
| `vendors` | Vendor/supplier master |
| `products` | Product master (SKU, HSN/SAC, barcode, pricing) |
| `quotations` | Sales quotations |
| `quotation_items` | Line items on quotations |
| `invoices` | Sales invoices |
| `invoice_items` | Line items on invoices |
| `invoice_returns` | Returned items against an invoice |
| `payments` | Payments recorded against invoices |
| `credit_notes` | Credits raised (returns, overpayments, adjustments) |
| `credit_note_items` | Line items on credit notes |
| `debit_notes` | Debits raised (additional charges, short payments) |
| `khata_entries` | Customer credit/debit ledger (running balance) |
| `purchase_orders` | Purchase orders to vendors |
| `po_items` | Line items on purchase orders |
| `stock_ledger` | Immutable stock movement log |
| `expenses` | Non-purchase expenses |
| `eway_bills` | E-Way Bill records linked to invoices |

### Migrations
- All changes via Alembic: `alembic revision --autogenerate -m "description"`
- Never edit the DB directly
- Migration files committed alongside the code that requires them
- Runs automatically on deploy: `alembic upgrade head`

### Indexes & constraints — mandatory, not optional

RLS filters **every single query** by `company_id`. Without an index on that column, every query on a growing table becomes a full table scan the moment real data volume shows up — this isn't a "later" optimization, it must ship with the initial migration.

```sql
-- 1. company_id index on every RLS-scoped table (repeat for all ~20 tables)
CREATE INDEX idx_customers_company        ON customers(company_id);
CREATE INDEX idx_products_company         ON products(company_id);
CREATE INDEX idx_invoices_company         ON invoices(company_id);
CREATE INDEX idx_purchase_orders_company  ON purchase_orders(company_id);
CREATE INDEX idx_stock_ledger_company     ON stock_ledger(company_id);
CREATE INDEX idx_khata_entries_company    ON khata_entries(company_id);
-- ... same pattern for every table that has a company_id column

-- 2. users.email — every login does a lookup by email; must be unique + indexed
ALTER TABLE users ADD CONSTRAINT uq_users_email UNIQUE (email);

-- 3. user_companies — the composite UNIQUE(user_id, company_id) already prevents
--    duplicate memberships, but it does NOT make single-column lookups fast.
--    Both directions are queried constantly:
CREATE INDEX idx_user_companies_user    ON user_companies(user_id);     -- "which companies does this user belong to?" (login, switcher)
CREATE INDEX idx_user_companies_company ON user_companies(company_id); -- "which users belong to this company?" (admin's user management screen)

-- 4. Only one default company per user — enforce at the DB level, not just in application code
CREATE UNIQUE INDEX uq_one_default_company_per_user
  ON user_companies(user_id) WHERE is_default = true;

-- 5. Common query-pattern composite indexes
CREATE INDEX idx_invoices_customer_status   ON invoices(customer_id, status);           -- receivables / Khata screens
CREATE INDEX idx_invoices_company_status    ON invoices(company_id, status);            -- dashboard overdue count
CREATE INDEX idx_stock_ledger_product       ON stock_ledger(product_id, company_id);    -- current_stock view performance
CREATE INDEX idx_khata_entries_customer     ON khata_entries(customer_id, entry_date);  -- account statement generation

-- 6. Soft-delete pattern — most queries filter deleted_at IS NULL; a partial index
--    keeps that filter cheap instead of scanning deleted rows too
CREATE INDEX idx_invoices_active ON invoices(company_id) WHERE deleted_at IS NULL;
-- repeat for other frequently-queried soft-deletable tables (customers, products, purchase_orders)
```

**Foreign key `ON DELETE` behavior** — decide explicitly per relationship, don't leave it as DB default (which is `NO ACTION` / effectively blocks deletes):
```sql
-- A company should never be hard-deleted in Phase 1 (soft delete only), so most FKs
-- pointing to company_id can safely use RESTRICT — this is a safety net, not the
-- primary defense (soft delete is).
ALTER TABLE invoices ADD CONSTRAINT fk_invoices_company
  FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT;

-- user_companies rows SHOULD cascade if a user or company is hard-deleted
-- (there's genuinely nothing to keep a membership row for once either side is gone)
ALTER TABLE user_companies ADD CONSTRAINT fk_user_companies_user
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE user_companies ADD CONSTRAINT fk_user_companies_company
  FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
```

**Rule for developers:** any new table with a `company_id` column ships its `CREATE INDEX ON (company_id)` in the *same* Alembic migration that creates the table — not as a follow-up. Code review should reject a migration that adds a `company_id` FK without the matching index.

### Stock ledger
Never store `current_stock` as a mutable column. Always derive it:
```sql
CREATE VIEW current_stock AS
SELECT product_id, company_id, SUM(quantity_change) AS current_stock
FROM stock_ledger WHERE deleted_at IS NULL
GROUP BY product_id, company_id;
```

Stock transaction types: `sale`, `purchase`, `return_in` (saleable return), `return_defective` (write-off), `adjustment`.

### Khata (customer ledger)
Never compute balance from invoices + payments ad hoc. Maintain a dedicated `khata_entries` table:

```sql
-- Entry types: invoice, payment, credit_note, debit_note, opening_balance, adjustment
-- Each entry has a signed amount: negative = debit (customer owes), positive = credit (customer has credit)
-- Current balance = SUM(amount) for a customer
```

### Naming conventions
- Tables: `snake_case`, plural
- Columns: `snake_case`
- SQLAlchemy models: `PascalCase`
- Python fields: `snake_case`

---

## 12. API Conventions

```
GET    /v1/{resource}           # list with pagination
POST   /v1/{resource}           # create
GET    /v1/{resource}/{id}      # get one
PUT    /v1/{resource}/{id}      # update
DELETE /v1/{resource}/{id}      # soft delete
POST   /v1/{resource}/{id}/{action}  # state transitions
```

All list endpoints support: `?page=`, `?limit=`, `?search=`, `?status=`, `?start_date=`, `?end_date=`

Success response shape:
```json
{
  "success": true,
  "data": {},
  "meta": { "page": 1, "limit": 20, "total": 145 }
}
```

---

## 13. Mobile App Guidelines

- Single React Native (Expo) codebase for Android + iOS
- Shared types/hooks/validators with web via `packages/shared`
- Tokens in `expo-secure-store` always — never `AsyncStorage`
- Barcode scan on invoice and PO screens via `expo-barcode-scanner`
- Company switcher UI on login if user has multiple companies
- Phase 1: requires internet connection — no offline mode
- App Store submission: plan 4–6 weeks for first Apple review

---

## 14. Testing Strategy

| Layer | Tool | Target |
|---|---|---|
| Unit — GST calculator | Pytest | 100% |
| Unit — Khata service | Pytest | 100% |
| Unit — Stock ledger | Pytest | 100% |
| Unit — Credit note application | Pytest | 100% |
| Unit — general service layer | Pytest | 80% |
| Integration — API endpoints | Pytest + httpx | All happy paths + key error paths |
| Mobile components | Jest + RNTL | Core screens |
| E2E | Playwright | Invoice lifecycle, Khata flow, company switch |

### Non-negotiable unit tests
- `GSTCalculator` — intra/inter state, exempt products
- `KhataService` — opening balance, invoice debit, payment credit, credit note application
- `CreditNoteService` — partial/full application, excess as Khata credit
- `StockLedgerService` — sale decrement, purchase increment, return_in increment, return_defective write-off
- `InvoiceService.finalize()` — sequential number, credit limit check, stock check
- `authenticate` — valid/expired/missing JWT
- `authorize` — correct/wrong role, correct/wrong company

---

## 15. Git Branching Strategy

```
main       ← production. Protected. No direct pushes.
develop    ← integration. All features merge here.
feature/*  ← one branch per task
fix/*      ← bug fixes
mobile/*   ← mobile-specific features
```

PR title: `[MODULE] Description` e.g. `[KHATA] Add credit note application to customer ledger`

Commit format: Conventional Commits — `feat:`, `fix:`, `chore:`, `docs:`, `test:`

---

## 16. CI/CD Pipeline

### On every PR → develop
```
1. pip install + mypy type check
2. pytest unit + integration (test DB)
3. npm ci + TypeScript check (web + mobile)
4. Vitest frontend tests
5. Block merge if any fails
```

### On merge → develop (staging deploy)
```
1. Full test suite
2. Build Docker images
3. SSH → staging VPS
4. alembic upgrade head
5. docker compose up -d
```

### On merge → main (production deploy)
Same as staging + manual approval gate in GitHub Actions.

### Mobile release (on tag v*.*.*)
```
1. Full mobile test suite
2. expo build:android → .aab → Google Play
3. expo build:ios → .ipa → App Store
```

---

## 17. Third-Party Integration Rules

No third-party API call ever blocks the HTTP request. All go through Celery.

| Integration | Max retries | Backoff | On final failure |
|---|---|---|---|
| WhatsApp | 3 | 1s, 5s, 30s | Mark failed, show in UI |
| GSP (e-way bill) | 5 | 2s, 10s, 60s | Alert admin, manual retry |
| PDF generation | 2 | Fixed 5s | Return error to user |

Never import third-party SDKs outside of `shared/adapters/`.

---

## 18. Security Rules

> Full specification: [API_Security_Guidelines.md](./API_Security_Guidelines.md)

- Every endpoint except `/auth/login` and `/auth/refresh` requires a valid JWT
- `company_id` always from JWT — never from request body
- `POST /auth/switch-company` validates user membership before issuing new JWT
- PostgreSQL RLS as second line of defence on all tables
- RBAC enforced server-side via FastAPI `Depends()` — role is per company
- Tokens in `httpOnly` cookies (web) or `expo-secure-store` (mobile)
- Pydantic validation at router layer — service layer trusts validated data
- SQLAlchemy parameterised queries always — no string concatenation
- Soft delete everywhere — no hard deletes on financial records
- HTTPS only — Nginx redirects HTTP to HTTPS
- Rate limit: 5 login attempts / 15 min / IP

---

## Workflow Reference

All business process flows — invoice lifecycle, Khata flows, return handling, payment edge cases, stock adjustment rules — are documented in [WORKFLOWS.md](./WORKFLOWS.md).

**The dev team builds from WORKFLOWS.md. If a scenario is not in WORKFLOWS.md, it is not in scope.**

---

> *"The Architect defines the rules. The Team Lead enforces them. Every developer follows them."*
