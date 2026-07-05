-- ============================================================================
-- Seed 002: Products
-- ============================================================================
-- Purpose: Insert 10 realistic Indian SME products with correct HSN codes
--          and standard GST rates.
-- ============================================================================
-- Execution: psql -d your_database -f 002_seed_products.sql
-- ============================================================================

BEGIN;

INSERT INTO products (id, sku, barcode, product_name, hsn_sac_code, gst_rate, cost_price, selling_price, reorder_level, unit_of_measure) VALUES

-- 1. A4 Copier Paper (500 sheets) — GST 12%
(
    '10000000-0000-0000-0000-000000000001',
    'SKU-PAPER-A4-500',
    '8901234560011',
    'JK Copier A4 Paper (500 Sheets)',
    '4802',
    12.00,
    185.00,
    250.00,
    50,
    'PACK'
),

-- 2. HP LaserJet Toner Cartridge — GST 18%
(
    '10000000-0000-0000-0000-000000000002',
    'SKU-TONER-HP-26A',
    '8901234560028',
    'HP 26A Black LaserJet Toner Cartridge',
    '8443',
    18.00,
    3200.00,
    4500.00,
    10,
    'PCS'
),

-- 3. Cello Butterflow Ball Pen (Box of 10) — GST 18%
(
    '10000000-0000-0000-0000-000000000003',
    'SKU-PEN-CELLO-BF10',
    '8901234560035',
    'Cello Butterflow Ball Pen Blue (Pack of 10)',
    '9608',
    18.00,
    60.00,
    100.00,
    100,
    'PACK'
),

-- 4. Executive Office Chair — GST 18%
(
    '10000000-0000-0000-0000-000000000004',
    'SKU-CHAIR-EXEC-BLK',
    '8901234560042',
    'Featherlite Executive Office Chair (Black)',
    '9401',
    18.00,
    8500.00,
    12500.00,
    5,
    'PCS'
),

-- 5. Dell Latitude 5540 Laptop — GST 18%
(
    '10000000-0000-0000-0000-000000000005',
    'SKU-LAPTOP-DELL-5540',
    '8901234560059',
    'Dell Latitude 5540 i5 Laptop (16GB/512GB)',
    '8471',
    18.00,
    52000.00,
    68000.00,
    3,
    'PCS'
),

-- 6. APC 600VA UPS — GST 18%
(
    '10000000-0000-0000-0000-000000000006',
    'SKU-UPS-APC-600VA',
    '8901234560066',
    'APC Back-UPS 600VA UPS',
    '8504',
    18.00,
    2800.00,
    3800.00,
    8,
    'PCS'
),

-- 7. Whiteboard (4x3 ft) — GST 18%
(
    '10000000-0000-0000-0000-000000000007',
    'SKU-WBOARD-4X3',
    '8901234560073',
    'Pragati Magnetic Whiteboard 4x3 ft',
    '9610',
    18.00,
    1200.00,
    1800.00,
    10,
    'PCS'
),

-- 8. Classmate Spiral Notebook (200 pages) — GST 12%
(
    '10000000-0000-0000-0000-000000000008',
    'SKU-NOTEBOOK-CM-200',
    '8901234560080',
    'Classmate Spiral Notebook 200 Pages (A4)',
    '4820',
    12.00,
    55.00,
    85.00,
    75,
    'PCS'
),

-- 9. Logitech MK270 Wireless Keyboard Mouse Combo — GST 18%
(
    '10000000-0000-0000-0000-000000000009',
    'SKU-KBMOUSE-LGT-270',
    '8901234560097',
    'Logitech MK270 Wireless Keyboard & Mouse Combo',
    '8471',
    18.00,
    1400.00,
    1995.00,
    12,
    'PCS'
),

-- 10. Godrej 4-Drawer Steel Filing Cabinet — GST 18%
(
    '10000000-0000-0000-0000-000000000010',
    'SKU-CABINET-GDR-4D',
    '8901234560104',
    'Godrej OEM 4-Drawer Steel Filing Cabinet',
    '9403',
    18.00,
    11000.00,
    15500.00,
    3,
    'PCS'
);

COMMIT;
