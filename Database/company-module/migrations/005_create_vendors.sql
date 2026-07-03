-- ============================================================================
-- Migration 005: Create Vendors Table
-- ============================================================================
-- Purpose: Vendor master — suppliers from whom the company purchases goods
--          or services. Referenced by the Inventory Module's purchase_orders.
-- Dependencies:
--   001_create_extensions.sql  (uuid-ossp, citext)
--   003_create_company.sql     (company table)
-- ============================================================================
-- Execution: psql -d your_database -f 005_create_vendors.sql
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- Table: vendors
-- ---------------------------------------------------------------------------
CREATE TABLE vendors (
    id              UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Company Reference
    company_id      UUID            NOT NULL,

    -- Vendor Identity
    vendor_name     VARCHAR(255)    NOT NULL,
    gstin           VARCHAR(15),                    -- Nullable: unregistered vendors may not have GSTIN
    pan             VARCHAR(10),

    -- Contact Information
    contact_person  VARCHAR(255),
    email           CITEXT,
    phone           VARCHAR(15),

    -- Address
    address         TEXT,
    city            VARCHAR(100),
    state           VARCHAR(100),
    pincode         VARCHAR(6),

    -- Foreign Keys
    CONSTRAINT fk_vendors_company
        FOREIGN KEY (company_id)
        REFERENCES company(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    -- Constraints
    CONSTRAINT chk_vendors_gstin    CHECK (gstin IS NULL OR LENGTH(gstin) = 15),
    CONSTRAINT chk_vendors_pan      CHECK (pan IS NULL OR LENGTH(pan) = 10),
    CONSTRAINT chk_vendors_pincode  CHECK (pincode IS NULL OR pincode ~ '^\d{6}$')
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX idx_vendors_company_id     ON vendors (company_id);
CREATE INDEX idx_vendors_gstin          ON vendors (gstin);
CREATE INDEX idx_vendors_state          ON vendors (state);
CREATE INDEX idx_vendors_vendor_name    ON vendors (vendor_name);

-- ---------------------------------------------------------------------------
-- Comments
-- ---------------------------------------------------------------------------
COMMENT ON TABLE vendors IS 'Vendor master — suppliers from whom the company purchases goods or services';
COMMENT ON COLUMN vendors.company_id IS 'FK → company(id) — the company this vendor belongs to';
COMMENT ON COLUMN vendors.vendor_name IS 'Legal or trade name of the vendor';
COMMENT ON COLUMN vendors.gstin IS '15-character GSTIN — NULL for unregistered vendors';
COMMENT ON COLUMN vendors.pan IS '10-character PAN of the vendor';
COMMENT ON COLUMN vendors.contact_person IS 'Primary contact person at the vendor';
COMMENT ON COLUMN vendors.state IS 'State — used to determine intra-state vs inter-state GST';
COMMENT ON COLUMN vendors.pincode IS '6-digit Indian PIN code';

COMMIT;
