-- ============================================================================
-- Unified Seed Runner: Seed All Data in Correct Dependency Order
-- ============================================================================
-- Running order:
-- 1. Company Module seeds (company, users, vendors, expenses)
-- 2. Inventory Module seeds (products, purchase orders, stock ledger)
-- 3. Invoicing Module seeds (tax rates, customers, quotations, invoices, payments, e-way bills, WhatsApp logs)
--
-- Execution: psql -d your_database -f seed_all.sql
-- ============================================================================

\echo '--- Loading Company Module Seed Data ---'
\i '../company-module/seeds/seed_data.sql'

\echo '--- Loading Inventory Module Products Seed Data ---'
\i '../inventory-module/seeds/002_seed_products.sql'

\echo '--- Loading Inventory Module PO Seed Data ---'
\i '../inventory-module/seeds/003_seed_purchase_orders.sql'

\echo '--- Loading Inventory Module Stock Ledger Seed Data ---'
\i '../inventory-module/seeds/004_seed_stock_ledger.sql'

\echo '--- Loading Invoicing Module Tax Rates Seed Data ---'
\i '../invoicing-module/seeds/001_seed_tax_rates.sql'

\echo '--- Loading Invoicing Module Customers Seed Data ---'
\i '../invoicing-module/seeds/002_seed_customers.sql'

\echo '--- Loading Invoicing Module Quotations Seed Data ---'
\i '../invoicing-module/seeds/003_seed_quotations.sql'

\echo '--- Loading Invoicing Module Invoices Seed Data ---'
\i '../invoicing-module/seeds/004_seed_invoices.sql'

\echo '--- Loading Invoicing Module Payments Seed Data ---'
\i '../invoicing-module/seeds/005_seed_payments.sql'

\echo '--- Loading Invoicing Module E-Way Bills Seed Data ---'
\i '../invoicing-module/seeds/006_seed_eway_bills.sql'

\echo '--- Loading Invoicing Module WhatsApp Seed Data ---'
\i '../invoicing-module/seeds/007_seed_whatsapp.sql'

\echo '========================================'
\echo 'All Seed Data Loaded Successfully!'
\echo '========================================'
