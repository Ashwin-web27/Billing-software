import { useEffect, useState } from "react";
import { Trash2, Search, Plus, AlertCircle } from "lucide-react";
import {
  listCustomers,
  listProducts,
  getCompanyProfile,
  createInvoice,
  updateInvoice,
  type Customer,
  type Product,
  type Invoice,
  type InvoiceInput,
} from "../auth/api";
import { AuthButton } from "../auth/components/AuthButton";

interface InvoiceFormProps {
  invoice?: Invoice;
  onCancel: () => void;
  onSave: () => void;
}

interface FormLineItem {
  productId: string;
  productName: string;
  productSku: string;
  productUom: string;
  hsnSacCode: string;
  gstRate: number;
  quantity: number;
  unitPrice: number;
  discount: number;
}

export function InvoiceForm({ invoice, onCancel, onSave }: InvoiceFormProps) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const [companyState, setCompanyState] = useState<string>("Maharashtra");
  const [invoiceDate, setInvoiceDate] = useState<string>(() => {
    return new Date().toISOString().split("T")[0];
  });
  const [dueDate, setDueDate] = useState<string>(() => {
    const future = new Date();
    future.setDate(future.getDate() + 15);
    return future.toISOString().split("T")[0];
  });
  const [placeOfSupply, setPlaceOfSupply] = useState<string>("Maharashtra");
  const [notes, setNotes] = useState<string>("");
  const [lineItems, setLineItems] = useState<FormLineItem[]>([]);

  // Product Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  // Load initial data
  useEffect(() => {
    listCustomers(1, 100)
      .then((res) => setCustomers(res.data))
      .catch(() => setError("Failed to load customers."));

    getCompanyProfile()
      .then((profile) => {
        setCompanyState(profile.state);
        if (!invoice) {
          setPlaceOfSupply(profile.state);
        }
      })
      .catch(() => {});

    if (invoice) {
      setSelectedCustomerId(invoice.customerId);
      setInvoiceDate(invoice.invoiceDate.split("T")[0]);
      setDueDate(invoice.dueDate.split("T")[0]);
      setPlaceOfSupply(invoice.placeOfSupply);
      setNotes(invoice.notes || "");
      const items = invoice.items.map((i) => ({
        productId: i.productId,
        productName: i.productName,
        productSku: i.productSku,
        productUom: i.productUom,
        hsnSacCode: i.hsnSacCode,
        gstRate: i.gstRate,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        discount: i.discount,
      }));
      setLineItems(items);
    }
  }, [invoice]);

  // Set place of supply automatically if customer changes
  useEffect(() => {
    const c = customers.find((x) => x.id === selectedCustomerId);
    setSelectedCustomer(c ?? null);
    if (c && !invoice) {
      setPlaceOfSupply(c.state);
    }
  }, [selectedCustomerId, customers, invoice]);

  // Product Search
  const handleProductSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchLoading(true);
    try {
      const res = await listProducts(1, 20, searchQuery);
      setSearchResults(res.data);
    } catch {
      setError("Product search failed.");
    } finally {
      setSearchLoading(false);
    }
  };

  const addProductToInvoice = (product: Product) => {
    if (!product.hsnSacCode || !product.hsnSacCode.trim()) {
      setError(`Cannot add product '${product.name}': HSN/SAC code is mandatory on invoice line items.`);
      return;
    }

    if (lineItems.some((item) => item.productId === product.id)) {
      setError(`Product '${product.name}' is already added.`);
      return;
    }

    const newItem: FormLineItem = {
      productId: product.id,
      productName: product.name,
      productSku: product.sku,
      productUom: product.unitOfMeasure,
      hsnSacCode: product.hsnSacCode || "",
      gstRate: product.gstRate,
      quantity: 1,
      unitPrice: product.sellingPrice ?? 0,
      discount: 0,
    };

    setLineItems((prev) => [...prev, newItem]);
    setError(undefined);
  };

  const removeLineItem = (index: number) => {
    setLineItems((prev) => prev.filter((_, i) => i !== index));
  };

  const updateItemQty = (index: number, val: string) => {
    const qty = parseFloat(val) || 0;
    setLineItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, quantity: qty } : item))
    );
  };

  const updateItemPrice = (index: number, val: string) => {
    const price = parseFloat(val) || 0;
    setLineItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, unitPrice: price } : item))
    );
  };

  const updateItemDiscount = (index: number, val: string) => {
    const disc = parseFloat(val) || 0;
    setLineItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, discount: disc } : item))
    );
  };

  // Real-time calculations
  const isIntrastate = placeOfSupply.toLowerCase().trim() === companyState.toLowerCase().trim();
  
  let subtotal = 0;
  let totalTax = 0;
  let totalDiscount = 0;

  const calculatedItems = lineItems.map((item) => {
    const gross = item.quantity * item.unitPrice;
    const tax = gross * (item.gstRate / 100);
    const total = gross + tax; // Line total = (qty * unit_price) + tax_amount

    subtotal += gross;
    totalTax += tax;
    totalDiscount += item.discount;

    return {
      ...item,
      taxable: gross,
      tax,
      total,
    };
  });

  const cgst = isIntrastate ? totalTax / 2 : 0;
  const sgst = isIntrastate ? totalTax / 2 : 0;
  const igst = !isIntrastate ? totalTax : 0;
  const grandTotal = (subtotal + totalTax) - totalDiscount; // Invoice total = SUM(line totals) - discount

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId) {
      setError("Please select a customer.");
      return;
    }
    if (lineItems.length === 0) {
      setError("Please add at least one line item.");
      return;
    }

    setSubmitting(true);
    setError(undefined);

    const payload: InvoiceInput = {
      customerId: selectedCustomerId,
      invoiceDate: new Date(invoiceDate).toISOString(),
      dueDate: new Date(dueDate).toISOString(),
      placeOfSupply,
      notes,
      items: lineItems.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discount: item.discount,
      })),
    };

    try {
      if (invoice) {
        await updateInvoice(invoice.id, payload);
      } else {
        await createInvoice(payload);
      }
      onSave();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to save invoice.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 1000, margin: "0 auto", animation: "fadeSlideUp var(--transition-base)" }}>
      {/* Header */}
      <div className="page-header" style={{ marginBottom: 24 }}>
        <h1 className="page-title">
          {invoice ? `Edit Draft Invoice — ${invoice.invoiceNumber || "Draft"}` : "Create Sales Invoice (Draft)"}
        </h1>
      </div>

      {error && (
        <div className="dash-notice error" style={{ marginBottom: 20 }}>
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="dash-section" style={{ padding: 32 }}>
        {/* Info Grid */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 24 }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Customer *</label>
            <div className="input-wrapper">
              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                style={{
                  width: "100%",
                  height: 48,
                  padding: "0 14px",
                  border: "1.5px solid var(--border)",
                  borderRadius: "var(--radius-md)",
                  fontSize: "0.938rem",
                  backgroundColor: "var(--surface)",
                  color: "var(--text)",
                  outline: "none",
                }}
                required
              >
                <option value="">Select a Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.state})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Place of Supply (State) *</label>
            <div className="input-wrapper">
              <input
                type="text"
                value={placeOfSupply}
                onChange={(e) => setPlaceOfSupply(e.target.value)}
                placeholder="e.g. Maharashtra"
                required
              />
            </div>
            <span style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 4 }}>
              Calculates {isIntrastate ? "CGST + SGST (Intrastate)" : "IGST (Interstate)"}
            </span>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Invoice Date *</label>
            <div className="input-wrapper">
              <input
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Due Date *</label>
            <div className="input-wrapper">
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
              />
            </div>
          </div>
        </div>

        {/* Product Search Section */}
        <div style={{ backgroundColor: "#F8FAFC", padding: 24, borderRadius: "var(--radius-lg)", border: "1px solid var(--border)", marginBottom: 28 }}>
          <h3 style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--text)", marginBottom: 12 }}>Add Line Items</h3>
          
          <div className="search-row" style={{ display: "flex", gap: 12, marginBottom: 0 }}>
            <div className="search-wrapper" style={{ flex: 1 }}>
              <span className="search-icon">
                <Search size={16} />
              </span>
              <input
                type="text"
                placeholder="Search products by barcode, SKU, or name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleProductSearch(e); }}
              />
            </div>
            <button
              type="button"
              onClick={handleProductSearch}
              disabled={searchLoading}
              className="auth-btn auth-btn-secondary"
              style={{ width: "auto", height: 40, padding: "0 20px" }}
            >
              {searchLoading ? "Searching..." : "Search"}
            </button>
          </div>

          {searchResults.length > 0 && (
            <div style={{ backgroundColor: "white", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", maxHeight: 200, overflowY: "auto", marginTop: 12, boxShadow: "var(--shadow-sm)" }}>
              {searchResults.map((product) => (
                <div
                  key={product.id}
                  style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", borderBottom: "1px solid #F1F5F9" }}
                >
                  <div>
                    <span style={{ fontSize: "0.9rem", fontWeight: 600, color: "var(--text)" }}>{product.name}</span>
                    <span style={{ fontSize: "0.75rem", color: "var(--muted)", marginLeft: 8 }}>(SKU: {product.sku})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => addProductToInvoice(product)}
                    className="auth-btn auth-btn-secondary"
                    style={{ width: "auto", height: 30, padding: "0 12px", fontSize: "0.75rem" }}
                  >
                    Add
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Line Items Table */}
        <div className="table-container" style={{ marginBottom: 28 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th style={{ textAlign: "center", width: 90 }}>Qty</th>
                <th style={{ textAlign: "right", width: 140 }}>Price (₹)</th>
                <th style={{ textAlign: "right", width: 120 }}>Disc (₹)</th>
                <th style={{ textAlign: "center", width: 80 }}>GST %</th>
                <th style={{ textAlign: "right", width: 130 }}>Total (₹)</th>
                <th style={{ width: 50, textAlign: "center" }}></th>
              </tr>
            </thead>
            <tbody>
              {calculatedItems.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: 40, textAlign: "center", color: "var(--muted)" }}>
                    No products added yet. Use the search panel above to select and insert items.
                  </td>
                </tr>
              ) : (
                calculatedItems.map((item, idx) => (
                  <tr key={idx}>
                    <td>
                      <div style={{ fontWeight: 600, color: "var(--text)" }}>{item.productName}</div>
                      <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 2 }}>
                        SKU: {item.productSku} | UOM: {item.productUom}
                      </div>
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        value={item.quantity}
                        onChange={(e) => updateItemQty(idx, e.target.value)}
                        style={{
                          width: "100%",
                          height: 36,
                          textAlign: "center",
                          border: "1.5px solid var(--border)",
                          borderRadius: 6,
                          outline: "none",
                          fontSize: "0.875rem",
                        }}
                        required
                      />
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={item.unitPrice}
                        onChange={(e) => updateItemPrice(idx, e.target.value)}
                        style={{
                          width: "100%",
                          height: 36,
                          textAlign: "right",
                          border: "1.5px solid var(--border)",
                          borderRadius: 6,
                          outline: "none",
                          fontSize: "0.875rem",
                          paddingRight: 6,
                        }}
                        required
                      />
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.discount}
                        onChange={(e) => updateItemDiscount(idx, e.target.value)}
                        style={{
                          width: "100%",
                          height: 36,
                          textAlign: "right",
                          border: "1.5px solid var(--border)",
                          borderRadius: 6,
                          outline: "none",
                          fontSize: "0.875rem",
                          paddingRight: 6,
                        }}
                      />
                    </td>
                    <td style={{ textAlign: "center", fontWeight: 600, color: "var(--text-secondary)" }}>
                      {item.gstRate}%
                    </td>
                    <td style={{ textAlign: "right", fontWeight: 700, color: "var(--text)" }}>
                      ₹{item.total.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <button
                        type="button"
                        className="btn-action delete"
                        onClick={() => removeLineItem(idx)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Notes and Summary Box */}
        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 0.8fr", gap: 32, marginBottom: 32 }}>
          {/* Notes */}
          <div className="form-group" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label>Notes / Terms & Conditions</label>
            <textarea
              rows={5}
              placeholder="Terms, bank account details, or payment conditions..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              style={{
                width: "100%",
                padding: "12px 14px",
                border: "1.5px solid var(--border)",
                borderRadius: "var(--radius-md)",
                fontSize: "0.9rem",
                color: "var(--text)",
                backgroundColor: "var(--surface)",
                outline: "none",
                resize: "vertical",
              }}
            />
          </div>

          {/* Totals Preview Summary */}
          <div style={{ backgroundColor: "#F8FAFC", padding: 24, borderRadius: "var(--radius-lg)", border: "1px solid var(--border)" }}>
            <h4 style={{ fontSize: "0.9rem", fontWeight: 700, color: "var(--text)", borderBottom: "1.5px solid var(--border)", paddingBottom: 8, marginBottom: 12 }}>
              Totals Summary
            </h4>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: "0.875rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                <span>Subtotal (Taxable):</span>
                <span style={{ fontWeight: 600 }}>₹{subtotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                <span>Total Item Discount:</span>
                <span style={{ fontWeight: 600, color: "#10B981" }}>-₹{totalDiscount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>

              <hr style={{ border: "none", borderTop: "1px solid #E2E8F0", margin: "4px 0" }} />

              {isIntrastate ? (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)", fontSize: "0.8rem" }}>
                    <span>CGST:</span>
                    <span>₹{cgst.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)", fontSize: "0.8rem" }}>
                    <span>SGST:</span>
                    <span>₹{sgst.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                  </div>
                </>
              ) : (
                <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                  <span>IGST:</span>
                  <span>₹{igst.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                <span>Total Tax Amount:</span>
                <span style={{ fontWeight: 600 }}>₹{totalTax.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, fontSize: "1.05rem", color: "var(--text)", borderTop: "1.5px solid var(--border)", paddingTop: 12, marginTop: 6 }}>
                <span>Grand Total:</span>
                <span style={{ color: "var(--primary)" }}>₹{grandTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Submit Actions */}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, borderTop: "1px solid var(--border)", paddingTop: 20 }}>
          <button
            type="button"
            onClick={onCancel}
            className="auth-btn auth-btn-secondary"
            style={{ width: "auto", padding: "0 24px", height: 44 }}
          >
            Cancel
          </button>
          <AuthButton
            type="submit"
            disabled={submitting}
            style={{ width: "auto", padding: "0 28px", height: 44 }}
          >
            {submitting ? "Saving..." : invoice ? "Update Draft" : "Save as Draft"}
          </AuthButton>
        </div>
      </form>
    </div>
  );
}
