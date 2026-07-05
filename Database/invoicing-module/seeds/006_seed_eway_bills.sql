-- ============================================================================
-- Seed: E-Way Bills
-- ============================================================================
-- 3 e-way bills linked to inter-state invoices (mandatory for > ₹50,000
-- or as applicable per GST rules).
-- ============================================================================

INSERT INTO e_way_bills (id, invoice_id, ewb_number, generated_date, valid_until, status,
    transporter_id, transporter_name, vehicle_number, distance_km,
    from_state, to_state, from_pincode, to_pincode, error_message)
VALUES
    -- EWB-1: GENERATED — for INV-3 (Maharashtra → Delhi)
    ('ew1a2b3c-d5e6-4f7a-8b9c-0d1e2f3a4b01',
     'i3a4b5c6-d7e8-4f9a-0b1c-2d3e4f5a6b03',
     '371000000001', '2026-06-19', '2026-06-22', 'GENERATED',
     '27AABCT1234E1Z5', 'TransExpress Logistics Pvt Ltd', 'MH-01-AB-1234', 1420.00,
     'Maharashtra', 'Delhi', '400001', '110019', NULL),

    -- EWB-2: PENDING — for INV-8 (Maharashtra → Rajasthan)
    ('ew2a3b4c-d6e7-4f8a-9b0c-1d2e3f4a5b02',
     'i8a9b0c1-d2e3-4f4a-5b6c-7d8e9f0a1b08',
     NULL, NULL, NULL, 'PENDING',
     '27AABCS5678F1Z3', 'Speedway Transport', NULL, 1150.00,
     'Maharashtra', 'Rajasthan', '400001', '302001', NULL),

    -- EWB-3: CANCELLED — for INV-4 (Maharashtra → West Bengal)
    ('ew3a4b5c-d7e8-4f9a-0b1c-2d3e4f5a6b03',
     'i4a5b6c7-d8e9-4f0a-1b2c-3d4e5f6a7b04',
     '371000000003', '2026-05-16', '2026-05-19', 'CANCELLED',
     '27AABCR9012G1Z1', 'Railway Parcel Service', 'WB-26-CD-5678', 2050.00,
     'Maharashtra', 'West Bengal', '400001', '700016',
     'Cancelled — customer changed delivery address');
