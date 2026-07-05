# Integration Notes — Cross-Module Coordination

This document describes how the Company Module integrates with the Inventory Module and the Sales Module.

---

## Team Responsibilities

| Team Member | Module | Key Tables |
|-------------|--------|------------|
| **Ashwin** | Company & Admin | `company`, `users`, `vendors`, `expenses` |
| **You (Inventory)** | Inventory | `products`, `purchase_orders`, `po_items`, `stock_ledger` |
| **Rohit** | Sales & Invoicing | `customers`, `quotations`, `quotation_items`, `invoices`, `invoice_items`, `payments`, `e_way_bills` |

---

## Integration Point 1: Vendors → Inventory Module (Purchase Orders)

### How Vendors Connect to Purchase Orders

The Inventory Module's `purchase_orders.vendor_id` references `vendors(id)`. This is the primary cross-module dependency.

```mermaid
graph LR
    subgraph "Company Module (Ashwin)"
        V["vendors"]
        C["company"]
    end

    subgraph "Inventory Module"
        PO["purchase_orders"]
        POI["po_items"]
        P["products"]
    end

    PO -->|FK: vendor_id| V
    PO --> POI
    POI -->|FK: product_id| P
```

### Current State in Inventory Module

The Inventory Module has:
- A **stub vendors table** in `seeds/001_seed_vendors.sql`
- The FK constraint on `purchase_orders.vendor_id` is **commented out**

### Integration Steps

When merging the Company Module with the Inventory Module:

**Step 1: Drop the stub vendors table**
```sql
-- Remove the stub table created by the Inventory Module
DROP TABLE IF EXISTS vendors CASCADE;
```

**Step 2: Run Company Module migrations**
```sql
psql -d your_database -f company-module/migrations/001_create_extensions.sql
psql -d your_database -f company-module/migrations/002_create_enums.sql
psql -d your_database -f company-module/migrations/003_create_company.sql
psql -d your_database -f company-module/migrations/004_create_users.sql
psql -d your_database -f company-module/migrations/005_create_vendors.sql
psql -d your_database -f company-module/migrations/006_create_expenses.sql
```

**Step 3: Enable the FK constraint on purchase_orders**
```sql
ALTER TABLE purchase_orders
    ADD CONSTRAINT fk_po_vendor
    FOREIGN KEY (vendor_id)
    REFERENCES vendors(id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT;
```

**Step 4: Reseed with matching vendor UUIDs**

The Company Module's seed data uses the **same UUIDs** as the Inventory Module's stub vendors:

| Vendor | UUID |
|--------|------|
| Rajesh Office Supplies Pvt Ltd | `a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d` |
| Gupta Electronics & IT Solutions | `b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e` |
| Shree Balaji Furniture Works | `c3d4e5f6-a7b8-4c9d-0e1f-2a3b4c5d6e7f` |

This means the Inventory Module's purchase order seed data will reference valid vendors without modification.

---

## Integration Point 2: Vendors → Sales Module (Invoices & Payments)

### Expected Connections

Rohit's Sales Module may reference the Company Module in these ways:

| Sales Table | Company Table | Relationship |
|-------------|---------------|-------------|
| `invoices` | `company` | Invoice header shows company details (seller) |
| `payments` | `company` | Payments are received by the company |
| `e_way_bills` | `company` | E-Way bills require company GSTIN and address |

### E-Way Bill Integration

E-Way bills require the company's GSTIN and address:

```sql
-- Fetch company details for E-Way bill generation
SELECT
    c.company_name,
    c.gstin,
    c.address,
    c.city,
    c.state,
    c.pincode
FROM
    company c
WHERE
    c.id = :company_id;
```

---

## Integration Point 3: Company as Root Entity

The `company` table is the root entity. All data in the system is scoped to a company:

```mermaid
graph TD
    C["company"] --> U["users"]
    C --> V["vendors"]
    C --> E["expenses"]
    V --> PO["purchase_orders (Inventory)"]
    PO --> POI["po_items (Inventory)"]
    V --> EX["expenses"]
```

### Key Agreement Points

1. **Company table is owned by Ashwin** (this module)
2. All modules should scope data by `company_id`
3. The company's `state` field determines intra/inter-state GST treatment
4. The company's `gstin` appears on all invoices and E-Way bills

---

## Integration Point 4: Users → All Modules

The `users` table provides authentication and authorisation across the entire system:

| Feature | Description |
|---------|-------------|
| **Authentication** | `email` + `password_hash` for login |
| **Role-Based Access** | `role` determines what the user can do |
| **Audit Context** | Other modules can reference `users.id` for created_by/approved_by |

### Future Audit Fields

When the application matures, other modules may want to add audit columns like:

```sql
-- Example: Adding audit columns to purchase_orders
ALTER TABLE purchase_orders
    ADD COLUMN created_by UUID REFERENCES users(id);
```

> **Note**: These audit columns are NOT part of the current schema. They are suggested for future integration.

---

## Merged Database Schema

### Full Merge Order

When deploying all three modules together on a fresh database, run migrations in this order:

| Step | File | Module | Owner |
|------|------|--------|-------|
| 1 | `company-module/migrations/001_create_extensions.sql` | Company | Ashwin |
| 2 | `company-module/migrations/002_create_enums.sql` | Company | Ashwin |
| 3 | `company-module/migrations/003_create_company.sql` | Company | Ashwin |
| 4 | `company-module/migrations/004_create_users.sql` | Company | Ashwin |
| 5 | `company-module/migrations/005_create_vendors.sql` | Company | Ashwin |
| 6 | `company-module/migrations/006_create_expenses.sql` | Company | Ashwin |
| 7 | `inventory-module/migrations/001_create_extensions.sql` | Inventory | — |
| 8 | `inventory-module/migrations/002_create_enums.sql` | Inventory | — |
| 9 | `inventory-module/migrations/003_create_products.sql` | Inventory | — |
| 10 | `inventory-module/migrations/004_create_purchase_orders.sql` | Inventory | — |
| 11 | Enable FK: `purchase_orders.vendor_id → vendors(id)` | Inventory | — |
| 12 | `inventory-module/migrations/005_create_po_items.sql` | Inventory | — |
| 13 | `inventory-module/migrations/006_create_stock_ledger.sql` | Inventory | — |
| 14 | Rohit's Sales Module migrations (in order) | Sales | Rohit |

> **Note**: Step 7 (`001_create_extensions.sql`) is idempotent — running it again after step 1 is safe because `CREATE EXTENSION IF NOT EXISTS` is used.

### Enable FK Script (Step 11)

Save this as `enable_vendor_fk.sql` and run after step 10:

```sql
BEGIN;

ALTER TABLE purchase_orders
    ADD CONSTRAINT fk_po_vendor
    FOREIGN KEY (vendor_id)
    REFERENCES vendors(id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT;

COMMIT;
```

---

## Seed Data Compatibility

### Vendor UUID Matching

The Company Module's seed data intentionally uses the **same UUIDs** for the first 3 vendors as the Inventory Module's stub data. This ensures:

1. No UUID conflicts when merging
2. Existing purchase orders point to valid vendors
3. No need to re-seed the Inventory Module

### Seed Order for Merged Database

```bash
# 1. Company Module seeds
psql -d your_database -f company-module/seeds/seed_data.sql

# 2. Inventory Module seeds (skip 001_seed_vendors.sql — use Ashwin's vendors instead)
psql -d your_database -f inventory-module/seeds/002_seed_products.sql
psql -d your_database -f inventory-module/seeds/003_seed_purchase_orders.sql
psql -d your_database -f inventory-module/seeds/004_seed_stock_ledger.sql

# 3. Rohit's Sales Module seeds
# psql -d your_database -f sales-module/seeds/...
```

---

## API Contract Suggestions

If the team builds a REST API, here are suggested endpoints for the Company Module:

| Method | Endpoint | Description | Role Required |
|--------|----------|-------------|---------------|
| GET | `/api/company` | Get company details | Any |
| PUT | `/api/company` | Update company details | ADMIN |
| GET | `/api/users` | List all users | ADMIN, MANAGER |
| POST | `/api/users` | Create a new user | ADMIN |
| PATCH | `/api/users/:id` | Update user role/status | ADMIN |
| GET | `/api/vendors` | List all vendors | Any |
| POST | `/api/vendors` | Create a new vendor | ADMIN, MANAGER, ACCOUNTANT |
| PUT | `/api/vendors/:id` | Update vendor details | ADMIN, MANAGER, ACCOUNTANT |
| GET | `/api/expenses` | List expenses | Any (filtered by role) |
| POST | `/api/expenses` | Create an expense | Any |
| PATCH | `/api/expenses/:id/submit` | Submit for approval | Creator |
| PATCH | `/api/expenses/:id/approve` | Approve expense | MANAGER, ADMIN |
| PATCH | `/api/expenses/:id/reject` | Reject expense | MANAGER, ADMIN |
| PATCH | `/api/expenses/:id/pay` | Mark as paid | ACCOUNTANT, ADMIN |
