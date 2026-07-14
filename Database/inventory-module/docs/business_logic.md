# Business Logic — Inventory Module

## 1. GST Calculation Rules

### Indian GST Structure

India's Goods & Services Tax (GST) has two components depending on whether the transaction is **intra-state** (within the same state) or **inter-state** (across states):

| Transaction Type | Tax Components | Rule |
|-----------------|----------------|------|
| **Intra-State** | CGST + SGST | Each = GST Rate ÷ 2 |
| **Inter-State** | IGST | IGST = Full GST Rate |

### Standard GST Slabs
| Slab | Typical Products |
|------|-----------------|
| 0% | Essential food items, books |
| 5% | Packaged food, footwear < ₹500 |
| 12% | Paper, notebooks, processed food |
| 18% | Electronics, IT equipment, furniture, stationery |
| 28% | Luxury goods, automobiles |

### Calculation Example

**Product**: Dell Laptop, Cost ₹52,000, GST 18%, Quantity 3

**Inter-state PO** (vendor in Delhi, buyer in Maharashtra):
```
Subtotal  = 3 × ₹52,000         = ₹1,56,000
IGST      = ₹1,56,000 × 18%     = ₹28,080
CGST      = ₹0 (inter-state)
SGST      = ₹0 (inter-state)
Total     = ₹1,56,000 + ₹28,080 = ₹1,84,080
```

**Intra-state PO** (vendor and buyer both in Maharashtra):
```
Subtotal  = 3 × ₹52,000         = ₹1,56,000
CGST      = ₹1,56,000 × 9%      = ₹14,040
SGST      = ₹1,56,000 × 9%      = ₹14,040
IGST      = ₹0 (intra-state)
Total     = ₹1,56,000 + ₹28,080 = ₹1,84,080
```

### GST Rate Snapshot

The `po_items.gst_rate_snapshot` column captures the GST rate **at the time the PO was created**. This is critical because:

- GST rates can change over time via government notifications
- Historical POs must reflect the rate applicable at the time of transaction
- This prevents retroactive changes from corrupting financial records

---

## 2. Purchase Order Lifecycle

```mermaid
stateDiagram-v2
    [*] --> DRAFT : PO Created
    DRAFT --> SENT : Submit to Vendor
    DRAFT --> CANCELLED : Cancel
    SENT --> PARTIALLY_RECEIVED : Partial Delivery
    SENT --> RECEIVED : Full Delivery
    SENT --> CANCELLED : Cancel
    PARTIALLY_RECEIVED --> RECEIVED : Remaining Delivered
    PARTIALLY_RECEIVED --> CANCELLED : Cancel
    RECEIVED --> [*] : Complete
    CANCELLED --> [*] : Archived
```

### Status Transitions

| From | To | Trigger | Stock Effect |
|------|----|---------|-------------|
| — | DRAFT | User creates PO | None |
| DRAFT | SENT | User submits to vendor | None |
| SENT | PARTIALLY_RECEIVED | GRN for partial delivery | +stock for received items |
| SENT | RECEIVED | GRN for full delivery | +stock for all items |
| PARTIALLY_RECEIVED | RECEIVED | Remaining items delivered | +stock for remaining items |
| Any | CANCELLED | User cancels PO | None (no stock was added) |

> **GRN** = Goods Received Note — the physical verification step when goods arrive.

### Business Rules

1. **DRAFT POs** do not affect stock — they are planning documents only
2. **CANCELLED POs** retain their line items for audit trail purposes
3. Stock is added to the ledger only when goods are **physically received** (PARTIALLY_RECEIVED or RECEIVED status)
4. A PO cannot be edited after moving to RECEIVED status
5. PO numbers follow the format `PO-YYYY-NNNN` (e.g., `PO-2026-0001`)

---

## 3. Stock Movement Workflows

### 3.1 Purchase (Stock In)

```
Vendor Ships Goods
        ↓
GRN Created at Warehouse
        ↓
PO Status → RECEIVED / PARTIALLY_RECEIVED
        ↓
Stock Ledger Entry:
  transaction_type  = PURCHASE
  reference_type    = PURCHASE_ORDER
  reference_id      = PO UUID
  quantity_change   = +N (positive)
```

### 3.2 Sale (Stock Out)

```
Customer Places Order
        ↓
Invoice Created (Rohit's module)
        ↓
Stock Ledger Entry:
  transaction_type  = SALE
  reference_type    = INVOICE
  reference_id      = Invoice UUID
  quantity_change   = -N (negative)
```

### 3.3 Sales Return (Stock In)

```
Customer Returns Goods
        ↓
Credit Note / Return Note Created
        ↓
Stock Ledger Entry:
  transaction_type  = RETURN
  reference_type    = SALES_RETURN
  reference_id      = Return Note UUID
  quantity_change   = +N (positive)
```

### 3.4 Damage / Write-Off (Stock Out)

```
Goods Found Damaged / Expired
        ↓
Damage Report Created
        ↓
Stock Ledger Entry:
  transaction_type  = DAMAGE
  reference_type    = STOCK_ADJUSTMENT
  reference_id      = Damage Report UUID (or NULL)
  quantity_change   = -N (negative)
```

### 3.5 Manual Adjustment

```
Physical Stock Count Performed
        ↓
Discrepancy Found (excess or shortage)
        ↓
Stock Ledger Entry:
  transaction_type  = ADJUSTMENT
  reference_type    = STOCK_ADJUSTMENT
  reference_id      = Adjustment Record UUID (or NULL)
  quantity_change   = +N or -N
```

### 3.6 Opening Stock

```
New Product Onboarded to System
        ↓
Existing Stock Counted
        ↓
Stock Ledger Entry:
  transaction_type  = OPENING_STOCK
  reference_type    = STOCK_ADJUSTMENT
  reference_id      = NULL
  quantity_change   = +N (positive)
```

---

## 4. Current Stock Calculation

Current stock is **never stored as a column** — it is always **derived** from the stock ledger:

```sql
SELECT SUM(quantity_change)
FROM stock_ledger
WHERE product_id = ?
```

This approach provides:
- **Full audit trail** — every movement is recorded
- **No data inconsistency** — no risk of cached values drifting from reality
- **Point-in-time stock** — can calculate stock as of any past date:
  ```sql
  SELECT SUM(quantity_change)
  FROM stock_ledger
  WHERE product_id = ? AND created_at <= '2026-06-15'
  ```

### Performance Note

For high-volume systems, consider adding a **materialized view** or **summary table** that caches current stock per product and refreshes periodically:

```sql
CREATE MATERIALIZED VIEW mv_current_stock AS
SELECT
    product_id,
    SUM(quantity_change) AS current_stock
FROM stock_ledger
GROUP BY product_id;

-- Refresh periodically
REFRESH MATERIALIZED VIEW CONCURRENTLY mv_current_stock;
```

---

## 5. Reorder Logic

A product should be reordered when:

```
current_stock ≤ reorder_level
```

Suggested reorder quantity:

```
suggested_qty = (reorder_level × 2) - current_stock
```

This provides a **2x buffer** above the minimum threshold to reduce reorder frequency.

---

## 6. Indian Compliance Notes

### HSN/SAC Codes
- **HSN** (Harmonized System of Nomenclature) — mandatory for goods in India
- **SAC** (Service Accounting Code) — mandatory for services
- Required on all GST invoices and returns
- 4-digit codes for turnover < ₹5 crore; 6-digit for ₹5 crore+

### Unit of Measure (UOM)
The system supports standard Indian UOMs as per GST requirements:
- **PCS** — Pieces
- **KG** — Kilograms
- **LTR** — Litres
- **MTR** — Metres
- **BOX** — Boxes
- **PACK** — Packs
- **SET** — Sets
- **PAIR** — Pairs
- **DZN** — Dozens

### GSTIN Format
Vendor GSTIN follows the format: `NNAAAAAAAAAAAZNZ`
- Positions 1–2: State code (e.g., 27 = Maharashtra, 07 = Delhi)
- Positions 3–12: PAN number
- Position 13: Entity number
- Position 14: Z (default)
- Position 15: Check digit
