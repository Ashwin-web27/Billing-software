import { useEffect, useState } from "react";
import { Plus, Search, Edit2, Trash2, Eye, AlertCircle, FileText } from "lucide-react";
import {
  listInvoices,
  deleteInvoice,
  getInvoice,
  listOutstandingInvoices,
  type Invoice
} from "../auth/api";
import { AuthButton } from "../auth/components/AuthButton";
import { InvoiceForm } from "./InvoiceForm";
import { InvoiceDetail } from "./InvoiceDetail";

export function InvoicesPage() {
  const [view, setView] = useState<"list" | "create" | "edit" | "detail">("list");
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  
  // Filtering & Pagination States
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showOutstandingOnly, setShowOutstandingOnly] = useState(false);
  
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState<string>();
  const [loading, setLoading] = useState(false);

  const fetchInvoices = async () => {
    setLoading(true);
    setError(undefined);
    try {
      if (showOutstandingOnly) {
        const res = await listOutstandingInvoices(page, 10);
        setInvoices(res.data);
        setTotal(res.meta.total);
      } else {
        const res = await listInvoices(
          page,
          10,
          statusFilter || undefined,
          search || undefined
        );
        setInvoices(res.data);
        setTotal(res.meta.total);
      }
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to load invoices.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (view === "list") {
      fetchInvoices();
    }
  }, [view, page, search, statusFilter, showOutstandingOnly]);

  useEffect(() => {
    const targetId = sessionStorage.getItem("select_invoice_id");
    if (targetId) {
      sessionStorage.removeItem("select_invoice_id");
      handleViewDetails(targetId);
    }
  }, []);

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this draft invoice?")) return;
    try {
      await deleteInvoice(id);
      showSuccess("Draft invoice deleted successfully.");
      fetchInvoices();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to delete invoice.");
    }
  };

  const handleViewDetails = async (id: string) => {
    setError(undefined);
    try {
      const details = await getInvoice(id);
      setSelectedInvoice(details);
      setView("detail");
    } catch {
      setError("Failed to load invoice details.");
    }
  };

  const handleEdit = async (inv: Invoice) => {
    setError(undefined);
    try {
      const details = await getInvoice(inv.id);
      setSelectedInvoice(details);
      setView("edit");
    } catch {
      setError("Failed to load invoice.");
    }
  };

  const getStatusClass = (status: string) => {
    switch (status.toLowerCase()) {
      case "draft":
        return "badge-draft";
      case "finalized":
        return "badge-sent";
      case "paid":
        return "badge-received";
      case "partially_paid":
        return "badge-partially";
      case "overdue":
        return "badge-expired";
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
      <InvoiceForm
        onCancel={() => setView("list")}
        onSave={() => {
          showSuccess("Invoice created successfully.");
          setView("list");
        }}
      />
    );
  }

  if (view === "edit" && selectedInvoice) {
    return (
      <InvoiceForm
        invoice={selectedInvoice}
        onCancel={() => setView("list")}
        onSave={() => {
          showSuccess("Invoice updated successfully.");
          setView("list");
        }}
      />
    );
  }

  if (view === "detail" && selectedInvoice) {
    return (
      <InvoiceDetail
        invoiceId={selectedInvoice.id}
        onBack={() => setView("list")}
        onFinalized={() => {
          showSuccess("Invoice finalized successfully.");
          handleViewDetails(selectedInvoice.id);
        }}
      />
    );
  }

  return (
    <div style={{ animation: "fadeSlideUp var(--transition-base)" }}>
      {/* Header section */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Sales Invoices</h1>
          <p style={{ fontSize: "0.85rem", color: "var(--muted)", margin: "4px 0 0 0" }}>
            Create, track, and finalize sales invoices and view GST compliance.
          </p>
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <button
            onClick={() => {
              setShowOutstandingOnly(!showOutstandingOnly);
              setPage(1);
              setSearch("");
              setStatusFilter("");
            }}
            className={`auth-btn auth-btn-secondary ${showOutstandingOnly ? 'btn-active-outstanding' : ''}`}
            style={{ width: "auto", padding: "0 18px", height: 40, display: "flex", alignItems: "center", gap: 8 }}
          >
            {showOutstandingOnly ? "Show All Invoices" : "Show Outstanding"}
          </button>
          <AuthButton
            type="button"
            onClick={() => setView("create")}
            style={{ width: "auto" }}
          >
            <Plus size={16} /> New Invoice
          </AuthButton>
        </div>
      </div>

      {/* Notifications */}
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

      {/* Filters Bar */}
      {!showOutstandingOnly && (
        <div className="search-row" style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 20 }}>
          <div className="search-wrapper" style={{ flex: 1 }}>
            <span className="search-icon">
              <Search size={16} />
            </span>
            <input
              type="text"
              placeholder="Search by invoice number or customer name..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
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
            <option value="finalized">Finalized</option>
            <option value="partially_paid">Partially Paid</option>
            <option value="paid">Paid</option>
            <option value="overdue">Overdue</option>
          </select>
        </div>
      )}

      {/* Table List representation */}
      {loading ? (
        <div style={{ textAlign: "center", padding: 40, color: "#64748B" }}>Loading invoices...</div>
      ) : invoices.length === 0 ? (
        <div style={{ textAlign: "center", padding: 60, color: "#64748B", backgroundColor: "white", borderRadius: 8, border: "1px solid var(--border)" }}>
          <FileText size={48} style={{ color: "#94A3B8", marginBottom: 16 }} />
          <h3 style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--text)", marginBottom: 8 }}>No invoices found</h3>
          <p style={{ fontSize: "0.875rem", color: "var(--muted)", margin: 0 }}>Start by creating a new invoice or converting a quotation.</p>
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
                  <th>Due Date</th>
                  <th style={{ textAlign: "right" }}>Total Amount (₹)</th>
                  <th style={{ textAlign: "center" }}>Status</th>
                  <th style={{ width: 120, textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td>
                      <span
                        onClick={() => handleViewDetails(inv.id)}
                        style={{ fontWeight: 700, color: "#2563EB", cursor: "pointer" }}
                      >
                        {inv.invoiceNumber || <span style={{ color: "var(--muted)", fontStyle: "italic", fontWeight: 400 }}>Draft</span>}
                      </span>
                    </td>
                    <td style={{ fontWeight: 500 }}>{inv.customerName}</td>
                    <td>{new Date(inv.invoiceDate).toLocaleDateString()}</td>
                    <td>{new Date(inv.dueDate).toLocaleDateString()}</td>
                    <td style={{ textAlign: "right", fontWeight: 700, color: "var(--text)" }}>
                      ₹{inv.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <span className={`status-badge ${getStatusClass(inv.status)}`}>
                        {inv.status.replace('_', ' ').toUpperCase()}
                      </span>
                    </td>
                    <td>
                      <div className="table-actions" style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                        <button
                          className="btn-action"
                          onClick={() => handleViewDetails(inv.id)}
                          title="View Details"
                          style={{ color: "#2563EB" }}
                        >
                          <Eye size={16} />
                        </button>
                        {inv.status === "draft" && (
                          <>
                            <button
                              className="btn-action"
                              onClick={() => handleEdit(inv)}
                              title="Edit"
                              style={{ color: "#475569" }}
                            >
                              <Edit2 size={16} />
                            </button>
                            <button
                              className="btn-action delete"
                              onClick={() => handleDelete(inv.id)}
                              title="Delete"
                            >
                              <Trash2 size={16} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Row */}
          {total > 10 && (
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
          )}
        </>
      )}
    </div>
  );
}
