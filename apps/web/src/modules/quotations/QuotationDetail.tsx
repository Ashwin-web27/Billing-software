import { useState } from "react";
import { ArrowLeft, Printer, Send, Copy, Check, X, FileText, RefreshCw, AlertCircle } from "lucide-react";
import {
  type Quotation,
  type Invoice,
  acceptQuotation,
  rejectQuotation,
  duplicateQuotation,
  convertQuotationToInvoice,
  getQuotationPdf,
  getCustomer,
} from "../auth/api";
import { ShareModal } from "../auth/components/ShareModal";

interface QuotationDetailProps {
  quotation: Quotation;
  onBack: () => void;
  onEdit: () => void;
  onRefresh: () => void;
  onSuccessMessage: (msg: string) => void;
}

export function QuotationDetail({
  quotation,
  onBack,
  onEdit,
  onRefresh,
  onSuccessMessage,
}: QuotationDetailProps) {
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string>();
  const [invoicePreview, setInvoicePreview] = useState<Invoice | null>(null);

  // Share Modal States
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareChannel, setShareChannel] = useState<"email" | "whatsapp">("email");
  const [shareRecipient, setShareRecipient] = useState("");

  const handleOpenShare = async (channel: "email" | "whatsapp") => {
    if (!quotation) return;
    setShareChannel(channel);
    
    setProcessing(true);
    try {
      const cust = await getCustomer(quotation.customerId);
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
      setProcessing(false);
    }
  };

  // handleSend replaced by handleOpenShare

  const handleAccept = async () => {
    setError(undefined);
    setProcessing(true);
    try {
      await acceptQuotation(quotation.id);
      onSuccessMessage("Quotation marked as ACCEPTED.");
      onRefresh();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to accept quotation.");
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async () => {
    setError(undefined);
    setProcessing(true);
    try {
      await rejectQuotation(quotation.id);
      onSuccessMessage("Quotation marked as REJECTED.");
      onRefresh();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to reject quotation.");
    } finally {
      setProcessing(false);
    }
  };

  const handleDuplicate = async () => {
    setError(undefined);
    setProcessing(true);
    try {
      const duplicated = await duplicateQuotation(quotation.id);
      onSuccessMessage(`Duplicated quotation as new Draft: ${duplicated.quotationNumber}`);
      onBack();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to duplicate quotation.");
    } finally {
      setProcessing(false);
    }
  };

  const handleConvertToInvoice = async () => {
    setError(undefined);
    setProcessing(true);
    try {
      const res = await convertQuotationToInvoice(quotation.id);
      setInvoicePreview(res);
      onSuccessMessage("Quotation converted successfully to a Draft Sales Invoice.");
      onRefresh();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to convert quotation.");
    } finally {
      setProcessing(false);
    }
  };

  const handleDownloadPdf = async () => {
    setError(undefined);
    try {
      const blob = await getQuotationPdf(quotation.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${quotation.quotationNumber}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      setError("Failed to download PDF.");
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

  // Timeline steps
  const steps = ["draft", "sent", "accepted", "converted"];
  const currentStepIdx = steps.indexOf(quotation.status);

  return (
    <div style={{ maxWidth: 1000, margin: "0 auto", animation: "fadeSlideUp var(--transition-base)" }}>
      {/* Navigation & Action Header */}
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
          <ArrowLeft size={16} /> Back to Quotations
        </button>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          {/* Draft Actions */}
          {quotation.status === "draft" && (
            <>
              <button
                onClick={() => handleOpenShare("email")}
                disabled={processing}
                className="auth-btn auth-btn-primary"
                style={{ width: "auto", height: 38, padding: "0 18px", fontSize: "0.85rem" }}
              >
                <Send size={14} /> Share & Send
              </button>
              <button
                onClick={onEdit}
                className="auth-btn auth-btn-secondary"
                style={{ width: "auto", height: 38, padding: "0 18px", fontSize: "0.85rem" }}
              >
                Edit Draft
              </button>
            </>
          )}

          {/* Sent Actions */}
          {quotation.status === "sent" && (
            <>
              <button
                onClick={handleAccept}
                disabled={processing}
                className="auth-btn auth-btn-primary"
                style={{ width: "auto", height: 38, padding: "0 18px", fontSize: "0.85rem", background: "linear-gradient(135deg, #10B981 0%, #059669 100%)", boxShadow: "0 2px 8px rgba(16,185,129,0.3)" }}
              >
                <Check size={14} /> Accept Quote
              </button>
              <button
                onClick={handleReject}
                disabled={processing}
                className="auth-btn auth-btn-secondary"
                style={{ width: "auto", height: 38, padding: "0 18px", fontSize: "0.85rem", color: "var(--danger)", borderColor: "#FCA5A5" }}
              >
                <X size={14} /> Reject
              </button>
            </>
          )}

          {/* Accepted Actions */}
          {quotation.status === "accepted" && (
            <button
              onClick={handleConvertToInvoice}
              disabled={processing}
              className="auth-btn auth-btn-primary"
              style={{ width: "auto", height: 38, padding: "0 18px", fontSize: "0.85rem" }}
            >
              <RefreshCw size={14} /> Convert to Invoice
            </button>
          )}

          {/* Sharing submenu */}
          {quotation.status !== "draft" && (
            <div style={{ display: "flex", gap: 8 }}>
              <button
                onClick={handleDownloadPdf}
                className="auth-btn auth-btn-secondary"
                style={{ width: "auto", height: 38, padding: "0 16px", fontSize: "0.85rem" }}
              >
                <Printer size={14} /> PDF
              </button>
              <button
                onClick={() => handleOpenShare("email")}
                disabled={processing}
                className="auth-btn auth-btn-secondary"
                style={{ width: "auto", height: 38, padding: "0 12px", fontSize: "0.8rem", color: "var(--text-secondary)" }}
              >
                Email
              </button>
              <button
                onClick={() => handleOpenShare("whatsapp")}
                disabled={processing}
                className="auth-btn auth-btn-secondary"
                style={{ width: "auto", height: 38, padding: "0 12px", fontSize: "0.8rem", color: "var(--text-secondary)" }}
              >
                WhatsApp
              </button>
            </div>
          )}

          {/* Duplicate Action */}
          <button
            onClick={handleDuplicate}
            disabled={processing}
            className="auth-btn auth-btn-secondary"
            style={{ width: "auto", height: 38, padding: "0 16px", fontSize: "0.85rem" }}
          >
            <Copy size={14} /> Duplicate
          </button>
        </div>
      </div>

      {error && (
        <div className="dash-notice error" style={{ marginBottom: 20 }}>
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Details layout Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1.8fr 1.2fr", gap: 24, marginBottom: 24 }}>
        
        {/* Left column: Content Card */}
        <div className="dash-section" style={{ padding: 28, animation: "none", marginBottom: 0 }}>
          
          {/* Header ID block */}
          <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1.5px solid var(--border)", paddingBottom: 16, marginBottom: 20 }}>
            <div>
              <div style={{ fontSize: "0.8rem", color: "var(--muted)", textTransform: "uppercase", fontWeight: 700, letterSpacing: 0.5 }}>
                Quotation Number
              </div>
              <div style={{ fontSize: "1.4rem", fontWeight: 800, color: "var(--text)", marginTop: 4 }}>
                {quotation.quotationNumber}
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: "0.8rem", color: "var(--muted)", textTransform: "uppercase", fontWeight: 700, letterSpacing: 0.5, marginBottom: 6 }}>
                Status
              </div>
              <span className={`status-badge ${getStatusClass(quotation.status)}`}>
                {quotation.status.toUpperCase()}
              </span>
            </div>
          </div>

          {/* Client summary */}
          <div style={{ marginBottom: 24 }}>
            <h3 style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--text)", marginBottom: 12 }}>Customer Details</h3>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, backgroundColor: "#F8FAFC", padding: 16, borderRadius: "var(--radius-md)", border: "1px solid var(--border)" }}>
              <div style={{ fontSize: "0.875rem", color: "var(--text-secondary)" }}>
                <span style={{ fontWeight: 600, color: "var(--text)" }}>Name:</span> {quotation.customerName}
              </div>
              <div style={{ fontSize: "0.875rem", color: "var(--text-secondary)" }}>
                <span style={{ fontWeight: 600, color: "var(--text)" }}>Place of Supply:</span> {quotation.placeOfSupply}
              </div>
              <div style={{ fontSize: "0.875rem", color: "var(--text-secondary)", gridColumn: "span 2" }}>
                <span style={{ fontWeight: 600, color: "var(--text)" }}>Expiry Date:</span> {quotation.expiryDate ? new Date(quotation.expiryDate).toLocaleDateString("en-IN", { dateStyle: "long" }) : "No expiry date"}
              </div>
            </div>
          </div>

          {/* Products table */}
          <div>
            <h3 style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--text)", marginBottom: 12 }}>Line Items</h3>
            <div className="table-container" style={{ border: "1px solid var(--border)", boxShadow: "none" }}>
              <table className="data-table">
                <thead>
                  <tr style={{ background: "#F8FAFC" }}>
                    <th style={{ padding: "10px 14px" }}>Product</th>
                    <th style={{ padding: "10px 14px", textAlign: "center" }}>Qty</th>
                    <th style={{ padding: "10px 14px", textAlign: "right" }}>Price</th>
                    <th style={{ padding: "10px 14px", textAlign: "right" }}>Disc</th>
                    <th style={{ padding: "10px 14px", textAlign: "center" }}>GST</th>
                    <th style={{ padding: "10px 14px", textAlign: "right" }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {quotation.items.map((item, idx) => (
                    <tr key={idx}>
                      <td style={{ padding: "12px 14px" }}>
                        <div style={{ fontWeight: 600, color: "var(--text)" }}>{item.productName}</div>
                        <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 2 }}>
                          SKU: {item.productSku} | HSN: {item.hsnSacCode}
                        </div>
                      </td>
                      <td style={{ padding: "12px 14px", textAlign: "center", color: "var(--text-secondary)" }}>
                        {item.quantity} {item.productUom}
                      </td>
                      <td style={{ padding: "12px 14px", textAlign: "right", color: "var(--text-secondary)" }}>
                        ₹{item.unitPrice.toFixed(2)}
                      </td>
                      <td style={{ padding: "12px 14px", textAlign: "right", color: "var(--text-secondary)" }}>
                        ₹{item.discount.toFixed(2)}
                      </td>
                      <td style={{ padding: "12px 14px", textAlign: "center", color: "var(--text-secondary)" }}>
                        {item.gstRate}%
                      </td>
                      <td style={{ padding: "12px 14px", textAlign: "right", fontWeight: 700, color: "var(--text)" }}>
                        ₹{item.total.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Notes */}
          {quotation.notes && (
            <div style={{ marginTop: 24 }}>
              <h3 style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--text)", marginBottom: 8 }}>Notes & Terms</h3>
              <p style={{ fontSize: "0.875rem", color: "var(--text-secondary)", backgroundColor: "#F8FAFC", padding: 14, borderRadius: "var(--radius-md)", border: "1px solid var(--border)", margin: 0, whiteSpace: "pre-wrap" }}>
                {quotation.notes}
              </p>
            </div>
          )}
        </div>

        {/* Right column: Totals summary and timeline */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          
          {/* Summary Box */}
          <div className="dash-section" style={{ padding: 24, animation: "none", marginBottom: 0 }}>
            <h3 style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--text)", borderBottom: "1.5px solid var(--border)", paddingBottom: 8, marginBottom: 12 }}>
              Totals Summary
            </h3>
            
            <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: "0.875rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                <span>Subtotal (Net):</span>
                <span style={{ fontWeight: 600 }}>₹{quotation.subtotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
              
              {quotation.cgst > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                  <span>CGST:</span>
                  <span style={{ fontWeight: 600 }}>₹{quotation.cgst.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                </div>
              )}
              {quotation.sgst > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                  <span>SGST:</span>
                  <span style={{ fontWeight: 600 }}>₹{quotation.sgst.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                </div>
              )}
              {quotation.igst > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                  <span>IGST:</span>
                  <span style={{ fontWeight: 600 }}>₹{quotation.igst.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                <span>Total Tax Amount:</span>
                <span style={{ fontWeight: 600 }}>₹{(quotation.cgst + quotation.sgst + quotation.igst).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, fontSize: "1.1rem", color: "var(--text)", borderTop: "1.5px solid var(--border)", paddingTop: 12, marginTop: 6 }}>
                <span>Total Amount:</span>
                <span style={{ color: "var(--primary)" }}>₹{quotation.totalAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
            </div>
          </div>

          {/* Timeline Card */}
          <div className="dash-section" style={{ padding: 24, animation: "none", marginBottom: 0 }}>
            <h3 style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--text)", marginBottom: 16 }}>Quotation Progress</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {steps.map((step, idx) => {
                const isCompleted = idx <= currentStepIdx;
                const isActive = idx === currentStepIdx;
                return (
                  <div key={step} style={{ display: "flex", gap: 12, alignItems: "center" }}>
                    <div
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: "50%",
                        backgroundColor: isActive
                          ? "var(--primary)"
                          : isCompleted
                            ? "var(--success)"
                            : "#F1F5F9",
                        color: isCompleted || isActive ? "white" : "var(--muted)",
                        border: isCompleted || isActive ? "none" : "1.5px solid var(--border)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "0.75rem",
                        fontWeight: 700,
                        boxShadow: isActive ? "0 2px 6px rgba(37,99,235,0.3)" : "none",
                      }}
                    >
                      {isCompleted && !isActive ? <Check size={14} /> : idx + 1}
                    </div>
                    <div>
                      <div style={{ fontSize: "0.85rem", fontWeight: 700, color: isActive ? "var(--primary)" : "var(--text)", textTransform: "capitalize" }}>
                        {step}
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 1 }}>
                        {isActive ? `Currently ${step}` : isCompleted ? "Completed" : "Pending"}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Converted invoice redirection card */}
      {invoicePreview && (
        <div className="dash-section" style={{ backgroundColor: "#F0FDF4", border: "1.5px solid #BBF7D0", padding: 24, marginTop: 24 }}>
          <h4 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#166534", display: "flex", alignItems: "center", gap: 8, margin: "0 0 12px 0" }}>
            <Check size={20} style={{ color: "#15803D" }} /> Invoice Created Successfully!
          </h4>
          <p style={{ fontSize: "0.875rem", color: "#1E3A1E", margin: "0 0 16px 0" }}>
            This quotation has been successfully converted into a draft sales invoice. You can click the button below to view or finalize it in the Invoices tab.
          </p>
          <button
            onClick={() => {
              window.dispatchEvent(new CustomEvent("switch-tab", { detail: { tab: "invoices", invoiceId: invoicePreview.id } }));
            }}
            className="auth-btn auth-btn-primary"
            style={{ width: "auto", height: 40, padding: "0 20px" }}
          >
            Go to Converted Invoice
          </button>
        </div>
      )}
      <ShareModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        channel={shareChannel}
        defaultRecipient={shareRecipient}
        documentType="quotation"
        documentId={quotation.id}
        onSuccess={onRefresh}
      />
    </div>
  );
}
