# Invoicing Module — Billing & Inventory Management Software

A production-ready PostgreSQL invoicing module for Indian SME businesses with full GST compliance and WhatsApp notification tracking.

---

## Quick Start

### Prerequisites
* PostgreSQL 14+ installed and running
* `psql` CLI available on PATH
* A database created for the project containing the Company and Inventory tables

### Setup (Fresh Database)

**Option A — Run all migrations individually (recommended):**
```bash
psql -d your_database -f migrations/001_create_extensions.sql
psql -d your_database -f migrations/002_create_enums.sql
psql -d your_database -f migrations/003_create_tax_rates.sql
psql -d your_database -f migrations/004_create_customers.sql
psql -d your_database -f migrations/005_create_quotations.sql
psql -d your_database -f migrations/006_create_invoices.sql
psql -d your_database -f migrations/007_create_payments.sql
psql -d your_database -f migrations/008_create_eway_bills.sql
psql -d your_database -f migrations/009_create_whatsapp_notifications.sql
```

**Option B — One-shot setup:**
```bash
psql -d your_database -f schema/full_schema.sql
```

### Load Sample Data
```bash
psql -d your_database -f seeds/001_seed_tax_rates.sql
psql -d your_database -f seeds/002_seed_customers.sql
psql -d your_database -f seeds/003_seed_quotations.sql
psql -d your_database -f seeds/004_seed_invoices.sql
psql -d your_database -f seeds/005_seed_payments.sql
psql -d your_database -f seeds/006_seed_eway_bills.sql
psql -d your_database -f seeds/007_seed_whatsapp.sql
```

### Run Test Queries
```bash
psql -d your_database -f tests/01_customers.sql
psql -d your_database -f tests/02_quotations.sql
psql -d your_database -f tests/03_invoices.sql
psql -d your_database -f tests/04_payments.sql
psql -d your_database -f tests/05_reports.sql
psql -d your_database -f tests/06_eway_bills.sql
psql -d your_database -f tests/07_validation.sql
```

---

## Folder Structure

```
invoicing-module/
│
├── README.md                          ← This file
│
├── migrations/                        ← Incremental DDL scripts (run in order)
│   ├── 001_create_extensions.sql      ← uuid-ossp, citext
│   ├── 002_create_enums.sql           ← quotation_status, invoice_status, payment_method, etc.
│   ├── 003_create_tax_rates.sql       ← Tax rates master
│   ├── 004_create_customers.sql       ← Customers table + validations
│   ├── 005_create_quotations.sql      ← Quotations + quotation line items
│   ├── 006_create_invoices.sql        ← Invoices + invoice line items
│   ├── 007_create_payments.sql        ← Payment history records
│   ├── 008_create_eway_bills.sql      ← E-way bills details
│   └── 009_create_whatsapp_notifications.sql ← Delivery logs for WhatsApp templates
│
├── schema/                            ← Combined DDL for one-shot setup
│   └── full_schema.sql
│
├── seeds/                             ← Sample data
│   ├── 001_seed_tax_rates.sql
│   ├── 002_seed_customers.sql
│   ├── 003_seed_quotations.sql
│   ├── 004_seed_invoices.sql
│   ├── 005_seed_payments.sql
│   ├── 006_seed_eway_bills.sql
│   └── 007_seed_whatsapp.sql
│
├── tests/                             ← Verification SQL queries
│   ├── 01_customers.sql               ← Customer lists & revenue summaries
│   ├── 02_quotations.sql              ← Quotation details & conversions
│   ├── 03_invoices.sql                ← Invoice lists & GST check splits
│   ├── 04_payments.sql                ← Payment balance matches
│   ├── 05_reports.sql                 ← Sales, GSTR-1, HSN summaries
│   ├── 06_eway_bills.sql              ← E-way bill validation checks
│   └── 07_validation.sql              ← Constraint validation checks
│
└── docs/                              ← Documentation
    ├── table_reference.md             ← Schema and column data dictionaries
    ├── business_logic.md              ← GST rules, Lifecycles, and sequence details
    └── integration_notes.md           ← Cross-module design notes
```

---

## GST Compliance

This module adheres to modern Indian GST regulations:
* **Tax Splits**: Divides taxes into CGST & SGST (intra-state transaction) or IGST (inter-state transaction) based on supplier and customer registration states.
* **HSN Summaries**: Fully structures items according to their HSN/SAC codes for standardized GSTR-1 submissions.
* **B2B vs B2C Handling**: Distinguishes supply rules according to the presence of a customer's GSTIN.
* **E-Way Bills**: Formats inputs with distance and vehicle checks for high-value logistics compliance.
