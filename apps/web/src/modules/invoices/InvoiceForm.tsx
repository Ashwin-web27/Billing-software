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

  // Product Picker State
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [totalProductCount, setTotalProductCount] = useState(0);
  const [productsLoaded, setProductsLoaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const searchInputRef = { current: null as HTMLInputElement | null };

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
      .catch(() => { });

    // Preload products to decide quick-add vs search mode
    listProducts(1, 10)
      .then((res) => {
        setAllProducts(res.data);
        setTotalProductCount(res.meta.total);
        setProductsLoaded(true);
      })
      .catch(() => { });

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

  // Live search with debounce
  useEffect(() => {
    if (totalProductCount <= 10) return; // no search needed, we already have all products
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setShowDropdown(false);
      return;
    }
    const debounceTimer = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const res = await listProducts(1, 15, searchQuery.trim());
        setSearchResults(res.data);
        setShowDropdown(true);
        setHighlightedIdx(-1);
      } catch {
        setError("Product search failed.");
      } finally {
        setSearchLoading(false);
      }
    }, 300);
    return () => clearTimeout(debounceTimer);
  }, [searchQuery, totalProductCount]);

  // Check if product is already added
  const isProductAdded = (productId: string) =>
    lineItems.some((item) => item.productId === productId);

  const addProductToInvoice = (product: Product) => {
    if (!product.hsnSacCode || !product.hsnSacCode.trim()) {
      setError(`Cannot add product '${product.name}': HSN/SAC code is mandatory on invoice line items.`);
      return;
    }

    if (isProductAdded(product.id)) {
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
    setSearchQuery("");
    setSearchResults([]);
    setShowDropdown(false);
    setError(undefined);
  };

  // Keyboard navigation for search dropdown
  const handleSearchKeyDown = (e: React.KeyboardEvent) => {
    if (!showDropdown || searchResults.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIdx((prev) => Math.min(prev + 1, searchResults.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIdx((prev) => Math.max(prev - 1, 0));
    } else if (e.key === "Enter" && highlightedIdx >= 0) {
      e.preventDefault();
      addProductToInvoice(searchResults[highlightedIdx]);
    } else if (e.key === "Escape") {
      setShowDropdown(false);
    }
  };

  // For quick-add mode: filter allProducts by local search
  const quickAddFilteredProducts = searchQuery.trim()
    ? allProducts.filter((p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.barcode && p.barcode.includes(searchQuery))
    )
    : allProducts;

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
    const taxableVal = gross - item.discount;       // discount reduces taxable base
    const tax = taxableVal * (item.gstRate / 100);   // GST on taxable value, not full gross
    const total = taxableVal + tax;                  // line total includes discount

    subtotal += taxableVal;                          // subtotal = Σ taxable values
    totalTax += tax;
    totalDiscount += item.discount;

    return {
      ...item,
      gross,
      taxable: taxableVal,
      tax,
      total,
    };
  });

  const cgst = isIntrastate ? totalTax / 2 : 0;
  const sgst = isIntrastate ? totalTax / 2 : 0;
  const igst = !isIntrastate ? totalTax : 0;
  const grandTotal = subtotal + cgst + sgst + igst;  // subtotal already net of discounts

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

        {/* Product Picker Section */}
        <div style={{ backgroundColor: "#F8FAFC", padding: 24, borderRadius: "var(--radius-lg)", border: "1px solid var(--border)", marginBottom: 28 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <h3 style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--text)", margin: 0 }}>Add Line Items</h3>
            {productsLoaded && (
              <span style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
                {totalProductCount} product{totalProductCount !== 1 ? "s" : ""} available
              </span>
            )}
          </div>

          {/* Quick-add mode: ≤10 products — show cards directly */}
          {productsLoaded && totalProductCount <= 10 ? (
            <>
              {/* Optional filter for quick-add */}
              {allProducts.length > 3 && (
                <div style={{ position: "relative", marginBottom: 14 }}>
                  <Search size={15} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--muted)", pointerEvents: "none" }} />
                  <input
                    type="text"
                    placeholder="Filter products..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{
                      width: "100%",
                      height: 38,
                      paddingLeft: 36,
                      paddingRight: 14,
                      border: "1.5px solid var(--border)",
                      borderRadius: "var(--radius-md)",
                      fontSize: "0.85rem",
                      backgroundColor: "white",
                      color: "var(--text)",
                      outline: "none",
                    }}
                  />
                </div>
              )}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 10 }}>
                {quickAddFilteredProducts.map((product) => {
                  const added = isProductAdded(product.id);
                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => !added && addProductToInvoice(product)}
                      disabled={added}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                        padding: "12px 14px",
                        border: added ? "1.5px solid #10B981" : "1.5px solid var(--border)",
                        borderRadius: "var(--radius-md)",
                        backgroundColor: added ? "#F0FDF4" : "white",
                        cursor: added ? "default" : "pointer",
                        textAlign: "left",
                        opacity: added ? 0.7 : 1,
                        transition: "all 0.15s ease",
                        position: "relative",
                      }}
                      onMouseEnter={(e) => { if (!added) { e.currentTarget.style.borderColor = "var(--primary)"; e.currentTarget.style.backgroundColor = "#EFF6FF"; } }}
                      onMouseLeave={(e) => { if (!added) { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.backgroundColor = "white"; } }}
                    >
                      {added && (
                        <span style={{ position: "absolute", top: 6, right: 8, fontSize: "0.7rem", color: "#10B981", fontWeight: 700 }}>✓ Added</span>
                      )}
                      <span style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text)", lineHeight: 1.3 }}>{product.name}</span>
                      <span style={{ fontSize: "0.72rem", color: "var(--muted)" }}>SKU: {product.sku} · {product.unitOfMeasure}</span>
                      <span style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--primary)", marginTop: 2 }}>₹{product.sellingPrice?.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                    </button>
                  );
                })}
                {quickAddFilteredProducts.length === 0 && (
                  <div style={{ gridColumn: "1 / -1", padding: 16, textAlign: "center", color: "var(--muted)", fontSize: "0.85rem" }}>
                    No products match "{searchQuery}"
                  </div>
                )}
              </div>
            </>
          ) : productsLoaded ? (
            /* Search mode: >10 products — combobox with dropdown */
            <div style={{ position: "relative" }}>
              <div style={{ position: "relative" }}>
                <Search size={16} style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "var(--muted)", pointerEvents: "none" }} />
                <input
                  ref={(el) => { searchInputRef.current = el; }}
                  type="text"
                  placeholder="Type to search products by name, SKU, or barcode..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onFocus={() => { if (searchResults.length > 0) setShowDropdown(true); }}
                  onKeyDown={handleSearchKeyDown}
                  autoComplete="off"
                  style={{
                    width: "100%",
                    height: 44,
                    paddingLeft: 40,
                    paddingRight: searchLoading ? 40 : 14,
                    border: "1.5px solid var(--border)",
                    borderRadius: showDropdown ? "var(--radius-md) var(--radius-md) 0 0" : "var(--radius-md)",
                    fontSize: "0.9rem",
                    backgroundColor: "white",
                    color: "var(--text)",
                    outline: "none",
                    transition: "border-color 0.15s",
                  }}
                  onBlur={() => { setTimeout(() => setShowDropdown(false), 200); }}
                />
                {searchLoading && (
                  <span style={{ position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)", fontSize: "0.75rem", color: "var(--muted)" }}>
                    Searching...
                  </span>
                )}
              </div>

              {/* Floating dropdown results */}
              {showDropdown && searchResults.length > 0 && (
                <div style={{
                  position: "absolute",
                  top: "100%",
                  left: 0,
                  right: 0,
                  backgroundColor: "white",
                  border: "1.5px solid var(--border)",
                  borderTop: "none",
                  borderRadius: "0 0 var(--radius-md) var(--radius-md)",
                  maxHeight: 260,
                  overflowY: "auto",
                  zIndex: 50,
                  boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
                }}>
                  {searchResults.map((product, idx) => {
                    const added = isProductAdded(product.id);
                    return (
                      <div
                        key={product.id}
                        onClick={() => !added && addProductToInvoice(product)}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "10px 16px",
                          cursor: added ? "default" : "pointer",
                          backgroundColor: idx === highlightedIdx ? "#EFF6FF" : added ? "#F9FAFB" : "white",
                          borderBottom: "1px solid #F1F5F9",
                          opacity: added ? 0.55 : 1,
                          transition: "background-color 0.1s",
                        }}
                        onMouseEnter={() => setHighlightedIdx(idx)}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: "0.875rem", fontWeight: 600, color: "var(--text)" }}>{product.name}</div>
                          <div style={{ fontSize: "0.72rem", color: "var(--muted)", marginTop: 2 }}>
                            SKU: {product.sku} · {product.unitOfMeasure} · GST {product.gstRate}%
                          </div>
                        </div>
                        <div style={{ textAlign: "right", marginLeft: 12, flexShrink: 0 }}>
                          {added ? (
                            <span style={{ fontSize: "0.75rem", color: "#10B981", fontWeight: 600 }}>✓ Added</span>
                          ) : (
                            <>
                              <div style={{ fontSize: "0.85rem", fontWeight: 700, color: "var(--primary)" }}>₹{product.sellingPrice?.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</div>
                              <div style={{ fontSize: "0.65rem", color: "var(--muted)", marginTop: 1 }}>
                                <Plus size={10} style={{ verticalAlign: "middle" }} /> Add
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Empty state when searching */}
              {showDropdown && searchResults.length === 0 && searchQuery.trim() && !searchLoading && (
                <div style={{
                  position: "absolute",
                  top: "100%",
                  left: 0,
                  right: 0,
                  backgroundColor: "white",
                  border: "1.5px solid var(--border)",
                  borderTop: "none",
                  borderRadius: "0 0 var(--radius-md) var(--radius-md)",
                  padding: "20px 16px",
                  textAlign: "center",
                  color: "var(--muted)",
                  fontSize: "0.85rem",
                  zIndex: 50,
                  boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
                }}>
                  No products found for "{searchQuery}"
                </div>
              )}

              <div style={{ fontSize: "0.72rem", color: "var(--muted)", marginTop: 6, paddingLeft: 2 }}>
                Start typing to search · Use ↑↓ to navigate · Enter to add
              </div>
            </div>
          ) : (
            /* Loading state */
            <div style={{ padding: 20, textAlign: "center", color: "var(--muted)", fontSize: "0.85rem" }}>
              Loading products...
            </div>
          )}
        </div>

        {/* Line Items Table */}
        <div className="table-container" style={{ marginBottom: 28 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th style={{ textAlign: "center", width: 80 }}>Qty</th>
                <th style={{ textAlign: "right", width: 120 }}>Price (₹)</th>
                <th style={{ textAlign: "right", width: 100 }}>Disc (₹)</th>
                <th style={{ textAlign: "center", width: 70 }}>GST %</th>
                <th style={{ textAlign: "right", width: 120 }}>Gross (₹)</th>
                <th style={{ textAlign: "right", width: 130 }}>Total (₹)</th>
                <th style={{ width: 50, textAlign: "center" }}></th>
              </tr>
            </thead>
            <tbody>
              {calculatedItems.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ padding: 40, textAlign: "center", color: "var(--muted)" }}>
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
                    <td style={{ textAlign: "right", fontWeight: 600, color: "var(--text-secondary)" }}>
                      ₹{item.gross.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
              {/* Gross total (before any discounts) */}
              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                <span>Gross Total:</span>
                <span style={{ fontWeight: 600 }}>₹{(subtotal + totalDiscount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>

              {/* Only show discount row when there's actually a discount */}
              {totalDiscount > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", color: "#10B981", fontSize: "0.8rem" }}>
                  <span>Less: Item Discounts</span>
                  <span style={{ fontWeight: 600 }}>−₹{totalDiscount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                </div>
              )}

              {/* Taxable value = gross - discounts */}
              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text)", borderTop: "1px solid #E2E8F0", paddingTop: 8 }}>
                <span style={{ fontWeight: 600 }}>Taxable Value:</span>
                <span style={{ fontWeight: 700 }}>₹{subtotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>

              <hr style={{ border: "none", borderTop: "1px solid #E2E8F0", margin: "2px 0" }} />

              {/* Tax breakdown */}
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
                <span>Total Tax:</span>
                <span style={{ fontWeight: 600 }}>₹{totalTax.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>

              {/* Grand Total */}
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
