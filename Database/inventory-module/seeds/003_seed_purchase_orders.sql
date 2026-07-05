-- ============================================================================
-- Seed 003: Purchase Orders & PO Items
-- ============================================================================
-- Purpose: Insert 5 Purchase Orders in various lifecycle states, each with
--          realistic line items.
-- Dependencies: 001_seed_vendors.sql, 002_seed_products.sql
-- ============================================================================
-- Execution: psql -d your_database -f 003_seed_purchase_orders.sql
-- ============================================================================

BEGIN;

-- =============================================
-- Vendor UUID shortcuts (from 001_seed_vendors)
-- =============================================
-- Rajesh Office Supplies    = a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d
-- Gupta Electronics         = b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e
-- Shree Balaji Furniture    = c3d4e5f6-a7b8-4c9d-0e1f-2a3b4c5d6e7f

-- =============================================
-- PO-1: Office Stationery — RECEIVED (intra-state, Maharashtra)
-- =============================================
INSERT INTO purchase_orders (id, vendor_id, po_number, po_date, status, subtotal, cgst, sgst, igst, total_amount)
VALUES (
    '20000000-0000-0000-0000-000000000001',
    'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
    'PO-2026-0001',
    '2026-06-01',
    'RECEIVED',
    13750.00,       -- subtotal
    1237.50,        -- CGST 9% of items at 18%, 6% of items at 12%
    1237.50,        -- SGST (same as CGST for intra-state)
    0.00,           -- IGST = 0 (intra-state)
    16225.00        -- total
);

-- PO-1 Items
INSERT INTO po_items (id, purchase_order_id, product_id, quantity, unit_price, gst_rate_snapshot, tax_amount, line_total) VALUES
(
    '30000000-0000-0000-0000-000000000001',
    '20000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000001',   -- A4 Paper
    50,  185.00,  12.00,  1110.00,  10360.00
),
(
    '30000000-0000-0000-0000-000000000002',
    '20000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000003',   -- Cello Pens
    25,  60.00,  18.00,  270.00,  1770.00
),
(
    '30000000-0000-0000-0000-000000000003',
    '20000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000008',   -- Notebooks
    30,  55.00,  12.00,  198.00,  1848.00
);


-- =============================================
-- PO-2: IT Equipment — SENT (inter-state, Delhi vendor)
-- =============================================
INSERT INTO purchase_orders (id, vendor_id, po_number, po_date, status, subtotal, cgst, sgst, igst, total_amount)
VALUES (
    '20000000-0000-0000-0000-000000000002',
    'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e',
    'PO-2026-0002',
    '2026-06-10',
    'SENT',
    182400.00,      -- subtotal
    0.00,           -- CGST = 0 (inter-state)
    0.00,           -- SGST = 0 (inter-state)
    32832.00,       -- IGST 18%
    215232.00       -- total
);

-- PO-2 Items
INSERT INTO po_items (id, purchase_order_id, product_id, quantity, unit_price, gst_rate_snapshot, tax_amount, line_total) VALUES
(
    '30000000-0000-0000-0000-000000000004',
    '20000000-0000-0000-0000-000000000002',
    '10000000-0000-0000-0000-000000000005',   -- Dell Laptop
    3,  52000.00,  18.00,  28080.00,  184080.00
),
(
    '30000000-0000-0000-0000-000000000005',
    '20000000-0000-0000-0000-000000000002',
    '10000000-0000-0000-0000-000000000009',   -- Logitech KB+Mouse
    3,  1400.00,  18.00,  756.00,  4956.00
),
(
    '30000000-0000-0000-0000-000000000006',
    '20000000-0000-0000-0000-000000000002',
    '10000000-0000-0000-0000-000000000006',   -- APC UPS
    5,  2800.00,  18.00,  2520.00,  16520.00
);


-- =============================================
-- PO-3: Furniture — PARTIALLY_RECEIVED (inter-state, Karnataka vendor)
-- =============================================
INSERT INTO purchase_orders (id, vendor_id, po_number, po_date, status, subtotal, cgst, sgst, igst, total_amount)
VALUES (
    '20000000-0000-0000-0000-000000000003',
    'c3d4e5f6-a7b8-4c9d-0e1f-2a3b4c5d6e7f',
    'PO-2026-0003',
    '2026-06-15',
    'PARTIALLY_RECEIVED',
    76000.00,
    0.00,
    0.00,
    13680.00,       -- IGST 18%
    89680.00
);

-- PO-3 Items
INSERT INTO po_items (id, purchase_order_id, product_id, quantity, unit_price, gst_rate_snapshot, tax_amount, line_total) VALUES
(
    '30000000-0000-0000-0000-000000000007',
    '20000000-0000-0000-0000-000000000003',
    '10000000-0000-0000-0000-000000000004',   -- Office Chair
    4,  8500.00,  18.00,  6120.00,  40120.00
),
(
    '30000000-0000-0000-0000-000000000008',
    '20000000-0000-0000-0000-000000000003',
    '10000000-0000-0000-0000-000000000010',   -- Filing Cabinet
    3,  11000.00,  18.00,  5940.00,  38940.00
),
(
    '30000000-0000-0000-0000-000000000009',
    '20000000-0000-0000-0000-000000000003',
    '10000000-0000-0000-0000-000000000007',   -- Whiteboard
    2,  1200.00,  18.00,  432.00,  2832.00
);


-- =============================================
-- PO-4: Restock Stationery — DRAFT
-- =============================================
INSERT INTO purchase_orders (id, vendor_id, po_number, po_date, status, subtotal, cgst, sgst, igst, total_amount)
VALUES (
    '20000000-0000-0000-0000-000000000004',
    'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
    'PO-2026-0004',
    '2026-06-25',
    'DRAFT',
    6500.00,
    558.00,
    558.00,
    0.00,
    7616.00
);

-- PO-4 Items
INSERT INTO po_items (id, purchase_order_id, product_id, quantity, unit_price, gst_rate_snapshot, tax_amount, line_total) VALUES
(
    '30000000-0000-0000-0000-000000000010',
    '20000000-0000-0000-0000-000000000004',
    '10000000-0000-0000-0000-000000000002',   -- HP Toner
    2,  3200.00,  18.00,  1152.00,  7552.00
);


-- =============================================
-- PO-5: Cancelled Order
-- =============================================
INSERT INTO purchase_orders (id, vendor_id, po_number, po_date, status, subtotal, cgst, sgst, igst, total_amount)
VALUES (
    '20000000-0000-0000-0000-000000000005',
    'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e',
    'PO-2026-0005',
    '2026-06-05',
    'CANCELLED',
    52000.00,
    0.00,
    0.00,
    9360.00,
    61360.00
);

-- PO-5 Items (kept for audit trail even though PO is cancelled)
INSERT INTO po_items (id, purchase_order_id, product_id, quantity, unit_price, gst_rate_snapshot, tax_amount, line_total) VALUES
(
    '30000000-0000-0000-0000-000000000011',
    '20000000-0000-0000-0000-000000000005',
    '10000000-0000-0000-0000-000000000005',   -- Dell Laptop
    1,  52000.00,  18.00,  9360.00,  61360.00
);

COMMIT;
