-- ============================================================================
-- Seed: Customers
-- ============================================================================
-- 10 Indian SME customers across different states for testing
-- intra-state (CGST+SGST) vs inter-state (IGST) scenarios.
-- Company is in Maharashtra — customers in MH get CGST+SGST, others get IGST.
-- ============================================================================

-- Company UUID: Shree Krishna Enterprises Pvt Ltd (Maharashtra)
-- c0000000-0000-0000-0000-000000000001

INSERT INTO customers (id, company_id, customer_name, gstin, pan, contact_person, email, phone, billing_address, shipping_address, city, state, pincode, credit_limit)
VALUES
    -- INTRA-STATE (Maharashtra) — will use CGST + SGST
    ('e1a2b3c4-d5e6-4f7a-8b9c-0d1e2f3a4b5c',
     'c0000000-0000-0000-0000-000000000001',
     'Mehta Trading Co.', '27AABCM1234E1Z5', 'AABCM1234E',
     'Rajesh Mehta', 'rajesh@mehtatrading.in', '+919820001001',
     '15, Kalbadevi Road, Fort', '15, Kalbadevi Road, Fort',
     'Mumbai', 'Maharashtra', '400001', 500000.00),

    ('e2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b6d',
     'c0000000-0000-0000-0000-000000000001',
     'Pune Stationery Mart', '27AABCP5678F1Z3', 'AABCP5678F',
     'Suresh Patil', 'suresh@punestationery.in', '+919820001002',
     '42, MG Road, Camp', '42, MG Road, Camp',
     'Pune', 'Maharashtra', '411001', 200000.00),

    ('e3a4b5c6-d7e8-4f9a-0b1c-2d3e4f5a6b7e',
     'c0000000-0000-0000-0000-000000000001',
     'Nagpur Office Solutions', '27AABCN9012G1Z1', 'AABCN9012G',
     'Anil Deshmukh', 'anil@nagpuroffice.in', '+919820001003',
     '78, Sitabuldi, Central Avenue', NULL,
     'Nagpur', 'Maharashtra', '440012', 150000.00),

    -- INTER-STATE — will use IGST
    ('e4a5b6c7-d8e9-4f0a-1b2c-3d4e5f6a7b8f',
     'c0000000-0000-0000-0000-000000000001',
     'Delhi Digital Pvt Ltd', '07AABCD3456H1Z9', 'AABCD3456H',
     'Amit Sharma', 'amit@delhidigital.in', '+919820001004',
     '23, Nehru Place, South Delhi', '23, Nehru Place, South Delhi',
     'New Delhi', 'Delhi', '110019', 750000.00),

    ('e5a6b7c8-d9e0-4f1a-2b3c-4d5e6f7a8b9a',
     'c0000000-0000-0000-0000-000000000001',
     'Bangalore Tech Supplies', '29AABCB7890I1Z7', 'AABCB7890I',
     'Priya Reddy', 'priya@blrtech.in', '+919820001005',
     '56, Koramangala, 4th Block', NULL,
     'Bengaluru', 'Karnataka', '560034', 1000000.00),

    ('e6a7b8c9-d0e1-4f2a-3b4c-5d6e7f8a9b0b',
     'c0000000-0000-0000-0000-000000000001',
     'Chennai Paper House', '33AABCC2345J1Z5', 'AABCC2345J',
     'Karthik Iyer', 'karthik@chennaipaper.in', '+919820001006',
     '12, T Nagar, Usman Road', '12, T Nagar, Usman Road',
     'Chennai', 'Tamil Nadu', '600017', 300000.00),

    ('e7a8b9c0-d1e2-4f3a-4b5c-6d7e8f9a0b1c',
     'c0000000-0000-0000-0000-000000000001',
     'Kolkata Enterprises', '19AABCK6789K1Z3', 'AABCK6789K',
     'Sanjay Ghosh', 'sanjay@kolkataent.in', '+919820001007',
     '89, Park Street', NULL,
     'Kolkata', 'West Bengal', '700016', 400000.00),

    ('e8a9b0c1-d2e3-4f4a-5b6c-7d8e9f0a1b2d',
     'c0000000-0000-0000-0000-000000000001',
     'Ahmedabad Wholesale', '24AABCA0123L1Z1', 'AABCA0123L',
     'Vikram Patel', 'vikram@amdwholesale.in', '+919820001008',
     '34, CG Road, Navrangpura', '34, CG Road, Navrangpura',
     'Ahmedabad', 'Gujarat', '380009', 600000.00),

    -- Unregistered customer (no GSTIN — B2C)
    ('e9a0b1c2-d3e4-4f5a-6b7c-8d9e0f1a2b3e',
     'c0000000-0000-0000-0000-000000000001',
     'Raj Kumar (Walk-in)', NULL, NULL,
     NULL, NULL, '+919820001009',
     'Dadar West', NULL,
     'Mumbai', 'Maharashtra', '400028', 0.00),

    -- Inter-state unregistered
    ('e0a1b2c3-d4e5-4f6a-7b8c-9d0e1f2a3b4f',
     'c0000000-0000-0000-0000-000000000001',
     'Jaipur Craft Works', '08AABCJ4567M1Z9', 'AABCJ4567M',
     'Deepak Joshi', 'deepak@jaipurcraft.in', '+919820001010',
     '67, MI Road, Ajmer Gate', NULL,
     'Jaipur', 'Rajasthan', '302001', 250000.00);
