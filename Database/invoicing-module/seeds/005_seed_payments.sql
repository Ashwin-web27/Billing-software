-- ============================================================================
-- Seed: Payments
-- ============================================================================
-- 10 payments across various methods and invoices.
-- ============================================================================

INSERT INTO payments (id, invoice_id, amount, payment_date, method, reference_number, notes)
VALUES
    -- INV-1 (PAID, total ₹1,904): 1 full payment
    ('p1a2b3c4-d5e6-4f7a-8b9c-0d1e2f3a4b01',
     'i1a2b3c4-d5e6-4f7a-8b9c-0d1e2f3a4b01',
     1904.00, '2026-06-14', 'UPI', 'UPI-REF-20260614-001',
     'Full payment via Google Pay'),

    -- INV-3 (PARTIALLY_PAID, total ₹27,700.50, amount_paid = 10000): 2 partial payments = ₹10,000
    ('p2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b02',
     'i3a4b5c6-d7e8-4f9a-0b1c-2d3e4f5a6b03',
     5000.00, '2026-06-20', 'BANK_TRANSFER', 'NEFT-REF-20260620-001',
     'First installment via NEFT'),

    ('p3a4b5c6-d7e8-4f9a-0b1c-2d3e4f5a6b03',
     'i3a4b5c6-d7e8-4f9a-0b1c-2d3e4f5a6b03',
     5000.00, '2026-06-25', 'BANK_TRANSFER', 'NEFT-REF-20260625-001',
     'Second installment via NEFT'),

    -- INV-6 (PAID, total ₹2,360): 1 full payment
    ('p4a5b6c7-d8e9-4f0a-1b2c-3d4e5f6a7b04',
     'i6a7b8c9-d0e1-4f2a-3b4c-5d6e7f8a9b06',
     2360.00, '2026-06-08', 'UPI', 'UPI-REF-20260608-001',
     'Full payment via PhonePe'),

    -- INV-8 (PAID, total ₹29,000): 2 payments
    ('p5a6b7c8-d9e0-4f1a-2b3c-4d5e6f7a8b05',
     'i8a9b0c1-d2e3-4f4a-5b6c-7d8e9f0a1b08',
     10000.00, '2026-06-24', 'CHEQUE', 'CHQ-456789',
     'Partial by cheque — Canara Bank'),

    ('p6a7b8c9-d0e1-4f2a-3b4c-5d6e7f8a9b06',
     'i8a9b0c1-d2e3-4f4a-5b6c-7d8e9f0a1b08',
     19000.00, '2026-06-28', 'BANK_TRANSFER', 'RTGS-REF-20260628-001',
     'Balance payment via RTGS'),

    -- INV-2 (PARTIALLY_PAID): advance + second payment
    ('p7a8b9c0-d1e2-4f3a-4b5c-6d7e8f9a0b07',
     'i2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b02',
     2000.00, '2026-06-22', 'CASH', NULL,
     'Cash advance from Mehta Trading'),

    -- INV-7 (PAID, B2C walk-in): cash
    ('p8a9b0c1-d2e3-4f4a-5b6c-7d8e9f0a1b08',
     'i7a8b9c0-d1e2-4f3a-4b5c-6d7e8f9a0b07',
     413.00, '2026-06-25', 'CASH', NULL,
     'Cash payment — walk-in customer'),

    -- INV-2 second payment
    ('p9a0b1c2-d3e4-4f5a-6b7c-8d9e0f1a2b09',
     'i2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b02',
     3000.00, '2026-06-26', 'UPI', 'UPI-REF-20260626-001',
     'Second payment via UPI'),

    -- INV-4 (OVERDUE): contra adjustment
    ('p0a1b2c3-d4e5-4f6a-7b8c-9d0e1f2a3b10',
     'i4a5b6c7-d8e9-4f0a-1b2c-3d4e5f6a7b04',
     1000.00, '2026-06-30', 'OTHER', 'CONTRA-ADJ-001',
     'Contra adjustment against credit note');
