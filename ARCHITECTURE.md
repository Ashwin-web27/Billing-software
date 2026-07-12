# System Architecture & Folder Layout

This document describes the structure and architecture of the Billing & Inventory Software codebase. The project has been restructured from a flat layout into a modern monorepo modular architecture.

## Monorepo Folder Structure

```
billing-software/
├── apps/
│   ├── api/                            # Python FastAPI backend
│   │   ├── app/
│   │   │   ├── modules/                # Domain-driven feature modules
│   │   │   │   ├── auth/               # Authentication router, services, schemas
│   │   │   │   ├── company/            # Company settings & profile
│   │   │   │   ├── customers/          # Customer profiles & database
│   │   │   │   ├── dashboard/          # Aggregated dashboard metrics
│   │   │   │   ├── expenses/           # Business expense tracking
│   │   │   │   ├── eway_bill/          # E-Way Bill transport compliance
│   │   │   │   ├── gst/                # Tax configuration & GST rates
│   │   │   │   ├── inventory/          # Stock ledger & valuation
│   │   │   │   ├── invoices/           # Invoicing, line items & tracking
│   │   │   │   ├── payments/           # Invoice payment tracking
│   │   │   │   ├── products/           # Product catalogue & HSN codes
│   │   │   │   ├── purchase_orders/    # Purchase order lifecycle
│   │   │   │   ├── quotations/         # Quotations & sales offers
│   │   │   │   ├── reports/            # Financial & GST tax reports
│   │   │   │   ├── setup/              # First-time app initialization
│   │   │   │   ├── uploads/            # File attachment handling
│   │   │   │   ├── users/              # User profiles & management
│   │   │   │   ├── vendors/            # Vendor database & details
│   │   │   │   └── whatsapp/           # Meta Cloud API WhatsApp services
│   │   │   │
│   │   │   ├── shared/                 # Shared layers across feature modules
│   │   │   │   ├── middleware/         # Auth verification, rate limiting, logging
│   │   │   │   ├── adapters/           # WhatsApp & GSP (E-Way bill) external integrations
│   │   │   │   ├── utils/              # Calculation helpers, generators (PDF, barcodes)
│   │   │   │   └── errors/             # Custom exception classes & handlers
│   │   │   │
│   │   │   ├── jobs/                   # Background & scheduled task handlers (Celery/scheduler)
│   │   │   ├── db/                     # DB session factory and SQLAlchemy ORM models
│   │   │   ├── config.py               # Application configuration and schema validation
│   │   │   └── main.py                 # FastAPI application factory entrypoint
│   │   ├── alembic/                    # Database migrations versioning
│   │   └── tests/                      # Unit & integration pytest suite
│   │
│   └── web/                            # React (Vite) single page application
│       ├── src/
│       │   ├── modules/                # Mirroring API modules structure
│       │   ├── components/             # Reusable UI component library (MUI)
│       │   ├── hooks/                  # TanStack React Query data fetching hooks
│       │   ├── store/                  # Zustand global state management stores
│       │   ├── types/                  # Local TypeScript type declarations
│       │   └── lib/                    # Axios clients & networking configuration
│       └── tests/                      # Frontend unit & e2e testing
│
├── packages/                           # Shared workspaces across frontend/mobile applications
│   └── shared/
│       ├── types/                      # Shared TypeScript model types
│       ├── validators/                 # Shared schemas (e.g. Zod validators)
│       └── constants/                  # Shared GST rates, states, status enums
│
├── docker/                             # Docker deployment configurations
│   ├── docker-compose.yml              # Production Docker Compose orchestration
│   ├── docker-compose.local.yml        # Local development Postgres and backend setup
│   └── nginx/                          # Nginx reverse proxy configuration
│
└── .env.example                        # Root template for environment configuration
```

## Key Architectural Guidelines

1. **Feature Module Design Pattern**:
   Each domain-driven directory under `apps/api/app/modules/` contains self-contained logic:
   - `router.py` - FastAPI route handlers & definitions.
   - `service.py` - Core business processes and rules.
   - `repository.py` - CRUD operations and SQL querying.
   - `schemas.py` - Pydantic request and response models.

2. **Database Models Registry**:
   All database ORM models are registered in `apps/api/app/db/models/` and referenced from `apps/api/app/db/models/__init__.py` to ensure Alembic autogenerates migrations reliably.

3. **Separation of Concerns**:
   - Infrastructure-specific utilities like PDF rendering, rate limiting, and request logging are kept inside `apps/api/app/shared/`.
   - Business calculations (like GST splits) are kept inside dedicated services/utilities to maintain single sources of truth.
