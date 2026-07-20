# WORKFLOWS.md
> Billing & Inventory Software — Phase 1
> **Business Process Specification**

This document defines every business workflow, state machine, edge case, and business rule for every feature in Phase 1. The development team builds **exactly** what is described here. If a scenario is not in this document, it is not in scope.

---

## Table of Contents
1. [Auth & Multi-Account Switching](#1-auth--multi-account-switching)
2. [Master Data](#2-master-data)
3. [Quotation Lifecycle](#3-quotation-lifecycle)
4. [Sales Invoice Lifecycle](#4-sales-invoice-lifecycle)
5. [Payment Flows](#5-payment-flows)
6. [Invoice Returns](#6-invoice-returns)
7. [Credit Notes](#7-credit-notes)
8. [Debit Notes](#8-debit-notes)
9. [Khata — Customer Ledger](#9-khata--customer-ledger)
10. [Purchase Order Lifecycle](#10-purchase-order-lifecycle)
11. [Inventory & Stock Ledger](#11-inventory--stock-ledger)
12. [Barcode Generation & Scanning](#12-barcode-generation--scanning)
13. [Expense Management](#13-expense-management)
14. [GST Compliance](#14-gst-compliance)
15. [E-Way Bill](#15-e-way-bill)
16. [WhatsApp Notifications](#16-whatsapp-notifications)
17. [Reports & Dashboard](#17-reports--dashboard)
18. [Cross-Feature Business Rules](#18-cross-feature-business-rules)

---

## 1. Auth & Multi-Account Switching

### 1.0 Registration — new business signup

```
Visitor fills registration form:
  owner_name, email, password, phone (optional),
  company_name, company_gstin (optional), company_state
        ↓
POST /auth/register (no auth required — public endpoint)
        ↓
Email already exists in USERS table?
  → Yes → 409 DUPLICATE — "An account with this email already exists."
  → No  → proceed
        ↓
Single atomic DB transaction:
  1. Create COMPANY row (name, gstin, state)
  2. Create USER row (name, email, password_hash, email_verified=false)
  3. Create USER_COMPANIES row (user_id, company_id, role='admin', is_default=true)
        ↓
  If any step fails → roll back all three. Never leave an orphaned
  company with no user, or a user with no company.
        ↓
Generate 6-digit OTP → store hashed, with 10-minute expiry, against user_id
Send OTP via email (queued via Celery)
        ↓
Return 201 — NO JWT issued yet, NO cookie set
  { message: "Verification code sent", user_id, email_masked, expires_in_seconds: 600 }
        ↓
Client shows OTP entry screen
        ↓
POST /auth/verify-email { user_id, otp }
        ↓
OTP matches and not expired?
  → No  → 400 INVALID_OTP (or OTP_EXPIRED if past 10 min — client shows "Resend code")
  → Yes → mark user.email_verified = true
          ↓
        Issue JWT { user_id, company_id, role: 'admin' }
        Set as httpOnly cookie (web) — same mechanism as login
        Return 200 with { user, company, role }
        ↓
        Client redirects to Dashboard
```

**Resend flow:** `POST /auth/resend-otp { user_id }` — rate limited to 1 request per 60 seconds per user. Generates a new OTP and invalidates the previous one.

**Business rules**
- Registration always creates exactly one company per submission and makes the registering person its `admin`. This does not limit a person to one company for life — see §1.0.1 below for adding more.
- `company_gstin` is optional at signup — a business can onboard before their GST registration is finalized and add it later. `company_state` is NOT optional — it drives CGST/SGST vs IGST logic from the very first invoice.
- **Email verification is mandatory before first login.** No JWT is issued until the OTP is confirmed — this closes off fake/typo email signups and ensures invoice/payment-reminder delivery has a working contact from day one.
- Abandoned unverified signups (company + user rows exist but never verified) are purged by a scheduled job after 7 days.
- Password minimum 8 characters, hashed with bcrypt. OTP is also hashed at rest — never stored or logged in plaintext.

### 1.0.1 Adding a second business (existing logged-in user)

Different flow from registration — for a person who already has a verified account and wants to add another business.

```
Logged-in user clicks "Add another business" (from company switcher menu)
        ↓
POST /companies (requires valid JWT — NOT a public endpoint)
  { company_name, company_gstin, company_state }
        ↓
Create COMPANY row
Create USER_COMPANIES row (existing user_id, new company_id, role='admin', is_default=false)
        ↓
Return updated company list
        ↓
Client calls POST /auth/switch-company to activate the new company
```

**Business rule:** The person is always `admin` of any company they personally create, whether their first (via `/auth/register`) or a later one (via `/companies`). Being invited as `staff` into someone else's company is a separate flow (Phase 2 — team invites).

### 1.1 Login flow

```
User submits email + password
        ↓
Does email exist? → No  → return "Invalid credentials" (do NOT say "email not found")
        ↓ Yes
Is password correct? → No → increment failed_attempt_count
        ↓                   failed_attempts >= 5 → lock account for 15 min → return 429
        ↓ Yes
Reset failed_attempt_count to 0
        ↓
How many companies does this user belong to?
        ↓
  ┌─────┴─────┐
  1           >1
  ↓           ↓
Auto-select   Return company list to client
issue JWT     → User picks company from switcher UI
  ↓                   ↓
JWT payload:  POST /auth/switch-company { company_id }
{                     ↓
  user_id,    Validate user is member of that company
  company_id, → Not member → 403 COMPANY_ACCESS_DENIED
  role,       → Member → issue JWT with that company_id + role
  exp
}
```

### 1.2 Token refresh flow

```
Access token expires (15 min)
        ↓
Client calls POST /auth/refresh with refresh token
        ↓
Is refresh token valid and not expired (30 days)?
→ No  → 401. Force re-login.
→ Yes → Issue new access token. Refresh token unchanged.
```

### 1.3 Multi-account switch (already logged in)

```
User taps "Switch Business" in app
        ↓
App calls GET /auth/companies → shows company list
        ↓
User selects different company
        ↓
POST /auth/switch-company { company_id }
        ↓
Server validates membership → issues new JWT for selected company
        ↓
Client replaces stored token → all subsequent calls use new token
        ↓
App reloads dashboard scoped to new company
```

**Rule:** Switching company does not log the user out. The user session (refresh token) remains valid. Only the access token scope changes.

### 1.4 Logout

```
User taps logout
        ↓
POST /auth/logout
        ↓
Server marks refresh token as revoked in DB
        ↓
Client clears stored tokens
        ↓
Redirect to login screen
```

---

## 2. Master Data

### 2.1 Customer creation rules
- GSTIN is optional for B2C customers (end consumers). Mandatory for B2B customers.
- State is mandatory — drives CGST/SGST vs IGST logic on every invoice.
- Credit limit: 0 means no limit. Any positive value means invoices cannot be finalized if customer outstanding would exceed this amount.
- Opening balance: entered at onboarding for existing customers who already owe money. Creates a `khata_entry` of type `opening_balance` automatically.

### 2.2 Product creation rules
- SKU must be unique within a company.
- HSN code (goods) or SAC code (services) is mandatory — required on GST invoices.
- GST rate must be one of: 0%, 5%, 12%, 18%, 28% (from admin-configured tax rate table).
- Barcode is auto-generated on save if not manually provided.
- Reorder level: 0 means no low-stock alert for this product.
- Opening stock can be entered at product creation — creates a `stock_ledger` entry of type `opening` automatically.

### 2.3 Vendor creation rules
- GSTIN mandatory for GST-registered vendors (needed for purchase invoice GST reconciliation).
- State mandatory — drives tax split on purchase invoices.

---

## 3. Quotation Lifecycle

### 3.1 States
```
DRAFT → SENT → ACCEPTED → CONVERTED (to invoice)
                        → EXPIRED
              REJECTED
```

### 3.2 Full flow

```
Create quotation (DRAFT)
  ↓ Edit freely while in DRAFT
  ↓
Finalize and send to customer → status: SENT
  (PDF generated, shared via WhatsApp or email)
  ↓
Customer responds:
  ┌──────────────┬──────────────┐
  ACCEPTED       REJECTED       No response
  ↓              ↓              ↓
Mark ACCEPTED  Mark REJECTED  Set expiry date
  ↓                            Past expiry → auto EXPIRED
Convert to Invoice
  ↓
Status → CONVERTED
Invoice created with all line items pre-filled
```

### 3.3 Business rules
- A CONVERTED or REJECTED quotation cannot be edited.
- A quotation can be duplicated (copy to new draft).
- Expiry date is optional. If set and date passes without acceptance, status auto-moves to EXPIRED.
- Converting to invoice does not delete the quotation — both records exist with a link.
- Tax calculation on the quotation is for preview only. Final tax is calculated at invoice finalization.

---

## 4. Sales Invoice Lifecycle

### 4.1 States
```
DRAFT → FINALIZED → PARTIALLY_PAID → PAID
                  → OVERDUE (auto, past due date)
```

### 4.2 Full happy path

```
Create invoice (DRAFT)
  ↓ Add line items (manually or via barcode scan)
  ↓ System auto-calculates:
  │   - Unit GST rate per product (from product master)
  │   - CGST + SGST (if seller state = buyer state)
  │   - IGST (if seller state ≠ buyer state)
  │   - Line total = qty × unit_price + tax
  │   - Invoice total = sum of line totals - discount
  ↓
Credit limit check:
  Customer outstanding + invoice total > credit_limit?
  → Yes (and credit_limit > 0) → BLOCK. Return CREDIT_LIMIT_EXCEEDED.
  → No → allow
  ↓
Stock availability check:
  For each product: current_stock >= quantity ordered?
  → No → BLOCK. Return INSUFFICIENT_STOCK with product name.
  → Yes → allow
  ↓
Finalize invoice:
  - Sequential invoice number locked (e.g. INV-2024-0001)
  - Status → FINALIZED
  - Stock decremented via stock_ledger (type: sale)
  - Khata entry created: DEBIT (customer owes this amount)
  - E-Way Bill triggered if invoice total > ₹50,000 (configurable)
  ↓
Send to customer (WhatsApp / email / print)
  ↓
Due date reached with no full payment?
  → Status auto-moves to OVERDUE
```

### 4.3 Draft rules
- All fields editable in DRAFT.
- No invoice number assigned in DRAFT.
- No stock movement in DRAFT.
- No Khata entry in DRAFT.
- Drafts do not appear in GST reports.

### 4.4 Finalized invoice — what can still change
- Payments can be recorded against a finalized invoice.
- Returns can be raised against a finalized invoice.
- Status updates automatically based on payments.
- The invoice itself (line items, amounts, customer) cannot be edited after finalization. If correction needed → void and re-issue. (Voiding is Phase 2.)

### 4.5 Due date and overdue
- Due date is set at invoice creation (e.g. net 30 days from invoice date).
- A scheduled job runs daily: any FINALIZED or PARTIALLY_PAID invoice past due date → status OVERDUE.
- OVERDUE invoices appear in Khata and receivables reports highlighted.

---

## 5. Payment Flows

### 5.1 Full payment

```
Record payment: amount = invoice total outstanding
        ↓
Payment saved
        ↓
Invoice status → PAID
        ↓
Khata entry: CREDIT (payment received)
        ↓
Running balance on customer Khata reduces
```

### 5.2 Partial payment

```
Record payment: amount < invoice total outstanding
        ↓
Payment saved
        ↓
Invoice status → PARTIALLY_PAID
        ↓
Khata entry: CREDIT (partial payment received)
        ↓
Remaining balance stays on Khata as outstanding
        ↓
Subsequent payments recorded until fully paid
        ↓
Final payment → Invoice status → PAID
```

### 5.3 Overpayment

```
Record payment: amount > invoice total outstanding
        ↓
Invoice is marked PAID (for the invoice amount)
        ↓
Excess amount = payment - invoice outstanding
        ↓
Credit Note raised automatically for excess amount
  (type: overpayment, no line items, just a value)
        ↓
Khata entry: CREDIT (full payment)
Khata entry: CREDIT (credit note — excess amount)
        ↓
Customer now has a credit balance on Khata
This credit can be applied to the next invoice
```

### 5.4 Payment via credit note (Khata credit adjustment)

```
Customer has a credit balance on Khata (from previous overpayment or credit note)
        ↓
New invoice raised
        ↓
During payment recording:
  User selects "Adjust from Khata credit"
  System shows available credit balance
  User enters amount to adjust (up to min(credit balance, invoice outstanding))
        ↓
Credit note applied: POST /credit-notes/{id}/apply { invoice_id, amount }
        ↓
Khata entry: DEBIT on credit note (credit consumed)
Khata entry: CREDIT on invoice (payment recorded)
        ↓
If credit covers full invoice → Invoice PAID
If credit covers partial → Invoice PARTIALLY_PAID, record remaining separately
```

### 5.5 Payment methods
Accepted: `cash`, `bank_transfer`, `upi`, `cheque`, `other`
Multiple payment records can exist against one invoice (e.g. part cash, part UPI).

---

## 6. Invoice Returns

### 6.1 Return types

| Type | Stock impact | Financial impact |
|---|---|---|
| `saleable` | Items go back to saleable stock (stock IN) | Credit note raised for return value |
| `defective` | Items written off — do NOT return to stock | Credit note raised for return value |

### 6.2 Full return flow

```
Customer returns items against Invoice INV-001
        ↓
Identify: which items, which quantities, which reason
        ↓
Return type?
  ┌──────────────────────┬──────────────────────┐
  saleable               defective
  ↓                      ↓
Stock incremented        Stock adjustment entry:
via stock_ledger         type = return_defective
type = return_in         quantity_change = +0 (written off, not returned to stock)
(goes back to shelf)     (may trigger vendor return / purchase return)
  └──────────────────────┘
        ↓
Credit note auto-created:
  - Linked to original invoice
  - Line items = returned items × unit price
  - GST reversed (same CGST/SGST or IGST as original invoice)
  - Status: OPEN
        ↓
Credit action:
  ┌──────────────────────┬──────────────────────┐
  credit_note            refund
  ↓                      ↓
Credit stays on          Direct payment out recorded
customer Khata           (cash/bank transfer back to customer)
Applies to future        Khata: CREDIT (credit note) + DEBIT (refund paid)
invoice or stays         Net effect: zero on Khata
as balance
```

### 6.3 Partial returns
- Only some items (or partial quantities) from an invoice can be returned.
- The original invoice amount does not change — the credit note represents the return value.
- Multiple return entries can exist against one invoice (e.g. return batch 1, then return batch 2 later).

### 6.4 Defective item — vendor return
- Defective returned stock may be returned to the vendor via a purchase return.
- This is tracked as a separate workflow: create a debit note against the vendor (Phase 2 scope — vendor debit notes).
- In Phase 1: log the defective item in stock_ledger as written off. Vendor return is manual.

---

## 7. Credit Notes

### 7.1 States
```
OPEN → PARTIALLY_APPLIED → FULLY_APPLIED
```

### 7.2 How credit notes are created
Credit notes are created in three ways:
1. **Automatically** — when an invoice return is processed
2. **Automatically** — when an overpayment is recorded
3. **Manually** — by admin for goodwill adjustments, pricing errors, etc.

### 7.3 Applying a credit note

```
Credit note CN-001 exists with balance ₹500
        ↓
New invoice INV-010 has outstanding ₹800
        ↓
User applies CN-001 to INV-010: amount = ₹500
        ↓
CN-001 applied_amount = ₹500, balance_amount = ₹0, status → FULLY_APPLIED
INV-010 outstanding reduces by ₹500 (₹300 remaining)
        ↓
Khata entries:
  DEBIT on CN-001: ₹500 (credit consumed)
  CREDIT on INV-010: ₹500 (payment applied)
```

### 7.4 Business rules
- A credit note can be applied across multiple invoices (split application).
- A credit note cannot exceed the original invoice value it relates to (for return-based credit notes).
- Manually created credit notes require admin role.
- Credit notes have their own sequential numbering: CN-2024-0001.
- Credit notes include GST reversal (CGST/SGST or IGST) matching the original invoice.

---

## 8. Debit Notes

### 8.1 When debit notes are raised
- Additional charges after invoice (freight, packing, handling)
- Price difference (quoted lower, actual higher)
- Penalty for late payment (if applicable)
- Correction for undercharged amount on a previous invoice

### 8.2 Flow

```
Raise debit note against customer (with or without linked invoice)
        ↓
Debit note number assigned: DN-2024-0001
        ↓
Khata entry: DEBIT (customer owes this additional amount)
        ↓
Send to customer (PDF via WhatsApp or email)
        ↓
Customer pays → record payment against debit note
        ↓
Debit note status → PAID
        ↓
Khata entry: CREDIT (payment received)
```

### 8.3 Business rules
- Debit notes are subject to GST (same CGST/SGST or IGST logic as invoices).
- Debit notes have their own sequential number: DN-2024-0001.
- Admin role required to create debit notes.

---

## 9. Khata — Customer Ledger

### 9.1 What the Khata tracks
Every financial event affecting a customer's balance creates an immutable `khata_entry`. The current balance is always `SUM(amount)` — never stored as a mutable field.

### 9.2 Entry types and sign convention

| Entry type | Sign | Meaning |
|---|---|---|
| `opening_balance` | + (debit) | Customer owed money at onboarding |
| `invoice` | + (debit) | New invoice raised — customer owes more |
| `payment` | − (credit) | Payment received — customer owes less |
| `credit_note` | − (credit) | Credit raised — customer owes less / has credit |
| `credit_note_applied` | + (debit) | Credit consumed against an invoice |
| `debit_note` | + (debit) | Additional charge — customer owes more |
| `adjustment` | ±  | Manual admin correction with reason |

**Positive balance = customer owes you money (normal for most customers)**
**Negative balance = you owe the customer (credit in their favour)**

### 9.3 Opening balance at onboarding

```
New customer added to system (existing business relationship)
        ↓
Admin enters opening balance:
  type = debit  → customer owes you money (e.g. ₹5,000 outstanding from before)
  type = credit → you owe the customer (e.g. advance they had paid)
  amount = value
        ↓
khata_entry created: type = opening_balance
running_balance = opening amount
```

### 9.4 Khata balance and credit limit interaction

```
Before finalizing any invoice:
  current_khata_balance + new_invoice_total > credit_limit?
  → Yes (and credit_limit > 0) → BLOCK with CREDIT_LIMIT_EXCEEDED
  → No → allow finalization
```

### 9.5 Customer account statement
- Printable/shareable PDF showing all Khata entries for a date range.
- Columns: date, description (e.g. "Invoice INV-001"), debit, credit, running balance.
- Opening balance for the period shown at the top.
- Closing balance shown at the bottom.
- Sent via WhatsApp or email on demand.

---

## 10. Purchase Order Lifecycle

### 10.1 States
```
DRAFT → SENT → PARTIALLY_RECEIVED → RECEIVED
```

### 10.2 Full flow

```
Create PO (DRAFT)
  ↓ Add line items: products + quantities + agreed unit prices
  ↓
Send to vendor → status: SENT
  (PDF generated, shared via WhatsApp, email, or print)
  ↓
Goods arrive (partial or full):
  POST /purchase-orders/{id}/receive { items: [{ product_id, qty_received }] }
  ↓
  For each item received:
    stock_ledger entry: type = purchase, quantity_change = +qty_received
    ↓
  All items fully received? → status: RECEIVED
  Some items received?     → status: PARTIALLY_RECEIVED
  ↓
Record vendor bill (payable):
  Payable amount = value of goods received
  Khata (vendor side) updated (Phase 1: tracked on PO as payable amount)
```

### 10.3 Partial receipt rules
- Each receipt event is logged separately with date and quantities.
- Stock is updated per receipt event, not at PO creation.
- Multiple receipt events possible on one PO (e.g. vendor delivers in batches).
- A PO can be manually marked RECEIVED even if not all items arrived (with admin confirmation).

### 10.4 Purchase invoice / vendor bill
- When goods are received, a payable is recorded against the vendor.
- This payable shows in vendor outstanding / payables report.
- Payment to vendor reduces the payable.

---

## 11. Inventory & Stock Ledger

### 11.1 Stock ledger — immutable log
Every stock movement creates a `stock_ledger` entry. Current stock is always derived:
```sql
current_stock = SUM(quantity_change) WHERE product_id = ? AND company_id = ?
```
Never update a stock quantity directly. Always write a new ledger entry.

### 11.2 Transaction types and stock impact

| Type | quantity_change | Triggered by |
|---|---|---|
| `opening` | + opening qty | Product creation with opening stock |
| `purchase` | + qty received | PO receive event |
| `sale` | − qty sold | Invoice finalization |
| `return_in` | + qty returned | Saleable invoice return |
| `return_defective` | 0 (write-off log) | Defective invoice return |
| `adjustment_add` | + qty | Manual stock adjustment (admin) |
| `adjustment_remove` | − qty | Manual stock adjustment (damage/loss) |

### 11.3 Low stock alert flow

```
A scheduled job runs every hour (or triggered on every stock OUT event):
        ↓
For each product: current_stock <= reorder_level?
        ↓
  Yes → create low_stock_alert record (if not already alerting for this product)
        Send push notification to admin mobile app
        Show badge on inventory dashboard
        ↓
  No  → clear existing alert if stock has been replenished above reorder_level
```

### 11.4 Manual stock adjustment

```
Admin raises manual adjustment:
  product, quantity_change (+/-), reason (mandatory)
        ↓
stock_ledger entry: type = adjustment_add or adjustment_remove
        ↓
Adjustment logged with created_by (audit trail mandatory)
        ↓
Reason visible in stock ledger history
```

**Business rule:** Only admin role can create manual adjustments. Staff can view stock but cannot adjust.

#### Production / Manufacturing Batch Flow

Production uses two product classifications:
- `raw_material`
- `finished_good`

```
POST /production-batches { finishedProductId, quantityProduced, notes, inputs: [{ productId, quantityConsumed }] }
        ↓
Validate finished product is finished_good
Validate each input is raw_material
Validate available stock for each raw material
        ↓
Create production batch record
Create production_inputs records
Write stock_ledger entries:
  - production_consumption: -quantity for each raw material
  - production_output: +quantityProduced for finished good
        ↓
Finished goods and raw material consumption are reflected in inventory
```

### 11.5 Stock check before invoice finalization
Before any invoice is finalized, for every line item:
```
current_stock >= quantity_ordered?
→ No → block finalization, return INSUFFICIENT_STOCK error with product name and available qty
→ Yes → proceed
```
This check happens at finalization, not at draft creation (stock may change between draft and finalize).

---

## 12. Barcode Generation & Scanning

### 12.1 Barcode generation flow

```
Product saved (new or updated)
        ↓
Barcode provided manually? → use it
No barcode provided?       → auto-generate from SKU using Code128
        ↓
Barcode stored on product record
Barcode image generated (PNG) and stored in file storage:
  s3://billing-files/{company_id}/barcodes/{sku}.png
        ↓
Available via GET /products/{id}/barcode → returns image
```

### 12.2 Barcode label printing

```
User selects one or more products in product list
        ↓
Clicks "Print Labels"
        ↓
POST /products/{id}/barcode/print (one call per product)
        ↓
Job queued → PDF generated with barcode labels
  (configurable: 1-per-page, 2x4 grid, or roll format)
        ↓
PDF returned for download or sent to printer
```

### 12.3 Scan-to-add on invoice / PO screens

```
User opens invoice creation screen
        ↓
Taps barcode scan icon (mobile) or uses USB scanner (web)
        ↓
Scans product barcode
        ↓
GET /products/search?barcode={scanned_value}
        ↓
Product found?
  Yes → add line item with product name, unit price, qty=1
        If same product scanned again → increment qty by 1
  No  → show "Product not found" toast
        ↓
User adjusts qty/price manually if needed
```

---

## 13. Expense Management

### 13.1 Scope
Expenses module covers costs that are NOT purchases of inventory (those go through Purchase Orders). Examples: rent, electricity, salary, transport, office supplies, professional fees.

### 13.2 Expense recording flow

```
Admin/staff records expense:
  Category (from predefined list + custom)
  Vendor (optional — for recurring vendor expenses)
  Date
  Amount
  Notes (optional)
  Receipt attachment (optional)
        ↓
Expense saved
        ↓
Appears in expense list and expense summary report
        ↓
(Does NOT affect inventory or customer Khata)
```

### 13.3 Receipt attachment flow

```
User uploads receipt image or PDF
        ↓
File stored: s3://billing-files/{company_id}/receipts/{expense_id}.{ext}
        ↓
receipt_url saved on expense record
        ↓
Receipt viewable/downloadable from expense detail screen
```

### 13.4 Expense categories (predefined, admin can add more)
- Rent & utilities
- Salaries & wages
- Transport & logistics
- Office supplies
- Professional fees (CA, lawyer, etc.)
- Marketing
- Maintenance & repairs
- Bank charges
- Other

### 13.5 Business rules
- Expenses cannot be linked to invoices or affect stock.
- Staff can create expenses. Admin can delete them.
- Soft delete only — deleted expenses still visible to admin with "deleted" status.

---

## 14. GST Compliance

### 14.1 Tax calculation rule — enforced on every invoice and credit/debit note

```
seller_state (company's state, from company profile) vs buyer_state (customer's state)
        ↓
Same state? → CGST = rate/2, SGST = rate/2, IGST = 0  (intra-state)
Diff state? → CGST = 0, SGST = 0, IGST = rate          (inter-state)
        ↓
Rate comes from product's gst_rate (from product master → tax rate table)
        ↓
Tax calculated per line item (not on invoice total)
Line total = (qty × unit_price) + tax_amount
Invoice total = SUM(line totals) − discount
```

### 14.2 GST-exempt products
- If product GST rate = 0% → no tax line on that item.
- Invoice can have mixed items: some taxable, some exempt.

### 14.3 GST report generation (GSTR-1 style — outward supplies)

```
Admin selects period (month/quarter)
        ↓
System aggregates all FINALIZED invoices in that period:
  B2B invoices (customer has GSTIN) → B2B section
  B2C invoices (no GSTIN) → B2C section
  Grouped by HSN/SAC code
  Separated by state (intra/inter)
        ↓
Downloadable as CSV/Excel for CA to file on GST portal
```

### 14.4 GSTR-2 style (inward supplies)

```
Same as above but from RECEIVED purchase orders
Grouped by vendor GSTIN, HSN code, tax type
```

### 14.5 Business rules
- Tax rates are configurable in admin panel. Changes do not affect already-finalized invoices.
- HSN/SAC code is mandatory on every invoice line item.
- Place of supply = buyer's state (mandatory on GST invoice).
- Reverse charge mechanism (RCM): out of scope for Phase 1.

---

## 15. E-Way Bill

### 15.1 When required
An E-Way Bill is required when goods worth more than ₹50,000 (configurable) are moved. Triggered automatically on invoice finalization if threshold is crossed.

### 15.2 Generation flow

```
Invoice finalized
        ↓
Invoice total > EWAY_BILL_THRESHOLD (₹50,000)?
  No  → skip e-way bill
  Yes →
        ↓
Does customer address have transport details?
  No  → prompt user to enter vehicle number, transporter ID, distance (km)
  Yes → use stored details
        ↓
POST /eway-bills { invoice_id, transport_details }
        ↓
Job queued in Celery
        ↓
Celery calls GSP API (ClearTax / MasterGST)
        ↓
  Success → EWB number stored, status = GENERATED
            EWB number printed on invoice PDF
  Failure → Retry up to 5 times (exponential backoff)
            Final failure → alert admin, status = FAILED
            Manual retry available via UI
```

### 15.3 E-Way Bill cancellation

```
Invoice cancelled / return raised within GST-allowed window (typically 24 hours)
        ↓
POST /eway-bills/{id}/cancel
        ↓
Celery calls GSP cancellation API
        ↓
Status → CANCELLED
```

### 15.4 Business rules
- E-Way Bill number is mandatory on invoice PDF if generated.
- A cancelled E-Way Bill cannot be reinstated — a new one must be generated.
- E-Way Bill is valid for 1 day per 200 km (or as per current GST rules — validate with client's CA).
- If GSP is unavailable, invoice finalization is NOT blocked. E-Way Bill is queued for retry.

---

## 16. WhatsApp Notifications

### 16.1 Supported notification events

| Event | Template | Recipient |
|---|---|---|
| Invoice finalized | Invoice ready with PDF link | Customer |
| Quotation sent | Quotation with PDF link | Customer |
| Payment reminder | Overdue invoice reminder | Customer |
| Account statement | Statement PDF link | Customer |
| Low stock alert | Product below reorder level | Admin (internal) |
| E-Way Bill generated | EWB number confirmation | Admin (internal) |

### 16.2 Send flow

```
Trigger event (e.g. invoice finalized)
        ↓
POST /notifications/whatsapp/send queued via Celery
        ↓
Celery worker:
  Generate PDF (if needed)
  Upload PDF to file storage → get public URL
  Call Meta Cloud API with template + params
        ↓
  Success → notification status = DELIVERED (once Meta confirms)
  Failure → retry 3 times (1s, 5s, 30s backoff)
            Final failure → status = FAILED
            User sees failure status in notification log
```

### 16.3 Business rules
- WhatsApp messages use Meta-approved templates only. Free-form messages only allowed within 24-hour customer-initiated window.
- Customer mobile number is mandatory on customer master for WhatsApp delivery.
- If customer has no mobile number → skip WhatsApp → show warning.
- Admin can manually trigger resend from the invoice/quotation detail screen.
- Notification log stored per invoice/quotation — visible in detail screen.

---

## 17. Reports & Dashboard

### 17.1 Dashboard (home screen)

Widgets shown:
- Total outstanding receivables (sum of all unpaid/partially paid invoices)
- Total payables (sum of all pending PO amounts)
- Today's sales (total invoice value finalized today)
- Low stock alerts count (with drill-down to product list)
- Overdue invoices count (with drill-down)
- Recent invoices (last 5, with status)

### 17.2 Receivables report

```
GET /reports/receivables
        ↓
List of all customers with outstanding balance
Columns: Customer name, total invoiced, total paid, outstanding, oldest unpaid invoice date
Filterable by: date range, customer, overdue only
Exportable as CSV
```

### 17.3 Payables report

```
GET /reports/payables
        ↓
List of all vendors with outstanding payable
Columns: Vendor name, total PO value, total paid, outstanding
Exportable as CSV
```

### 17.4 Stock valuation report

```
GET /reports/stock-valuation
        ↓
For each product:
  current_stock (from stock_ledger SUM)
  × cost_price
  = stock value
Total value across all products
Filterable by product category
Exportable as CSV
```

### 17.5 Sales summary report

```
GET /reports/sales-summary?start_date=&end_date=
        ↓
Total sales value
Total tax collected (CGST, SGST, IGST separately)
Number of invoices
Average invoice value
Top 5 products by revenue
Top 5 customers by revenue
```

### 17.6 Expense summary report

```
GET /reports/expense-summary?start_date=&end_date=
        ↓
Total expenses
Breakdown by category
Month-wise trend
```

---

## 18. Cross-Feature Business Rules

These rules apply across multiple modules. Every developer must be aware of them.

### 18.1 Sequential numbering
All document numbers are sequential within a company and must have no gaps once assigned. Gaps in invoice numbers trigger GST audit concerns.

| Document | Format | Resets |
|---|---|---|
| Invoice | INV-YYYY-NNNN | Per financial year (Apr–Mar) |
| Quotation | QT-YYYY-NNNN | Per financial year |
| Credit Note | CN-YYYY-NNNN | Per financial year |
| Debit Note | DN-YYYY-NNNN | Per financial year |
| Purchase Order | PO-YYYY-NNNN | Per financial year |

**Rule:** Numbers are assigned at finalization, not at creation. Drafts have no number. Finalization is irreversible — once a number is assigned, the document cannot be deleted.

### 18.2 Financial year
India's financial year: 1 April to 31 March. All sequential numbering and GST reports are scoped to the financial year, not the calendar year.

### 18.3 Soft delete policy
- No financial record (invoice, payment, credit note, debit note, Khata entry, stock ledger entry) is ever hard deleted.
- Soft delete sets `deleted_at` + `deleted_by`. Record remains in DB and audit logs but is hidden from all normal views.
- Admin can view deleted records from a "deleted items" screen (Phase 2).

### 18.4 Audit trail
Every create, update, and delete must record `created_by`, `updated_by`, `deleted_by` using the `user_id` from the JWT. No anonymous changes.

### 18.5 Company isolation
Every query is scoped to `company_id` from the JWT + enforced by PostgreSQL RLS. A user can never see, modify, or reference data from another company — even if they know the UUID.

### 18.6 Role permissions summary

| Action | staff | admin |
|---|---|---|
| View invoices, POs, customers, products, stock | ✅ | ✅ |
| Create/edit invoices, quotations, POs | ✅ | ✅ |
| Record payments | ✅ | ✅ |
| Create expenses | ✅ | ✅ |
| Finalize invoices | ✅ | ✅ |
| Create manual stock adjustments | ❌ | ✅ |
| Create credit/debit notes | ❌ | ✅ |
| Set customer credit limits | ❌ | ✅ |
| Set opening balances | ❌ | ✅ |
| Manage users and roles | ❌ | ✅ |
| Edit tax rate config | ❌ | ✅ |
| View/export GST reports | ❌ | ✅ |
| Delete (soft delete) records | ❌ | ✅ |

### 18.7 Timezone
All dates and timestamps stored in UTC in the database. Displayed in IST (UTC+5:30) in the UI. Invoice dates, due dates, and GST report periods are calendar dates (not timestamps) to avoid timezone edge cases.

### 18.8 Currency
All amounts in INR (Indian Rupees) only. No multi-currency in Phase 1. Amounts stored as `DECIMAL(12,2)` — never floating point.

### 18.9 Rounding
GST amounts rounded to 2 decimal places per line item. Invoice total = SUM of rounded line totals. Do not round at invoice level — round at line level only. This matches GST portal expectations.
