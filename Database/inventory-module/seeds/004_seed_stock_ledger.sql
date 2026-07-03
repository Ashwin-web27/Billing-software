-- ============================================================================
-- Seed 004: Stock Ledger Entries
-- ============================================================================
-- Purpose: Insert 20 realistic stock ledger entries covering all
--          transaction types: OPENING_STOCK, PURCHASE, SALE, RETURN,
--          DAMAGE, and ADJUSTMENT.
-- Dependencies: 002_seed_products.sql, 003_seed_purchase_orders.sql
-- ============================================================================
-- Execution: psql -d your_database -f 004_seed_stock_ledger.sql
-- ============================================================================

BEGIN;

-- =============================================
-- OPENING STOCK entries (5 products)
-- Scenario: Initial inventory loaded when system was first set up
-- =============================================

-- 1. A4 Paper — opening stock of 100 packs
INSERT INTO stock_ledger (id, product_id, transaction_type, reference_type, reference_id, quantity_change, created_at)
VALUES (
    '40000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000001',
    'OPENING_STOCK', 'STOCK_ADJUSTMENT', NULL,
    100,
    '2026-05-01 09:00:00+05:30'
);

-- 2. HP Toner — opening stock of 15
INSERT INTO stock_ledger (id, product_id, transaction_type, reference_type, reference_id, quantity_change, created_at)
VALUES (
    '40000000-0000-0000-0000-000000000002',
    '10000000-0000-0000-0000-000000000002',
    'OPENING_STOCK', 'STOCK_ADJUSTMENT', NULL,
    15,
    '2026-05-01 09:00:00+05:30'
);

-- 3. Cello Pens — opening stock of 200 packs
INSERT INTO stock_ledger (id, product_id, transaction_type, reference_type, reference_id, quantity_change, created_at)
VALUES (
    '40000000-0000-0000-0000-000000000003',
    '10000000-0000-0000-0000-000000000003',
    'OPENING_STOCK', 'STOCK_ADJUSTMENT', NULL,
    200,
    '2026-05-01 09:00:00+05:30'
);

-- 4. Office Chair — opening stock of 8
INSERT INTO stock_ledger (id, product_id, transaction_type, reference_type, reference_id, quantity_change, created_at)
VALUES (
    '40000000-0000-0000-0000-000000000004',
    '10000000-0000-0000-0000-000000000004',
    'OPENING_STOCK', 'STOCK_ADJUSTMENT', NULL,
    8,
    '2026-05-01 09:00:00+05:30'
);

-- 5. Dell Laptop — opening stock of 5
INSERT INTO stock_ledger (id, product_id, transaction_type, reference_type, reference_id, quantity_change, created_at)
VALUES (
    '40000000-0000-0000-0000-000000000005',
    '10000000-0000-0000-0000-000000000005',
    'OPENING_STOCK', 'STOCK_ADJUSTMENT', NULL,
    5,
    '2026-05-01 09:00:00+05:30'
);

-- =============================================
-- PURCHASE entries (from PO-1: RECEIVED)
-- Scenario: Received 50 A4 Paper, 25 Pens, 30 Notebooks from PO-2026-0001
-- =============================================

-- 6. A4 Paper purchased (PO-1)
INSERT INTO stock_ledger (id, product_id, transaction_type, reference_type, reference_id, quantity_change, created_at)
VALUES (
    '40000000-0000-0000-0000-000000000006',
    '10000000-0000-0000-0000-000000000001',
    'PURCHASE', 'PURCHASE_ORDER', '20000000-0000-0000-0000-000000000001',
    50,
    '2026-06-05 14:30:00+05:30'
);

-- 7. Cello Pens purchased (PO-1)
INSERT INTO stock_ledger (id, product_id, transaction_type, reference_type, reference_id, quantity_change, created_at)
VALUES (
    '40000000-0000-0000-0000-000000000007',
    '10000000-0000-0000-0000-000000000003',
    'PURCHASE', 'PURCHASE_ORDER', '20000000-0000-0000-0000-000000000001',
    25,
    '2026-06-05 14:30:00+05:30'
);

-- 8. Notebooks purchased (PO-1)
INSERT INTO stock_ledger (id, product_id, transaction_type, reference_type, reference_id, quantity_change, created_at)
VALUES (
    '40000000-0000-0000-0000-000000000008',
    '10000000-0000-0000-0000-000000000008',
    'PURCHASE', 'PURCHASE_ORDER', '20000000-0000-0000-0000-000000000001',
    30,
    '2026-06-05 14:30:00+05:30'
);

-- =============================================
-- PURCHASE entries (from PO-3: PARTIALLY_RECEIVED — only chairs delivered)
-- =============================================

-- 9. Office Chairs — 2 out of 4 received so far
INSERT INTO stock_ledger (id, product_id, transaction_type, reference_type, reference_id, quantity_change, created_at)
VALUES (
    '40000000-0000-0000-0000-000000000009',
    '10000000-0000-0000-0000-000000000004',
    'PURCHASE', 'PURCHASE_ORDER', '20000000-0000-0000-0000-000000000003',
    2,
    '2026-06-20 11:00:00+05:30'
);

-- =============================================
-- SALE entries (products sold to customers)
-- Scenario: Invoices created by Rohit's module
-- =============================================

-- 10. Sold 20 packs of A4 Paper
INSERT INTO stock_ledger (id, product_id, transaction_type, reference_type, reference_id, quantity_change, created_at)
VALUES (
    '40000000-0000-0000-0000-000000000010',
    '10000000-0000-0000-0000-000000000001',
    'SALE', 'INVOICE', NULL,
    -20,
    '2026-06-08 10:15:00+05:30'
);

-- 11. Sold 2 Dell Laptops
INSERT INTO stock_ledger (id, product_id, transaction_type, reference_type, reference_id, quantity_change, created_at)
VALUES (
    '40000000-0000-0000-0000-000000000011',
    '10000000-0000-0000-0000-000000000005',
    'SALE', 'INVOICE', NULL,
    -2,
    '2026-06-10 16:45:00+05:30'
);

-- 12. Sold 50 packs of Cello Pens
INSERT INTO stock_ledger (id, product_id, transaction_type, reference_type, reference_id, quantity_change, created_at)
VALUES (
    '40000000-0000-0000-0000-000000000012',
    '10000000-0000-0000-0000-000000000003',
    'SALE', 'INVOICE', NULL,
    -50,
    '2026-06-12 11:30:00+05:30'
);

-- 13. Sold 3 HP Toners
INSERT INTO stock_ledger (id, product_id, transaction_type, reference_type, reference_id, quantity_change, created_at)
VALUES (
    '40000000-0000-0000-0000-000000000013',
    '10000000-0000-0000-0000-000000000002',
    'SALE', 'INVOICE', NULL,
    -3,
    '2026-06-15 09:00:00+05:30'
);

-- 14. Sold 5 Office Chairs
INSERT INTO stock_ledger (id, product_id, transaction_type, reference_type, reference_id, quantity_change, created_at)
VALUES (
    '40000000-0000-0000-0000-000000000014',
    '10000000-0000-0000-0000-000000000004',
    'SALE', 'INVOICE', NULL,
    -5,
    '2026-06-18 14:00:00+05:30'
);

-- =============================================
-- RETURN entries (customer returned goods)
-- =============================================

-- 15. Customer returned 5 packs of A4 Paper (defective)
INSERT INTO stock_ledger (id, product_id, transaction_type, reference_type, reference_id, quantity_change, created_at)
VALUES (
    '40000000-0000-0000-0000-000000000015',
    '10000000-0000-0000-0000-000000000001',
    'RETURN', 'SALES_RETURN', NULL,
    5,
    '2026-06-12 15:00:00+05:30'
);

-- 16. Customer returned 1 HP Toner (wrong model shipped)
INSERT INTO stock_ledger (id, product_id, transaction_type, reference_type, reference_id, quantity_change, created_at)
VALUES (
    '40000000-0000-0000-0000-000000000016',
    '10000000-0000-0000-0000-000000000002',
    'RETURN', 'SALES_RETURN', NULL,
    1,
    '2026-06-20 10:30:00+05:30'
);

-- =============================================
-- DAMAGE entries (stock written off)
-- =============================================

-- 17. 3 packs of A4 Paper damaged (water leak in warehouse)
INSERT INTO stock_ledger (id, product_id, transaction_type, reference_type, reference_id, quantity_change, created_at)
VALUES (
    '40000000-0000-0000-0000-000000000017',
    '10000000-0000-0000-0000-000000000001',
    'DAMAGE', 'STOCK_ADJUSTMENT', NULL,
    -3,
    '2026-06-14 08:00:00+05:30'
);

-- 18. 1 Notebook damaged (torn cover during transport)
INSERT INTO stock_ledger (id, product_id, transaction_type, reference_type, reference_id, quantity_change, created_at)
VALUES (
    '40000000-0000-0000-0000-000000000018',
    '10000000-0000-0000-0000-000000000008',
    'DAMAGE', 'STOCK_ADJUSTMENT', NULL,
    -1,
    '2026-06-22 09:00:00+05:30'
);

-- =============================================
-- ADJUSTMENT entries (manual corrections)
-- =============================================

-- 19. Physical count found 2 extra Cello Pen packs (positive adjustment)
INSERT INTO stock_ledger (id, product_id, transaction_type, reference_type, reference_id, quantity_change, created_at)
VALUES (
    '40000000-0000-0000-0000-000000000019',
    '10000000-0000-0000-0000-000000000003',
    'ADJUSTMENT', 'STOCK_ADJUSTMENT', NULL,
    2,
    '2026-06-25 17:00:00+05:30'
);

-- 20. Physical count found 1 Dell Laptop missing (negative adjustment — likely theft)
INSERT INTO stock_ledger (id, product_id, transaction_type, reference_type, reference_id, quantity_change, created_at)
VALUES (
    '40000000-0000-0000-0000-000000000020',
    '10000000-0000-0000-0000-000000000005',
    'ADJUSTMENT', 'STOCK_ADJUSTMENT', NULL,
    -1,
    '2026-06-28 18:00:00+05:30'
);

COMMIT;
