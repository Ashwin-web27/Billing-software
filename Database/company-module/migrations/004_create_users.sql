-- ============================================================================
-- Migration 004: Create Users Table
-- ============================================================================
-- Purpose: System users who operate the billing & inventory application.
--          Supports role-based access control (ADMIN, MANAGER, ACCOUNTANT, STAFF).
-- Dependencies:
--   001_create_extensions.sql  (uuid-ossp, citext)
--   002_create_enums.sql       (user_role, user_status)
--   003_create_company.sql     (company table)
-- ============================================================================
-- Execution: psql -d your_database -f 004_create_users.sql
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- Table: users
-- ---------------------------------------------------------------------------
CREATE TABLE users (
    id              UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Company Reference
    company_id      UUID            NOT NULL,

    -- Identity
    full_name       VARCHAR(255)    NOT NULL,
    email           CITEXT          NOT NULL,
    phone           VARCHAR(15),

    -- Authentication
    password_hash   VARCHAR(255)    NOT NULL,       -- bcrypt or argon2 hash

    -- Role & Status
    role            user_role       NOT NULL DEFAULT 'STAFF',
    status          user_status     NOT NULL DEFAULT 'ACTIVE',

    -- Foreign Keys
    CONSTRAINT fk_users_company
        FOREIGN KEY (company_id)
        REFERENCES company(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,         -- Cannot delete a company that has users

    -- Constraints
    CONSTRAINT uq_users_email       UNIQUE (email),
    CONSTRAINT chk_users_email      CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$')
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX idx_users_company_id   ON users (company_id);
CREATE INDEX idx_users_role         ON users (role);
CREATE INDEX idx_users_status       ON users (status);

-- ---------------------------------------------------------------------------
-- Comments
-- ---------------------------------------------------------------------------
COMMENT ON TABLE users IS 'System users with role-based access control';
COMMENT ON COLUMN users.company_id IS 'FK → company(id) — the company this user belongs to';
COMMENT ON COLUMN users.full_name IS 'Full name of the user';
COMMENT ON COLUMN users.email IS 'Login email — unique, case-insensitive';
COMMENT ON COLUMN users.password_hash IS 'Hashed password (bcrypt or argon2)';
COMMENT ON COLUMN users.role IS 'Access level: ADMIN, MANAGER, ACCOUNTANT, or STAFF';
COMMENT ON COLUMN users.status IS 'Account status: ACTIVE or INACTIVE';

COMMIT;
