-- ============================================================================
-- Full Schema: Company Module — Combined DDL
-- ============================================================================
-- This file is the COMBINED equivalent of running all migrations (001–006)
-- in sequence. Use this for one-shot database setup on a fresh instance.
--
-- For incremental setup, run the individual migration files instead.
-- ============================================================================
-- Execution: psql -d your_database -f full_schema.sql
-- ============================================================================

BEGIN;

-- ===========================
-- 1. Extensions
-- ===========================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "citext";


-- ===========================
-- 2. Enum Types
-- ===========================
CREATE TYPE user_role AS ENUM (
    'ADMIN',
    'MANAGER',
    'ACCOUNTANT',
    'STAFF'
);

CREATE TYPE user_status AS ENUM (
    'ACTIVE',
    'INACTIVE'
);

CREATE TYPE expense_status AS ENUM (
    'DRAFT',
    'SUBMITTED',
    'APPROVED',
    'REJECTED',
    'PAID'
);

CREATE TYPE expense_category AS ENUM (
    'RENT',
    'UTILITIES',
    'SALARIES',
    'OFFICE_SUPPLIES',
    'TRAVEL',
    'MAINTENANCE',
    'PROFESSIONAL_FEES',
    'MARKETING',
    'INSURANCE',
    'MISCELLANEOUS'
);


-- ===========================
-- Helper Function
-- ===========================
CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;


-- ===========================
-- 3. Company
-- ===========================
CREATE TABLE company (
    id              UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_name    VARCHAR(255)    NOT NULL,
    gstin           VARCHAR(15)     NOT NULL,
    pan             VARCHAR(10)     NOT NULL,
    address         TEXT            NOT NULL,
    city            VARCHAR(100)    NOT NULL,
    state           VARCHAR(100)    NOT NULL,
    pincode         VARCHAR(6)      NOT NULL,
    phone           VARCHAR(15)     NOT NULL,
    email           CITEXT          NOT NULL,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_company_gstin     UNIQUE (gstin),
    CONSTRAINT uq_company_pan       UNIQUE (pan),
    CONSTRAINT uq_company_email     UNIQUE (email),
    CONSTRAINT chk_company_gstin    CHECK (LENGTH(gstin) = 15),
    CONSTRAINT chk_company_pan      CHECK (LENGTH(pan) = 10),
    CONSTRAINT chk_company_pincode  CHECK (pincode ~ '^\d{6}$')
);

CREATE INDEX idx_company_state      ON company (state);

CREATE TRIGGER trg_company_updated_at
    BEFORE UPDATE ON company
    FOR EACH ROW
    EXECUTE FUNCTION fn_set_updated_at();


-- ===========================
-- 4. Users
-- ===========================
CREATE TABLE users (
    id              UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id      UUID            NOT NULL,
    full_name       VARCHAR(255)    NOT NULL,
    email           CITEXT          NOT NULL,
    phone           VARCHAR(15),
    password_hash   VARCHAR(255)    NOT NULL,
    role            user_role       NOT NULL DEFAULT 'STAFF',
    status          user_status     NOT NULL DEFAULT 'ACTIVE',
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_users_company
        FOREIGN KEY (company_id) REFERENCES company(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT uq_users_email       UNIQUE (email),
    CONSTRAINT chk_users_email      CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$')
);

CREATE INDEX idx_users_company_id   ON users (company_id);
CREATE INDEX idx_users_role         ON users (role);
CREATE INDEX idx_users_status       ON users (status);

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION fn_set_updated_at();


-- ===========================
-- 5. Vendors
-- ===========================
CREATE TABLE vendors (
    id              UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id      UUID            NOT NULL,
    vendor_name     VARCHAR(255)    NOT NULL,
    gstin           VARCHAR(15),
    pan             VARCHAR(10),
    contact_person  VARCHAR(255),
    email           CITEXT,
    phone           VARCHAR(15),
    address         TEXT,
    city            VARCHAR(100),
    state           VARCHAR(100),
    pincode         VARCHAR(6),
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_vendors_company
        FOREIGN KEY (company_id) REFERENCES company(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT chk_vendors_gstin    CHECK (gstin IS NULL OR LENGTH(gstin) = 15),
    CONSTRAINT chk_vendors_pan      CHECK (pan IS NULL OR LENGTH(pan) = 10),
    CONSTRAINT chk_vendors_pincode  CHECK (pincode IS NULL OR pincode ~ '^\d{6}$')
);

CREATE INDEX idx_vendors_company_id     ON vendors (company_id);
CREATE INDEX idx_vendors_gstin          ON vendors (gstin);
CREATE INDEX idx_vendors_state          ON vendors (state);
CREATE INDEX idx_vendors_vendor_name    ON vendors (vendor_name);

CREATE TRIGGER trg_vendors_updated_at
    BEFORE UPDATE ON vendors
    FOR EACH ROW
    EXECUTE FUNCTION fn_set_updated_at();


-- ===========================
-- 6. Expenses
-- ===========================
CREATE TABLE expenses (
    id              UUID                PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id      UUID                NOT NULL,
    vendor_id       UUID,
    category        expense_category    NOT NULL,
    description     TEXT                NOT NULL,
    amount          NUMERIC(14,2)       NOT NULL,
    gst_amount      NUMERIC(14,2)       NOT NULL DEFAULT 0.00,
    expense_date    DATE                NOT NULL DEFAULT CURRENT_DATE,
    status          expense_status      NOT NULL DEFAULT 'DRAFT',
    reference_number VARCHAR(100),
    receipt_url     TEXT,
    created_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_expenses_company
        FOREIGN KEY (company_id) REFERENCES company(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_expenses_vendor
        FOREIGN KEY (vendor_id) REFERENCES vendors(id)
        ON UPDATE CASCADE ON DELETE SET NULL,

    CONSTRAINT chk_expenses_amount      CHECK (amount >= 0),
    CONSTRAINT chk_expenses_gst_amount  CHECK (gst_amount >= 0)
);

CREATE INDEX idx_expenses_company_id    ON expenses (company_id);
CREATE INDEX idx_expenses_vendor_id     ON expenses (vendor_id);
CREATE INDEX idx_expenses_category      ON expenses (category);
CREATE INDEX idx_expenses_status        ON expenses (status);
CREATE INDEX idx_expenses_expense_date  ON expenses (expense_date);
CREATE INDEX idx_expenses_company_date  ON expenses (company_id, expense_date);

CREATE TRIGGER trg_expenses_updated_at
    BEFORE UPDATE ON expenses
    FOR EACH ROW
    EXECUTE FUNCTION fn_set_updated_at();


COMMIT;
