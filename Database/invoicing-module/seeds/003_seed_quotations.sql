-- ============================================================================
-- Seed: Quotations & Quotation Items
-- ============================================================================
-- 5 quotations in various lifecycle states.
-- Uses product UUIDs from inventory-module/seeds/002_seed_products.sql.
-- Uses customer UUIDs from seeds/002_seed_customers.sql.
-- ============================================================================

-- Product UUIDs:
-- p1 = 10000000-0000-0000-0000-000000000001  JK Copier A4 Paper (₹250, 12%)
-- p2 = 10000000-0000-0000-0000-000000000002  HP Toner Cartridge (₹4500, 18%)
-- p3 = 10000000-0000-0000-0000-000000000003  Cello Pen (₹100, 18%)
-- p4 = 10000000-0000-0000-0000-000000000004  Executive Office Chair (₹12500, 18%)
-- p5 = 10000000-0000-0000-0000-000000000005  Dell Latitude Laptop (₹68000, 18%)
-- p6 = 10000000-0000-0000-0000-000000000006  APC UPS (₹3800, 18%)
-- p7 = 10000000-0000-0000-0000-000000000007  Whiteboard (₹1800, 18%)
-- p8 = 10000000-0000-0000-0000-000000000008  Classmate Notebook (₹85, 12%)
-- p9 = 10000000-0000-0000-0000-000000000009  Logitech KB+Mouse (₹1995, 18%)
-- p10 = 10000000-0000-0000-0000-000000000010 Godrej Filing Cabinet (₹15500, 18%)

-- Company: c0000000-0000-0000-0000-000000000001 (Maharashtra)

-- ============================================================================
-- Q1: DRAFT — Mehta Trading (intra-state, Maharashtra)
-- ============================================================================
INSERT INTO quotations (id, company_id, customer_id, quote_number, quote_date, valid_until, status,
    subtotal, cgst, sgst, igst, discount, total_amount, notes)
VALUES (
    'q1a2b3c4-d5e6-4f7a-8b9c-0d1e2f3a4b01',
    'c0000000-0000-0000-0000-000000000001',
    'e1a2b3c4-d5e6-4f7a-8b9c-0d1e2f3a4b5c',
    'QT-2026-001', '2026-06-15', '2026-07-15', 'DRAFT',
    4500.00, 330.00, 330.00, 0.00, 0.00, 5160.00,
    'Draft quotation for office supplies'
);

INSERT INTO quotation_items (id, quotation_id, product_id, quantity, unit_price, gst_rate_snapshot, tax_amount, line_total)
VALUES
    ('qi-00000001-0001-4001-8001-000000000001',
     'q1a2b3c4-d5e6-4f7a-8b9c-0d1e2f3a4b01',
     '10000000-0000-0000-0000-000000000001', 10, 250.00, 12.00, 300.00, 2800.00),
    ('qi-00000001-0001-4001-8001-000000000002',
     'q1a2b3c4-d5e6-4f7a-8b9c-0d1e2f3a4b01',
     '10000000-0000-0000-0000-000000000003', 20, 100.00, 18.00, 360.00, 2360.00);

-- ============================================================================
-- Q2: SENT — Delhi Digital (inter-state → IGST)
-- ============================================================================
INSERT INTO quotations (id, company_id, customer_id, quote_number, quote_date, valid_until, status,
    subtotal, cgst, sgst, igst, discount, total_amount, notes)
VALUES (
    'q2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b02',
    'c0000000-0000-0000-0000-000000000001',
    'e4a5b6c7-d8e9-4f0a-1b2c-3d4e5f6a7b8f',
    'QT-2026-002', '2026-06-18', '2026-07-18', 'SENT',
    145975.00, 0.00, 0.00, 26275.50, 500.00, 171750.50,
    'Quotation for IT equipment — sent to customer'
);

INSERT INTO quotation_items (id, quotation_id, product_id, quantity, unit_price, gst_rate_snapshot, tax_amount, line_total)
VALUES
    ('qi-00000002-0001-4001-8001-000000000001',
     'q2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b02',
     '10000000-0000-0000-0000-000000000005', 2, 68000.00, 18.00, 24480.00, 160480.00),
    ('qi-00000002-0001-4001-8001-000000000002',
     'q2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b02',
     '10000000-0000-0000-0000-000000000009', 5, 1995.00, 18.00, 1795.50, 11770.50);

-- ============================================================================
-- Q3: ACCEPTED — Bangalore Tech (inter-state → IGST)
-- ============================================================================
INSERT INTO quotations (id, company_id, customer_id, quote_number, quote_date, valid_until, status,
    subtotal, cgst, sgst, igst, discount, total_amount, notes)
VALUES (
    'q3a4b5c6-d7e8-4f9a-0b1c-2d3e4f5a6b03',
    'c0000000-0000-0000-0000-000000000001',
    'e5a6b7c8-d9e0-4f1a-2b3c-4d5e6f7a8b9a',
    'QT-2026-003', '2026-06-20', '2026-07-20', 'ACCEPTED',
    37500.00, 0.00, 0.00, 6750.00, 1000.00, 43250.00,
    'Accepted — ready to convert to invoice'
);

INSERT INTO quotation_items (id, quotation_id, product_id, quantity, unit_price, gst_rate_snapshot, tax_amount, line_total)
VALUES
    ('qi-00000003-0001-4001-8001-000000000001',
     'q3a4b5c6-d7e8-4f9a-0b1c-2d3e4f5a6b03',
     '10000000-0000-0000-0000-000000000004', 3, 12500.00, 18.00, 6750.00, 44250.00);

-- ============================================================================
-- Q4: CONVERTED — Pune Stationery (intra-state)
-- ============================================================================
INSERT INTO quotations (id, company_id, customer_id, quote_number, quote_date, valid_until, status,
    subtotal, cgst, sgst, igst, discount, total_amount, notes)
VALUES (
    'q4a5b6c7-d8e9-4f0a-1b2c-3d4e5f6a7b04',
    'c0000000-0000-0000-0000-000000000001',
    'e2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b6d',
    'QT-2026-004', '2026-06-10', '2026-07-10', 'CONVERTED',
    1700.00, 102.00, 102.00, 0.00, 0.00, 1904.00,
    'Converted to INV-2026-001'
);

INSERT INTO quotation_items (id, quotation_id, product_id, quantity, unit_price, gst_rate_snapshot, tax_amount, line_total)
VALUES
    ('qi-00000004-0001-4001-8001-000000000001',
     'q4a5b6c7-d8e9-4f0a-1b2c-3d4e5f6a7b04',
     '10000000-0000-0000-0000-000000000008', 20, 85.00, 12.00, 204.00, 1904.00);

-- ============================================================================
-- Q5: EXPIRED — Chennai Paper House (inter-state)
-- ============================================================================
INSERT INTO quotations (id, company_id, customer_id, quote_number, quote_date, valid_until, status,
    subtotal, cgst, sgst, igst, discount, total_amount, notes)
VALUES (
    'q5a6b7c8-d9e0-4f1a-2b3c-4d5e6f7a8b05',
    'c0000000-0000-0000-0000-000000000001',
    'e6a7b8c9-d0e1-4f2a-3b4c-5d6e7f8a9b0b',
    'QT-2026-005', '2026-05-01', '2026-05-31', 'EXPIRED',
    2500.00, 0.00, 0.00, 300.00, 0.00, 2800.00,
    'Expired — customer did not respond'
);

INSERT INTO quotation_items (id, quotation_id, product_id, quantity, unit_price, gst_rate_snapshot, tax_amount, line_total)
VALUES
    ('qi-00000005-0001-4001-8001-000000000001',
     'q5a6b7c8-d9e0-4f1a-2b3c-4d5e6f7a8b05',
     '10000000-0000-0000-0000-000000000001', 10, 250.00, 12.00, 300.00, 2800.00);
