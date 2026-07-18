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

  // Product Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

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
      .catch(() => {});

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

  // Handle product search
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

  // Add product to items list
  const addProductToPO = (product: Product) => {
    // Check if already added
    if (lineItems.some((item) => item.productId === product.id)) {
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
    setError(undefined);
  };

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

        {/* Add Products Search */}
        <div
          style={{
            padding: 20,
            backgroundColor: "white",
            borderRadius: 8,
            border: "1px solid #E2E8F0",
            marginBottom: 24,
          }}
        >
          <h3 style={{ marginBottom: 12, fontSize: 16, color: "#1E293B", fontWeight: 700 }}>
            Search & Add Products
          </h3>
          <div style={{ display: "flex", gap: 10 }}>
            <input
              type="text"
              placeholder="Search by SKU, barcode, or name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                flex: 1,
                padding: "10px",
                borderRadius: 6,
                border: "1px solid #CBD5E1",
                fontSize: 14,
              }}
            />
            <button
              type="button"
              onClick={handleProductSearch}
              style={{
                padding: "10px 16px",
                borderRadius: 6,
                backgroundColor: "#F1F5F9",
                border: "1px solid #CBD5E1",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <Search size={16} /> Search
            </button>
          </div>

          {/* Search Results */}
          {searchResults.length > 0 && (
            <div
              style={{
                marginTop: 12,
                border: "1px solid #E2E8F0",
                borderRadius: 6,
                maxHeight: 200,
                overflowY: "auto",
              }}
            >
              {searchResults.map((product) => (
                <div
                  key={product.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "10px 16px",
                    borderBottom: "1px solid #F1F5F9",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{product.name}</div>
                    <div style={{ fontSize: 11, color: "#64748B" }}>
                      SKU: {product.sku} | Tax: {product.gstRate}%
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => addProductToPO(product)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                      fontSize: 12,
                      padding: "6px 12px",
                      borderRadius: 4,
                      backgroundColor: "#EFF6FF",
                      color: "#2563EB",
                      border: "none",
                      cursor: "pointer",
                      fontWeight: 600,
                    }}
                  >
                    <Plus size={14} /> Add
                  </button>
                </div>
              ))}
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
