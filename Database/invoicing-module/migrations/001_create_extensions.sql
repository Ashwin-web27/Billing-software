-- ============================================================================
-- Migration 001: Create Required PostgreSQL Extensions
-- ============================================================================
-- Module:    Invoicing Module
-- Purpose:   Enable uuid-ossp for UUID primary keys and citext for
--            case-insensitive text matching (emails, GSTINs, etc.)
-- Idempotent: Yes — safe to run multiple times or after other modules.
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "citext";

COMMIT;
