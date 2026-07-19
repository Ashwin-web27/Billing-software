import { useEffect, useRef, useState } from "react";
import { Package, Search, Printer, Trash2, Plus, Minus, Grid3X3, Tag, QrCode, FileDown } from "lucide-react";
import { searchProducts, generateBarcodePdf, getBarcodePreviewUrl, type Product } from "../auth/api";

interface QueuedItem {
  product: Product;
  quantity: number;
}

export function BarcodePage() {
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [queue, setQueue] = useState<QueuedItem[]>([]);
  const [columns, setColumns] = useState(3);
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);
  const [generating, setGenerating] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (query.length < 2) {
      setSearchResults([]);
      setShowDropdown(false);
      return;
    }
    const delayDebounce = setTimeout(() => {
      searchProducts(undefined, query)
        .then((res) => {
          setSearchResults(res);
          setShowDropdown(res.length > 0);
        })
        .catch(() => {});
    }, 300);
    return () => clearTimeout(delayDebounce);
  }, [query]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const addToQueue = (product: Product) => {
    const existing = queue.find((item) => item.product.id === product.id);
    if (existing) {
      setQueue(queue.map((item) => item.product.id === product.id ? { ...item, quantity: item.quantity + 12 } : item));
    } else {
      setQueue([...queue, { product, quantity: 12 }]);
    }
    setQuery("");
    setSearchResults([]);
    setShowDropdown(false);
    setPreviewProduct(product);
  };

  const updateQuantity = (id: string, qty: number) => {
    setQueue(queue.map((item) => item.product.id === id ? { ...item, quantity: Math.max(1, qty) } : item));
  };

  const removeFromQueue = (id: string) => {
    setQueue(queue.filter((item) => item.product.id !== id));
    if (previewProduct?.id === id) {
      setPreviewProduct(queue.length > 1 ? queue.find(i => i.product.id !== id)?.product || null : null);
    }
  };

  const handleGenerate = async () => {
    if (queue.length === 0) return;
    setGenerating(true);
    try {
      const payload = {
        items: queue.map((item) => ({ productId: item.product.id, quantity: item.quantity })),
        columns
      };
      const blob = await generateBarcodePdf(payload);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `barcode_labels_${new Date().getTime()}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch {
      alert("Failed to generate label sheet.");
    } finally {
      setGenerating(false);
    }
  };

  const totalLabels = queue.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div style={{ maxWidth: "100%", overflow: "hidden" }}>
      {/* Page Header */}
      <div className="dash-hero" style={{ marginBottom: "20px" }}>
        <h1 style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <QrCode size={26} style={{ color: "#2563EB" }} /> Barcode Label Printing
        </h1>
        <p style={{ marginTop: "4px" }}>Search products, configure label quantities, and generate printable PDF sheets.</p>
      </div>

      {/* ── Top Bar: Stats + Settings + Generate ── */}
      <div className="db-card" style={{ padding: "16px 20px", marginBottom: "20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "20px", flexWrap: "wrap" }}>
          {/* Stat: Products */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ width: "36px", height: "36px", borderRadius: "8px", background: "linear-gradient(135deg, #3B82F6, #1D4ED8)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", flexShrink: 0 }}>
              <Package size={18} />
            </div>
            <div>
              <div style={{ fontSize: "11px", color: "#94A3B8", fontWeight: 500 }}>Products</div>
              <div style={{ fontSize: "18px", fontWeight: 700, color: "#1E293B" }}>{queue.length}</div>
            </div>
          </div>

          <div style={{ width: "1px", height: "36px", background: "#E2E8F0", flexShrink: 0 }} />

          {/* Stat: Labels */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ width: "36px", height: "36px", borderRadius: "8px", background: "linear-gradient(135deg, #10B981, #059669)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", flexShrink: 0 }}>
              <Tag size={18} />
            </div>
            <div>
              <div style={{ fontSize: "11px", color: "#94A3B8", fontWeight: 500 }}>Labels</div>
              <div style={{ fontSize: "18px", fontWeight: 700, color: "#1E293B" }}>{totalLabels}</div>
            </div>
          </div>

          <div style={{ width: "1px", height: "36px", background: "#E2E8F0", flexShrink: 0 }} />

          {/* Column Selector */}
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Grid3X3 size={16} style={{ color: "#64748B", flexShrink: 0 }} />
            <span style={{ fontSize: "12px", color: "#64748B", fontWeight: 500, whiteSpace: "nowrap" }}>Columns:</span>
            <div style={{ display: "flex", gap: "4px" }}>
              {[2, 3, 4, 5].map((cols) => (
                <button
                  key={cols}
                  onClick={() => setColumns(cols)}
                  style={{
                    width: "34px", height: "34px",
                    border: columns === cols ? "2px solid #2563EB" : "1.5px solid #E2E8F0",
                    background: columns === cols ? "#EFF6FF" : "white",
                    color: columns === cols ? "#1D4ED8" : "#64748B",
                    borderRadius: "8px",
                    cursor: "pointer",
                    fontSize: "13px",
                    fontWeight: 700,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transition: "all 0.15s",
                    padding: 0
                  }}
                >
                  {cols}
                </button>
              ))}
            </div>
          </div>

          {/* Spacer */}
          <div style={{ flex: 1 }} />

          {/* Generate Button */}
          <button
            onClick={handleGenerate}
            disabled={queue.length === 0 || generating}
            style={{
              padding: "10px 24px",
              border: "none",
              borderRadius: "8px",
              background: queue.length === 0 ? "#E2E8F0" : "linear-gradient(135deg, #2563EB, #1D4ED8)",
              color: queue.length === 0 ? "#94A3B8" : "white",
              fontSize: "13px",
              fontWeight: 600,
              cursor: queue.length === 0 ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              transition: "all 0.2s",
              boxShadow: queue.length > 0 ? "0 4px 12px rgba(37,99,235,0.25)" : "none",
              whiteSpace: "nowrap",
              flexShrink: 0
            }}
          >
            <FileDown size={16} />
            {generating ? "Generating..." : "Generate PDF"}
          </button>
        </div>
      </div>

      {/* ── Main Content: Search + Queue  |  Preview ── */}
      <div style={{ display: "flex", gap: "20px", alignItems: "flex-start" }}>

        {/* LEFT: Search + Queue (flex-grow) */}
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "16px" }}>

          {/* Search */}
          <div className="db-card" style={{ padding: "16px", position: "relative", overflow: "visible", zIndex: 20 }} ref={searchRef}>
            <div className="input-wrapper" style={{ margin: 0 }}>
              <span className="input-icon">
                <Search size={18} />
              </span>
              <input
                type="text"
                placeholder="Search products by name or SKU..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => { if (searchResults.length > 0) setShowDropdown(true); }}
                style={{ width: "100%" }}
              />
            </div>

            {showDropdown && searchResults.length > 0 && (
              <div style={{
                position: "absolute",
                top: "100%",
                left: 0,
                right: 0,
                background: "white",
                border: "1px solid #E2E8F0",
                borderRadius: "10px",
                boxShadow: "0 12px 28px -4px rgba(0,0,0,0.12)",
                zIndex: 100,
                maxHeight: "240px",
                overflowY: "auto",
                marginTop: "4px"
              }}>
                {searchResults.map((p, idx) => (
                  <button
                    key={p.id}
                    onClick={() => addToQueue(p)}
                    style={{
                      width: "100%", padding: "12px 16px", background: "none", border: "none",
                      textAlign: "left", borderBottom: idx < searchResults.length - 1 ? "1px solid #F1F5F9" : "none",
                      cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center",
                      fontSize: "13px", color: "#1E293B", transition: "background 0.1s",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "#F8FAFC")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "none")}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600 }}>{p.name}</div>
                      <div style={{ fontSize: "11px", color: "#94A3B8", marginTop: "1px" }}>SKU: {p.sku}</div>
                    </div>
                    <span style={{ color: "#2563EB", fontWeight: 600, fontSize: "13px", whiteSpace: "nowrap", marginLeft: "12px" }}>₹{p.sellingPrice}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Queue Table */}
          <div className="db-card" style={{ padding: 0, overflow: "hidden", minWidth: 0 }}>
            <div style={{ padding: "14px 18px", borderBottom: "1px solid #E2E8F0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontSize: "14px", fontWeight: 600, color: "#1E293B", margin: 0 }}>Print Queue</h3>
              <span style={{
                display: "inline-flex", alignItems: "center", gap: "5px",
                padding: "3px 10px", borderRadius: "9999px",
                background: queue.length > 0 ? "#EFF6FF" : "#F1F5F9",
                color: queue.length > 0 ? "#2563EB" : "#94A3B8",
                fontSize: "11px", fontWeight: 600
              }}>
                <Package size={12} /> {queue.length} product{queue.length !== 1 ? "s" : ""}
              </span>
            </div>

            {queue.length === 0 ? (
              <div style={{ textAlign: "center", padding: "48px 20px", color: "#CBD5E1" }}>
                <div style={{ width: "56px", height: "56px", borderRadius: "14px", background: "#F8FAFC", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
                  <QrCode size={24} style={{ color: "#CBD5E1" }} />
                </div>
                <div style={{ fontSize: "14px", fontWeight: 600, color: "#94A3B8", marginBottom: "4px" }}>No products added yet</div>
                <div style={{ fontSize: "12px", color: "#CBD5E1" }}>Search and select products above to add them to the print queue.</div>
              </div>
            ) : (
              <div>
                {/* Header */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 130px 36px", padding: "8px 18px", background: "#F8FAFC", borderBottom: "1px solid #F1F5F9", fontSize: "10px", fontWeight: 600, color: "#94A3B8", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  <span>Product</span>
                  <span style={{ textAlign: "center" }}>Labels</span>
                  <span></span>
                </div>

                {queue.map((item, idx) => (
                  <div
                    key={item.product.id}
                    onClick={() => setPreviewProduct(item.product)}
                    style={{
                      display: "grid", gridTemplateColumns: "1fr 130px 36px", alignItems: "center",
                      padding: "12px 18px",
                      background: previewProduct?.id === item.product.id ? "#F0F7FF" : "white",
                      borderBottom: idx < queue.length - 1 ? "1px solid #F1F5F9" : "none",
                      cursor: "pointer", transition: "background 0.15s"
                    }}
                  >
                    {/* Product */}
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                      <div style={{
                        width: "32px", height: "32px", borderRadius: "7px",
                        background: previewProduct?.id === item.product.id ? "#DBEAFE" : "#F1F5F9",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        color: previewProduct?.id === item.product.id ? "#2563EB" : "#94A3B8",
                        flexShrink: 0
                      }}>
                        <Package size={14} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, color: "#1E293B", fontSize: "13px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.product.name}</div>
                        <div style={{ fontSize: "11px", color: "#94A3B8" }}>{item.product.sku} • ₹{item.product.sellingPrice}</div>
                      </div>
                    </div>

                    {/* Stepper */}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }} onClick={(e) => e.stopPropagation()}>
                      <button onClick={() => updateQuantity(item.product.id, item.quantity - 1)} style={{ width: "28px", height: "28px", border: "1px solid #E2E8F0", borderRight: "none", background: "#F8FAFC", borderRadius: "6px 0 0 6px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#64748B", padding: 0 }}>
                        <Minus size={12} />
                      </button>
                      <input
                        type="number"
                        style={{ width: "44px", height: "28px", border: "1px solid #E2E8F0", textAlign: "center", fontSize: "12px", fontWeight: 600, color: "#1E293B", outline: "none", margin: 0, padding: 0 }}
                        value={item.quantity}
                        onChange={(e) => updateQuantity(item.product.id, parseInt(e.target.value) || 1)}
                      />
                      <button onClick={() => updateQuantity(item.product.id, item.quantity + 1)} style={{ width: "28px", height: "28px", border: "1px solid #E2E8F0", borderLeft: "none", background: "#F8FAFC", borderRadius: "0 6px 6px 0", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#64748B", padding: 0 }}>
                        <Plus size={12} />
                      </button>
                    </div>

                    {/* Delete */}
                    <div style={{ textAlign: "center" }}>
                      <button
                        onClick={(e) => { e.stopPropagation(); removeFromQueue(item.product.id); }}
                        style={{ border: "none", background: "none", color: "#CBD5E1", cursor: "pointer", padding: "4px", borderRadius: "6px", transition: "color 0.15s" }}
                        onMouseEnter={(e) => (e.currentTarget.style.color = "#EF4444")}
                        onMouseLeave={(e) => (e.currentTarget.style.color = "#CBD5E1")}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: Label Preview (fixed 260px) */}
        {previewProduct && (
          <div className="db-card" style={{ width: "260px", flexShrink: 0, padding: "20px" }}>
            <h3 style={{ fontSize: "13px", fontWeight: 600, color: "#1E293B", margin: "0 0 14px 0" }}>Label Preview</h3>
            <div style={{
              background: "white", border: "2px dashed #E2E8F0", borderRadius: "10px",
              padding: "20px 14px", textAlign: "center",
            }}>
              <div style={{ fontSize: "12px", fontWeight: 700, color: "#0F172A", marginBottom: "8px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {previewProduct.name}
              </div>
              <img
                src={getBarcodePreviewUrl(previewProduct.id)}
                alt="Barcode"
                style={{ maxWidth: "100%", height: "45px", objectFit: "contain", display: "block", margin: "0 auto" }}
                onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
              />
              <div style={{ fontSize: "10px", color: "#64748B", marginTop: "8px", fontFamily: "'Courier New', monospace" }}>
                {previewProduct.sku} • ₹{previewProduct.sellingPrice}
              </div>
            </div>
            <div style={{ marginTop: "10px", fontSize: "11px", color: "#94A3B8", textAlign: "center" }}>
              Click any queue item to preview
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
