-- ============================================================================
-- Migration 001: Enable Required PostgreSQL Extensions
-- ============================================================================
-- Purpose: Enable extensions needed by the Company Module
--   - uuid-ossp : Generates UUID v4 primary keys
--   - citext    : Case-insensitive text type for email and GSTIN lookups
-- ============================================================================
-- Execution: psql -d your_database -f 001_create_extensions.sql
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "citext";

COMMIT;
