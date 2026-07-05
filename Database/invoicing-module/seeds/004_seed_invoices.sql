-- ============================================================================
-- Seed: Invoices & Invoice Items + Stock Ledger Entries
-- ============================================================================
-- 8 invoices in various states. Finalized invoices include stock_ledger
-- entries to properly deduct inventory (integration with inventory module).
-- ============================================================================

-- Company: c0000000-0000-0000-0000-000000000001 (Maharashtra)

-- ============================================================================
-- INV-1: PAID — Pune Stationery (intra-state, converted from QT-2026-004)
-- ============================================================================
INSERT INTO invoices (id, company_id, customer_id, quotation_id, invoice_number, invoice_date, due_date, status,
    subtotal, cgst, sgst, igst, discount, total_amount, amount_paid, balance_due, place_of_supply, notes)
VALUES (
    'i1a2b3c4-d5e6-4f7a-8b9c-0d1e2f3a4b01',
    'c0000000-0000-0000-0000-000000000001',
    'e2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b6d',
    'q4a5b6c7-d8e9-4f0a-1b2c-3d4e5f6a7b04',
    'INV-2026-001', '2026-06-12', '2026-07-12', 'PAID',
    1700.00, 102.00, 102.00, 0.00, 0.00, 1904.00, 1904.00, 0.00,
    'Maharashtra', 'Converted from QT-2026-004. Fully paid.'
);

INSERT INTO invoice_items (id, invoice_id, product_id, quantity, unit_price, gst_rate_snapshot, tax_amount, line_total)
VALUES
    ('ii-00000001-0001-4001-8001-000000000001',
     'i1a2b3c4-d5e6-4f7a-8b9c-0d1e2f3a4b01',
     '10000000-0000-0000-0000-000000000008', 20, 85.00, 12.00, 204.00, 1904.00);

-- Stock deduction for INV-1
INSERT INTO stock_ledger (product_id, transaction_type, reference_type, reference_id, quantity_change)
VALUES ('10000000-0000-0000-0000-000000000008', 'SALE', 'INVOICE',
        'i1a2b3c4-d5e6-4f7a-8b9c-0d1e2f3a4b01', -20);


-- ============================================================================
-- INV-2: PARTIALLY_PAID — Mehta Trading (intra-state)
-- ============================================================================
INSERT INTO invoices (id, company_id, customer_id, quotation_id, invoice_number, invoice_date, due_date, status,
    subtotal, cgst, sgst, igst, discount, total_amount, amount_paid, balance_due, place_of_supply, notes)
VALUES (
    'i2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b02',
    'c0000000-0000-0000-0000-000000000001',
    'e1a2b3c4-d5e6-4f7a-8b9c-0d1e2f3a4b5c',
    NULL,
    'INV-2026-002', '2026-06-20', '2026-07-20', 'PARTIALLY_PAID',
    5000.00, 300.00, 300.00, 0.00, 0.00, 5600.00, 5000.00, 600.00,
    'Maharashtra', 'Finalized — partial payment received'
);

INSERT INTO invoice_items (id, invoice_id, product_id, quantity, unit_price, gst_rate_snapshot, tax_amount, line_total)
VALUES
    ('ii-00000002-0001-4001-8001-000000000001',
     'i2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b02',
     '10000000-0000-0000-0000-000000000001', 20, 250.00, 12.00, 600.00, 5600.00);

INSERT INTO stock_ledger (product_id, transaction_type, reference_type, reference_id, quantity_change)
VALUES ('10000000-0000-0000-0000-000000000001', 'SALE', 'INVOICE',
        'i2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b02', -20);


-- ============================================================================
-- INV-3: PARTIALLY_PAID — Delhi Digital (inter-state → IGST)
-- ============================================================================
INSERT INTO invoices (id, company_id, customer_id, quotation_id, invoice_number, invoice_date, due_date, status,
    subtotal, cgst, sgst, igst, discount, total_amount, amount_paid, balance_due, place_of_supply, notes)
VALUES (
    'i3a4b5c6-d7e8-4f9a-0b1c-2d3e4f5a6b03',
    'c0000000-0000-0000-0000-000000000001',
    'e4a5b6c7-d8e9-4f0a-1b2c-3d4e5f6a7b8f',
    NULL,
    'INV-2026-003', '2026-06-18', '2026-07-18', 'PARTIALLY_PAID',
    23475.00, 0.00, 0.00, 4225.50, 0.00, 27700.50, 10000.00, 17700.50,
    'Delhi', 'Partial payment received via NEFT'
);

INSERT INTO invoice_items (id, invoice_id, product_id, quantity, unit_price, gst_rate_snapshot, tax_amount, line_total)
VALUES
    ('ii-00000003-0001-4001-8001-000000000001',
     'i3a4b5c6-d7e8-4f9a-0b1c-2d3e4f5a6b03',
     '10000000-0000-0000-0000-000000000002', 3, 4500.00, 18.00, 2430.00, 15930.00),
    ('ii-00000003-0001-4001-8001-000000000002',
     'i3a4b5c6-d7e8-4f9a-0b1c-2d3e4f5a6b03',
     '10000000-0000-0000-0000-000000000009', 5, 1995.00, 18.00, 1795.50, 11770.50);

INSERT INTO stock_ledger (product_id, transaction_type, reference_type, reference_id, quantity_change)
VALUES
    ('10000000-0000-0000-0000-000000000002', 'SALE', 'INVOICE',
     'i3a4b5c6-d7e8-4f9a-0b1c-2d3e4f5a6b03', -3),
    ('10000000-0000-0000-0000-000000000009', 'SALE', 'INVOICE',
     'i3a4b5c6-d7e8-4f9a-0b1c-2d3e4f5a6b03', -5);


-- ============================================================================
-- INV-4: OVERDUE — Kolkata Enterprises (inter-state → IGST)
-- ============================================================================
INSERT INTO invoices (id, company_id, customer_id, quotation_id, invoice_number, invoice_date, due_date, status,
    subtotal, cgst, sgst, igst, discount, total_amount, amount_paid, balance_due, place_of_supply, notes)
VALUES (
    'i4a5b6c7-d8e9-4f0a-1b2c-3d4e5f6a7b04',
    'c0000000-0000-0000-0000-000000000001',
    'e7a8b9c0-d1e2-4f3a-4b5c-6d7e8f9a0b1c',
    NULL,
    'INV-2026-004', '2026-05-15', '2026-06-15', 'OVERDUE',
    22800.00, 0.00, 0.00, 4104.00, 0.00, 26904.00, 1000.00, 25904.00,
    'West Bengal', 'Overdue — follow up required'
);

INSERT INTO invoice_items (id, invoice_id, product_id, quantity, unit_price, gst_rate_snapshot, tax_amount, line_total)
VALUES
    ('ii-00000004-0001-4001-8001-000000000001',
     'i4a5b6c7-d8e9-4f0a-1b2c-3d4e5f6a7b04',
     '10000000-0000-0000-0000-000000000006', 6, 3800.00, 18.00, 4104.00, 26904.00);

INSERT INTO stock_ledger (product_id, transaction_type, reference_type, reference_id, quantity_change)
VALUES ('10000000-0000-0000-0000-000000000006', 'SALE', 'INVOICE',
        'i4a5b6c7-d8e9-4f0a-1b2c-3d4e5f6a7b04', -6);


-- ============================================================================
-- INV-5: DRAFT — Nagpur Office (intra-state)
-- ============================================================================
INSERT INTO invoices (id, company_id, customer_id, quotation_id, invoice_number, invoice_date, due_date, status,
    subtotal, cgst, sgst, igst, discount, total_amount, amount_paid, balance_due, place_of_supply, notes)
VALUES (
    'i5a6b7c8-d9e0-4f1a-2b3c-4d5e6f7a8b05',
    'c0000000-0000-0000-0000-000000000001',
    'e3a4b5c6-d7e8-4f9a-0b1c-2d3e4f5a6b7e',
    NULL,
    'INV-2026-005', '2026-06-28', '2026-07-28', 'DRAFT',
    18000.00, 1620.00, 1620.00, 0.00, 200.00, 21040.00, 0.00, 21040.00,
    'Maharashtra', 'Draft — not yet finalized'
);

INSERT INTO invoice_items (id, invoice_id, product_id, quantity, unit_price, gst_rate_snapshot, tax_amount, line_total)
VALUES
    ('ii-00000005-0001-4001-8001-000000000001',
     'i5a6b7c8-d9e0-4f1a-2b3c-4d5e6f7a8b05',
     '10000000-0000-0000-0000-000000000007', 10, 1800.00, 18.00, 3240.00, 21240.00);


-- ============================================================================
-- INV-6: PAID — Ahmedabad Wholesale (inter-state → IGST)
-- ============================================================================
INSERT INTO invoices (id, company_id, customer_id, quotation_id, invoice_number, invoice_date, due_date, status,
    subtotal, cgst, sgst, igst, discount, total_amount, amount_paid, balance_due, place_of_supply, notes)
VALUES (
    'i6a7b8c9-d0e1-4f2a-3b4c-5d6e7f8a9b06',
    'c0000000-0000-0000-0000-000000000001',
    'e8a9b0c1-d2e3-4f4a-5b6c-7d8e9f0a1b2d',
    NULL,
    'INV-2026-006', '2026-06-05', '2026-07-05', 'PAID',
    2000.00, 0.00, 0.00, 360.00, 0.00, 2360.00, 2360.00, 0.00,
    'Gujarat', 'Paid via UPI'
);

INSERT INTO invoice_items (id, invoice_id, product_id, quantity, unit_price, gst_rate_snapshot, tax_amount, line_total)
VALUES
    ('ii-00000006-0001-4001-8001-000000000001',
     'i6a7b8c9-d0e1-4f2a-3b4c-5d6e7f8a9b06',
     '10000000-0000-0000-0000-000000000003', 20, 100.00, 18.00, 360.00, 2360.00);

INSERT INTO stock_ledger (product_id, transaction_type, reference_type, reference_id, quantity_change)
VALUES ('10000000-0000-0000-0000-000000000003', 'SALE', 'INVOICE',
        'i6a7b8c9-d0e1-4f2a-3b4c-5d6e7f8a9b06', -20);


-- ============================================================================
-- INV-7: FINALIZED — B2C Walk-in (intra-state, no GSTIN)
-- ============================================================================
INSERT INTO invoices (id, company_id, customer_id, quotation_id, invoice_number, invoice_date, due_date, status,
    subtotal, cgst, sgst, igst, discount, total_amount, amount_paid, balance_due, place_of_supply, notes)
VALUES (
    'i7a8b9c0-d1e2-4f3a-4b5c-6d7e8f9a0b07',
    'c0000000-0000-0000-0000-000000000001',
    'e9a0b1c2-d3e4-4f5a-6b7c-8d9e0f1a2b3e',
    NULL,
    'INV-2026-007', '2026-06-25', '2026-07-25', 'FINALIZED',
    350.00, 31.50, 31.50, 0.00, 0.00, 413.00, 413.00, 0.00,
    'Maharashtra', 'B2C walk-in customer — cash sale'
);

INSERT INTO invoice_items (id, invoice_id, product_id, quantity, unit_price, gst_rate_snapshot, tax_amount, line_total)
VALUES
    ('ii-00000007-0001-4001-8001-000000000001',
     'i7a8b9c0-d1e2-4f3a-4b5c-6d7e8f9a0b07',
     '10000000-0000-0000-0000-000000000007', 1, 350.00, 18.00, 63.00, 413.00);

INSERT INTO stock_ledger (product_id, transaction_type, reference_type, reference_id, quantity_change)
VALUES ('10000000-0000-0000-0000-000000000007', 'SALE', 'INVOICE',
        'i7a8b9c0-d1e2-4f3a-4b5c-6d7e8f9a0b07', -1);


-- ============================================================================
-- INV-8: PAID — Jaipur Craft (inter-state → IGST, with discount)
-- ============================================================================
INSERT INTO invoices (id, company_id, customer_id, quotation_id, invoice_number, invoice_date, due_date, status,
    subtotal, cgst, sgst, igst, discount, total_amount, amount_paid, balance_due, place_of_supply, notes)
VALUES (
    'i8a9b0c1-d2e3-4f4a-5b6c-7d8e9f0a1b08',
    'c0000000-0000-0000-0000-000000000001',
    'e0a1b2c3-d4e5-4f6a-7b8c-9d0e1f2a3b4f',
    NULL,
    'INV-2026-008', '2026-06-22', '2026-07-22', 'PAID',
    25000.00, 0.00, 0.00, 4500.00, 500.00, 29000.00, 29000.00, 0.00,
    'Rajasthan', 'Paid by cheque — discount applied'
);

INSERT INTO invoice_items (id, invoice_id, product_id, quantity, unit_price, gst_rate_snapshot, tax_amount, line_total)
VALUES
    ('ii-00000008-0001-4001-8001-000000000001',
     'i8a9b0c1-d2e3-4f4a-5b6c-7d8e9f0a1b08',
     '10000000-0000-0000-0000-000000000004', 2, 12500.00, 18.00, 4500.00, 29500.00);

INSERT INTO stock_ledger (product_id, transaction_type, reference_type, reference_id, quantity_change)
VALUES ('10000000-0000-0000-0000-000000000004', 'SALE', 'INVOICE',
        'i8a9b0c1-d2e3-4f4a-5b6c-7d8e9f0a1b08', -2);
