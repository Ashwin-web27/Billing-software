# Billing & Inventory Software
## Phase 1 — Requirements & Scope Document

**Prepared for:** Client
**Region:** Maharashtra, India
**Date:** 30 June 2026
**Revision:** v4 — supports one user login with access to multiple companies (§3.14); adds Cross-Module Workflows (§8)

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
   - [3.13 Credit Ledger / Khata Management (Must-Have)](#313-credit-ledger--khata-management-must-have)
   - [3.14 Multi-Company Access (Must-Have)](#314-multi-company-access-must-have)
   - [3.15 Localization Readiness (Engineering Requirement, Not a Phase 1 UI Feature)](#315-localization-readiness-engineering-requirement-not-a-phase-1-ui-feature)
4. [Explicitly Out of Scope for Phase 1](#4-explicitly-out-of-scope-for-phase-1)
5. [Anticipated Beyond Phase 1 — Context Only](#5-anticipated-beyond-phase-1--context-only)
6. [Open Items Requiring Client/CA Confirmation](#6-open-items-requiring-clientca-confirmation)
7. [Suggested Build Sequence](#7-suggested-build-sequence)
8. [Cross-Module Workflows](#8-cross-module-workflows)
   - [8.1 New Sale (End-to-End)](#81-new-sale-end-to-end)
   - [8.2 New Purchase (End-to-End)](#82-new-purchase-end-to-end)
   - [8.3 Return / Exchange](#83-return--exchange)
   - [8.4 Business / Customer Onboarding](#84-business--customer-onboarding)
   - [8.5 Company Switching](#85-company-switching)

---

## 1. Project Overview

This document outlines the scope for Phase 1 of the billing and inventory management software, based on requirements shared by the client. The system will support sales invoicing, purchase invoicing, inventory and barcode management, expense tracking, GST compliance, e-way bill generation, quotations, WhatsApp-based invoice delivery, **credit ledger (khata) tracking, and multi-company access under one user login.**

---

## 2. Important Note on Scope of Responsibility

> Our company is a software development provider, not a Chartered Accountant, tax consultant, or legal advisor. We will build the system to correctly implement GST, E-Way Bill, and related logic based on rules and inputs confirmed by the client and/or their CA. The client remains responsible for verifying applicable tax rates, HSN/SAC codes, compliance thresholds, and regulatory filings with a qualified tax professional. Tax rates and thresholds will be kept configurable in the system (not hardcoded) so they can be updated by the client as rules change, without requiring a code change on our end.

---

## 3. Phase 1 Modules

### 3.1 Master Data

| Feature | Details |
|---|---|
| Customers | Name, contact, billing/shipping address, GSTIN (optional for B2C), state (for CGST/SGST vs IGST logic), credit terms, credit limit (see §3.13). |
| Vendors/Suppliers | Name, contact, address, GSTIN, state, bank details. |
| Products/Services | Name, SKU, HSN/SAC code, GST rate, cost price, selling price, unit of measure, opening stock, reorder level, and `product_type` to classify items as raw material, finished good, trading good, or service. |
| Company Profile | Business name, GSTIN, registered address, logo, bank details for invoice footer. Each company has its own profile. One user can access multiple company profiles through the same login (see §3.14); company data is never shared between them. |
| Tax Configuration | Admin-editable GST rate table — 5% / 18% / 40% / exempt (current GST 2.0 structure, effective September 2025), plus 3% / 0.25% niche rates for precious metals & gemstones. Editable without code changes; rate slabs change periodically at GST Council level and must never be hardcoded (see architecture.md §7). |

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
| Ledger Posting | Every finalized invoice automatically posts a debit entry to the customer's khata ledger (see §3.13) — invoicing and credit ledger are not separate systems. |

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
| Production | Capture manufacturing batches that consume raw materials and create finished goods, with inventory ledger entries for production consumption and output. |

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
| Billing Scheme Assumption | System is being built assuming the client is on the **regular GST scheme** (full tax breakup shown on invoices), not the composition scheme. This is a foundational assumption, not a deferrable feature — see Open Items §6. |

---

### 3.9 E-Way Bill Generation

| Feature | Details |
|---|---|
| Portal Registration | Free — done directly on the government E-Way Bill portal using the business GSTIN. Client action required. |
| API Integration | Requires a GSP (e.g., ClearTax, MasterGST) for software-to-portal integration. Cost depends on invoice volume crossing the applicable threshold — **₹1,00,000 for intra-state movement within Maharashtra**, ₹50,000 for inter-state movement (varies ₹50,000–₹2,00,000 in other states) — to be confirmed before final quoting. |
| Fallback Option | If e-way bill volume is low, manual generation via the government portal UI may suffice for Phase 1, avoiding GSP cost. |
| Build Approach | The e-way bill module (data model + manual entry UI) will be built in Phase 1 regardless of the GSP decision above. Live GSP API calls are a configuration toggle turned on once volume and GSP provider are confirmed — this decouples the build from the pending business decision. |

---

### 3.10 WhatsApp Invoice Delivery

| Feature | Details |
|---|---|
| Integration Approach | Direct Meta WhatsApp Cloud API (no BSP/Twilio/Gupshup needed), since the client is comfortable building it themselves and per-message volume is modest. |
| Cost | Utility/transactional message rate (~₹0.115/message in India) — invoice delivery qualifies as a utility message, not marketing, keeping costs low. Service window replies are free. |
| Setup | Requires WhatsApp Business Account, dedicated number registration, and Meta template approval (typically a few hours) before go-live. |
| Khata Statements | Same delivery channel is reused for sharing khata statements — see §3.13. |

---

### 3.11 Reporting (Minimal)

| Feature | Details |
|---|---|
| Receivables | Outstanding customer balances, drawn from the khata ledger (§3.13) — not invoices alone, since manual credit/debit entries also affect what a customer owes. |
| Payables | Outstanding purchase orders and expenses by vendor. |
| Stock Summary | Current stock valuation and low-stock list. |

---

### 3.12 Admin & Access

| Feature | Details |
|---|---|
| Authentication | Secure login for all users. |
| Role-Based Access Control (RBAC) | Admin and staff roles with permission-based access to modules (as requested by client). A user's role is assigned per company, so the same person may be an admin in one company and staff in another. |
| Multiple Businesses | A single user login can belong to one or more companies. The user selects an active company after login or switches company while signed in; all data and permissions are scoped to that selected company (see §3.14). |

---

### 3.13 Credit Ledger / Khata Management (Must-Have)

Informal credit ("udhar") is central to how retail relationships work in this market — a billing system without a proper running-balance ledger feels incomplete to shop owners, even if every individual invoice is tracked correctly. This is a Phase 1 must-have, not a later add-on.

| Feature | Details |
|---|---|
| Running Ledger per Customer | Chronological record of every entry affecting what a customer owes — invoice debits, payments received, and manual adjustments — with a running balance shown after each entry. |
| Opening Balance | Ability to set an initial khata balance per customer at onboarding, since the client's current records are on paper and existing dues need to carry over. |
| Automatic Entries | Every finalized sales invoice posts a debit automatically (§3.3); every recorded payment posts a credit automatically. |
| Manual Entries | Ability to add a standalone debit or credit not tied to a specific invoice — e.g. a goodwill adjustment for damaged goods, or a lump-sum cash payment "on account" not applied against one invoice. |
| Credit Limit | Optional per-customer limit (already captured in §3.1 Master Data). Whether exceeding it should **block** the new invoice or only **warn** the counter staff is an open decision — see §6. |
| Statement Sharing | Shareable khata statement (PDF, date-range filterable) delivered via the same WhatsApp channel used for invoices (§3.10). |
| Reporting | Feeds the Receivables report in §3.11 — the outstanding-balance number shown there is the khata ledger balance, not a simple sum of unpaid invoices. |

**Explicitly deferred within this feature (Phase 2 candidates, tracked in §5):** automated overdue-balance payment reminders, hard auto-block enforcement pending the Open Items decision.

---

### 3.14 Multi-Company Access (Must-Have)

Business owners in this market commonly operate more than one business. **One user login must be able to access multiple companies** without maintaining separate credentials. The system will maintain a user-to-company membership relationship, an active-company context for each session, and role-based access evaluated for the active company. Each company's operational and financial data remains fully isolated from every other company (see architecture.md §§4–5).

| Feature | Details |
|---|---|
| One Company = One Data Boundary | Each company has its own profile, GSTIN, invoice numbering series, master data, inventory, invoices, ledger, and reports. Records are always scoped to the active company's `company_id`. |
| User-to-Company Membership | A user can belong to one or more companies through a membership record. The first company created by a user makes that user an admin; further companies may be created by that user or the user may be invited to an existing company. |
| Company Switcher | After login, the app lists the companies available to the user. If there is one company, it is selected automatically; if there are multiple, the user selects one. The user can switch active company without logging out. The backend validates membership and issues a new company-scoped session/token. |
| Per-Company RBAC | Roles are assigned per membership, not globally. For example, one person can be an admin of their own business and staff in a partner's business. Permissions are evaluated only for the active company. |
| Phone Number / Login Reuse | One verified phone number/login identifies one user and may be associated with multiple companies. Creating or joining another company must not require a separate login. |

**Deliberately not built in Phase 1:** a consolidated "all my businesses" dashboard combining totals across companies. Company switching is included, but cross-company reporting and aggregation are a separate future feature. Tracked in §5 if ever prioritized.

---

### 3.15 Localization Readiness (Engineering Requirement, Not a Phase 1 UI Feature)

The client has confirmed **English-only UI for Phase 1** — Marathi/Hindi translation is explicitly out of scope for now (see §4). However, the client wants to avoid a rebuild later if a regional language is added. This section is a build instruction, not a user-facing feature:

| Requirement | Details |
|---|---|
| No Hardcoded UI Strings | All user-facing text in the web and mobile apps must be externalized through an i18n framework (string keys resolved from a language resource file), not written inline in components — even though only one language file (English) ships in Phase 1. |
| Locale-Aware Formatting | Dates, numbers, and currency must go through locale-aware formatting utilities (Indian lakh/crore grouping, DD/MM/YYYY), not hand-built string formatting, so a locale switch later is a configuration change. |
| Server-Generated Text | Any user-facing text generated on the backend — PDF invoice labels, WhatsApp message templates, email subject lines — must also be pulled from a language-keyed resource rather than inlined in code or templates. |
| Layout Tolerance | UI layout should not assume English text lengths; some Indian-language equivalents run 20–30% longer and must not break the layout when a second language is eventually added. |

**Goal:** adding Marathi or Hindi in a later phase should be a translation and configuration exercise, not a re-engineering exercise.

---

## 4. Explicitly Out of Scope for Phase 1

- Recurring/subscription billing
- Multi-warehouse/multi-location inventory (planned for a later phase)
- Multi-currency support
- E-Invoicing/IRN integration (not required at current turnover)
- Accounting software integrations (Tally, QuickBooks, etc.)
- Data migration — client has no existing digital records (currently maintained on paper); no import required, aside from khata opening balances (§3.13)
- **Offline mode** — Phase 1 requires an active internet connection. Local caching and background sync are deferred to Phase 2 (see architecture.md §12). This is a deliberate scope decision, not an oversight.
- **UPI QR code generation on invoices** — payments can still be recorded manually as cash/UPI/bank per §3.3; an auto-generated dynamic UPI QR on the invoice itself is deferred.
- **Composition scheme billing mode** — the system assumes the regular GST scheme throughout Phase 1 (§3.8). If the client is actually on composition scheme, this needs to be raised **before** invoicing is built, not treated as a later toggle — see Open Items §6.
- **Marathi/Hindi UI translation** — English-only ships in Phase 1. The codebase itself must still be built i18n-ready per §3.15; this exclusion is about translated content, not about how the code is written.
- **Consolidated cross-company dashboard** — see §3.14. A single "all my businesses" view combining data across companies is a distinct future project, not part of company switching.

---

## 5. Anticipated Beyond Phase 1 — Context Only

Nothing in this section is being built now. It's included so that Phase 1 data-model and API decisions don't have to be undone later:

- Multi-location/multi-warehouse inventory
- E-invoicing (IRN/QR) once turnover crosses ₹5 crore
- Tally data import/export
- Multi-user roles beyond admin/staff
- UPI QR generation and payment gateway links
- Automated overdue-balance payment reminders (built on top of the khata ledger in §3.13)
- Marathi/Hindi UI translation (content only — the i18n scaffolding is being built now, per §3.15)
- Consolidated "all my businesses" dashboard across multiple companies (§3.14)

---

## 6. Open Items Requiring Client/CA Confirmation

- **Confirm the client is on the regular GST scheme, not composition scheme** — this affects the invoice format itself, not just a feature toggle (§3.8, §4).
- Khata credit limit behavior: should exceeding a customer's limit **block** the new invoice, or only **warn** the counter staff and allow override?
- How many companies does the client initially need, and should users be able to create additional companies themselves or only be invited by an existing company admin (§3.14)?
- What staff invitation flow is required: phone number, email, or both; and can an invitation expire or be revoked?
- Return/exchange handling (§8.3): does Phase 1 need actual cash refund tracking, or is crediting the amount against a future purchase sufficient at launch?
- Average invoice/goods movement value, to confirm how often the applicable e-way bill threshold (₹1,00,000 intra-state Maharashtra / ₹50,000 inter-state) is triggered, and whether GSP integration is justified at launch.
- Preferred GSP for e-way bill API access (quotes to be collected once volume is confirmed).
- Confirmation from client's CA on applicable GST rates, HSN/SAC codes for their product range, and any other state-specific compliance nuances.
- Number of staff users and specific role/permission breakdown for RBAC.

---

## 7. Suggested Build Sequence

| # | Module | Notes |
|---|---|---|
| 1 | Authentication, company membership & master data | Users, companies, per-company roles, active-company switching, then customers, vendors, products, company profile, and tax configuration. All business data is company-scoped from the start. |
| 2 | Inventory ledger | Must exist before POs or invoicing can write to stock |
| 3 | Purchase orders | Creates stock; depends on inventory ledger |
| 4 | Sales invoicing + quotations | Consumes stock; depends on inventory ledger; posts to khata ledger on finalization |
| 5 | Credit ledger (khata) | Depends on customer master and invoicing being in place to receive automatic entries |
| 6 | Barcode generation | Layered onto products and invoicing screens |
| 7 | Expense tracking | Parallel, independent track — can be built anytime |
| 8 | GST reports, E-Way Bill, WhatsApp | Final layer; partly dependent on external approvals and GSP selection |
| 9 | Company switcher (§3.14) | Requires backend membership validation, issuance of a company-scoped session/token, and a mobile/web company-selection UI. Build alongside the authentication foundation, then complete the UI once core flows are stable. |

---

## 8. Cross-Module Workflows

The module tables above describe individual features. The workflows below describe what actually happens end-to-end when someone uses the system — each one touches several modules and is easy to get wrong if left implicit.

### 8.1 New Sale (End-to-End)

1. **Create or select customer** — search an existing customer or add a new one inline; add item lines (manually or via barcode scan); GST is auto-calculated per line (CGST+SGST or IGST based on customer state).
2. **Finalize invoice** — two automatic side effects fire: stock is deducted (§3.5) and a debit entry is posted to the customer's khata ledger (§3.13).
3. **E-way bill threshold check** — if the invoice value crosses the applicable threshold (§3.9), the e-way bill module is triggered (manual entry or live GSP call, whichever mode is active); below threshold, this step is silently skipped.
4. **Record payment** — cash, UPI, or bank; full or partial. A payment posts a credit entry to the khata ledger.
5. **Share invoice via WhatsApp** — the delivered PDF includes the invoice and the customer's updated khata balance.

### 8.2 New Purchase (End-to-End)

1. Select or add a vendor.
2. Create a purchase order — line items with GST/HSN; status starts at Draft.
3. Send the PO to the vendor — status moves to Sent.
4. Record goods receipt — full or partial; stock increases automatically on receipt (§3.4, §3.5); PO status updates to Partially Received or Received accordingly.
5. Vendor payable updates automatically — reflected in the Payables report (§3.11).
6. Record payment to the vendor — reduces the outstanding payable.

### 8.3 Return / Exchange

*Not previously defined in any module table — this is a genuine gap, now given a minimal Phase 1 definition.*

1. Look up the original invoice.
2. Select the returned line item(s) and quantity.
3. Stock is reversed — the returned quantity is added back (§3.5).
4. The customer's khata ledger receives a credit entry for the returned value, reversing the original debit — **open item:** does Phase 1 need actual cash refund tracking for customers who already paid, or is crediting against a future purchase sufficient? See §6.
5. A credit note is generated referencing the original invoice, in the same GST-compliant format as a regular invoice (§3.3).

### 8.4 Business / Customer Onboarding

1. Owner signs up — creates one user login and their first company; the owner is assigned the admin role for that company (§3.14).
2. Company profile setup — GSTIN, address, logo, bank details (§3.1).
3. Tax configuration reviewed — GST rate table is pre-populated with current slabs (§3.1), editable if needed.
4. Master data entered — customers, vendors, products (manual entry; no digital import needed, since the client currently keeps records on paper — see §4).
5. Khata opening balances entered — for any customer who already owes money as of go-live (§3.13).
6. First invoice created — this is where onboarding hands off into the New Sale workflow (§8.1).

### 8.5 Company Switching

1. The user belongs to two or more companies (§3.14).
2. The in-app company switcher lists only companies for which that user has an active membership and shows the user's role in each.
3. The user selects a company. The backend validates membership and issues a new session/token scoped to that company; all screens reload using only that company's data and permissions.
4. The user may create an additional company or accept an invitation to an existing company, according to the final onboarding and invitation rules. The company remains isolated from all other companies.
