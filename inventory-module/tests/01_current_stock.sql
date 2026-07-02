-- ============================================================================
-- Test Query 01: Current Stock Calculation
-- ============================================================================
-- Purpose: Calculate the current stock level for each product by summing
--          all quantity_change values from the stock ledger.
-- ============================================================================

-- Current stock for ALL products (including zero-stock products)
SELECT
    p.id                AS product_id,
    p.sku,
    p.product_name,
    p.unit_of_measure,
    COALESCE(SUM(sl.quantity_change), 0) AS current_stock
FROM
    products p
LEFT JOIN
    stock_ledger sl ON sl.product_id = p.id
GROUP BY
    p.id, p.sku, p.product_name, p.unit_of_measure
ORDER BY
    p.product_name;


-- Current stock for a SPECIFIC product (by SKU)
-- Replace 'SKU-PAPER-A4-500' with the desired SKU
SELECT
    p.sku,
    p.product_name,
    SUM(sl.quantity_change) AS current_stock
FROM
    stock_ledger sl
JOIN
    products p ON p.id = sl.product_id
WHERE
    p.sku = 'SKU-PAPER-A4-500'
GROUP BY
    p.sku, p.product_name;


-- Expected results with seed data:
-- ┌──────────────────────┬──────────────────────────────────────────────┬───────────────┐
-- │ SKU                  │ Product Name                                 │ Current Stock │
-- ├──────────────────────┼──────────────────────────────────────────────┼───────────────┤
-- │ SKU-PAPER-A4-500     │ JK Copier A4 Paper (500 Sheets)              │ 132           │
-- │ SKU-TONER-HP-26A     │ HP 26A Black LaserJet Toner Cartridge        │ 13            │
-- │ SKU-PEN-CELLO-BF10   │ Cello Butterflow Ball Pen Blue (Pack of 10)  │ 177           │
-- │ SKU-CHAIR-EXEC-BLK   │ Featherlite Executive Office Chair (Black)   │ 5             │
-- │ SKU-LAPTOP-DELL-5540 │ Dell Latitude 5540 i5 Laptop                 │ 2             │
-- │ SKU-NOTEBOOK-CM-200  │ Classmate Spiral Notebook 200 Pages (A4)     │ 29            │
-- │ (others)             │ (no stock ledger entries = 0)                 │ 0             │
-- └──────────────────────┴──────────────────────────────────────────────┴───────────────┘
