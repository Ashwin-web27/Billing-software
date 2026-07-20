import { useEffect, useState } from "react";
import { ArrowLeft, Check, Download, Mail, MessageSquare, AlertCircle } from "lucide-react";
import {
  getInvoice,
  finalizeInvoice,
  getInvoicePdf,
  listInvoicePayments,
  getCustomer,
  type Invoice
} from "../auth/api";
import { ShareModal } from "../auth/components/ShareModal";
import { PaymentModal } from "./components/PaymentModal";
import { ReturnModal } from "./components/ReturnModal";

interface InvoiceDetailProps {
  invoiceId: string;
  onBack: () => void;
  onFinalized: () => void;
}

export function InvoiceDetail({ invoiceId, onBack, onFinalized }: InvoiceDetailProps) {
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [actionLoading, setActionLoading] = useState(false);
  const [shareSuccess, setShareSuccess] = useState<string>();
  
  // Payment & Return States
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [outstanding, setOutstanding] = useState(0);
  
  // Share Modal States
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareChannel, setShareChannel] = useState<"email" | "whatsapp">("email");
  const [shareRecipient, setShareRecipient] = useState("");

  const handleOpenShare = async (channel: "email" | "whatsapp") => {
    if (!invoice) return;
    setShareChannel(channel);
    
    setActionLoading(true);
    try {
      const cust = await getCustomer(invoice.customerId);
      const contactInfo = cust.contact || "";
      const isEmail = contactInfo.includes("@");
      
      if (channel === "email") {
        setShareRecipient(isEmail ? contactInfo : "");
      } else {
        setShareRecipient(!isEmail ? contactInfo : "");
      }
      setShareModalOpen(true);
    } catch {
      setShareRecipient("");
      setShareModalOpen(true);
    } finally {
      setActionLoading(false);
    }
  };

  const loadInvoice = async () => {
    setLoading(true);
    setError(undefined);
    try {
      const res = await getInvoice(invoiceId);
      setInvoice(res);
      
      // Calculate outstanding dynamically
      if (res.status !== "draft") {
        const payList = await listInvoicePayments(invoiceId);
        const totalPaid = payList.reduce((sum, p) => sum + p.amount, 0);
        setOutstanding(Math.max(0, res.totalAmount - totalPaid));
      }
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to load invoice details.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInvoice();
  }, [invoiceId]);

  const handleFinalize = async () => {
    if (!confirm("Are you sure you want to finalize this invoice? Once finalized, line items and pricing cannot be edited.")) return;
    setActionLoading(true);
    setError(undefined);
    try {
      await finalizeInvoice(invoiceId);
      onFinalized();
      loadInvoice();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to finalize invoice.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!invoice) return;
    setActionLoading(true);
    try {
      const blob = await getInvoicePdf(invoice.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `INV-${invoice.invoiceNumber || invoice.id}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      setError("Failed to download PDF.");
    } finally {
      setActionLoading(false);
    }
  };

  // Share action removed in favor of modal


  const showShareMessage = (msg: string) => {
    setShareSuccess(msg);
    setTimeout(() => setShareSuccess(undefined), 5000);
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

  const getTimelineSteps = (status: string) => {
    const states = ["draft", "finalized", "paid"];
    const current = status.toLowerCase();
    
    // Determine active index
    let idx = 0;
    if (current === "finalized" || current === "partially_paid" || current === "overdue") idx = 1;
    if (current === "paid") idx = 2;

    return states.map((s, i) => {
      const active = i <= idx;
      const completed = i < idx;
      let label = s.toUpperCase();
      if (s === "finalized" && current === "overdue") label = "OVERDUE";
      if (s === "finalized" && current === "partially_paid") label = "PARTIALLY PAID";

      return {
        key: s,
        label,
        active,
        completed
      };
    });
  };

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: 40, color: "#64748B" }}>Loading invoice details...</div>
    );
  }

  if (!invoice) {
    return (
      <div style={{ textAlign: "center", padding: 40, color: "#64748B" }}>
        <p>Could not retrieve invoice details.</p>
        <button onClick={onBack} className="auth-btn auth-btn-secondary" style={{ width: "auto", marginTop: 16 }}>
          Go Back
        </button>
      </div>
    );
  }

  const steps = getTimelineSteps(invoice.status);
  const taxTotal = invoice.cgst + invoice.sgst + invoice.igst;
  const isOverThreshold = invoice.totalAmount > 50000;

  return (
    <div style={{ maxWidth: 1000, margin: "0 auto", animation: "fadeSlideUp var(--transition-base)" }}>
      {/* Navigation Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
        <button
          onClick={onBack}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            background: "none",
            border: "none",
            color: "var(--primary)",
            cursor: "pointer",
            fontSize: "0.9rem",
            fontWeight: 600,
            outline: "none",
          }}
        >
          <ArrowLeft size={16} /> Back to Invoices
        </button>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          {invoice.status === "draft" ? (
            <button
              onClick={handleFinalize}
              disabled={actionLoading}
              className="auth-btn auth-btn-primary"
              style={{ width: "auto", height: 38, padding: "0 18px", fontSize: "0.85rem" }}
            >
              Finalize Invoice
            </button>
          ) : (
            <>
              {invoice.status !== "paid" && (
                <button
                  onClick={() => setPaymentModalOpen(true)}
                  disabled={actionLoading}
                  className="auth-btn auth-btn-primary"
                  style={{ width: "auto", height: 38, padding: "0 18px", fontSize: "0.85rem" }}
                >
                  Record Payment
                </button>
              )}
              <button
                onClick={() => setReturnModalOpen(true)}
                disabled={actionLoading}
                className="auth-btn auth-btn-secondary"
                style={{ width: "auto", height: 38, padding: "0 18px", fontSize: "0.85rem", color: "#E11D48" }}
              >
                Return Items
              </button>
              <button
                onClick={handleDownloadPdf}
                disabled={actionLoading}
                className="auth-btn auth-btn-secondary"
                style={{ width: "auto", height: 38, padding: "0 18px", fontSize: "0.85rem" }}
              >
                <Download size={14} style={{ marginRight: 6, display: "inline" }} /> PDF
              </button>
              <button
                onClick={() => handleOpenShare("email")}
                disabled={actionLoading}
                className="auth-btn auth-btn-secondary"
                style={{ width: "auto", height: 38, padding: "0 18px", fontSize: "0.85rem" }}
              >
                <Mail size={14} style={{ marginRight: 6, display: "inline" }} /> Email
              </button>
              <button
                onClick={() => handleOpenShare("whatsapp")}
                disabled={actionLoading}
                className="auth-btn auth-btn-secondary"
                style={{ width: "auto", height: 38, padding: "0 18px", fontSize: "0.85rem" }}
              >
                <MessageSquare size={14} style={{ marginRight: 6, display: "inline" }} /> WhatsApp
              </button>
            </>
          )}
        </div>
      </div>

      {/* Notices */}
      {shareSuccess && (
        <div className="dash-notice success" style={{ marginBottom: 20 }}>
          <span>{shareSuccess}</span>
        </div>
      )}

      {error && (
        <div className="dash-notice error" style={{ marginBottom: 20 }}>
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Main Details Panel */}
      <div style={{ display: "grid", gridTemplateColumns: "1.7fr 1fr", gap: 24, marginBottom: 24, alignItems: "start" }}>
        
        {/* Left Info Column */}
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          
          {/* Card Info Box */}
          <div className="dash-section" style={{ padding: 28 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <div>
                <span style={{ fontSize: "0.75rem", textTransform: "uppercase", fontWeight: 700, color: "var(--muted)", letterSpacing: "0.05em" }}>Sales Invoice</span>
                <h2 style={{ fontSize: "1.35rem", fontWeight: 800, color: "var(--text)", marginTop: 4 }}>
                  {invoice.invoiceNumber || "Draft (Unassigned)"}
                </h2>
              </div>
              <span className={`status-badge ${getStatusClass(invoice.status)}`} style={{ fontSize: "0.8rem", padding: "6px 12px" }}>
                {invoice.status.toUpperCase()}
              </span>
            </div>

            {/* Grid fields */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px 24px" }}>
              <div>
                <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginBottom: 4 }}>Customer</div>
                <div style={{ fontWeight: 600, color: "var(--text)" }}>{invoice.customerName}</div>
              </div>
              <div>
                <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginBottom: 4 }}>Place of Supply</div>
                <div style={{ fontWeight: 600, color: "var(--text)" }}>{invoice.placeOfSupply}</div>
              </div>
              <div>
                <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginBottom: 4 }}>Invoice Date</div>
                <div style={{ fontWeight: 600, color: "var(--text)" }}>{new Date(invoice.invoiceDate).toLocaleDateString()}</div>
              </div>
              <div>
                <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginBottom: 4 }}>Due Date</div>
                <div style={{ fontWeight: 600, color: "var(--text)" }}>{new Date(invoice.dueDate).toLocaleDateString()}</div>
              </div>
            </div>
          </div>

          {/* Line items details table */}
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th style={{ textAlign: "center", width: 60 }}>Qty</th>
                  <th style={{ textAlign: "right", width: 110 }}>Price (₹)</th>
                  <th style={{ textAlign: "right", width: 100 }}>Disc (₹)</th>
                  <th style={{ textAlign: "center", width: 70 }}>GST %</th>
                  <th style={{ textAlign: "right", width: 120 }}>Total (₹)</th>
                </tr>
              </thead>
              <tbody>
                {invoice.items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div style={{ fontWeight: 600, color: "var(--text)" }}>{item.productName}</div>
                      <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 2 }}>
                        SKU: {item.productSku} | UOM: {item.productUom} | HSN: {item.hsnSacCode}
                      </div>
                    </td>
                    <td style={{ textAlign: "center", fontWeight: 600 }}>{item.quantity}</td>
                    <td style={{ textAlign: "right" }}>₹{item.unitPrice.toFixed(2)}</td>
                    <td style={{ textAlign: "right", color: "#10B981" }}>₹{item.discount.toFixed(2)}</td>
                    <td style={{ textAlign: "center", fontWeight: 500 }}>{item.gstRate}%</td>
                    <td style={{ textAlign: "right", fontWeight: 700, color: "var(--text)" }}>
                      ₹{item.total.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Notes display */}
          <div className="dash-section" style={{ padding: 24 }}>
            <h4 style={{ fontSize: "0.9rem", fontWeight: 700, color: "var(--text)", marginBottom: 8 }}>Invoice Notes</h4>
            <p style={{ fontSize: "0.875rem", color: "var(--text-secondary)", lineHeight: 1.5, margin: 0 }}>
              {invoice.notes || "No custom terms or conditions declared."}
            </p>
          </div>
        </div>

        {/* Right Info Column (Summary and Timeline) */}
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          
          {/* Summary Box */}
          <div className="dash-section" style={{ padding: 24 }}>
            <h3 style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--text)", borderBottom: "1.5px solid var(--border)", paddingBottom: 8, marginBottom: 12 }}>
              Totals Summary
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: "0.875rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                <span>Subtotal (Net):</span>
                <span style={{ fontWeight: 600 }}>₹{invoice.subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                <span>CGST:</span>
                <span>₹{invoice.cgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                <span>SGST:</span>
                <span>₹{invoice.sgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                <span>IGST:</span>
                <span>₹{invoice.igst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                <span>Total Tax Amount:</span>
                <span style={{ fontWeight: 600 }}>₹{taxTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, fontSize: "1.1rem", color: "var(--text)", borderTop: "1.5px solid var(--border)", paddingTop: 12, marginTop: 6 }}>
                <span>Grand Total:</span>
                <span style={{ color: "var(--primary)" }}>₹{invoice.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
            </div>
          </div>

          {/* Timeline Card */}
          <div className="dash-section" style={{ padding: 24 }}>
            <h3 style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--text)", marginBottom: 16 }}>Invoice Progress</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {steps.map((step, idx) => {
                return (
                  <div key={step.key} style={{ display: "flex", gap: 12, alignItems: "center" }}>
                    <div
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: "50%",
                        backgroundColor: step.active
                          ? step.completed
                            ? "var(--success)"
                            : "var(--primary)"
                          : "#F1F5F9",
                        color: step.active ? "white" : "var(--muted)",
                        border: step.active ? "none" : "1.5px solid var(--border)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "0.75rem",
                        fontWeight: 700,
                      }}
                    >
                      {step.completed ? <Check size={14} /> : idx + 1}
                    </div>
                    <div>
                      <div style={{ fontSize: "0.85rem", fontWeight: 700, color: step.active ? "var(--primary)" : "var(--text)" }}>
                        {step.label}
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 1 }}>
                        {step.active ? "Active Status Step" : "Pending State"}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Ledger Posting Status Info */}
          {invoice.status !== "draft" && (
            <div style={{ backgroundColor: "#F8FAFC", border: "1px solid var(--border)", padding: 18, borderRadius: "var(--radius-lg)" }}>
              <h4 style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--text)", margin: "0 0 8px 0" }}>Integration Triggers</h4>
              <ul style={{ paddingLeft: 16, margin: 0, fontSize: "0.75rem", color: "var(--text-secondary)", display: "flex", flexDirection: "column", gap: 4 }}>
                <li>Stock ledger units decremented automatically</li>
                <li>Customer credit ledger (Khata) debited</li>
                {isOverThreshold && <li style={{ fontWeight: 600, color: "#4F46E5" }}>E-Way Bill adaptor triggered (&gt; ₹50,000)</li>}
              </ul>
            </div>
          )}
        </div>
      </div>
      <ShareModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        channel={shareChannel}
        defaultRecipient={shareRecipient}
        documentType="invoice"
        documentId={invoice.id}
        onSuccess={loadInvoice}
      />

      <PaymentModal
        isOpen={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        invoice={invoice}
        outstanding={outstanding}
        onSuccess={loadInvoice}
      />

      <ReturnModal
        isOpen={returnModalOpen}
        onClose={() => setReturnModalOpen(false)}
        invoice={invoice}
        onSuccess={loadInvoice}
      />
    </div>
  );
}
