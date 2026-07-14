# Table Reference — Inventory Module

## Entity-Relationship Diagram

```mermaid
erDiagram
    VENDORS ||--o{ PURCHASE_ORDERS : "supplies"
    PURCHASE_ORDERS ||--|{ PO_ITEMS : "contains"
    PRODUCTS ||--o{ PO_ITEMS : "ordered in"
    PRODUCTS ||--o{ STOCK_LEDGER : "tracked in"

    PRODUCTS {
        uuid id PK
        citext sku UK
        citext barcode UK
        varchar product_name
        varchar hsn_sac_code
        numeric gst_rate
        numeric cost_price
        numeric selling_price
        integer reorder_level
        varchar unit_of_measure
        timestamptz created_at
        timestamptz updated_at
    }

    PURCHASE_ORDERS {
        uuid id PK
        uuid vendor_id FK
        varchar po_number UK
        date po_date
        po_status status
        numeric subtotal
        numeric cgst
        numeric sgst
        numeric igst
        numeric total_amount
        timestamptz created_at
    }

    PO_ITEMS {
        uuid id PK
        uuid purchase_order_id FK
        uuid product_id FK
        integer quantity
        numeric unit_price
        numeric gst_rate_snapshot
        numeric tax_amount
        numeric line_total
    }

    STOCK_LEDGER {
        uuid id PK
        uuid product_id FK
        stock_transaction_type transaction_type
        stock_reference_type reference_type
        uuid reference_id
        integer quantity_change
        timestamptz created_at
    }

    VENDORS {
        uuid id PK
        varchar vendor_name
        varchar gstin
        varchar city
        varchar state
    }
```

> **Note**: The `VENDORS` table is managed by **Ashwin**. It is shown here only for relationship context. The vendor FK on `purchase_orders` is deferred until Ashwin's migration is integrated.

---

## Table: `products`

Master product catalogue with Indian GST compliance fields.

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| `id` | UUID | NO | `uuid_generate_v4()` | Primary key |
| `sku` | CITEXT | NO | — | Stock Keeping Unit (unique, case-insensitive) |
| `barcode` | CITEXT | YES | — | EAN/UPC barcode (unique, case-insensitive) |
| `product_name` | VARCHAR(255) | NO | — | Display name of the product |
| `hsn_sac_code` | VARCHAR(10) | NO | — | HSN code (goods) or SAC code (services) per Indian GST |
| `gst_rate` | NUMERIC(5,2) | NO | — | GST percentage: 0, 5, 12, 18, or 28 |
| `cost_price` | NUMERIC(12,2) | NO | 0.00 | Purchase cost per unit (INR, ex-GST) |
| `selling_price` | NUMERIC(12,2) | NO | 0.00 | Selling price per unit (INR, ex-GST) |
| `reorder_level` | INTEGER | NO | 0 | Minimum stock level below which a reorder is triggered |
| `unit_of_measure` | VARCHAR(20) | NO | 'PCS' | Unit: PCS, KG, LTR, MTR, BOX, PACK, SET, PAIR, DZN |
| `created_at` | TIMESTAMPTZ | NO | `NOW()` | Record creation timestamp |
| `updated_at` | TIMESTAMPTZ | NO | `NOW()` | Auto-updated on row modification |

### Constraints
| Name | Type | Rule |
|------|------|------|
| `uq_products_sku` | UNIQUE | `sku` must be unique |
| `uq_products_barcode` | UNIQUE | `barcode` must be unique (NULLs allowed) |
| `chk_products_gst_rate` | CHECK | `0 ≤ gst_rate ≤ 100` |
| `chk_products_cost_price` | CHECK | `cost_price ≥ 0` |
| `chk_products_sell_price` | CHECK | `selling_price ≥ 0` |
| `chk_products_reorder` | CHECK | `reorder_level ≥ 0` |

### Indexes
| Name | Columns | Type |
|------|---------|------|
| `idx_products_hsn_sac_code` | `hsn_sac_code` | B-tree |
| `idx_products_gst_rate` | `gst_rate` | B-tree |

---

## Table: `purchase_orders`

Purchase orders placed with vendors, with full GST tax breakdown (CGST/SGST/IGST).

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| `id` | UUID | NO | `uuid_generate_v4()` | Primary key |
| `vendor_id` | UUID | NO | — | FK → `vendors(id)` (deferred) |
| `po_number` | VARCHAR(50) | NO | — | Human-readable PO number (e.g. PO-2026-0001) |
| `po_date` | DATE | NO | `CURRENT_DATE` | Date the PO was raised |
| `status` | `po_status` | NO | 'DRAFT' | Lifecycle status |
| `subtotal` | NUMERIC(14,2) | NO | 0.00 | Sum of line totals before tax |
| `cgst` | NUMERIC(14,2) | NO | 0.00 | Central GST (intra-state) |
| `sgst` | NUMERIC(14,2) | NO | 0.00 | State GST (intra-state) |
| `igst` | NUMERIC(14,2) | NO | 0.00 | Integrated GST (inter-state) |
| `total_amount` | NUMERIC(14,2) | NO | 0.00 | Grand total = subtotal + taxes |
| `created_at` | TIMESTAMPTZ | NO | `NOW()` | Record creation timestamp |

### Constraints
| Name | Type | Rule |
|------|------|------|
| `uq_po_number` | UNIQUE | `po_number` must be unique |
| `chk_po_subtotal` | CHECK | `subtotal ≥ 0` |
| `chk_po_cgst` | CHECK | `cgst ≥ 0` |
| `chk_po_sgst` | CHECK | `sgst ≥ 0` |
| `chk_po_igst` | CHECK | `igst ≥ 0` |
| `chk_po_total_amount` | CHECK | `total_amount ≥ 0` |

### Indexes
| Name | Columns | Type |
|------|---------|------|
| `idx_po_vendor_id` | `vendor_id` | B-tree |
| `idx_po_po_date` | `po_date` | B-tree |
| `idx_po_status` | `status` | B-tree |

---

## Table: `po_items`

Line items belonging to a Purchase Order.

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| `id` | UUID | NO | `uuid_generate_v4()` | Primary key |
| `purchase_order_id` | UUID | NO | — | FK → `purchase_orders(id)` CASCADE |
| `product_id` | UUID | NO | — | FK → `products(id)` RESTRICT |
| `quantity` | INTEGER | NO | — | Units ordered (must be > 0) |
| `unit_price` | NUMERIC(12,2) | NO | — | Price per unit at order time (INR, ex-GST) |
| `gst_rate_snapshot` | NUMERIC(5,2) | NO | — | GST rate captured at PO creation |
| `tax_amount` | NUMERIC(12,2) | NO | 0.00 | qty × unit_price × gst_rate / 100 |
| `line_total` | NUMERIC(14,2) | NO | 0.00 | (qty × unit_price) + tax_amount |

### Constraints
| Name | Type | Rule |
|------|------|------|
| `fk_poi_purchase_order` | FK | → `purchase_orders(id)` ON DELETE CASCADE |
| `fk_poi_product` | FK | → `products(id)` ON DELETE RESTRICT |
| `chk_poi_quantity` | CHECK | `quantity > 0` |
| `chk_poi_unit_price` | CHECK | `unit_price ≥ 0` |
| `chk_poi_gst_snapshot` | CHECK | `0 ≤ gst_rate_snapshot ≤ 100` |
| `chk_poi_tax_amount` | CHECK | `tax_amount ≥ 0` |
| `chk_poi_line_total` | CHECK | `line_total ≥ 0` |

### Indexes
| Name | Columns | Type |
|------|---------|------|
| `idx_poi_po_product` | `(purchase_order_id, product_id)` | B-tree (composite) |
| `idx_poi_purchase_order` | `purchase_order_id` | B-tree |
| `idx_poi_product` | `product_id` | B-tree |

---

## Table: `stock_ledger`

Immutable, append-only audit log of every stock movement. **Current stock = SUM(quantity_change) per product.**

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| `id` | UUID | NO | `uuid_generate_v4()` | Primary key |
| `product_id` | UUID | NO | — | FK → `products(id)` RESTRICT |
| `transaction_type` | `stock_transaction_type` | NO | — | PURCHASE, SALE, RETURN, DAMAGE, ADJUSTMENT, OPENING_STOCK |
| `reference_type` | `stock_reference_type` | NO | — | PURCHASE_ORDER, INVOICE, STOCK_ADJUSTMENT, SALES_RETURN, PURCHASE_RETURN |
| `reference_id` | UUID | YES | — | UUID of the source document |
| `quantity_change` | INTEGER | NO | — | Signed: +ve = stock in, −ve = stock out |
| `created_at` | TIMESTAMPTZ | NO | `NOW()` | When this movement was recorded |

### Constraints
| Name | Type | Rule |
|------|------|------|
| `fk_sl_product` | FK | → `products(id)` ON DELETE RESTRICT |
| `chk_sl_quantity_nonzero` | CHECK | `quantity_change ≠ 0` |

### Indexes
| Name | Columns | Type |
|------|---------|------|
| `idx_sl_product_id` | `product_id` | B-tree |
| `idx_sl_reference` | `(reference_type, reference_id)` | B-tree (composite) |
| `idx_sl_created_at` | `created_at` | B-tree |
| `idx_sl_transaction_type` | `transaction_type` | B-tree |
| `idx_sl_product_time` | `(product_id, created_at)` | B-tree (composite) |

---

## Enum Types

### `po_status`
| Value | Description |
|-------|-------------|
| `DRAFT` | PO created, not yet sent |
| `SENT` | PO dispatched to vendor |
| `PARTIALLY_RECEIVED` | Some items received |
| `RECEIVED` | All items received |
| `CANCELLED` | PO cancelled |

### `stock_transaction_type`
| Value | Stock Effect | Description |
|-------|-------------|-------------|
| `PURCHASE` | +ve | Goods received from vendor |
| `SALE` | −ve | Goods sold to customer |
| `RETURN` | +ve | Goods returned by customer |
| `DAMAGE` | −ve | Goods damaged/written off |
| `ADJUSTMENT` | +/− | Manual inventory correction |
| `OPENING_STOCK` | +ve | Initial stock entry |

### `stock_reference_type`
| Value | Description |
|-------|-------------|
| `PURCHASE_ORDER` | Links to a Purchase Order |
| `INVOICE` | Links to a Sales Invoice |
| `STOCK_ADJUSTMENT` | Links to a manual adjustment record |
| `SALES_RETURN` | Links to a customer return |
| `PURCHASE_RETURN` | Links to a vendor return |
