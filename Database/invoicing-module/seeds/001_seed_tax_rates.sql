-- ============================================================================
-- Seed: Standard GST Tax Rates
-- ============================================================================
-- Seeds 5 standard GST slabs + common HSN-specific rates.
-- Uses the company UUID from the Company Module seed data.
-- ============================================================================

-- Company UUID: Shree Krishna Enterprises Pvt Ltd
-- (matches company-module/seeds/seed_data.sql)

INSERT INTO tax_rates (id, company_id, rate_name, rate_percentage, hsn_sac_code, description, is_active)
VALUES
    -- Standard GST slabs
    ('d1e2f3a4-b5c6-4d7e-8f9a-0b1c2d3e4f5a',
     'c0000000-0000-0000-0000-000000000001',
     'GST Exempt (0%)', 0.00, NULL,
     'Essential items: fresh fruits, vegetables, milk, bread, salt, etc.', TRUE),

    ('d2e3f4a5-b6c7-4d8e-9f0a-1b2c3d4e5f6b',
     'c0000000-0000-0000-0000-000000000001',
     'GST 5%', 5.00, NULL,
     'Household necessities: sugar, tea, edible oils, coal, Indian sweets, etc.', TRUE),

    ('d3e4f5a6-b7c8-4d9e-0f1a-2b3c4d5e6f7c',
     'c0000000-0000-0000-0000-000000000001',
     'GST 12%', 12.00, NULL,
     'Processed foods, business-class air tickets, cell phones, fertilizers, etc.', TRUE),

    ('d4e5f6a7-b8c9-4d0e-1f2a-3b4c5d6e7f8d',
     'c0000000-0000-0000-0000-000000000001',
     'GST 18%', 18.00, NULL,
     'Most goods and services: electronics, capital goods, restaurant food, IT services, etc.', TRUE),

    ('d5e6f7a8-b9c0-4d1e-2f3a-4b5c6d7e8f9e',
     'c0000000-0000-0000-0000-000000000001',
     'GST 28%', 28.00, NULL,
     'Luxury/sin goods: automobiles, aerated beverages, tobacco, cement, etc.', TRUE),

    -- HSN-specific rates
    ('d6e7f8a9-b0c1-4d2e-3f4a-5b6c7d8e9f0f',
     'c0000000-0000-0000-0000-000000000001',
     'Office Supplies (HSN 4820)', 12.00, '4820',
     'Registers, notebooks, writing pads — HSN 4820', TRUE),

    ('d7e8f9a0-b1c2-4d3e-4f5a-6b7c8d9e0f1a',
     'c0000000-0000-0000-0000-000000000001',
     'Printer Cartridges (HSN 8443)', 18.00, '84439959',
     'Printer cartridges and parts — HSN 8443', TRUE),

    ('d8e9f0a1-b2c3-4d4e-5f6a-7b8c9d0e1f2b',
     'c0000000-0000-0000-0000-000000000001',
     'Furniture (HSN 9403)', 18.00, '94036000',
     'Office furniture — desks, chairs, shelving — HSN 9403', TRUE);
