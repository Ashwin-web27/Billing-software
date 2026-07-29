import { useEffect, useState } from "react";
import { Trash2, Search, Plus, AlertCircle } from "lucide-react";
import {
  listVendors,
  listProducts,
  getCompanyProfile,
  createPurchaseOrder,
  updatePurchaseOrder,
  type Vendor,
  type Product,
  type PurchaseOrder,
} from "../auth/api";
import { AuthButton } from "../auth/components/AuthButton";

interface PurchaseOrderFormProps {
  editingPo: PurchaseOrder | null;
  onCancel: () => void;
  onSuccess: () => void;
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
}

export function PurchaseOrderForm({ editingPo, onCancel, onSuccess }: PurchaseOrderFormProps) {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [selectedVendorId, setSelectedVendorId] = useState<string>("");
  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null);

  const [companyState, setCompanyState] = useState<string>("Maharashtra");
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
    // Fetch all vendors (limit 100 for dropdown)
    listVendors(1, 100)
      .then((res) => setVendors(res.data))
      .catch(() => setError("Failed to load vendors."));

    // Fetch company profile to get state
    getCompanyProfile()
      .then((profile) => setCompanyState(profile.state))
      .catch(() => { });

    // Preload products to decide quick-add vs search mode
    listProducts(1, 10)
      .then((res) => {
        setAllProducts(res.data);
        setTotalProductCount(res.meta.total);
        setProductsLoaded(true);
      })
      .catch(() => { });

    // If editing, populate fields
    if (editingPo) {
      setSelectedVendorId(editingPo.vendorId);
      setNotes(editingPo.notes || "");
      const items = editingPo.items.map((i) => ({
        productId: i.productId,
        productName: i.productName,
        productSku: i.productSku,
        productUom: i.productUom,
        hsnSacCode: i.hsnSacCode,
        gstRate: i.gstRate,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
      }));
      setLineItems(items);
    }
  }, [editingPo]);

  // Track selected vendor
  useEffect(() => {
    const v = vendors.find((x) => x.id === selectedVendorId);
    setSelectedVendor(v ?? null);
  }, [selectedVendorId, vendors]);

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

  const isProductAdded = (productId: string) =>
    lineItems.some((item) => item.productId === productId);

  // Add product to items list
  const addProductToPO = (product: Product) => {
    // Check if already added
    if (isProductAdded(product.id)) {
      setError(`Product '${product.name}' is already added to the PO.`);
      return;
    }

    const newItem: FormLineItem = {
      productId: product.id,
      productName: product.name,
      productSku: product.sku,
      productUom: product.unitOfMeasure,
      hsnSacCode: product.hsnSacCode,
      gstRate: product.gstRate,
      quantity: 1,
      unitPrice: product.costPrice ?? product.sellingPrice ?? 0,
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
      addProductToPO(searchResults[highlightedIdx]);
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

  // Remove item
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

  // Calculations
  const isIntraState = selectedVendor
    ? selectedVendor.state.trim().toLowerCase() === companyState.trim().toLowerCase()
    : true;

  let subtotal = 0;
  let cgstTotal = 0;
  let sgstTotal = 0;
  let igstTotal = 0;

  lineItems.forEach((item) => {
    const lineSub = item.quantity * item.unitPrice;
    subtotal += lineSub;
    
    const lineGst = lineSub * (item.gstRate / 100);
    if (isIntraState) {
      cgstTotal += lineGst / 2;
      sgstTotal += lineGst / 2;
    } else {
      igstTotal += lineGst;
    }
  });

  const gstTotal = cgstTotal + sgstTotal + igstTotal;
  const grandTotal = subtotal + gstTotal;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(undefined);

    if (!selectedVendorId) {
      setError("Please select a vendor.");
      return;
    }

    if (lineItems.length === 0) {
      setError("Please add at least one product item.");
      return;
    }

    // Validate quantities and prices
    for (const item of lineItems) {
      if (item.quantity <= 0) {
        setError(`Quantity for '${item.productName}' must be greater than zero.`);
        return;
      }
      if (item.unitPrice <= 0) {
        setError(`Unit price for '${item.productName}' must be greater than zero.`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        vendorId: selectedVendorId,
        notes: notes || null,
        items: lineItems.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        })),
      };

      if (editingPo) {
        await updatePurchaseOrder(editingPo.id, payload);
      } else {
        await createPurchaseOrder(payload);
      }
      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to save purchase order.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ padding: 16, maxWidth: 1000, margin: "0 auto" }}>
      <div className="page-header" style={{ marginBottom: 24 }}>
        <h1 className="page-title">{editingPo ? "Edit Purchase Order" : "Create Purchase Order"}</h1>
      </div>

      {error && (
        <div className="dash-notice error" style={{ marginBottom: 20 }}>
          <AlertCircle />
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 24 }}>
          {/* Vendor Details */}
          <div
            style={{
              padding: 20,
              backgroundColor: "#F8FAFC",
              borderRadius: 8,
              border: "1px solid #E2E8F0",
            }}
          >
            <h3 style={{ marginBottom: 12, fontSize: 16, color: "#1E293B", fontWeight: 700 }}>
              Vendor Information
            </h3>
            <div className="form-group" style={{ marginBottom: 12 }}>
              <label>Select Vendor</label>
              <select
                required
                value={selectedVendorId}
                onChange={(e) => setSelectedVendorId(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: 6,
                  border: "1px solid #CBD5E1",
                  fontSize: 14,
                }}
              >
                <option value="">-- Choose a Vendor --</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.state})
                  </option>
                ))}
              </select>
            </div>
            {selectedVendor && (
              <div style={{ fontSize: 13, color: "#475569", lineHeight: 1.6 }}>
                <div>State: {selectedVendor.state}</div>
                <div>GSTIN: {selectedVendor.gstin || "Unregistered"}</div>
                {selectedVendor.address && <div>Address: {selectedVendor.address}</div>}
              </div>
            )}
          </div>

          {/* Notes & Info */}
          <div
            style={{
              padding: 20,
              backgroundColor: "#F8FAFC",
              borderRadius: 8,
              border: "1px solid #E2E8F0",
            }}
          >
            <h3 style={{ marginBottom: 12, fontSize: 16, color: "#1E293B", fontWeight: 700 }}>
              PO Notes
            </h3>
            <div className="form-group">
              <label>Internal Notes / Supplier Instructions</label>
              <textarea
                rows={4}
                placeholder="Enter any notes, payment terms, or delivery guidelines..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: 6,
                  border: "1px solid #CBD5E1",
                  fontSize: 14,
                  resize: "vertical",
                }}
              />
            </div>
          </div>
        </div>

        {/* Product Picker Section */}
        <div
          style={{
            padding: 20,
            backgroundColor: "white",
            borderRadius: 8,
            border: "1px solid #E2E8F0",
            marginBottom: 24,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <h3 style={{ fontSize: 16, color: "#1E293B", fontWeight: 700, margin: 0 }}>Search & Add Products</h3>
            {productsLoaded && (
              <span style={{ fontSize: 12, color: "#64748B" }}>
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
                  <Search size={15} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#64748B", pointerEvents: "none" }} />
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
                      border: "1px solid #CBD5E1",
                      borderRadius: 6,
                      fontSize: 14,
                      backgroundColor: "white",
                      color: "#1E293B",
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
                      onClick={() => !added && addProductToPO(product)}
                      disabled={added}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                        padding: "12px 14px",
                        border: added ? "1.5px solid #10B981" : "1.5px solid #CBD5E1",
                        borderRadius: 6,
                        backgroundColor: added ? "#F0FDF4" : "white",
                        cursor: added ? "default" : "pointer",
                        textAlign: "left",
                        opacity: added ? 0.7 : 1,
                        transition: "all 0.15s ease",
                        position: "relative",
                      }}
                      onMouseEnter={(e) => { if (!added) { e.currentTarget.style.borderColor = "#2563EB"; e.currentTarget.style.backgroundColor = "#EFF6FF"; } }}
                      onMouseLeave={(e) => { if (!added) { e.currentTarget.style.borderColor = "#CBD5E1"; e.currentTarget.style.backgroundColor = "white"; } }}
                    >
                      {added && (
                        <span style={{ position: "absolute", top: 6, right: 8, fontSize: "0.7rem", color: "#10B981", fontWeight: 700 }}>✓ Added</span>
                      )}
                      <span style={{ fontSize: "0.85rem", fontWeight: 600, color: "#1E293B", lineHeight: 1.3 }}>{product.name}</span>
                      <span style={{ fontSize: "0.72rem", color: "#64748B" }}>SKU: {product.sku} · {product.unitOfMeasure}</span>
                      <span style={{ fontSize: "0.8rem", fontWeight: 700, color: "#2563EB", marginTop: 2 }}>₹{(product.costPrice ?? product.sellingPrice ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                    </button>
                  );
                })}
                {quickAddFilteredProducts.length === 0 && (
                  <div style={{ gridColumn: "1 / -1", padding: 16, textAlign: "center", color: "#64748B", fontSize: 13 }}>
                    No products match "{searchQuery}"
                  </div>
                )}
              </div>
            </>
          ) : productsLoaded ? (
            /* Search mode: >10 products — combobox with dropdown */
            <div style={{ position: "relative" }}>
              <div style={{ position: "relative" }}>
                <Search size={16} style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "#64748B", pointerEvents: "none" }} />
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
                    border: "1px solid #CBD5E1",
                    borderRadius: showDropdown ? "6px 6px 0 0" : 6,
                    fontSize: 14,
                    backgroundColor: "white",
                    color: "#1E293B",
                    outline: "none",
                    transition: "border-color 0.15s",
                  }}
                  onBlur={() => { setTimeout(() => setShowDropdown(false), 200); }}
                />
                {searchLoading && (
                  <span style={{ position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)", fontSize: 12, color: "#64748B" }}>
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
                  border: "1px solid #CBD5E1",
                  borderTop: "none",
                  borderRadius: "0 0 6px 6px",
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
                        onClick={() => !added && addProductToPO(product)}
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
                          <div style={{ fontSize: 14, fontWeight: 600, color: "#1E293B" }}>{product.name}</div>
                          <div style={{ fontSize: 11, color: "#64748B", marginTop: 2 }}>
                            SKU: {product.sku} · {product.unitOfMeasure} · GST {product.gstRate}%
                          </div>
                        </div>
                        <div style={{ textAlign: "right", marginLeft: 12, flexShrink: 0 }}>
                          {added ? (
                            <span style={{ fontSize: 12, color: "#10B981", fontWeight: 600 }}>✓ Added</span>
                          ) : (
                            <>
                              <div style={{ fontSize: 13, fontWeight: 700, color: "#2563EB" }}>₹{(product.costPrice ?? product.sellingPrice ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</div>
                              <div style={{ fontSize: 10, color: "#64748B", marginTop: 1 }}>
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
                  border: "1px solid #CBD5E1",
                  borderTop: "none",
                  borderRadius: "0 0 6px 6px",
                  padding: "20px 16px",
                  textAlign: "center",
                  color: "#64748B",
                  fontSize: 13,
                  zIndex: 50,
                  boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
                }}>
                  No products found for "{searchQuery}"
                </div>
              )}

              <div style={{ fontSize: 11, color: "#64748B", marginTop: 6, paddingLeft: 2 }}>
                Start typing to search · Use ↑↓ to navigate · Enter to add
              </div>
            </div>
          ) : (
            /* Loading state */
            <div style={{ padding: 20, textAlign: "center", color: "#64748B", fontSize: 13 }}>
              Loading products...
            </div>
          )}
        </div>

        {/* PO Line Items List */}
        <div style={{ marginBottom: 24 }}>
          <h3 style={{ marginBottom: 12, fontSize: 16, color: "#1E293B", fontWeight: 700 }}>
            Line Items
          </h3>
          {lineItems.length === 0 ? (
            <div
              style={{
                padding: "40px",
                textAlign: "center",
                color: "#64748B",
                backgroundColor: "#F8FAFC",
                borderRadius: 8,
                border: "1.5px dashed #CBD5E1",
              }}
            >
              No products added yet. Use the search bar above to look up products and click "Add".
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>HSN/SAC</th>
                  <th style={{ width: 120 }}>Quantity</th>
                  <th style={{ width: 140 }}>Unit Price (₹)</th>
                  <th>GST %</th>
                  <th>Tax Split</th>
                  <th>Total (₹)</th>
                  <th style={{ width: 60 }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {lineItems.map((item, index) => {
                  const itemSub = item.quantity * item.unitPrice;
                  const itemGst = itemSub * (item.gstRate / 100);
                  const itemTotal = itemSub + itemGst;

                  return (
                    <tr key={item.productId}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{item.productName}</div>
                        <div style={{ fontSize: 11, color: "#64748B" }}>
                          SKU: {item.productSku}
                        </div>
                      </td>
                      <td>{item.hsnSacCode}</td>
                      <td>
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          required
                          value={item.quantity}
                          onChange={(e) => updateItemQty(index, e.target.value)}
                          style={{
                            width: "100%",
                            padding: "6px",
                            borderRadius: 4,
                            border: "1px solid #CBD5E1",
                          }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          required
                          value={item.unitPrice}
                          onChange={(e) => updateItemPrice(index, e.target.value)}
                          style={{
                            width: "100%",
                            padding: "6px",
                            borderRadius: 4,
                            border: "1px solid #CBD5E1",
                          }}
                        />
                      </td>
                      <td>{item.gstRate}%</td>
                      <td style={{ fontSize: 11, color: "#475569" }}>
                        {isIntraState ? (
                          <>
                            CGST ({item.gstRate / 2}%): ₹{(itemGst / 2).toFixed(2)}
                            <br />
                            SGST ({item.gstRate / 2}%): ₹{(itemGst / 2).toFixed(2)}
                          </>
                        ) : (
                          <>IGST ({item.gstRate}%): ₹{itemGst.toFixed(2)}</>
                        )}
                      </td>
                      <td style={{ fontWeight: 600 }}>₹{itemTotal.toFixed(2)}</td>
                      <td>
                        <button
                          type="button"
                          onClick={() => removeLineItem(index)}
                          style={{
                            color: "#EF4444",
                            border: "none",
                            background: "none",
                            cursor: "pointer",
                          }}
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Calculation Summary Panel */}
        {lineItems.length > 0 && (
          <div
            style={{
              marginLeft: "auto",
              maxWidth: 350,
              padding: 16,
              backgroundColor: "#F8FAFC",
              borderRadius: 8,
              border: "1px solid #E2E8F0",
              marginBottom: 24,
              fontSize: 14,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <span>Subtotal:</span>
              <span>₹{subtotal.toFixed(2)}</span>
            </div>
            {isIntraState ? (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, fontSize: 12, color: "#475569" }}>
                  <span>CGST:</span>
                  <span>₹{cgstTotal.toFixed(2)}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, fontSize: 12, color: "#475569" }}>
                  <span>SGST:</span>
                  <span>₹{sgstTotal.toFixed(2)}</span>
                </div>
              </>
            ) : (
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, fontSize: 12, color: "#475569" }}>
                <span>IGST:</span>
                <span>₹{igstTotal.toFixed(2)}</span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <span>Tax Total:</span>
              <span>₹{gstTotal.toFixed(2)}</span>
            </div>
            <hr style={{ border: "none", borderTop: "1px solid #E2E8F0", margin: "8px 0" }} />
            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: 16, color: "#1E293B" }}>
              <span>Grand Total:</span>
              <span>₹{grandTotal.toFixed(2)}</span>
            </div>
          </div>
        )}

        {/* Form Controls */}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 12 }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            style={{
              padding: "10px 20px",
              borderRadius: 6,
              border: "1px solid #CBD5E1",
              backgroundColor: "white",
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <AuthButton type="submit" disabled={submitting} style={{ width: "auto", padding: "10px 24px" }}>
            {submitting ? "Saving..." : editingPo ? "Update Order" : "Create Order"}
          </AuthButton>
        </div>
      </form>
    </div>
  );
}
