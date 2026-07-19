import { useEffect, useState, useTransition } from "react";
import { Plus, Search, Edit2, Trash2, Eye, AlertCircle, Copy } from "lucide-react";
import {
  listQuotations,
  deleteQuotation,
  getQuotation,
  duplicateQuotation,
  type Quotation
} from "../auth/api";
import { AuthButton } from "../auth/components/AuthButton";
import { QuotationForm } from "./QuotationForm";
import { QuotationDetail } from "./QuotationDetail";

export function QuotationsPage() {
  const [view, setView] = useState<"list" | "create" | "edit" | "detail">("list");
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [selectedQuotation, setSelectedQuotation] = useState<Quotation | null>(null);
  
  // Filtering & Pagination States
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [isPending, startTransition] = useTransition();

  const fetchQuotations = async () => {
    setLoading(true);
    setError(undefined);
    try {
      const res = await listQuotations(
        page,
        10,
        statusFilter || undefined,
        search || undefined
      );
      setQuotations(res.data);
      setTotal(res.meta.total);
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to load quotations.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (view === "list") {
      fetchQuotations();
    }
  }, [view, page, search, statusFilter]);

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this quotation?")) return;
    try {
      await deleteQuotation(id);
      showSuccess("Quotation deleted successfully.");
      fetchQuotations();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to delete quotation.");
    }
  };

  const handleViewDetails = async (id: string) => {
    setError(undefined);
    try {
      const details = await getQuotation(id);
      setSelectedQuotation(details);
      setView("detail");
    } catch {
      setError("Failed to load quotation details.");
    }
  };

  const handleEdit = async (quote: Quotation) => {
    setError(undefined);
    try {
      const details = await getQuotation(quote.id);
      setSelectedQuotation(details);
      setView("edit");
    } catch {
      setError("Failed to load quotation.");
    }
  };

  const handleDuplicate = async (id: string) => {
    setError(undefined);
    try {
      const q = await duplicateQuotation(id);
      showSuccess(`Quotation duplicated as new Draft: ${q.quotationNumber}`);
      fetchQuotations();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to duplicate quotation.");
    }
  };

  const getStatusClass = (status: string) => {
    switch (status.toLowerCase()) {
      case "draft":
        return "badge-draft";
      case "sent":
        return "badge-sent";
      case "accepted":
      case "converted":
        return "badge-received";
      case "expired":
        return "badge-partially";
      case "rejected":
        return "badge-draft";
      default:
        return "badge-default";
    }
  };

  const showSuccess = (msg: string) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(undefined), 5000);
  };

  if (view === "create") {
    return (
      <QuotationForm
        editingQuotation={null}
        onCancel={() => setView("list")}
        onSuccess={() => {
          showSuccess("Quotation draft created successfully.");
          setView("list");
        }}
      />
    );
  }

  if (view === "edit" && selectedQuotation) {
    return (
      <QuotationForm
        editingQuotation={selectedQuotation}
        onCancel={() => setView("list")}
        onSuccess={() => {
          showSuccess("Quotation updated successfully.");
          setView("list");
        }}
      />
    );
  }

  if (view === "detail" && selectedQuotation) {
    return (
      <QuotationDetail
        quotation={selectedQuotation}
        onBack={() => setView("list")}
        onEdit={() => setView("edit")}
        onRefresh={() => handleViewDetails(selectedQuotation.id)}
        onSuccessMessage={showSuccess}
      />
    );
  }

  return (
    <div>
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Quotations</h1>
          <p style={{ fontSize: "0.85rem", color: "var(--muted)", margin: "4px 0 0 0" }}>
            Manage customer quotes, margins, GST details and invoice conversions
          </p>
        </div>
        <AuthButton
          type="button"
          onClick={() => setView("create")}
          style={{ width: "auto" }}
        >
          <Plus size={16} /> New Quotation
        </AuthButton>
      </div>

      {success && (
        <div className="dash-notice success" style={{ marginBottom: 20 }}>
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="dash-notice error" style={{ marginBottom: 20 }}>
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Filters & Search Row */}
      <div className="search-row" style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 20 }}>
        <div className="search-wrapper" style={{ flex: 1 }}>
          <span className="search-icon">
            <Search size={16} />
          </span>
          <input
            type="text"
            placeholder="Search by quote number or customer name..."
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
            border: "1.5px solid var(--border)",
            fontSize: "0.9rem",
            width: 180,
            backgroundColor: "white",
            outline: "none",
          }}
        >
          <option value="">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="sent">Sent</option>
          <option value="accepted">Accepted</option>
          <option value="rejected">Rejected</option>
          <option value="expired">Expired</option>
          <option value="converted">Converted</option>
        </select>
      </div>

      {/* List Table */}
      {loading ? (
        <div style={{ textAlign: "center", padding: 40, color: "#64748B" }}>Loading quotations...</div>
      ) : quotations.length === 0 ? (
        <div style={{ textAlign: "center", padding: 40, color: "#64748B", backgroundColor: "white", borderRadius: 8, border: "1px solid var(--border)" }}>
          No quotations found. Click "New Quotation" to get started.
        </div>
      ) : (
        <>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Number</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th>Expiry</th>
                  <th style={{ textAlign: "right" }}>Total (₹)</th>
                  <th style={{ textAlign: "center" }}>Status</th>
                  <th style={{ width: 120, textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {quotations.map((q) => (
                  <tr key={q.id}>
                    <td>
                      <span
                        onClick={() => handleViewDetails(q.id)}
                        style={{ fontWeight: 700, color: "#2563EB", cursor: "pointer" }}
                      >
                        {q.quotationNumber}
                      </span>
                    </td>
                    <td style={{ fontWeight: 500 }}>{q.customerName}</td>
                    <td>{new Date(q.quotationDate).toLocaleDateString()}</td>
                    <td>{q.expiryDate ? new Date(q.expiryDate).toLocaleDateString() : "N/A"}</td>
                    <td style={{ textAlign: "right", fontWeight: 700, color: "var(--text)" }}>
                      ₹{q.totalAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <span className={`status-badge ${getStatusClass(q.status)}`}>
                        {q.status.toUpperCase()}
                      </span>
                    </td>
                    <td>
                      <div className="table-actions" style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                        <button
                          className="btn-action"
                          onClick={() => handleViewDetails(q.id)}
                          title="View Details"
                          style={{ color: "#2563EB" }}
                        >
                          <Eye size={16} />
                        </button>
                        {q.status === "draft" && (
                          <button
                            className="btn-action"
                            onClick={() => handleEdit(q)}
                            title="Edit"
                            style={{ color: "#475569" }}
                          >
                            <Edit2 size={16} />
                          </button>
                        )}
                        <button
                          className="btn-action"
                          onClick={() => handleDuplicate(q.id)}
                          title="Duplicate"
                          style={{ color: "#10B981" }}
                        >
                          <Copy size={16} />
                        </button>
                        {q.status === "draft" && (
                          <button
                            className="btn-action delete"
                            onClick={() => handleDelete(q.id)}
                            title="Delete"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Row */}
          <div className="pagination-row">
            <span>Total: {total} items</span>
            <div className="pagination-controls">
              <button
                className="pagination-btn"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </button>
              <button
                className="pagination-btn"
                disabled={page * 10 >= total}
                onClick={() => setPage(page + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
