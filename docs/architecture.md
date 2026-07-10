# ARCHITECTURE.md
> Billing & Inventory Software — Phase 1
> **Every developer must read this before writing a single line of code.**

---

## Table of Contents
1. [Tech Stack](#1-tech-stack)
2. [Project Structure](#2-project-structure)
3. [Environment Configuration](#3-environment-configuration)
4. [SOLID Principles — Applied to This Project](#4-solid-principles--applied-to-this-project)
5. [Design Patterns](#5-design-patterns)
6. [Code Principles & Non-Negotiables](#6-code-principles--non-negotiables)
7. [Error Handling Standard](#7-error-handling-standard)
8. [Logging Standard](#8-logging-standard)
9. [Database Rules](#9-database-rules)
10. [API Conventions](#10-api-conventions)
11. [Testing Strategy](#11-testing-strategy)
12. [Git Branching Strategy](#12-git-branching-strategy)
13. [CI/CD Pipeline](#13-cicd-pipeline)
14. [Third-Party Integration Rules](#14-third-party-integration-rules)
15. [Security Rules](#15-security-rules)

---

## 1. Tech Stack

These decisions are **locked**. Do not introduce alternatives without an architectural decision discussed and approved first.

| Layer | Choice | Reason |
|---|---|---|
| Runtime | Node.js (LTS) | JavaScript across full stack, large ecosystem |
| Backend framework | Fastify | Faster than Express, built-in schema validation, better TypeScript support |
| Language | TypeScript (strict mode) | Type safety across backend and frontend |
| Frontend framework | React 18 | Component model, large ecosystem |
| State management | React Query + Zustand | React Query for server state, Zustand for UI state |
| ORM | Prisma | Type-safe queries, migrations built-in, great DX |
| Database | PostgreSQL 15 | Relational integrity critical for billing data |
| Job queue | BullMQ + Redis | Async jobs for WhatsApp, e-way bill, PDF generation |
| Validation | Zod | TypeScript-first, works on both frontend and backend |
| PDF generation | Puppeteer | HTML-to-PDF, easiest to template GST invoices |
| Barcode | bwip-js | Supports Code128 and EAN-13, server-side rendering |
| Testing (backend) | Jest + Supertest | Standard Node.js testing |
| Testing (frontend) | Vitest + React Testing Library | Faster than Jest for Vite projects |
| E2E testing | Playwright | Cross-browser, reliable |
| Logging | Pino | Fastest Node.js logger, structured JSON output |
| Error tracking | Sentry | Catches unhandled exceptions in production |
| Containerisation | Docker + Docker Compose | Single VPS deployment on Hostinger |
| Reverse proxy | Nginx | SSL termination, static file serving |
| CI/CD | GitHub Actions | Free, integrates with repo |

---

## 2. Project Structure

```
billing-software/
├── apps/
│   ├── api/                        # Fastify backend
│   │   ├── src/
│   │   │   ├── modules/            # Feature modules (one per domain)
│   │   │   │   ├── auth/
│   │   │   │   │   ├── auth.routes.ts
│   │   │   │   │   ├── auth.service.ts
│   │   │   │   │   ├── auth.repository.ts
│   │   │   │   │   └── auth.schema.ts      # Zod schemas
│   │   │   │   ├── invoices/
│   │   │   │   │   ├── invoice.routes.ts
│   │   │   │   │   ├── invoice.service.ts
│   │   │   │   │   ├── invoice.repository.ts
│   │   │   │   │   └── invoice.schema.ts
│   │   │   │   ├── purchase-orders/
│   │   │   │   ├── inventory/
│   │   │   │   ├── products/
│   │   │   │   ├── customers/
│   │   │   │   ├── vendors/
│   │   │   │   ├── expenses/
│   │   │   │   ├── quotations/
│   │   │   │   ├── gst/
│   │   │   │   ├── eway-bill/
│   │   │   │   ├── whatsapp/
│   │   │   │   └── reports/
│   │   │   ├── shared/             # Shared across modules
│   │   │   │   ├── middleware/
│   │   │   │   │   ├── authenticate.ts     # JWT validation
│   │   │   │   │   ├── authorize.ts        # RBAC role check
│   │   │   │   │   └── rateLimiter.ts
│   │   │   │   ├── adapters/       # Third-party wrappers
│   │   │   │   │   ├── gsp.adapter.ts      # E-way bill GSP
│   │   │   │   │   └── whatsapp.adapter.ts # Meta Cloud API
│   │   │   │   ├── utils/
│   │   │   │   │   ├── gst.calculator.ts   # ONE place for GST logic
│   │   │   │   │   ├── pdf.generator.ts
│   │   │   │   │   └── barcode.generator.ts
│   │   │   │   ├── errors/
│   │   │   │   │   ├── AppError.ts
│   │   │   │   │   └── errorHandler.ts
│   │   │   │   └── events/         # Internal event bus
│   │   │   │       └── eventBus.ts
│   │   │   ├── jobs/               # BullMQ job handlers
│   │   │   │   ├── whatsapp.job.ts
│   │   │   │   ├── ewaybill.job.ts
│   │   │   │   └── pdf.job.ts
│   │   │   ├── config/
│   │   │   │   └── index.ts        # All env vars loaded here
│   │   │   └── app.ts              # Fastify app entry point
│   │   ├── prisma/
│   │   │   ├── schema.prisma       # Database schema
│   │   │   └── migrations/         # Never edit manually
│   │   └── tests/
│   │       ├── unit/
│   │       └── integration/
│   └── web/                        # React frontend
│       ├── src/
│       │   ├── modules/            # Mirrors API module structure
│       │   ├── components/         # Shared UI components
│       │   ├── hooks/              # React Query hooks
│       │   ├── store/              # Zustand stores
│       │   └── lib/
│       │       └── api.ts          # Axios instance with interceptors
│       └── tests/
├── docker/
│   ├── docker-compose.yml
│   ├── docker-compose.prod.yml
│   └── nginx/
│       └── nginx.conf
├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── deploy.yml
├── ARCHITECTURE.md                 # This file
├── CONTRIBUTING.md
└── .env.example                    # Template — never commit .env
```

### Rule: one module, one folder, four files
Every module has exactly these four files. No more, no less to start with:

| File | Responsibility |
|---|---|
| `*.routes.ts` | URL routing, calls service, returns HTTP response |
| `*.service.ts` | Business logic only, no HTTP concerns, no raw SQL |
| `*.repository.ts` | All database queries for this module, nothing else |
| `*.schema.ts` | Zod validation schemas for request/response |

---

## 3. Environment Configuration

All configuration comes from environment variables. Never hardcode values that differ between environments or that are secrets.

```bash
# .env.example — commit this. Never commit .env

# App
NODE_ENV=development
PORT=3000
API_BASE_URL=https://api.yourdomain.com

# Database
DATABASE_URL=postgresql://user:password@localhost:5432/billing_db

# Auth
JWT_PRIVATE_KEY=...        # RS256 private key
JWT_PUBLIC_KEY=...         # RS256 public key
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=30d

# Redis
REDIS_URL=redis://localhost:6379

# GSP (E-Way Bill)
GSP_PROVIDER=cleartax      # or mastergst
GSP_API_KEY=...
GSP_API_URL=...

# WhatsApp
META_WA_ACCESS_TOKEN=...
META_WA_PHONE_NUMBER_ID=...
META_WA_BUSINESS_ACCOUNT_ID=...

# GST
COMPANY_STATE_CODE=27      # Maharashtra

# Sentry
SENTRY_DSN=...
```

### Rules
- Load all env vars in `src/config/index.ts` — validate them at startup with Zod. If a required variable is missing, **crash on startup** with a clear error message. Never let a missing config cause a mysterious runtime failure 2 hours later.
- Production secrets (JWT keys, API keys) go in Docker secrets or Hostinger environment variables — never in `.env` files committed to the repo.
- `.env` is in `.gitignore`. If you ever accidentally commit it, rotate all secrets immediately.

---

## 4. SOLID Principles — Applied to This Project

### S — Single Responsibility
Every class/module does **one thing**.

✅ `InvoiceService` — creates and manages invoices
✅ `GSTCalculator` — calculates tax breakdowns
✅ `StockLedgerService` — writes and reads stock movements
✅ `WhatsAppAdapter` — sends WhatsApp messages

❌ Do NOT put GST calculation inside `InvoiceService`
❌ Do NOT put stock updates inside `InvoiceService`
❌ Do NOT put WhatsApp sending inside `InvoiceService`

The invoice service orchestrates — it delegates to specialists.

---

### O — Open/Closed
Open for extension, closed for modification.

**GSP providers:** When switching from ClearTax to MasterGST, add a new adapter — do not rewrite `EwayBillService`.

```typescript
// Define an interface
interface EwayBillProvider {
  generate(data: EwayBillInput): Promise<EwayBillResult>;
  cancel(ewbNumber: string): Promise<void>;
  getStatus(ewbNumber: string): Promise<EwayBillStatus>;
}

// Implement per provider
class ClearTaxAdapter implements EwayBillProvider { ... }
class MasterGSTAdapter implements EwayBillProvider { ... }

// EwayBillService depends on the interface, not the implementation
class EwayBillService {
  constructor(private provider: EwayBillProvider) {}
}
```

**Tax rates:** When GST rates change, update the database config table — do not change the code.

---

### L — Liskov Substitution
Any implementation of an interface must be fully substitutable.

```typescript
// Both adapters are fully interchangeable
const service = new EwayBillService(new ClearTaxAdapter());
const service = new EwayBillService(new MasterGSTAdapter());
// EwayBillService works identically with either
```

If swapping an implementation requires changing the calling code, the interface is badly designed.

---

### I — Interface Segregation
Keep interfaces small and focused. Do not force modules to implement methods they do not need.

```typescript
// ❌ Wrong — one fat interface
interface UserActions {
  createInvoice(): void;
  deleteUser(): void;      // staff should never have this
  manageRoles(): void;     // staff should never have this
}

// ✅ Correct — segregated
interface InvoiceActions { createInvoice(): void; }
interface UserManagement { deleteUser(): void; manageRoles(): void; }
```

---

### D — Dependency Inversion
High-level modules depend on abstractions, not concrete implementations.

```typescript
// ❌ Wrong — InvoiceService is tightly coupled to ClearTax
import { ClearTaxAdapter } from '../adapters/cleartax.adapter';

class InvoiceService {
  private gsp = new ClearTaxAdapter(); // cannot swap, cannot test
}

// ✅ Correct — inject the abstraction
class InvoiceService {
  constructor(
    private ewayBillProvider: EwayBillProvider,   // interface
    private notifier: NotificationAdapter,         // interface
    private invoiceRepo: InvoiceRepository,        // interface
  ) {}
}
```

This makes every service independently testable — inject mocks in tests, real implementations in production.

---

## 5. Design Patterns

### Repository Pattern — mandatory on all modules

Isolates all database access. Service layer never writes raw SQL or Prisma queries directly.

```typescript
// invoice.repository.ts
export class InvoiceRepository {
  async findById(id: string, companyId: string): Promise<Invoice | null> {
    return prisma.invoice.findFirst({ where: { id, companyId } });
  }
  async create(data: CreateInvoiceInput): Promise<Invoice> {
    return prisma.invoice.create({ data });
  }
}

// invoice.service.ts
export class InvoiceService {
  constructor(private repo: InvoiceRepository) {}

  async getInvoice(id: string, companyId: string) {
    const invoice = await this.repo.findById(id, companyId);
    if (!invoice) throw new AppError('INVOICE_NOT_FOUND', 404);
    return invoice;
  }
}
```

---

### Adapter Pattern — mandatory for all third-party integrations

Every external service is wrapped in an adapter. Core code never imports third-party SDKs directly.

```typescript
// shared/adapters/whatsapp.adapter.ts
export interface NotificationAdapter {
  send(to: string, templateName: string, params: object): Promise<void>;
}

export class MetaWhatsAppAdapter implements NotificationAdapter {
  async send(to: string, templateName: string, params: object) {
    // Meta Cloud API call here — isolated to this file
  }
}
```

---

### Strategy Pattern — for GST calculation

```typescript
// shared/utils/gst.calculator.ts
interface GSTStrategy {
  calculate(amount: number, rate: number): GSTBreakdown;
}

class IntraStateStrategy implements GSTStrategy {
  calculate(amount: number, rate: number): GSTBreakdown {
    const tax = amount * (rate / 100);
    return { cgst: tax / 2, sgst: tax / 2, igst: 0 };
  }
}

class InterStateStrategy implements GSTStrategy {
  calculate(amount: number, rate: number): GSTBreakdown {
    const tax = amount * (rate / 100);
    return { cgst: 0, sgst: 0, igst: tax };
  }
}

export class GSTCalculator {
  static calculate(
    amount: number,
    rate: number,
    sellerState: string,
    buyerState: string
  ): GSTBreakdown {
    const strategy = sellerState === buyerState
      ? new IntraStateStrategy()
      : new InterStateStrategy();
    return strategy.calculate(amount, rate);
  }
}
```

---

### Observer / Event Pattern — for stock ledger updates

Invoice service and PO service do not call stock ledger service directly. They emit events.

```typescript
// When invoice is finalized
eventBus.emit('invoice.finalized', { invoiceId, items });

// StockLedgerService listens
eventBus.on('invoice.finalized', async ({ invoiceId, items }) => {
  await stockLedgerService.decrementStock(items);
});

// When PO is received
eventBus.emit('po.received', { poId, items });

// StockLedgerService listens
eventBus.on('po.received', async ({ poId, items }) => {
  await stockLedgerService.incrementStock(items);
});
```

This keeps `InvoiceService` and `StockLedgerService` fully decoupled. Neither knows the other exists.

---

### Queue Pattern — for all external API calls

Any operation that calls a third-party API goes through BullMQ. Never synchronously in the request/response cycle.

```typescript
// In InvoiceService.finalize()
await invoiceRepo.updateStatus(id, 'finalized');

// Queue async jobs — do not await them
await whatsappQueue.add('send-invoice', { invoiceId, customerId });
await ewayBillQueue.add('generate-ewb', { invoiceId });

// Return immediately to client
return { success: true, invoiceId };
```

---

## 6. Code Principles & Non-Negotiables

### Never hardcode values that can change
```typescript
// ❌ Wrong
if (invoiceTotal > 50000) generateEwayBill();
const gstRate = 0.18;

// ✅ Correct
const EWAY_BILL_THRESHOLD = config.EWAY_BILL_THRESHOLD; // from env/db
const gstRate = await taxRateRepo.findByHSN(hsnCode);   // from database
```

### Soft deletes everywhere — never hard delete financial records
```typescript
// ❌ Wrong
await prisma.invoice.delete({ where: { id } });

// ✅ Correct
await prisma.invoice.update({
  where: { id },
  data: { deletedAt: new Date(), deletedBy: userId }
});
```

Add `deletedAt DateTime?` and `deletedBy String?` to every financial table in Prisma schema. All queries must filter `where: { deletedAt: null }`.

### Audit trail on all financial records
Every table that touches money or stock must have:
```prisma
createdAt   DateTime  @default(now())
updatedAt   DateTime  @updatedAt
createdBy   String    // userId from JWT
updatedBy   String    // userId from JWT
deletedAt   DateTime?
deletedBy   String?
```

### One source of truth for business logic
| Logic | Lives in | Nowhere else |
|---|---|---|
| GST calculation | `GSTCalculator` | ✅ |
| Stock increment/decrement | `StockLedgerService` | ✅ |
| Invoice number generation | `InvoiceService` | ✅ |
| JWT validation | `authenticate` middleware | ✅ |
| RBAC checks | `authorize` middleware | ✅ |

If you find yourself writing the same logic in two places, stop. Extract it.

### Validate at the boundary, trust inside
- Validate all incoming data at the route layer using Zod schemas
- Once inside the service layer, the data is trusted — do not re-validate
- Do not let unvalidated data reach the repository layer

### No silent failures
```typescript
// ❌ Wrong — swallows the error
try {
  await whatsappAdapter.send(...);
} catch (e) {
  // nothing — user never knows it failed
}

// ✅ Correct — log, update status, surface to user
try {
  await whatsappAdapter.send(...);
} catch (e) {
  logger.error({ err: e, invoiceId }, 'WhatsApp send failed');
  await notificationRepo.markFailed(notificationId, e.message);
  // User sees "WhatsApp delivery failed" in the UI
}
```

### Fail loudly in development, gracefully in production
```typescript
if (config.NODE_ENV === 'development') {
  // Let it throw — developer sees full stack trace
} else {
  // Catch, log full details, return clean error to client
  // Never expose stack traces to end users
}
```

---

## 7. Error Handling Standard

All API errors must follow this exact shape. No exceptions.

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

For validation errors, `field` contains the invalid field name:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "customerId must be a valid UUID.",
    "field": "customerId"
  }
}
```

### Standard error codes

| Code | HTTP Status | When |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Request body fails Zod schema |
| `UNAUTHORIZED` | 401 | Missing or invalid JWT |
| `TOKEN_EXPIRED` | 401 | JWT has expired |
| `FORBIDDEN` | 403 | Insufficient role/permission |
| `NOT_FOUND` | 404 | Resource does not exist |
| `DUPLICATE` | 409 | Unique constraint violation |
| `RATE_LIMITED` | 429 | Too many requests |
| `EXTERNAL_API_ERROR` | 502 | GSP or WhatsApp API call failed |
| `INTERNAL_ERROR` | 500 | Unhandled exception |

Use the `AppError` class for all thrown errors:

```typescript
// shared/errors/AppError.ts
export class AppError extends Error {
  constructor(
    public code: string,
    public statusCode: number,
    message: string,
    public field?: string
  ) {
    super(message);
  }
}

// Usage in service
throw new AppError('INVOICE_NOT_FOUND', 404, 'Invoice does not exist');
throw new AppError('VALIDATION_ERROR', 400, 'Invalid UUID', 'customerId');
```

---

## 8. Logging Standard

Use **Pino** for all logging. All logs are structured JSON — never `console.log` in production code.

### Log levels
| Level | When to use |
|---|---|
| `error` | Unhandled exceptions, external API failures, DB errors |
| `warn` | Retryable failures, approaching rate limits, deprecated usage |
| `info` | Request received, job started/completed, invoice finalized |
| `debug` | Detailed flow for debugging — disabled in production |

### What to always log
```typescript
// Every API request (handled by Fastify plugin automatically)
{ method, url, statusCode, responseTime, userId, companyId }

// Every error
{ err: error, userId, companyId, context: 'InvoiceService.finalize' }

// Every external API call
{ provider: 'cleartax', action: 'generateEwayBill', invoiceId, durationMs }

// Every job queue event
{ job: 'whatsapp.send', invoiceId, status: 'completed' | 'failed' }
```

### Never log
- Passwords
- JWT tokens
- API keys
- Full request bodies containing sensitive customer or financial data

---

## 9. Database Rules

### Migrations
- All schema changes go through Prisma migrations: `npx prisma migrate dev`
- Never edit the database directly, even in development
- Migration files are committed to the repo alongside the code change that requires them
- Migrations run automatically on deploy before the server starts

### Queries
- Always filter by `companyId` — extracted from JWT, never from request body
- Always filter by `deletedAt: null` — never return soft-deleted records
- Never write raw SQL unless Prisma cannot express the query
- All queries go in the repository layer — never in service or route files

### Stock ledger
- Never store `currentStock` as a mutable column
- Current stock = `SUM(quantityChange)` from the `StockLedger` table grouped by product
- Create a PostgreSQL view for this and use it for all stock-level reads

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
- Prisma model names: `PascalCase` (`Invoice`, `InvoiceItem`)
- Prisma field names: `camelCase` (`invoiceNumber`, `createdAt`)

---

## 10. API Conventions

### URL structure
```
GET    /v1/invoices              # list
POST   /v1/invoices              # create
GET    /v1/invoices/:id          # get one
PUT    /v1/invoices/:id          # update (full)
PATCH  /v1/invoices/:id          # update (partial)
DELETE /v1/invoices/:id          # soft delete
POST   /v1/invoices/:id/finalize # action
```

### Query parameters — all list endpoints must support
```
?page=1          # pagination, starts at 1
?limit=20        # items per page, max 100
?search=abc      # full-text search where applicable
?status=draft    # filter by status
?startDate=...   # date range filter
?endDate=...
```

### Success response shape
```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 145
  }
}
```

### Versioning rule
- All endpoints are under `/v1/`
- A breaking change (removing a field, changing a field type, changing behaviour) requires `/v2/`
- Adding a new optional field or new endpoint is NOT a breaking change — stays on `/v1/`

---

## 11. Testing Strategy

### What to test

| Layer | Tool | Coverage target |
|---|---|---|
| Unit — business logic | Jest | 80% of service layer |
| Unit — GST calculator | Jest | 100% — compliance critical |
| Unit — stock ledger writes | Jest | 100% — financial critical |
| Integration — API endpoints | Jest + Supertest | All happy paths + key error paths |
| E2E — critical flows | Playwright | Create invoice, record payment, receive PO |

### Non-negotiable unit tests
These must exist before the feature is considered done:

- `GSTCalculator` — intra-state produces CGST+SGST, inter-state produces IGST, exempt products produce zero tax
- `StockLedgerService` — PO receipt increments stock, invoice finalization decrements stock, manual adjustment works correctly
- `InvoiceService.finalize()` — invoice number is sequential, stock event is emitted, duplicate finalization is rejected

### Test database
- Integration tests use a separate PostgreSQL database (`billing_db_test`)
- Database is reset before each test suite
- Never run integration tests against the development or production database

---

## 12. Git Branching Strategy

```
main          ← production only. Protected. No direct pushes.
develop       ← integration branch. All features merge here first.
feature/*     ← one branch per task e.g. feature/invoice-creation
fix/*         ← bug fixes e.g. fix/gst-calculation-rounding
```

### Rules
- `main` and `develop` are protected branches — no direct pushes, ever
- Every feature/fix starts from `develop`, not `main`
- Pull requests are required to merge into `develop` — at least one reviewer
- PR title format: `[MODULE] Short description` e.g. `[INVOICE] Add GST tax breakdown to line items`
- Delete the feature branch after merging
- Commit messages follow Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`, `test:`

---

## 13. CI/CD Pipeline

### On every pull request → `develop`
```
1. Install dependencies
2. Run TypeScript type check
3. Run Zod schema validation tests
4. Run unit tests
5. Run integration tests (test DB)
6. Block merge if any step fails
```

### On merge to `develop` → auto deploy to staging
```
1. Run full test suite
2. Build Docker images
3. Push to registry
4. SSH into staging VPS
5. docker compose pull
6. npx prisma migrate deploy
7. docker compose up -d
```

### On merge to `main` → auto deploy to production
```
Same as staging deploy, but against production VPS.
Requires manual approval step in GitHub Actions before deploying.
```

---

## 14. Third-Party Integration Rules

### The golden rule
**No third-party API call ever happens synchronously in the request/response cycle.**

All external calls — GSP (e-way bill), Meta WhatsApp, PDF generation for large documents — go through the BullMQ job queue. The API responds immediately with `202 Accepted` and the job runs in the background.

### Retry policy
| Integration | Max retries | Backoff | On final failure |
|---|---|---|---|
| WhatsApp send | 3 | Exponential (1s, 5s, 30s) | Mark as failed, show in UI |
| E-Way Bill (GSP) | 5 | Exponential (2s, 10s, 60s) | Alert admin, manual retry option |
| PDF generation | 2 | Fixed 5s | Return error to user |

### Adapter interface — all integrations must implement one
```typescript
// Never import third-party SDKs outside of adapter files
// ❌ Wrong — importing Meta SDK directly in a service
import { WhatsAppAPI } from 'whatsapp-business-api';

// ✅ Correct — always through the adapter
import { notificationAdapter } from '../shared/adapters';
```

---

## 15. Security Rules

> The full security specification is in [API_Security_Guidelines.md](./API_Security_Guidelines.md).
> Below are the absolute non-negotiables as a quick reference.

- Every endpoint except `/auth/login` and `/auth/refresh` requires a valid JWT
- `companyId` always comes from the JWT — never from the request body or query params
- RBAC is enforced server-side on every route — not just hidden in the UI
- All tokens stored in `httpOnly` cookies (web) or Keychain/Keystore (mobile)
- All input validated with Zod before reaching the service layer
- All SQL via Prisma parameterised queries — no string concatenation
- All financial records use soft delete — never `DELETE` from the database
- HTTPS only — HTTP requests redirect to HTTPS via Nginx
- Rate limit: 5 login attempts per 15 minutes per IP

---

## Questions?

Raise architectural questions **before** implementation, not after. An architectural mistake caught in discussion takes 5 minutes to fix. The same mistake caught after 2 weeks of code takes days to unwind.

> *"The Architect defines the rules. The Team Lead enforces them. Every developer follows them."*
