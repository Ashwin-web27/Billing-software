-- ============================================================================
-- Seed 001: Stub Vendors
-- ============================================================================
-- Purpose: Insert 3 temporary vendor records with fixed UUIDs so that
--          purchase_orders seed data can reference them.
--
-- NOTE: This is a STUB. When Ashwin's actual vendors migration is ready,
--       DROP this stub table and use his instead.
-- ============================================================================
-- Execution: psql -d your_database -f 001_seed_vendors.sql
-- ============================================================================

BEGIN;

-- Create a minimal vendors stub (if Ashwin's table doesn't exist yet)
CREATE TABLE IF NOT EXISTS vendors (
    id              UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    vendor_name     VARCHAR(255)    NOT NULL,
    gstin           VARCHAR(15),
    city            VARCHAR(100),
    state           VARCHAR(100),
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE vendors IS 'STUB TABLE — Replace with Ashwin''s full vendors implementation';

-- Insert 3 realistic Indian vendors
INSERT INTO vendors (id, vendor_name, gstin, city, state) VALUES
    (
        'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
        'Rajesh Office Supplies Pvt Ltd',
        '27AABCR1234A1Z5',
        'Mumbai',
        'Maharashtra'
    ),
    (
        'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e',
        'Gupta Electronics & IT Solutions',
        '07AADCG5678B2Z3',
        'New Delhi',
        'Delhi'
    ),
    (
        'c3d4e5f6-a7b8-4c9d-0e1f-2a3b4c5d6e7f',
        'Shree Balaji Furniture Works',
        '29AABCS9012C3Z1',
        'Bengaluru',
        'Karnataka'
    );

COMMIT;
