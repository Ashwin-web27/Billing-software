-- ============================================================================
-- Migration 002: Create Custom ENUM Types
-- ============================================================================
-- Purpose: Define enum types used across the Company Module
--   - user_role       : Access level for system users
--   - user_status     : Active/inactive lifecycle for user accounts
--   - expense_status  : Approval workflow states for expenses
--   - expense_category: Classification of business expenses
-- ============================================================================
-- Execution: psql -d your_database -f 002_create_enums.sql
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- User Role
-- ---------------------------------------------------------------------------
-- ADMIN      → Full system access, can manage users and company settings
-- MANAGER    → Can approve expenses, manage vendors, view reports
-- ACCOUNTANT → Can create expenses, manage financial data
-- STAFF      → Basic access, can log expenses and view own data
-- ---------------------------------------------------------------------------
CREATE TYPE user_role AS ENUM (
    'ADMIN',
    'MANAGER',
    'ACCOUNTANT',
    'STAFF'
);

-- ---------------------------------------------------------------------------
-- User Status
-- ---------------------------------------------------------------------------
-- ACTIVE     → User can log in and perform actions
-- INACTIVE   → User account is disabled (soft-delete)
-- ---------------------------------------------------------------------------
CREATE TYPE user_status AS ENUM (
    'ACTIVE',
    'INACTIVE'
);

-- ---------------------------------------------------------------------------
-- Expense Status
-- ---------------------------------------------------------------------------
-- DRAFT      → Expense logged but not yet submitted for approval
-- SUBMITTED  → Expense submitted, awaiting manager approval
-- APPROVED   → Expense approved by manager
-- REJECTED   → Expense rejected by manager
-- PAID       → Expense has been paid / reimbursed
-- ---------------------------------------------------------------------------
CREATE TYPE expense_status AS ENUM (
    'DRAFT',
    'SUBMITTED',
    'APPROVED',
    'REJECTED',
    'PAID'
);

-- ---------------------------------------------------------------------------
-- Expense Category
-- ---------------------------------------------------------------------------
-- Standard expense categories for Indian SME businesses
-- ---------------------------------------------------------------------------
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

COMMIT;
