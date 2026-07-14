# Business Logic: Invoicing Module

This document outlines the core business logic, status lifecycles, and Indian GST rules implemented in the Invoicing Module.

---

## 1. GST Calculation Rules

GST compliance is handled programmatically based on the locations of the **selling company** and the **buying customer**:

### Intra-State Supply
* **Condition**: `company.state = customers.state` (or place of supply matches company state)
* **Tax Split**: The tax rate is split evenly between Central GST (CGST) and State/UT GST (SGST).
* **Formula**:
  * $\text{CGST Rate} = \frac{\text{gst\_rate\_snapshot}}{2}$
  * $\text{SGST Rate} = \frac{\text{gst\_rate\_snapshot}}{2}$
  * $\text{CGST Amount} = \text{line\_subtotal} \times \text{CGST Rate}$
  * $\text{SGST Amount} = \text{line\_subtotal} \times \text{SGST Rate}$
  * $\text{IGST Amount} = 0.00$

### Inter-State Supply
* **Condition**: `company.state != customers.state` (or place of supply differs from company state)
* **Tax Split**: The entire tax rate is applied as Integrated GST (IGST).
* **Formula**:
  * $\text{IGST Amount} = \text{line\_subtotal} \times \text{gst\_rate\_snapshot}$
  * $\text{CGST Amount} = 0.00$
  * $\text{SGST Amount} = 0.00$

---

## 2. Quotation Lifecycle

Quotations follow a progressive status workflow:

```
    [ DRAFT ]  ────────►  [ SENT ]  ────────►  [ ACCEPTED ]  ────────►  [ CONVERTED ]
        │                    │                       │
        └────────────────────┴───────────►  [ EXPIRED ]
```

1. **DRAFT**: Created internally. Edit/delete allowed. No sequential number locking required.
2. **SENT**: Transmitted via email/WhatsApp. The `valid_until` date determines expiry threshold.
3. **ACCEPTED**: Client approved the quote. No further editing allowed.
4. **CONVERTED**: Quotation converted into a finalized Sales Invoice.
5. **EXPIRED**: Past the `valid_until` date without acceptance.

---

## 3. Invoice Lifecycle and Sequential Numbering

Invoices are strictly sequential to comply with GST accounting practices:

```
    [ DRAFT ]  ────────►  [ FINALIZED ]  ────────►  [ PAID ]
                              │                       ▲
                              ▼                       │
                       [ PARTIALLY_PAID ] ────────────┘
```

1. **DRAFT**:
   * A draft invoice can be edited, deleted, and does not affect the inventory stock levels.
   * Total amounts are calculated, but the sequential invoice number (e.g., `INV-2026-003`) is not locked.

2. **FINALIZED**:
   * Transitions using the `/invoices/{id}/finalize` endpoint.
   * Generates a permanent, sequential, unique `invoice_number`.
   * **Locking**: Once finalized, details cannot be modified or deleted.
   * **Stock Deduction**: Triggers the deduction of inventory by creating `SALE` transactions in the `stock_ledger`.
   * Computes the initial `balance_due` equal to `total_amount`.

3. **PARTIALLY_PAID**:
   * One or more payments have been recorded, where $\text{amount\_paid} < \text{total\_amount}$.
   * Balance is automatically tracked: $\text{balance\_due} = \text{total\_amount} - \text{amount\_paid}$.

4. **PAID**:
   * Fully cleared where $\text{balance\_due} = 0.00$.

5. **OVERDUE**:
   * A batch process or background job flags finalized/partially paid invoices as `OVERDUE` if `due_date < CURRENT_DATE`.

---

## 4. Payment Recording and Balance Tracking

Recording a payment against a finalized invoice updates invoice states:

* The payment amount must be greater than zero and cannot exceed `balance_due`.
* Upon saving:
  1. Add payment to `amount_paid`: $\text{amount\_paid} = \text{amount\_paid} + \text{payment\_amount}$.
  2. Recalculate `balance_due`: $\text{balance\_due} = \text{total\_amount} - \text{amount\_paid}$.
  3. If $\text{balance\_due} = 0.00$, set status to `PAID`.
  4. If $\text{balance\_due} > 0.00$, set status to `PARTIALLY_PAID`.

---

## 5. E-Way Bill Rule Thresholds

Under Indian GST Rules:
* An **E-Way Bill** is legally required for moving goods when the consignment value exceeds **₹50,000** (inter-state) or local thresholds (intra-state).
* The invoicing module does not enforce blocking of invoices if an E-Way bill is missing; instead, it allows generating one asynchronously using `/eway-bills`.
* The E-Way bill contains vehicle numbers and distance checks to maintain compliance during transit.
