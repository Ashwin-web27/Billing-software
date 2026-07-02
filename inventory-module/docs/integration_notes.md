# Integration Notes — Cross-Module Coordination

This document describes how the Inventory Module integrates with other team members' modules.

---

## Team Responsibilities

| Team Member | Module | Key Tables |
|-------------|--------|------------|
| **You** | Inventory | `products`, `purchase_orders`, `po_items`, `stock_ledger` |
| **Rohit** | Invoicing | `customers`, `quotations`, `quotation_items`, `invoices`, `invoice_items`, `payments`, `e_way_bills` |
| **Ashwin** | Company & Admin | `company`, `users`, `vendors`, `expenses` |

---

## Integration Point 1: Rohit's Invoice Module → Stock Ledger

### How Invoices Reduce Stock

When Rohit's module creates an invoice for a customer sale, it must insert a corresponding `stock_ledger` entry for **each product sold**.

```sql
-- Rohit's module should execute this for EACH invoice item:
INSERT INTO stock_ledger (
    product_id,
    transaction_type,
    reference_type,
    reference_id,
    quantity_change
) VALUES (
    :product_id,          -- UUID of the product being sold
    'SALE',               -- Transaction type
    'INVOICE',            -- Reference type
    :invoice_id,          -- UUID of the invoice
    -:quantity_sold        -- NEGATIVE value (stock decreases)
);
```

### Stock Validation Before Invoice

Before creating an invoice, Rohit's module should **check available stock**:

```sql
-- Check if sufficient stock exists
SELECT
    COALESCE(SUM(quantity_change), 0) AS current_stock
FROM
    stock_ledger
WHERE
    product_id = :product_id;

-- Only create invoice if current_stock >= quantity_to_sell
```

> **Recommendation**: Wrap the stock check + invoice creation + stock ledger insert in a **single transaction** to prevent race conditions.

```sql
BEGIN;

-- Step 1: Lock the product's stock rows
SELECT COALESCE(SUM(quantity_change), 0) AS current_stock
FROM stock_ledger
WHERE product_id = :product_id
FOR UPDATE;

-- Step 2: Validate
-- (App layer: if current_stock < quantity_to_sell, ROLLBACK)

-- Step 3: Create invoice and invoice_items
INSERT INTO invoices (...) VALUES (...);
INSERT INTO invoice_items (...) VALUES (...);

-- Step 4: Insert stock ledger entry
INSERT INTO stock_ledger (
    product_id, transaction_type, reference_type, reference_id, quantity_change
) VALUES (
    :product_id, 'SALE', 'INVOICE', :invoice_id, -:quantity_sold
);

COMMIT;
```

---

## Integration Point 2: Sales Returns → Stock Ledger

When a customer returns goods, Rohit's module should add stock back:

```sql
INSERT INTO stock_ledger (
    product_id,
    transaction_type,
    reference_type,
    reference_id,
    quantity_change
) VALUES (
    :product_id,
    'RETURN',                -- Transaction type
    'SALES_RETURN',          -- Reference type
    :return_note_id,         -- UUID of the return/credit note
    +:quantity_returned       -- POSITIVE value (stock increases)
);
```

---

## Integration Point 3: Ashwin's Vendors Table

### Current State

The `purchase_orders.vendor_id` column references Ashwin's `vendors` table. Currently:

- The foreign key constraint is **commented out** in the migration
- A **stub vendors table** is created in `seeds/001_seed_vendors.sql` for development

### Integration Steps

When Ashwin's `vendors` migration is ready:

1. **Drop the stub table** (if it exists):
   ```sql
   DROP TABLE IF EXISTS vendors CASCADE;
   ```

2. **Run Ashwin's vendors migration** to create the proper table

3. **Add the foreign key constraint**:
   ```sql
   ALTER TABLE purchase_orders
       ADD CONSTRAINT fk_po_vendor
       FOREIGN KEY (vendor_id)
       REFERENCES vendors(id)
       ON UPDATE CASCADE
       ON DELETE RESTRICT;
   ```

4. **Update seed data**: Ensure the vendor UUIDs in `003_seed_purchase_orders.sql` match Ashwin's vendor seed data (or reseed).

---

## Integration Point 4: Products as Shared Reference

Both the Inventory module and Rohit's Invoice module reference the `products` table:

```mermaid
graph LR
    subgraph "Inventory Module (You)"
        PO["purchase_orders"]
        POI["po_items"]
        SL["stock_ledger"]
    end

    subgraph "Shared"
        P["products"]
    end

    subgraph "Invoice Module (Rohit)"
        INV["invoices"]
        II["invoice_items"]
    end

    subgraph "Admin Module (Ashwin)"
        V["vendors"]
    end

    POI -->|FK| P
    SL -->|FK| P
    II -->|FK| P
    PO -->|FK| V
```

### Key Agreement Points

1. **Products table is owned by the Inventory Module** (you)
2. Rohit's `invoice_items` should reference `products(id)` with `ON DELETE RESTRICT`
3. GST rate should be **snapshot** in both `po_items` and `invoice_items` — do not rely on `products.gst_rate` for historical records
4. `products.selling_price` is the **default** selling price — invoices may override this per customer

---

## Stock Flow Summary

```mermaid
flowchart TD
    A["Purchase Order Created"] --> B["Goods Received (GRN)"]
    B --> C["Stock Ledger: +stock\n(PURCHASE)"]
    
    D["Customer Invoice Created"] --> E["Stock Ledger: -stock\n(SALE)"]
    
    F["Customer Returns Goods"] --> G["Stock Ledger: +stock\n(RETURN)"]
    
    H["Goods Damaged / Lost"] --> I["Stock Ledger: -stock\n(DAMAGE)"]
    
    J["Physical Count Adjustment"] --> K["Stock Ledger: +/- stock\n(ADJUSTMENT)"]
    
    L["System Onboarding"] --> M["Stock Ledger: +stock\n(OPENING_STOCK)"]

    C --> N["Current Stock =\nSUM of all quantity_change"]
    E --> N
    G --> N
    I --> N
    K --> N
    M --> N
```

---

## Merge Coordination Checklist

When merging all three modules together, follow this order:

| Step | Action | Owner |
|------|--------|-------|
| 1 | Run `001_create_extensions.sql` | You |
| 2 | Run `002_create_enums.sql` | You |
| 3 | Run Ashwin's `vendors` migration | Ashwin |
| 4 | Run `003_create_products.sql` | You |
| 5 | Run `004_create_purchase_orders.sql` (uncomment vendor FK) | You |
| 6 | Run `005_create_po_items.sql` | You |
| 7 | Run `006_create_stock_ledger.sql` | You |
| 8 | Run Rohit's `customers` migration | Rohit |
| 9 | Run Rohit's `invoices` + `invoice_items` migrations | Rohit |
| 10 | Run Ashwin's remaining migrations | Ashwin |

---

## API Contract Suggestions

If the team builds a REST API, here are suggested endpoints for stock-related operations:

| Method | Endpoint | Description | Owner |
|--------|----------|-------------|-------|
| GET | `/api/products/:id/stock` | Get current stock level | Inventory |
| GET | `/api/products/low-stock` | List products below reorder level | Inventory |
| POST | `/api/stock-ledger` | Record a stock movement | Inventory |
| GET | `/api/stock-ledger?product_id=X` | Get movement history | Inventory |
| POST | `/api/invoices` | Create invoice (must deduct stock) | Rohit |
| POST | `/api/returns` | Process return (must add stock) | Rohit |
