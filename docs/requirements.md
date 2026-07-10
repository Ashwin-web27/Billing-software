# Billing & Inventory Software
## Phase 1 — Requirements & Scope Document

**Prepared for:** Client
**Region:** Maharashtra, India
**Date:** 30 June 2026

---

## Table of Contents
1. [Project Overview](#1-project-overview)
2. [Important Note on Scope of Responsibility](#2-important-note-on-scope-of-responsibility)
3. [Phase 1 Modules](#3-phase-1-modules)
   - [3.1 Master Data](#31-master-data)
   - [3.2 Quotation Generation](#32-quotation-generation)
   - [3.3 Sales Invoicing](#33-sales-invoicing)
   - [3.4 Purchase Invoicing (Purchase Orders)](#34-purchase-invoicing-purchase-orders)
   - [3.5 Inventory / Stock Management](#35-inventory--stock-management)
   - [3.6 Barcode Generation & Printing](#36-barcode-generation--printing)
   - [3.7 Expense Management](#37-expense-management)
   - [3.8 GST Compliance](#38-gst-compliance)
   - [3.9 E-Way Bill Generation](#39-e-way-bill-generation)
   - [3.10 WhatsApp Invoice Delivery](#310-whatsapp-invoice-delivery)
   - [3.11 Reporting (Minimal)](#311-reporting-minimal)
   - [3.12 Admin & Access](#312-admin--access)
4. [Explicitly Out of Scope for Phase 1](#4-explicitly-out-of-scope-for-phase-1)
5. [Open Items Requiring Client/CA Confirmation](#5-open-items-requiring-clientca-confirmation)
6. [Suggested Build Sequence](#6-suggested-build-sequence)

---

## 1. Project Overview

This document outlines the scope for Phase 1 of the billing and inventory management software, based on requirements shared by the client. The system will support sales invoicing, purchase invoicing, inventory and barcode management, expense tracking, GST compliance, e-way bill generation, quotations, and WhatsApp-based invoice delivery.

---

## 2. Important Note on Scope of Responsibility

> Our company is a software development provider, not a Chartered Accountant, tax consultant, or legal advisor. We will build the system to correctly implement GST, E-Way Bill, and related logic based on rules and inputs confirmed by the client and/or their CA. The client remains responsible for verifying applicable tax rates, HSN/SAC codes, compliance thresholds, and regulatory filings with a qualified tax professional. Tax rates and thresholds will be kept configurable in the system (not hardcoded) so they can be updated by the client as rules change, without requiring a code change on our end.

---

## 3. Phase 1 Modules

### 3.1 Master Data

| Feature | Details |
|---|---|
| Customers | Name, contact, billing/shipping address, GSTIN (optional for B2C), state (for CGST/SGST vs IGST logic), credit terms. |
| Vendors/Suppliers | Name, contact, address, GSTIN, state, bank details. |
| Products/Services | Name, SKU, HSN/SAC code, GST rate, cost price, selling price, unit of measure, opening stock, reorder level. |
| Company Profile | Business name, GSTIN, registered address, logo, bank details for invoice footer. |
| Tax Configuration | Admin-editable GST rate table (5/12/18/28%/exempt), editable without code changes. |

---

### 3.2 Quotation Generation

| Feature | Details |
|---|---|
| Create Quotation | Multi-line item quotes with product/service selection, pricing, and tax preview. |
| Convert to Invoice | One-click conversion of an accepted quotation into a sales invoice, carrying over line items. |
| Print/Share | PDF export and share via email/WhatsApp. |

---

### 3.3 Sales Invoicing

| Feature | Details |
|---|---|
| Invoice Creation | Multi-line items, auto tax calculation (CGST+SGST or IGST based on customer state), discounts, sequential invoice numbering. |
| GST-Compliant Format | Mandatory fields: GSTIN, HSN/SAC per line, tax breakup, place of supply, invoice number. |
| Status Tracking | Draft, finalized, paid, partially paid, overdue. |
| Barcode Scan Entry | Scan product barcode to add line items directly. |
| PDF & Print | Professional invoice template, downloadable and printable. |

---

### 3.4 Purchase Invoicing (Purchase Orders)

| Feature | Details |
|---|---|
| PO Creation | Line items against a vendor, with GST and HSN/SAC. |
| PO Status Flow | Draft → Sent → Partially Received → Received. |
| Stock Receipt | Receiving goods against a PO updates inventory automatically. |
| Vendor Payables | Basic tracking of amounts owed per vendor/PO. |

---

### 3.5 Inventory / Stock Management

| Feature | Details |
|---|---|
| Stock Ledger | Auto-updated from sales (stock out) and purchases (stock in). |
| Current Stock View | Real-time stock levels per product, single location for Phase 1. |
| Low Stock Alerts | Notification when stock falls below reorder level. |
| Stock Adjustments | Manual entries for damage, returns, or corrections. |

---

### 3.6 Barcode Generation & Printing

| Feature | Details |
|---|---|
| Barcode Generation | Auto-generate Code128/EAN-13 barcodes per product/SKU. |
| Label Printing | Printable barcode labels for shelf/product use. |
| Scan-to-Add | Barcode scanner input supported in invoicing and PO screens. |

---

### 3.7 Expense Management

| Feature | Details |
|---|---|
| Expense Entry | Category, vendor (optional), date, amount, notes. |
| Receipt Attachment | Upload/attach receipt or supporting document. |
| Expense Reports | Filterable list by category and date range. |

---

### 3.8 GST Compliance

| Feature | Details |
|---|---|
| Auto Tax Split | CGST+SGST for intra-state (Maharashtra-to-Maharashtra); IGST for inter-state, based on customer/vendor state. |
| GST Reports | GSTR-1 style (sales) and GSTR-2 style (purchases) summary exports for the client's accountant. |
| E-Invoicing (IRN) | Not required in Phase 1 — client's turnover (₹1–2 Cr) is below the ₹5 Cr e-invoicing mandate threshold. To be re-evaluated if turnover grows. |

---

### 3.9 E-Way Bill Generation

| Feature | Details |
|---|---|
| Portal Registration | Free — done directly on the government E-Way Bill portal using the business GSTIN. Client action required. |
| API Integration | Requires a GSP (e.g., ClearTax, MasterGST) for software-to-portal integration. Cost depends on invoice volume crossing the ₹50,000 threshold — to be confirmed before final quoting. |
| Fallback Option | If e-way bill volume is low, manual generation via the government portal UI may suffice for Phase 1, avoiding GSP cost. |

---

### 3.10 WhatsApp Invoice Delivery

| Feature | Details |
|---|---|
| Integration Approach | Direct Meta WhatsApp Cloud API (no BSP/Twilio/Gupshup needed), since the client is comfortable building it themselves and per-message volume is modest. |
| Cost | Utility/transactional message rate (~₹0.115/message in India) — invoice delivery qualifies as a utility message, not marketing, keeping costs low. Service window replies are free. |
| Setup | Requires WhatsApp Business Account, dedicated number registration, and Meta template approval (typically a few hours) before go-live. |

---

### 3.11 Reporting (Minimal)

| Feature | Details |
|---|---|
| Receivables | Outstanding sales invoices by customer. |
| Payables | Outstanding purchase orders and expenses by vendor. |
| Stock Summary | Current stock valuation and low-stock list. |

---

### 3.12 Admin & Access

| Feature | Details |
|---|---|
| Authentication | Secure login for all users. |
| Role-Based Access Control (RBAC) | Admin and staff roles with permission-based access to modules (as requested by client). |

---

## 4. Explicitly Out of Scope for Phase 1

- Recurring/subscription billing
- Multi-warehouse/multi-location inventory (planned for a later phase)
- Multi-currency support
- E-Invoicing/IRN integration (not required at current turnover)
- Accounting software integrations (Tally, QuickBooks, etc.)
- Data migration — client has no existing digital records (currently maintained on paper); no import required.

---

## 5. Open Items Requiring Client/CA Confirmation

- Average invoice/goods movement value, to confirm how often the ₹50,000 e-way bill threshold is triggered, and whether GSP integration is justified.
- Preferred GSP for e-way bill API access (quotes to be collected once volume is confirmed).
- Confirmation from client's CA on applicable GST rates, HSN/SAC codes for their product range, and any other state-specific compliance nuances.
- Number of staff users and specific role/permission breakdown for RBAC.

---

## 6. Suggested Build Sequence

| # | Module | Notes |
|---|---|---|
| 1 | Master data | Customers, vendors, products, company profile, tax config — foundation for everything |
| 2 | Inventory ledger | Must exist before POs or invoicing can write to stock |
| 3 | Purchase orders | Creates stock; depends on inventory ledger |
| 4 | Sales invoicing + quotations | Consumes stock; depends on inventory ledger |
| 5 | Barcode generation | Layered onto products and invoicing screens |
| 6 | Expense tracking | Parallel, independent track — can be built anytime |
| 7 | GST reports, E-Way Bill, WhatsApp | Final layer; partly dependent on external approvals and GSP selection |
