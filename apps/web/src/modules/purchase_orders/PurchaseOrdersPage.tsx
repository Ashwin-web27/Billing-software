import { useEffect, useState, useTransition } from "react";
import { Plus, Search, Edit2, Trash2, Eye, AlertCircle } from "lucide-react";
import {
  listPurchaseOrders,
  deletePurchaseOrder,
  getPurchaseOrder,
  type PurchaseOrder
} from "../auth/api";
import { AuthButton } from "../auth/components/AuthButton";
import { PurchaseOrderForm } from "./PurchaseOrderForm";
import { PurchaseOrderDetail } from "./PurchaseOrderDetail";

export function PurchaseOrdersPage() {
  const [view, setView] = useState<"list" | "create" | "edit" | "detail">("list");
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [selectedPo, setSelectedPo] = useState<PurchaseOrder | null>(null);
  
  // Filtering & Pagination States
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [isPending, startTransition] = useTransition();

  const fetchPurchaseOrders = async () => {
    setLoading(true);
    setError(undefined);
    try {
      const res = await listPurchaseOrders(
        page,
        10,
        statusFilter || undefined,
        search || undefined
      );
      setPurchaseOrders(res.data);
      setTotal(res.meta.total);
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to load purchase orders.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (view === "list") {
      fetchPurchaseOrders();
    }
  }, [view, page, search, statusFilter]);

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this purchase order?")) return;
    try {
      await deletePurchaseOrder(id);
      fetchPurchaseOrders();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to delete purchase order.");
    }
  };

  const handleViewDetails = async (id: string) => {
    setError(undefined);
    try {
      const poDetails = await getPurchaseOrder(id);
      setSelectedPo(poDetails);
      setView("detail");
    } catch {
      setError("Failed to load purchase order details.");
    }
  };

  const handleEdit = async (po: PurchaseOrder) => {
    setError(undefined);
    try {
      const poDetails = await getPurchaseOrder(po.id);
      setSelectedPo(poDetails);
      setView("edit");
    } catch {
      setError("Failed to load purchase order.");
    }
  };

  const getStatusClass = (status: string) => {
    switch (status.toLowerCase()) {
      case "draft":
        return "badge-draft";
      case "sent":
        return "badge-sent";
      case "partially_received":
        return "badge-partially";
      case "received":
        return "badge-received";
      case "closed_with_shortfall":
        return "badge-default";
      default:
        return "badge-default";
    }
  };

  if (view === "create") {
    return (
      <PurchaseOrderForm
        editingPo={null}
        onCancel={() => setView("list")}
        onSuccess={() => setView("list")}
      />
    );
  }

  if (view === "edit") {
    return (
      <PurchaseOrderForm
        editingPo={selectedPo}
        onCancel={() => setView("list")}
        onSuccess={() => setView("list")}
      />
    );
  }

  if (view === "detail" && selectedPo) {
    return (
      <PurchaseOrderDetail
        po={selectedPo}
        onBack={() => setView("list")}
        onEdit={() => setView("edit")}
        onRefresh={() => handleViewDetails(selectedPo.id)}
      />
    );
  }

  const totalPages = Math.ceil(total / 10) || 1;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Purchase Orders</h1>
        <AuthButton
          type="button"
          onClick={() => setView("create")}
          style={{ width: "auto" }}
        >
          <Plus size={16} /> Create PO
        </AuthButton>
      </div>

      {error && (
        <div className="dash-notice error" style={{ marginBottom: 20 }}>
          <AlertCircle />
          {error}
        </div>
      )}

      {/* Filters row */}
      <div className="search-row" style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 20 }}>
        <div className="search-wrapper" style={{ flex: 1 }}>
          <span className="search-icon">
            <Search />
          </span>
          <input
            type="text"
            placeholder="Search by PO number or vendor name..."
            value={search}
            onChange={(e) => startTransition(() => setSearch(e.target.value))}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{
            padding: "10px",
            borderRadius: 6,
            border: "1px solid #CBD5E1",
            fontSize: 14,
            width: 180,
            backgroundColor: "white",
          }}
        >
          <option value="">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="sent">Sent</option>
          <option value="partially_received">Partially Received</option>
          <option value="received">Received</option>
          <option value="closed_with_shortfall">Closed — Short Received</option>
        </select>
      </div>

      {loading ? (
        <div style={{ textAlign: "center", padding: 40, color: "#64748B" }}>
          Loading purchase orders...
        </div>
      ) : purchaseOrders.length === 0 ? (
        <div style={{ textAlign: "center", padding: 40, color: "#64748B", backgroundColor: "#F8FAFC", borderRadius: 8, border: "1px solid #E2E8F0" }}>
          No purchase orders found. Click "Create PO" to get started.
        </div>
      ) : (
        <>
          <table className="data-table">
            <thead>
              <tr>
                <th>PO Number</th>
                <th>Vendor</th>
                <th>Status</th>
                <th>Items Count</th>
                <th>Total (₹)</th>
                <th>Received</th>
                <th>Date</th>
                <th style={{ width: 120 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {purchaseOrders.map((po) => {
                const totalOrderedQty = po.items.reduce((sum, i) => sum + i.quantity, 0);
                const totalReceivedQty = po.items.reduce((sum, i) => sum + i.quantityReceived, 0);
                const receivedText = `${totalReceivedQty} / ${totalOrderedQty}`;

                return (
                  <tr key={po.id}>
                    <td style={{ fontWeight: 700, color: "#1E293B" }}>{po.poNumber}</td>
                    <td>{po.vendorName}</td>
                    <td>
                      <span className={`status-badge ${getStatusClass(po.status)}`}>
                        {po.status.replace("_", " ").toUpperCase()}
                      </span>
                    </td>
                    <td>{po.items.length} items</td>
                    <td style={{ fontWeight: 600 }}>₹{po.totalAmount.toFixed(2)}</td>
                    <td style={{ fontSize: 13, color: totalReceivedQty === totalOrderedQty ? "#059669" : "#D97706" }}>
                      {receivedText}
                    </td>
                    <td>{new Date(po.poDate).toLocaleDateString()}</td>
                    <td>
                      <div className="table-actions" style={{ display: "flex", gap: 8 }}>
                        <button
                          className="action-btn"
                          title="View PO Details"
                          onClick={() => handleViewDetails(po.id)}
                          style={{ color: "#2563EB" }}
                        >
                          <Eye size={16} />
                        </button>
                        {po.status === "draft" ? (
                          <>
                            <button
                              className="action-btn"
                              title="Edit PO"
                              onClick={() => handleEdit(po)}
                              style={{ color: "#475569" }}
                            >
                              <Edit2 size={16} />
                            </button>
                            <button
                              className="action-btn"
                              title="Delete PO"
                              onClick={() => handleDelete(po.id)}
                              style={{ color: "#EF4444" }}
                            >
                              <Trash2 size={16} />
                            </button>
                          </>
                        ) : (
                          <>
                            <span style={{ fontSize: 11, color: "#94A3B8", fontStyle: "italic", marginLeft: 4 }}>Locked</span>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 20 }}>
              <span style={{ fontSize: 13, color: "#64748B" }}>
                Showing page {page} of {totalPages} ({total} total purchase orders)
              </span>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  style={{
                    padding: "8px 12px",
                    borderRadius: 6,
                    border: "1px solid #CBD5E1",
                    backgroundColor: page <= 1 ? "#F1F5F9" : "white",
                    cursor: page <= 1 ? "not-allowed" : "pointer",
                  }}
                >
                  Previous
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  style={{
                    padding: "8px 12px",
                    borderRadius: 6,
                    border: "1px solid #CBD5E1",
                    backgroundColor: page >= totalPages ? "#F1F5F9" : "white",
                    cursor: page >= totalPages ? "not-allowed" : "pointer",
                  }}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
