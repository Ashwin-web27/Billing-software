# Inventory Module — Billing & Inventory Management Software

A production-ready PostgreSQL inventory module for Indian SME businesses with full GST compliance.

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
psql -d your_database -f migrations/003_create_products.sql
psql -d your_database -f migrations/004_create_purchase_orders.sql
psql -d your_database -f migrations/005_create_po_items.sql
psql -d your_database -f migrations/006_create_stock_ledger.sql
```

**Option B — One-shot setup:**

```bash
psql -d your_database -f schema/full_schema.sql
```

### Load Sample Data

```bash
psql -d your_database -f seeds/001_seed_vendors.sql
psql -d your_database -f seeds/002_seed_products.sql
psql -d your_database -f seeds/003_seed_purchase_orders.sql
psql -d your_database -f seeds/004_seed_stock_ledger.sql
```

### Run Test Queries

```bash
psql -d your_database -f tests/01_current_stock.sql
psql -d your_database -f tests/02_low_stock_products.sql
psql -d your_database -f tests/03_purchase_history.sql
psql -d your_database -f tests/04_stock_movement_history.sql
psql -d your_database -f tests/05_inventory_valuation.sql
psql -d your_database -f tests/06_reorder_suggestions.sql
```

---

## Module Overview

This module manages the **inventory lifecycle** for an Indian SME billing system:

1. **Products** — Master catalogue with HSN/SAC codes and GST rates
2. **Purchase Orders** — Track procurement from vendors with CGST/SGST/IGST
3. **PO Items** — Line items for each PO with GST rate snapshots
4. **Stock Ledger** — Immutable audit trail of every stock movement

### Key Design Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Primary Keys | UUID v4 | Distributed-safe, no merge conflicts |
| SKU / Barcode | Case-insensitive (citext) | Prevents duplicate entries like "sku-001" vs "SKU-001" |
| Stock Tracking | Signed `quantity_change` in ledger | `SUM()` gives current stock; full audit trail |
| GST on PO Items | Snapshot (`gst_rate_snapshot`) | Immune to future rate changes |
| Vendor FK | Deferred (commented out) | Can run independently before Ashwin's table exists |

---

## Folder Structure

```
inventory-module/
│
├── README.md                          ← This file
│
├── migrations/                        ← Incremental DDL scripts (run in order)
│   ├── 001_create_extensions.sql      ← uuid-ossp, citext
│   ├── 002_create_enums.sql           ← po_status, stock_transaction_type, stock_reference_type
│   ├── 003_create_products.sql        ← Products table + indexes + trigger
│   ├── 004_create_purchase_orders.sql ← Purchase Orders + indexes
│   ├── 005_create_po_items.sql        ← PO line items + indexes
│   └── 006_create_stock_ledger.sql    ← Stock ledger + indexes
│
├── schema/                            ← Combined DDL for one-shot setup
│   └── full_schema.sql
│
├── seeds/                             ← Sample data (run in order)
│   ├── 001_seed_vendors.sql           ← 3 stub vendors (replace with Ashwin's)
│   ├── 002_seed_products.sql          ← 10 Indian SME products
│   ├── 003_seed_purchase_orders.sql   ← 5 POs in various states
│   └── 004_seed_stock_ledger.sql      ← 20 stock movement entries
│
├── tests/                             ← Verification SQL queries
│   ├── 01_current_stock.sql           ← Current stock per product
│   ├── 02_low_stock_products.sql      ← Products below reorder level
│   ├── 03_purchase_history.sql        ← PO history with vendor details
│   ├── 04_stock_movement_history.sql  ← Stock ledger with running balance
│   ├── 05_inventory_valuation.sql     ← Inventory value at cost & selling
│   └── 06_reorder_suggestions.sql     ← Reorder recommendations
│
└── docs/                              ← Documentation
    ├── table_reference.md             ← Column specs, constraints, ER diagram
    ├── business_logic.md              ← GST rules, PO lifecycle, workflows
    └── integration_notes.md           ← How to integrate with Rohit & Ashwin
```

---

## Migration Order

Migrations must be run in numerical order due to foreign key dependencies:

```
001_create_extensions     ← No dependencies
002_create_enums          ← No dependencies
003_create_products       ← Depends on: 001 (uuid-ossp, citext)
004_create_purchase_orders ← Depends on: 001, 002 (uuid-ossp, po_status)
005_create_po_items       ← Depends on: 003, 004 (products, purchase_orders)
006_create_stock_ledger   ← Depends on: 001, 002, 003 (uuid-ossp, enums, products)
```

---

## Team Responsibilities

| Team Member | Module | Tables |
|-------------|--------|--------|
| **You** | Inventory | `products`, `purchase_orders`, `po_items`, `stock_ledger` |
| **Rohit** | Invoicing | `customers`, `quotations`, `quotation_items`, `invoices`, `invoice_items`, `payments`, `e_way_bills` |
| **Ashwin** | Company & Admin | `company`, `users`, `vendors`, `expenses` |

### Integration Summary

- **Purchase Order → Stock Ledger**: +stock when goods received
- **Invoice → Stock Ledger**: −stock when goods sold
- **Sales Return → Stock Ledger**: +stock when customer returns goods
- **Damage → Stock Ledger**: −stock when goods written off

See `docs/integration_notes.md` for detailed SQL examples and merge coordination.

---

## GST Compliance

This module supports Indian GST requirements:

- **HSN/SAC codes** on every product
- **CGST/SGST** split for intra-state transactions
- **IGST** for inter-state transactions
- **GST rate snapshot** in PO line items to preserve historical rates
- **Standard GST slabs**: 0%, 5%, 12%, 18%, 28%

---

## License

Internal project — Billing & Inventory Management Software.
