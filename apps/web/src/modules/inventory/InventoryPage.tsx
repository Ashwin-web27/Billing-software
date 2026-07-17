import { useEffect, useState, useTransition } from "react";
import {
  Search,
  Plus,
  ArrowUpDown,
  Calendar,
  Download,
  AlertTriangle,
  History,
  TrendingUp,
  X,
  CheckCircle,
  HelpCircle,
  FileSpreadsheet,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

import {
  listStock,
  listLedger,
  createAdjustment,
  getStockSummary,
  listProducts,
  getProductLedger,
  type StockItem,
  type LedgerItem,
  type StockSummary,
  type Product,
} from "../auth/api";
import { useAuthStore } from "../auth/store";
import { AuthButton } from "../auth/components/AuthButton";

const adjustmentSchema = z.object({
  productId: z.string().uuid("Please select a product"),
  quantity: z.coerce.number().refine((val) => val !== 0, "Quantity change cannot be zero"),
  transactionType: z.enum([
    "manual_adjustment",
    "stock_correction",
    "damage",
    "expired",
    "lost",
    "purchase",
    "sale",
    "sale_return",
    "purchase_return",
  ]),
  reason: z.string().min(3, "Reason must be at least 3 characters").max(255),
});

type AdjustmentFormValues = z.infer<typeof adjustmentSchema>;

function getTransactionBadgeClass(type: string) {
  switch (type) {
    case "opening_stock":
      return "badge-blue";
    case "purchase":
      return "badge-green";
    case "sale":
      return "badge-orange";
    case "sale_return":
      return "badge-emerald";
    case "manual_adjustment":
    case "stock_correction":
      return "badge-indigo";
    default:
      return "badge-red"; // damage, expired, lost, purchase_return
  }
}

function formatTransactionType(type: string) {
  return type
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function InventoryPage() {
  const session = useAuthStore((state) => state.session);
  const isAdmin = session?.activeCompany?.role === "admin";

  const [activeSubTab, setActiveSubTab] = useState<"stock" | "ledger">("stock");

  // Stock list states
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [stockTotal, setStockTotal] = useState(0);
  const [stockPage, setStockPage] = useState(1);
  const [stockSearch, setStockSearch] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [stockLoading, setStockLoading] = useState(false);

  // Ledger states
  const [ledgerItems, setLedgerItems] = useState<LedgerItem[]>([]);
  const [ledgerTotal, setLedgerTotal] = useState(0);
  const [ledgerPage, setLedgerPage] = useState(1);
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [ledgerTxType, setLedgerTxType] = useState("");
  const [ledgerStartDate, setLedgerStartDate] = useState("");
  const [ledgerEndDate, setLedgerEndDate] = useState("");
  const [ledgerLoading, setLedgerLoading] = useState(false);

  // Transitions for inputs
  const [isPending, startTransition] = useTransition();

  // Modals
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [selectedProductSummary, setSelectedProductSummary] = useState<StockSummary | null>(null);
  const [selectedProductLedger, setSelectedProductLedger] = useState<LedgerItem[]>([]);
  const [selectedProductPage, setSelectedProductPage] = useState(1);
  const [selectedProductTotal, setSelectedProductTotal] = useState(0);

  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState<string>();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<any>({
    resolver: zodResolver(adjustmentSchema),
    defaultValues: {
      transactionType: "manual_adjustment",
      reason: "",
    },
  });

  const fetchStock = async () => {
    setStockLoading(true);
    setError(undefined);
    try {
      const res = await listStock(stockPage, 10, stockSearch || undefined, lowStockOnly);
      setStockItems(res.data);
      setStockTotal(res.meta.total);
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to load stock list");
    } finally {
      setStockLoading(false);
    }
  };

  const fetchLedger = async () => {
    setLedgerLoading(true);
    setError(undefined);
    try {
      const start = ledgerStartDate ? new Date(ledgerStartDate).toISOString() : undefined;
      const end = ledgerEndDate ? new Date(ledgerEndDate).toISOString() : undefined;
      const res = await listLedger(
        ledgerPage,
        10,
        ledgerSearch || undefined,
        undefined,
        ledgerTxType || undefined,
        start,
        end
      );
      setLedgerItems(res.data);
      setLedgerTotal(res.meta.total);
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to load transaction history");
    } finally {
      setLedgerLoading(false);
    }
  };

  useEffect(() => {
    if (activeSubTab === "stock") {
      fetchStock();
    } else {
      fetchLedger();
    }
  }, [stockPage, stockSearch, lowStockOnly, ledgerPage, ledgerSearch, ledgerTxType, ledgerStartDate, ledgerEndDate, activeSubTab]);

  const loadAllProductsForSelection = async () => {
    try {
      const res = await listProducts(1, 100);
      setAllProducts(res.data);
    } catch {
      // fail silently
    }
  };

  const handleOpenAdjust = () => {
    loadAllProductsForSelection();
    setError(undefined);
    setSuccess(undefined);
    reset({
      productId: "",
      quantity: 0,
      transactionType: "manual_adjustment",
      reason: "",
    });
    setAdjustModalOpen(true);
  };

  const onAdjustSubmit = async (values: AdjustmentFormValues) => {
    setError(undefined);
    setSuccess(undefined);
    try {
      await createAdjustment({
        productId: values.productId,
        quantity: values.quantity,
        transactionType: values.transactionType,
        reason: values.reason,
      });
      setAdjustModalOpen(false);
      setSuccess("Stock adjusted successfully.");
      setTimeout(() => setSuccess(undefined), 3000);
      if (activeSubTab === "stock") {
        fetchStock();
      } else {
        fetchLedger();
      }
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to apply stock adjustment");
    }
  };

  const handleOpenHistory = async (productId: string) => {
    setError(undefined);
    try {
      const summary = await getStockSummary(productId);
      setSelectedProductSummary(summary);
      setSelectedProductPage(1);
      
      const ledgerRes = await getProductLedger(productId, 1, 5);
      setSelectedProductLedger(ledgerRes.data);
      setSelectedProductTotal(ledgerRes.meta.total);
      setHistoryModalOpen(true);
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to load product details");
    }
  };

  const handleLoadMoreProductHistory = async () => {
    if (!selectedProductSummary) return;
    const nextPage = selectedProductPage + 1;
    try {
      const ledgerRes = await getProductLedger(selectedProductSummary.productId, nextPage, 5);
      setSelectedProductLedger((prev) => [...prev, ...ledgerRes.data]);
      setSelectedProductPage(nextPage);
    } catch (err) {
      // fail silently
    }
  };

  const exportStockToCSV = () => {
    const headers = ["SKU", "Product Name", "Current Stock", "Reorder Level", "UoM", "Selling Price"];
    const rows = stockItems.map((item) => [
      item.sku,
      item.name,
      item.currentStock,
      item.reorderLevel,
      item.unitOfMeasure,
      `₹${item.sellingPrice}`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.map((val) => `"${val}"`).join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `stock_inventory_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportLedgerToCSV = () => {
    const headers = ["Date", "SKU", "Product Name", "Transaction Type", "Qty Change", "Reference ID", "Reason"];
    const rows = ledgerItems.map((item) => [
      new Date(item.createdAt).toLocaleString(),
      item.productSku,
      item.productName,
      formatTransactionType(item.transactionType),
      item.quantityChange,
      item.referenceId || "N/A",
      item.reason || "",
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.map((val) => `"${val}"`).join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `stock_ledger_history_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Inventory Ledger</h1>
          <p style={{ color: "var(--muted)", margin: "4px 0 0" }}>
            Derived programmatically from immutable, audit-ready ledger logs.
          </p>
        </div>
        {isAdmin && (
          <AuthButton type="button" onClick={handleOpenAdjust} style={{ width: "auto" }}>
            <Plus size={16} /> Adjust Stock
          </AuthButton>
        )}
      </div>

      {success && (
        <div className="form-success-banner" style={{ marginBottom: 20 }}>
          <CheckCircle size={18} />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="form-error-banner" style={{ marginBottom: 20 }}>
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Sub tabs switcher */}
      <div className="sub-tabs" style={{ display: "flex", gap: "12px", borderBottom: "1px solid var(--border)", marginBottom: "20px" }}>
        <button
          className={`sub-tab ${activeSubTab === "stock" ? "active" : ""}`}
          style={{
            background: "none",
            border: "none",
            padding: "10px 16px",
            fontWeight: 600,
            cursor: "pointer",
            borderBottom: activeSubTab === "stock" ? "2px solid var(--primary)" : "2px solid transparent",
            color: activeSubTab === "stock" ? "var(--primary)" : "var(--muted)",
          }}
          onClick={() => setActiveSubTab("stock")}
        >
          Current Stock
        </button>
        <button
          className={`sub-tab ${activeSubTab === "ledger" ? "active" : ""}`}
          style={{
            background: "none",
            border: "none",
            padding: "10px 16px",
            fontWeight: 600,
            cursor: "pointer",
            borderBottom: activeSubTab === "ledger" ? "2px solid var(--primary)" : "2px solid transparent",
            color: activeSubTab === "ledger" ? "var(--primary)" : "var(--muted)",
          }}
          onClick={() => setActiveSubTab("ledger")}
        >
          Stock Ledger Log
        </button>
      </div>

      {activeSubTab === "stock" ? (
        <>
          {/* Controls row for current stock */}
          <div className="search-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "16px", flexWrap: "wrap", marginBottom: "16px" }}>
            <div className="search-wrapper" style={{ flex: 1, minWidth: "260px" }}>
              <span className="search-icon">
                <Search />
              </span>
              <input
                type="text"
                placeholder="Search by SKU or product name..."
                value={stockSearch}
                onChange={(e) => startTransition(() => setStockSearch(e.target.value))}
              />
            </div>
            
            <div style={{ display: "flex", gap: "16px", alignItems: "center", flexWrap: "wrap" }}>
              <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", cursor: "pointer", fontWeight: 600, fontSize: "0.9rem", color: "var(--text)" }}>
                <input
                  type="checkbox"
                  checked={lowStockOnly}
                  onChange={(e) => setLowStockOnly(e.target.checked)}
                />
                Low Stock Alerts Only
              </label>

              <button
                className="btn-action"
                style={{ display: "flex", gap: "6px", alignItems: "center", borderColor: "var(--border)", color: "var(--text)" }}
                onClick={exportStockToCSV}
                disabled={stockItems.length === 0}
              >
                <Download size={14} /> Export CSV
              </button>
            </div>
          </div>

          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Product Name</th>
                  <th>UoM</th>
                  <th>Selling Price</th>
                  <th>Current Stock</th>
                  <th>Reorder Level</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {stockLoading || isPending ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: "center", padding: 24 }}>
                      <span className="btn-spinner" style={{ borderColor: "var(--primary)" }} /> Loading stock levels...
                    </td>
                  </tr>
                ) : stockItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: "center", padding: 24 }}>
                      No inventory items found. Create products with opening stock or perform manual adjustments to see them here.
                    </td>
                  </tr>
                ) : (
                  stockItems.map((item) => {
                    const isLow = item.reorderLevel > 0 && item.currentStock <= item.reorderLevel;
                    return (
                      <tr key={item.productId}>
                        <td style={{ fontWeight: 700, color: "var(--text)" }}>{item.sku}</td>
                        <td style={{ fontWeight: 600, color: "var(--text)" }}>{item.name}</td>
                        <td>{item.unitOfMeasure}</td>
                        <td>₹{item.sellingPrice.toLocaleString()}</td>
                        <td style={{ fontWeight: 700, color: isLow ? "var(--danger)" : "var(--text)" }}>
                          {item.currentStock.toLocaleString()}
                        </td>
                        <td>{item.reorderLevel}</td>
                        <td>
                          {isLow ? (
                            <span className="badge-red" style={{ display: "inline-flex", gap: "4px", alignItems: "center" }}>
                              <AlertTriangle size={12} /> Low Stock
                            </span>
                          ) : (
                            <span className="badge-emerald">Healthy</span>
                          )}
                        </td>
                        <td>
                          <button
                            className="btn-action"
                            style={{ display: "flex", gap: "4px", alignItems: "center", color: "var(--primary)" }}
                            onClick={() => handleOpenHistory(item.productId)}
                          >
                            <History size={14} /> History
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="pagination-row">
            <span>Showing {stockItems.length} of {stockTotal} products</span>
            <div className="pagination-controls">
              <button
                className="pagination-btn"
                disabled={stockPage === 1}
                onClick={() => setStockPage((p) => p - 1)}
              >
                Previous
              </button>
              <button
                className="pagination-btn"
                disabled={stockPage * 10 >= stockTotal}
                onClick={() => setStockPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </>
      ) : (
        <>
          {/* Controls row for ledger history */}
          <div className="search-row" style={{ display: "flex", gap: "12px", flexWrap: "wrap", marginBottom: "16px" }}>
            <div className="search-wrapper" style={{ flex: 1, minWidth: "220px" }}>
              <span className="search-icon">
                <Search />
              </span>
              <input
                type="text"
                placeholder="Search by SKU or product name..."
                value={ledgerSearch}
                onChange={(e) => startTransition(() => setLedgerSearch(e.target.value))}
              />
            </div>

            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
              <select
                style={{ padding: "8px 12px", borderRadius: "6px", borderColor: "var(--border)", fontWeight: 600, color: "var(--text)" }}
                value={ledgerTxType}
                onChange={(e) => setLedgerTxType(e.target.value)}
              >
                <option value="">All Transactions</option>
                <option value="opening_stock">Opening Stock</option>
                <option value="purchase">Purchase (PO Receipt)</option>
                <option value="sale">Sale (Invoiced)</option>
                <option value="sale_return">Sale Return</option>
                <option value="purchase_return">Purchase Return</option>
                <option value="manual_adjustment">Manual Adjustment</option>
                <option value="stock_correction">Stock Correction</option>
                <option value="damage">Damage Write-off</option>
                <option value="expired">Expired Stock</option>
                <option value="lost">Lost / Stolen</option>
              </select>

              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ fontSize: "0.85rem", color: "var(--muted)", fontWeight: 600 }}>From:</span>
                <input
                  type="date"
                  style={{ padding: "6px 10px", borderRadius: "6px", border: "1px solid var(--border)" }}
                  value={ledgerStartDate}
                  onChange={(e) => setLedgerStartDate(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ fontSize: "0.85rem", color: "var(--muted)", fontWeight: 600 }}>To:</span>
                <input
                  type="date"
                  style={{ padding: "6px 10px", borderRadius: "6px", border: "1px solid var(--border)" }}
                  value={ledgerEndDate}
                  onChange={(e) => setLedgerEndDate(e.target.value)}
                />
              </div>

              <button
                className="btn-action"
                style={{ display: "flex", gap: "6px", alignItems: "center", borderColor: "var(--border)", color: "var(--text)" }}
                onClick={exportLedgerToCSV}
                disabled={ledgerItems.length === 0}
              >
                <Download size={14} /> Export CSV
              </button>
            </div>
          </div>

          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>SKU</th>
                  <th>Product Name</th>
                  <th>Adjustment Type</th>
                  <th>Qty Change</th>
                  <th>Reference ID</th>
                  <th>Reason / Notes</th>
                </tr>
              </thead>
              <tbody>
                {ledgerLoading || isPending ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: "center", padding: 24 }}>
                      <span className="btn-spinner" style={{ borderColor: "var(--primary)" }} /> Loading ledger history...
                    </td>
                  </tr>
                ) : ledgerItems.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: "center", padding: 24 }}>
                      No ledger transaction logs recorded.
                    </td>
                  </tr>
                ) : (
                  ledgerItems.map((item) => (
                    <tr key={item.id}>
                      <td style={{ fontSize: "0.85rem", whiteSpace: "nowrap" }}>
                        {new Date(item.createdAt).toLocaleString()}
                      </td>
                      <td style={{ fontWeight: 700, color: "var(--text)" }}>{item.productSku}</td>
                      <td style={{ fontWeight: 600, color: "var(--text)" }}>{item.productName}</td>
                      <td>
                        <span className={getTransactionBadgeClass(item.transactionType)}>
                          {formatTransactionType(item.transactionType)}
                        </span>
                      </td>
                      <td
                        style={{
                          fontWeight: 700,
                          color: item.quantityChange > 0 ? "var(--success)" : "var(--danger)",
                        }}
                      >
                        {item.quantityChange > 0 ? `+${item.quantityChange}` : item.quantityChange}
                      </td>
                      <td style={{ fontSize: "0.75rem", fontFamily: "monospace", color: "var(--muted)" }}>
                        {item.referenceId ? item.referenceId.slice(0, 8) + "..." : <span style={{ color: "var(--muted)" }}>N/A</span>}
                      </td>
                      <td style={{ maxWidth: "250px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {item.reason || <span style={{ color: "var(--muted)", fontStyle: "italic" }}>No notes provided</span>}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="pagination-row">
            <span>Showing {ledgerItems.length} of {ledgerTotal} logs</span>
            <div className="pagination-controls">
              <button
                className="pagination-btn"
                disabled={ledgerPage === 1}
                onClick={() => setLedgerPage((p) => p - 1)}
              >
                Previous
              </button>
              <button
                className="pagination-btn"
                disabled={ledgerPage * 10 >= ledgerTotal}
                onClick={() => setLedgerPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}

      {/* Adjust stock modal */}
      {adjustModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div className="modal-header">
              <h3>Create Stock Adjustment</h3>
              <button className="modal-close" onClick={() => setAdjustModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit(onAdjustSubmit)}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Select Product *</label>
                  <div className="input-wrapper">
                    <select
                      {...register("productId")}
                      style={{ width: "100%", padding: 10, background: "none", border: "none", color: "var(--text)" }}
                    >
                      <option value="">-- Choose Catalog Product --</option>
                      {allProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} (SKU: {p.sku})
                        </option>
                      ))}
                    </select>
                  </div>
                  {errors.productId && <p className="form-error-text">{String(errors.productId.message)}</p>}
                </div>

                <div className="form-group">
                  <label>Adjustment Type *</label>
                  <div className="input-wrapper">
                    <select
                      {...register("transactionType")}
                      style={{ width: "100%", padding: 10, background: "none", border: "none", color: "var(--text)" }}
                    >
                      <option value="manual_adjustment">Manual Adjustment</option>
                      <option value="stock_correction">Stock Correction</option>
                      <option value="damage">Damage Write-off</option>
                      <option value="expired">Expired Stock</option>
                      <option value="lost">Lost / Stolen</option>
                      <option value="purchase">Purchase (Stock In)</option>
                      <option value="sale">Sale (Stock Out)</option>
                      <option value="sale_return">Sales Return (Stock In)</option>
                      <option value="purchase_return">Purchase Return (Stock Out)</option>
                    </select>
                  </div>
                  {errors.transactionType && <p className="form-error-text">{String(errors.transactionType.message)}</p>}
                </div>

                <div className="form-group">
                  <label>Quantity Change *</label>
                  <p style={{ color: "var(--muted)", fontSize: "0.8rem", margin: "0 0 4px" }}>
                    Use positive numbers to add stock, and negative numbers (e.g. -5) to deduct stock.
                  </p>
                  <div className="input-wrapper">
                    <input type="number" step="any" {...register("quantity")} placeholder="e.g. 10 or -5" />
                  </div>
                  {errors.quantity && <p className="form-error-text">{String(errors.quantity.message)}</p>}
                </div>

                <div className="form-group">
                  <label>Reason / Notes *</label>
                  <div className="input-wrapper">
                    <input
                      {...register("reason")}
                      placeholder="Detailed explanation for audit audit trail..."
                    />
                  </div>
                  {errors.reason && <p className="form-error-text">{String(errors.reason.message)}</p>}
                </div>
              </div>
              <div className="modal-footer">
                <AuthButton
                  type="button"
                  variant="secondary"
                  onClick={() => setAdjustModalOpen(false)}
                  style={{ width: "auto" }}
                >
                  Cancel
                </AuthButton>
                <AuthButton type="submit" loading={isSubmitting} style={{ width: "auto" }}>
                  Save Entry
                </AuthButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History log for a single product modal */}
      {historyModalOpen && selectedProductSummary && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: "680px" }}>
            <div className="modal-header">
              <h3>Product Stock Summary</h3>
              <button className="modal-close" onClick={() => setHistoryModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body" style={{ maxHeight: "78vh", overflowY: "auto" }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
                  gap: "12px",
                  marginBottom: "20px",
                  background: "var(--bg-light)",
                  padding: "16px",
                  borderRadius: "8px",
                  border: "1.5px solid var(--border)",
                }}
              >
                <div>
                  <div style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: 700, textTransform: "uppercase" }}>SKU</div>
                  <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--text)", marginTop: "4px" }}>{selectedProductSummary.sku}</div>
                </div>
                <div>
                  <div style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: 700, textTransform: "uppercase" }}>Name</div>
                  <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--text)", marginTop: "4px" }}>{selectedProductSummary.name}</div>
                </div>
                <div>
                  <div style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: 700, textTransform: "uppercase" }}>Current Stock</div>
                  <div style={{ fontSize: "1.1rem", fontWeight: 800, color: "var(--primary)", marginTop: "2px" }}>
                    {selectedProductSummary.currentStock} {selectedProductSummary.unitOfMeasure}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: 700, textTransform: "uppercase" }}>Opening Stock</div>
                  <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--text)", marginTop: "4px" }}>{selectedProductSummary.openingStock}</div>
                </div>
                <div>
                  <div style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: 700, textTransform: "uppercase" }}>Total Added</div>
                  <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--success)", marginTop: "4px" }}>+{selectedProductSummary.totalIn}</div>
                </div>
                <div>
                  <div style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: 700, textTransform: "uppercase" }}>Total Deducted</div>
                  <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--danger)", marginTop: "4px" }}>{selectedProductSummary.totalOut}</div>
                </div>
              </div>

              <h4 style={{ margin: "0 0 10px", fontSize: "0.95rem", fontWeight: 700, color: "var(--text)" }}>Movement Ledger History</h4>
              
              <div className="table-container" style={{ margin: 0 }}>
                <table className="data-table" style={{ fontSize: "0.85rem" }}>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Transaction Type</th>
                      <th>Qty Change</th>
                      <th>Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedProductLedger.length === 0 ? (
                      <tr>
                        <td colSpan={4} style={{ textAlign: "center", padding: 12 }}>
                          No stock movements logged yet.
                        </td>
                      </tr>
                    ) : (
                      selectedProductLedger.map((log) => (
                        <tr key={log.id}>
                          <td>{new Date(log.createdAt).toLocaleDateString()}</td>
                          <td>
                            <span className={getTransactionBadgeClass(log.transactionType)} style={{ fontSize: "0.75rem", padding: "2px 6px" }}>
                              {formatTransactionType(log.transactionType)}
                            </span>
                          </td>
                          <td style={{ fontWeight: 700, color: log.quantityChange > 0 ? "var(--success)" : "var(--danger)" }}>
                            {log.quantityChange > 0 ? `+${log.quantityChange}` : log.quantityChange}
                          </td>
                          <td>{log.reason || <span style={{ color: "var(--muted)", fontStyle: "italic" }}>No details</span>}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              
              {selectedProductLedger.length < selectedProductTotal && (
                <div style={{ textAlign: "center", marginTop: "12px" }}>
                  <button
                    className="pagination-btn"
                    style={{ padding: "6px 12px", fontSize: "0.8rem" }}
                    onClick={handleLoadMoreProductHistory}
                  >
                    Load More Entries
                  </button>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <AuthButton
                type="button"
                variant="secondary"
                onClick={() => setHistoryModalOpen(false)}
                style={{ width: "auto" }}
              >
                Close View
              </AuthButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
