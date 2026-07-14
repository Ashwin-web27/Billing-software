-- ============================================================================
-- Seed Data: Company Module
-- ============================================================================
-- Purpose: Insert realistic Indian sample data for development and testing.
--          Includes: 1 Company, 5 Users, 10 Vendors, 20 Expenses
-- Dependencies: All Company Module migrations (001–006)
-- ============================================================================
-- Execution: psql -d your_database -f seed_data.sql
-- ============================================================================

BEGIN;

-- =============================================
-- 1. Company (1 record)
-- =============================================
-- Fixed UUID so that users, vendors, and expenses can reference it
INSERT INTO company (id, company_name, gstin, pan, address, city, state, pincode, phone, email) VALUES
(
    'c0000000-0000-0000-0000-000000000001',
    'Shree Krishna Enterprises Pvt Ltd',
    '27AABCS1234A1Z5',
    'AABCS1234A',
    '42, Mahatma Gandhi Road, Fort',
    'Mumbai',
    'Maharashtra',
    '400001',
    '+919876543210',
    'info@shreekrishna.co.in'
);


-- =============================================
-- 2. Users (5 records)
-- =============================================
-- Password hash is a placeholder bcrypt hash for 'Password@123'
INSERT INTO users (id, company_id, full_name, email, phone, password_hash, role, status) VALUES
(
    'u0000000-0000-0000-0000-000000000001',
    'c0000000-0000-0000-0000-000000000001',
    'Ashwin Mehta',
    'ashwin.mehta@shreekrishna.co.in',
    '+919876543211',
    '$2b$12$LJ3m5ZQxHfM.VxRKEkQjOe8k1YnPZlGmGqT/pJKLMnop1234abcde',
    'ADMIN',
    'ACTIVE'
),
(
    'u0000000-0000-0000-0000-000000000002',
    'c0000000-0000-0000-0000-000000000001',
    'Priya Sharma',
    'priya.sharma@shreekrishna.co.in',
    '+919876543212',
    '$2b$12$LJ3m5ZQxHfM.VxRKEkQjOe8k1YnPZlGmGqT/pJKLMnop1234abcde',
    'MANAGER',
    'ACTIVE'
),
(
    'u0000000-0000-0000-0000-000000000003',
    'c0000000-0000-0000-0000-000000000001',
    'Rahul Joshi',
    'rahul.joshi@shreekrishna.co.in',
    '+919876543213',
    '$2b$12$LJ3m5ZQxHfM.VxRKEkQjOe8k1YnPZlGmGqT/pJKLMnop1234abcde',
    'ACCOUNTANT',
    'ACTIVE'
),
(
    'u0000000-0000-0000-0000-000000000004',
    'c0000000-0000-0000-0000-000000000001',
    'Sneha Patil',
    'sneha.patil@shreekrishna.co.in',
    '+919876543214',
    '$2b$12$LJ3m5ZQxHfM.VxRKEkQjOe8k1YnPZlGmGqT/pJKLMnop1234abcde',
    'STAFF',
    'ACTIVE'
),
(
    'u0000000-0000-0000-0000-000000000005',
    'c0000000-0000-0000-0000-000000000001',
    'Vijay Kumar',
    'vijay.kumar@shreekrishna.co.in',
    '+919876543215',
    '$2b$12$LJ3m5ZQxHfM.VxRKEkQjOe8k1YnPZlGmGqT/pJKLMnop1234abcde',
    'STAFF',
    'INACTIVE'
);


-- =============================================
-- 3. Vendors (10 records)
-- =============================================
-- NOTE: Vendors v001–v003 use the SAME UUIDs as the Inventory Module's
-- stub vendors, ensuring seamless integration after merge.
INSERT INTO vendors (id, company_id, vendor_name, gstin, pan, contact_person, email, phone, address, city, state, pincode) VALUES

-- V01: Rajesh Office Supplies (same UUID as inventory stub)
(
    'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
    'c0000000-0000-0000-0000-000000000001',
    'Rajesh Office Supplies Pvt Ltd',
    '27AABCR1234A1Z5',
    'AABCR1234A',
    'Rajesh Gupta',
    'rajesh@rajeshsupplies.in',
    '+912226543210',
    '15, Nariman Point, Marine Drive',
    'Mumbai',
    'Maharashtra',
    '400021'
),

-- V02: Gupta Electronics (same UUID as inventory stub)
(
    'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e',
    'c0000000-0000-0000-0000-000000000001',
    'Gupta Electronics & IT Solutions',
    '07AADCG5678B2Z3',
    'AADCG5678B',
    'Amit Gupta',
    'amit@guptaelectronics.in',
    '+911126543210',
    '22, Nehru Place, South Delhi',
    'New Delhi',
    'Delhi',
    '110019'
),

-- V03: Shree Balaji Furniture (same UUID as inventory stub)
(
    'c3d4e5f6-a7b8-4c9d-0e1f-2a3b4c5d6e7f',
    'c0000000-0000-0000-0000-000000000001',
    'Shree Balaji Furniture Works',
    '29AABCS9012C3Z1',
    'AABCS9012C',
    'Suresh Reddy',
    'suresh@balajifurniture.in',
    '+918026543210',
    '88, Peenya Industrial Area',
    'Bengaluru',
    'Karnataka',
    '560058'
),

-- V04: Maharashtra Electricals
(
    'v0000000-0000-0000-0000-000000000004',
    'c0000000-0000-0000-0000-000000000001',
    'Maharashtra Electricals',
    '27AABCM4567D4Z8',
    'AABCM4567D',
    'Deepak Deshmukh',
    'deepak@mahelectricals.in',
    '+912026543210',
    '5, MIDC Industrial Estate, Hinjewadi',
    'Pune',
    'Maharashtra',
    '411057'
),

-- V05: Chennai IT Services
(
    'v0000000-0000-0000-0000-000000000005',
    'c0000000-0000-0000-0000-000000000001',
    'Chennai IT Services Pvt Ltd',
    '33AABCC7890E5Z6',
    'AABCC7890E',
    'Lakshmi Natarajan',
    'lakshmi@chennaiiT.in',
    '+914426543210',
    '10, Tidel Park, OMR Road',
    'Chennai',
    'Tamil Nadu',
    '600096'
),

-- V06: Kolkata Paper Mills
(
    'v0000000-0000-0000-0000-000000000006',
    'c0000000-0000-0000-0000-000000000001',
    'Kolkata Paper Mills Ltd',
    '19AABCK2345F6Z4',
    'AABCK2345F',
    'Sourav Banerjee',
    'sourav@kpaper.in',
    '+913326543210',
    '33, Salt Lake, Sector V',
    'Kolkata',
    'West Bengal',
    '700091'
),

-- V07: Hyderabad Cleaning Solutions
(
    'v0000000-0000-0000-0000-000000000007',
    'c0000000-0000-0000-0000-000000000001',
    'Hyderabad Cleaning Solutions',
    '36AABCH6789G7Z2',
    'AABCH6789G',
    'Ravi Teja',
    'ravi@hycleaning.in',
    '+914026543210',
    '14, HITEC City, Madhapur',
    'Hyderabad',
    'Telangana',
    '500081'
),

-- V08: Ahmedabad Transport Co.
(
    'v0000000-0000-0000-0000-000000000008',
    'c0000000-0000-0000-0000-000000000001',
    'Ahmedabad Transport Co.',
    '24AABCA8901H8Z9',
    'AABCA8901H',
    'Ketan Patel',
    'ketan@amdtransport.in',
    '+917926543210',
    '7, Ashram Road, Navrangpura',
    'Ahmedabad',
    'Gujarat',
    '380009'
),

-- V09: Jaipur Catering Services (unregistered — no GSTIN)
(
    'v0000000-0000-0000-0000-000000000009',
    'c0000000-0000-0000-0000-000000000001',
    'Jaipur Catering Services',
    NULL,
    NULL,
    'Manish Agarwal',
    'manish@jaipurcatering.in',
    '+911416543210',
    '19, MI Road',
    'Jaipur',
    'Rajasthan',
    '302001'
),

-- V10: Lucknow Legal Associates
(
    'v0000000-0000-0000-0000-000000000010',
    'c0000000-0000-0000-0000-000000000001',
    'Lucknow Legal Associates',
    '09AABCL3456I9Z7',
    'AABCL3456I',
    'Adv. Sandeep Mishra',
    'sandeep@lucknowlegal.in',
    '+915226543210',
    '12, Hazratganj',
    'Lucknow',
    'Uttar Pradesh',
    '226001'
);


-- =============================================
-- 4. Expenses (20 records)
-- =============================================
-- Realistic Indian SME expenses in various categories and statuses
INSERT INTO expenses (id, company_id, vendor_id, category, description, amount, gst_amount, expense_date, status, reference_number) VALUES

-- E01: Office Rent — PAID
(
    'e0000000-0000-0000-0000-000000000001',
    'c0000000-0000-0000-0000-000000000001',
    NULL,
    'RENT',
    'Office rent for June 2026 — 42 MG Road, Fort, Mumbai',
    75000.00,
    13500.00,
    '2026-06-01',
    'PAID',
    'RENT-JUN-2026'
),

-- E02: Electricity Bill — PAID
(
    'e0000000-0000-0000-0000-000000000002',
    'c0000000-0000-0000-0000-000000000001',
    'v0000000-0000-0000-0000-000000000004',
    'UTILITIES',
    'Electricity bill for June 2026 — MSEDCL commercial connection',
    12500.00,
    2250.00,
    '2026-06-05',
    'PAID',
    'MSEDCL-JUN-2026-4421'
),

-- E03: Internet & Phone — APPROVED
(
    'e0000000-0000-0000-0000-000000000003',
    'c0000000-0000-0000-0000-000000000001',
    NULL,
    'UTILITIES',
    'Jio Fiber 500 Mbps + 5 mobile connections — monthly plan',
    4500.00,
    810.00,
    '2026-06-07',
    'APPROVED',
    'JIO-FIBER-JUN-2026'
),

-- E04: Staff Salaries — PAID
(
    'e0000000-0000-0000-0000-000000000004',
    'c0000000-0000-0000-0000-000000000001',
    NULL,
    'SALARIES',
    'Staff salaries for June 2026 (5 employees)',
    325000.00,
    0.00,
    '2026-06-30',
    'PAID',
    'SAL-JUN-2026'
),

-- E05: Office Stationery — APPROVED
(
    'e0000000-0000-0000-0000-000000000005',
    'c0000000-0000-0000-0000-000000000001',
    'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
    'OFFICE_SUPPLIES',
    'A4 paper, pens, folders, sticky notes, printer cartridge',
    8750.00,
    1575.00,
    '2026-06-10',
    'APPROVED',
    'ROS-INV-2026-0154'
),

-- E06: Employee Train Travel — SUBMITTED
(
    'e0000000-0000-0000-0000-000000000006',
    'c0000000-0000-0000-0000-000000000001',
    NULL,
    'TRAVEL',
    'Mumbai–Pune Shatabdi return tickets for Priya Sharma — client meeting',
    2400.00,
    120.00,
    '2026-06-12',
    'SUBMITTED',
    'IRCTC-PNR-4521876'
),

-- E07: Office AC Maintenance — PAID
(
    'e0000000-0000-0000-0000-000000000007',
    'c0000000-0000-0000-0000-000000000001',
    'v0000000-0000-0000-0000-000000000004',
    'MAINTENANCE',
    'Annual maintenance contract (AMC) for 3 AC units — office',
    15000.00,
    2700.00,
    '2026-06-15',
    'PAID',
    'ME-AMC-2026-0089'
),

-- E08: Legal Consultation — APPROVED
(
    'e0000000-0000-0000-0000-000000000008',
    'c0000000-0000-0000-0000-000000000001',
    'v0000000-0000-0000-0000-000000000010',
    'PROFESSIONAL_FEES',
    'GST filing consultation and compliance review — Q1 FY2026-27',
    25000.00,
    4500.00,
    '2026-06-18',
    'APPROVED',
    'LLA-INV-2026-0042'
),

-- E09: Google Workspace Subscription — PAID
(
    'e0000000-0000-0000-0000-000000000009',
    'c0000000-0000-0000-0000-000000000001',
    'v0000000-0000-0000-0000-000000000005',
    'UTILITIES',
    'Google Workspace Business Standard — 5 user licences (annual)',
    42000.00,
    7560.00,
    '2026-06-01',
    'PAID',
    'GWS-INV-2026-IN-3344'
),

-- E10: Facebook & Instagram Ads — SUBMITTED
(
    'e0000000-0000-0000-0000-000000000010',
    'c0000000-0000-0000-0000-000000000001',
    NULL,
    'MARKETING',
    'Meta Ads campaign — product launch promotion (June)',
    18000.00,
    3240.00,
    '2026-06-20',
    'SUBMITTED',
    'META-ADS-JUN-2026'
),

-- E11: Courier & Shipping — APPROVED
(
    'e0000000-0000-0000-0000-000000000011',
    'c0000000-0000-0000-0000-000000000001',
    'v0000000-0000-0000-0000-000000000008',
    'MISCELLANEOUS',
    'Courier charges for sample shipments to Gujarat and Rajasthan clients',
    3200.00,
    576.00,
    '2026-06-14',
    'APPROVED',
    'ATR-SHP-2026-0712'
),

-- E12: Fire Insurance Premium — PAID
(
    'e0000000-0000-0000-0000-000000000012',
    'c0000000-0000-0000-0000-000000000001',
    NULL,
    'INSURANCE',
    'Annual fire insurance premium for office premises — New India Assurance',
    32000.00,
    5760.00,
    '2026-06-01',
    'PAID',
    'NIA-POL-2026-MUM-5589'
),

-- E13: Pest Control — DRAFT
(
    'e0000000-0000-0000-0000-000000000013',
    'c0000000-0000-0000-0000-000000000001',
    'v0000000-0000-0000-0000-000000000007',
    'MAINTENANCE',
    'Quarterly pest control treatment for office and warehouse',
    5500.00,
    990.00,
    '2026-06-22',
    'DRAFT',
    NULL
),

-- E14: Cab for Client Visit — REJECTED
(
    'e0000000-0000-0000-0000-000000000014',
    'c0000000-0000-0000-0000-000000000001',
    NULL,
    'TRAVEL',
    'Uber ride — Sneha Patil personal errand (rejected: not business-related)',
    650.00,
    0.00,
    '2026-06-17',
    'REJECTED',
    'UBER-RCPT-2026-77432'
),

-- E15: Paper & Printing — APPROVED
(
    'e0000000-0000-0000-0000-000000000015',
    'c0000000-0000-0000-0000-000000000001',
    'v0000000-0000-0000-0000-000000000006',
    'OFFICE_SUPPLIES',
    'Letterheads, visiting cards, and GST invoice books printing',
    6800.00,
    1224.00,
    '2026-06-11',
    'APPROVED',
    'KPM-INV-2026-0231'
),

-- E16: Water Supply — PAID
(
    'e0000000-0000-0000-0000-000000000016',
    'c0000000-0000-0000-0000-000000000001',
    NULL,
    'UTILITIES',
    'Bisleri 20L water jar delivery — 15 jars for office',
    1500.00,
    270.00,
    '2026-06-08',
    'PAID',
    'BIS-DEL-JUN-2026'
),

-- E17: CA Audit Fees — SUBMITTED
(
    'e0000000-0000-0000-0000-000000000017',
    'c0000000-0000-0000-0000-000000000001',
    'v0000000-0000-0000-0000-000000000010',
    'PROFESSIONAL_FEES',
    'Annual statutory audit fee — FY 2025-26',
    45000.00,
    8100.00,
    '2026-06-25',
    'SUBMITTED',
    'LLA-AUDIT-2026-0011'
),

-- E18: Team Lunch — DRAFT
(
    'e0000000-0000-0000-0000-000000000018',
    'c0000000-0000-0000-0000-000000000001',
    'v0000000-0000-0000-0000-000000000009',
    'MISCELLANEOUS',
    'Team lunch at Jaipur Catering — 15 pax for quarterly team meeting',
    7500.00,
    375.00,
    '2026-06-28',
    'DRAFT',
    NULL
),

-- E19: Laptop Repair — APPROVED
(
    'e0000000-0000-0000-0000-000000000019',
    'c0000000-0000-0000-0000-000000000001',
    'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e',
    'MAINTENANCE',
    'Dell laptop display replacement — Rahul Joshi workstation',
    8500.00,
    1530.00,
    '2026-06-19',
    'APPROVED',
    'GEI-SRV-2026-0567'
),

-- E20: Office Rent July (advance) — DRAFT
(
    'e0000000-0000-0000-0000-000000000020',
    'c0000000-0000-0000-0000-000000000001',
    NULL,
    'RENT',
    'Office rent for July 2026 — 42 MG Road, Fort, Mumbai (advance payment)',
    75000.00,
    13500.00,
    '2026-06-30',
    'DRAFT',
    NULL
);


COMMIT;
