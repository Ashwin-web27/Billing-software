# Merged Database Schema Setup

This directory contains utility DDL scripts to set up the entire billing & inventory database (all modules) in a single step.

---

## One-Shot Database Setup

### Step 1: Create Database
Ensure your PostgreSQL instance is running, and create a fresh database:
```bash
createdb billing_db
```

### Step 2: Run Combined Schema DDL
Execute the unified schema script to create all extensions, enums, triggers, and tables in the correct structural order:
```bash
psql -d billing_db -f full_merged_schema.sql
```

### Step 3: Run Seed Script
Load realistic Indian SME sample data across the entire database:
```bash
psql -d billing_db -f seed_all.sql
```

---

## Verifying the Database

Run verification test scripts from any module. For example, to run the combined invoicing and GSTR reporting tests:
```bash
psql -d billing_db -f ../invoicing-module/tests/05_reports.sql
```
