-- ============================================================================
-- Migration 003: Create Company Table
-- ============================================================================
-- Purpose: Master company record — stores the SME's business identity,
--          registered address, and GST registration details.
-- Dependencies: 001_create_extensions.sql (uuid-ossp)
-- ============================================================================
-- Execution: psql -d your_database -f 003_create_company.sql
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- Table: company
-- ---------------------------------------------------------------------------
-- A single-row table representing the business entity operating this system.
-- Indian SMEs typically have one legal entity with one GSTIN per state.
-- ---------------------------------------------------------------------------
CREATE TABLE company (
    id              UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Business Identity
    company_name    VARCHAR(255)    NOT NULL,
    gstin           VARCHAR(15)     NOT NULL,       -- 15-char GSTIN (e.g. 27AABCU9603R1ZM)
    pan             VARCHAR(10)     NOT NULL,       -- 10-char PAN  (e.g. AABCU9603R)

    -- Registered Address
    address         TEXT            NOT NULL,
    city            VARCHAR(100)    NOT NULL,
    state           VARCHAR(100)    NOT NULL,
    pincode         VARCHAR(6)      NOT NULL,       -- Indian PIN code (6 digits)

    -- Contact Information
    phone           VARCHAR(15)     NOT NULL,
    email           CITEXT          NOT NULL,

    -- Constraints
    CONSTRAINT uq_company_gstin     UNIQUE (gstin),
    CONSTRAINT uq_company_pan       UNIQUE (pan),
    CONSTRAINT uq_company_email     UNIQUE (email),
    CONSTRAINT chk_company_gstin    CHECK (LENGTH(gstin) = 15),
    CONSTRAINT chk_company_pan      CHECK (LENGTH(pan) = 10),
    CONSTRAINT chk_company_pincode  CHECK (pincode ~ '^\d{6}$')
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX idx_company_state      ON company (state);

-- ---------------------------------------------------------------------------
-- Comments
-- ---------------------------------------------------------------------------
COMMENT ON TABLE company IS 'Master company record — the SME business entity operating the system';
COMMENT ON COLUMN company.gstin IS '15-character GST Identification Number (e.g. 27AABCU9603R1ZM)';
COMMENT ON COLUMN company.pan IS '10-character Permanent Account Number (e.g. AABCU9603R)';
COMMENT ON COLUMN company.address IS 'Registered office address';
COMMENT ON COLUMN company.pincode IS '6-digit Indian PIN code';
COMMENT ON COLUMN company.email IS 'Primary business email (case-insensitive)';
COMMENT ON COLUMN company.phone IS 'Primary contact phone number';

COMMIT;
