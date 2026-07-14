# Company Module — Billing & Inventory Management Software

A production-ready PostgreSQL company & expense management module for Indian SME businesses with full GST compliance.

---

## Quick Start

### Prerequisites

- PostgreSQL 14+ installed and running
- `psql` CLI available on PATH
- A database created for the project

### Setup (Fresh Database)

**Option A — Run all migrations individually (recommended):**

```bash
psql -d your_database -f migrations/001_create_extensions.sql
psql -d your_database -f migrations/002_create_enums.sql
psql -d your_database -f migrations/003_create_company.sql
psql -d your_database -f migrations/004_create_users.sql
psql -d your_database -f migrations/005_create_vendors.sql
psql -d your_database -f migrations/006_create_expenses.sql
```

**Option B — One-shot setup:**

```bash
psql -d your_database -f schema/full_schema.sql
```

### Load Sample Data

```bash
psql -d your_database -f seeds/seed_data.sql
```

### Run Test Queries

```bash
psql -d your_database -f tests/01_company.sql
psql -d your_database -f tests/02_users.sql
psql -d your_database -f tests/03_vendors.sql
psql -d your_database -f tests/04_expenses.sql
psql -d your_database -f tests/05_reports.sql
psql -d your_database -f tests/06_validation.sql
```

---

## Module Overview

This module manages the **company administration & expense tracking** for an Indian SME billing system:

1. **Company** — Master business entity with GSTIN, PAN, and registered address
2. **Users** — System users with role-based access control (ADMIN, MANAGER, ACCOUNTANT, STAFF)
3. **Vendors** — Supplier master with GST registration and address details
4. **Expenses** — Business expense tracking with approval workflow

### Key Design Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Primary Keys | UUID v4 | Distributed-safe, no merge conflicts |
| Email | Case-insensitive (citext) | Prevents duplicate entries like "User@Co.in" vs "user@co.in" |
| Vendor GSTIN | Nullable | Supports both registered and unregistered vendors |
| Expense Workflow | 5-state enum | DRAFT → SUBMITTED → APPROVED/REJECTED → PAID |
| Vendor UUIDs | Matched with Inventory Module | Seamless merge — no UUID conflicts |

---

## Folder Structure

```
company-module/
│
├── README.md                          ← This file
│
├── migrations/                        ← Incremental DDL scripts (run in order)
│   ├── 001_create_extensions.sql      ← uuid-ossp, citext
│   ├── 002_create_enums.sql           ← user_role, user_status, expense_status, expense_category
│   ├── 003_create_company.sql         ← Company table + constraints
│   ├── 004_create_users.sql           ← Users table + indexes + RBAC
│   ├── 005_create_vendors.sql         ← Vendors table + indexes
│   └── 006_create_expenses.sql        ← Expenses table + indexes + workflow
│
├── schema/                            ← Combined DDL for one-shot setup
│   └── full_schema.sql
│
├── seeds/                             ← Sample data
│   └── seed_data.sql                  ← 1 company, 5 users, 10 vendors, 20 expenses
│
├── tests/                             ← Verification SQL queries
│   ├── 01_company.sql                 ← Company record validation
│   ├── 02_users.sql                   ← User roles, status, email checks
│   ├── 03_vendors.sql                 ← Vendor GST status, state distribution
│   ├── 04_expenses.sql                ← Expense reports by category/status
│   ├── 05_reports.sql                 ← Cross-table business reports
│   └── 06_validation.sql             ← Constraint enforcement tests
│
└── docs/                              ← Documentation
    ├── table_reference.md             ← Column specs, constraints, ER diagram
    ├── business_logic.md              ← Expense workflow, GST rules, RBAC
    └── integration_notes.md           ← How to merge with Inventory & Sales
```

---

## Migration Order

Migrations must be run in numerical order due to foreign key dependencies:

```
001_create_extensions      ← No dependencies
002_create_enums           ← No dependencies
003_create_company         ← Depends on: 001 (uuid-ossp)
004_create_users           ← Depends on: 001, 002, 003 (uuid-ossp, citext, enums, company)
005_create_vendors         ← Depends on: 001, 003 (uuid-ossp, citext, company)
006_create_expenses        ← Depends on: 001, 002, 003, 005 (uuid-ossp, enums, company, vendors)
```

---

## Team Responsibilities

| Team Member | Module | Tables |
|-------------|--------|--------|
| **Ashwin** | Company & Admin | `company`, `users`, `vendors`, `expenses` |
| **You** | Inventory | `products`, `purchase_orders`, `po_items`, `stock_ledger` |
| **Rohit** | Invoicing | `customers`, `quotations`, `quotation_items`, `invoices`, `invoice_items`, `payments`, `e_way_bills` |

### Integration Summary

- **Vendors → Purchase Orders**: `purchase_orders.vendor_id` references `vendors(id)`
- **Company → Invoices**: Invoice headers include company GSTIN and address
- **Company → E-Way Bills**: E-Way bills require company GSTIN, state, pincode
- **Users → All Modules**: `users.id` can be used for audit (created_by, approved_by)

See `docs/integration_notes.md` for detailed merge instructions and SQL examples.

---

## Seed Data Summary

| Entity | Count | Details |
|--------|-------|---------|
| Company | 1 | Shree Krishna Enterprises Pvt Ltd, Mumbai |
| Users | 5 | 1 Admin, 1 Manager, 1 Accountant, 2 Staff (1 inactive) |
| Vendors | 10 | 9 registered + 1 unregistered, across 9 Indian states |
| Expenses | 20 | All 10 categories, all 5 statuses represented |

### Vendor UUID Compatibility

The first 3 vendor UUIDs match the Inventory Module's stub vendors:

| Vendor | Shared UUID |
|--------|-------------|
| Rajesh Office Supplies | `a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d` |
| Gupta Electronics | `b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e` |
| Shree Balaji Furniture | `c3d4e5f6-a7b8-4c9d-0e1f-2a3b4c5d6e7f` |

---

## GST Compliance

This module supports Indian GST requirements:

- **GSTIN validation** — 15-character format enforced by CHECK constraint
- **PAN validation** — 10-character format enforced
- **Intra/Inter-State determination** — via `company.state` vs `vendor.state`
- **GST Input Tax Credit** — `expenses.gst_amount` tracks claimable GST
- **Registered vs Unregistered vendors** — GSTIN is nullable for unregistered suppliers

---

## License

Internal project — Billing & Inventory Management Software.
