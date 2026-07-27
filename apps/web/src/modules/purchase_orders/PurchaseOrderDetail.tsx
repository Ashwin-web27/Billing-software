import { useState } from "react";
import { ArrowLeft, Printer, Send, PackageOpen, Edit, CircleX, CreditCard } from "lucide-react";
import { type PurchaseOrder, sendPurchaseOrder, getPoPdf } from "../auth/api";
import { ReceiveGoodsModal } from "./ReceiveGoodsModal";
import { CloseShortfallModal } from "./CloseShortfallModal";
import { RecordVendorPaymentModal } from "./RecordVendorPaymentModal";
import { useAuthStore } from "../auth/store";

interface PurchaseOrderDetailProps {
  po: PurchaseOrder;
  onBack: () => void;
  onEdit: () => void;
  onRefresh: () => void;
}

export function PurchaseOrderDetail({ po, onBack, onEdit, onRefresh }: PurchaseOrderDetailProps) {
  const [receiveModalOpen, setReceiveModalOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [processing, setProcessing] = useState(false);
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const isAdmin = useAuthStore((state) => state.session?.activeCompany?.role === "admin");


  const handleSend = async () => {
    setError(undefined);
    setProcessing(true);
    try {
      await sendPurchaseOrder(po.id);
      onRefresh();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to mark PO as sent.");
    } finally {
      setProcessing(false);
    }
  };

  const handleDownloadPdf = async () => {
    setError(undefined);
    try {
      const blob = await getPoPdf(po.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${po.poNumber}.pdf`;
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

  // Timeline helpers
  const steps = ["draft", "sent", "partially_received", "received"];
  const currentStepIdx = steps.indexOf(po.status);

  return (
    <div style={{ padding: 16, maxWidth: 1000, margin: "0 auto" }}>
      {/* Navigation Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <button
          onClick={onBack}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            background: "none",
            border: "none",
            color: "#2563EB",
            cursor: "pointer",
            fontSize: 14,
            fontWeight: 600,
          }}
        >
          <ArrowLeft size={16} /> Back to list
        </button>

        <div style={{ display: "flex", gap: 10 }}>
          {po.status === "draft" && (
            <button
              onClick={handleSend}
              disabled={processing}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "8px 16px",
                backgroundColor: "#2563EB",
                color: "white",
                border: "none",
                borderRadius: 6,
                cursor: "pointer",
                fontWeight: 600,
                fontSize: 13,
              }}
            >
              <Send size={15} /> {processing ? "Sending..." : "Mark as Sent"}
            </button>
          )}

          {(po.status === "sent" || po.status === "partially_received") && (
            <button
              onClick={() => setReceiveModalOpen(true)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "8px 16px",
                backgroundColor: "#059669",
                color: "white",
                border: "none",
                borderRadius: 6,
                cursor: "pointer",
                fontWeight: 600,
                fontSize: 13,
              }}
            >
              <PackageOpen size={15} /> Receive Goods
            </button>
          )}

          {po.status === "draft" && (
            <button
              onClick={onEdit}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "8px 16px",
                backgroundColor: "white",
                color: "#1E293B",
                border: "1px solid #CBD5E1",
                borderRadius: 6,
                cursor: "pointer",
                fontWeight: 600,
                fontSize: 13,
              }}
            >
              <Edit size={15} /> Edit PO
            </button>
          )}

          {po.status === "partially_received" && isAdmin && (
            <button onClick={() => setCloseModalOpen(true)} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", backgroundColor: "#B45309", color: "white", border: "none", borderRadius: 6, cursor: "pointer", fontWeight: 600, fontSize: 13 }}>
              <CircleX size={15} /> Close with Shortfall
            </button>
          )}

          <button
            onClick={handleDownloadPdf}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "8px 16px",
              backgroundColor: "white",
              color: "#1E293B",
              border: "1px solid #CBD5E1",
              borderRadius: 6,
              cursor: "pointer",
              fontWeight: 600,
              fontSize: 13,
            }}
          >
            <Printer size={15} /> Download PDF
          </button>
        </div>
      </div>

      {error && (
        <div className="dash-notice error" style={{ marginBottom: 20 }}>
          {error}
        </div>
      )}

      {/* Grid Layout */}
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 20, marginBottom: 24 }}>
        {/* Core details */}
        <div>
          {/* Header Panel */}
          <div
            style={{
              padding: 20,
              backgroundColor: "#F8FAFC",
              borderRadius: 8,
              border: "1px solid #E2E8F0",
              marginBottom: 20,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
              <div>
                <h2 style={{ fontSize: 20, fontWeight: 800, color: "#0F172A", margin: 0 }}>
                  {po.poNumber}
                </h2>
                <p style={{ color: "#64748B", fontSize: 13, marginTop: 4 }}>
                  Created on: {new Date(po.poDate).toLocaleDateString()}
                </p>
              </div>
              <span className={`status-badge ${getStatusClass(po.status)}`}>
                {po.status.replace("_", " ").toUpperCase()}
              </span>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, fontSize: 13, color: "#475569", marginTop: 16 }}>
              <div>
                <strong style={{ color: "#1E293B" }}>Vendor Details:</strong>
                <div style={{ marginTop: 4 }}>{po.vendorName}</div>
                {po.notes && <div style={{ marginTop: 8 }}><i>Notes: {po.notes}</i></div>}
                {po.closureReason && <div style={{ marginTop: 8, color: "#92400E" }}><strong>Closure reason:</strong> {po.closureReason}</div>}
              </div>
              <div>
                <strong style={{ color: "#1E293B" }}>Payment Status:</strong>
                <div style={{ marginTop: 4 }}>Total: ₹{po.totalAmount.toFixed(2)}</div>
                <div>Outstanding: ₹{po.remainingAmount.toFixed(2)}</div>
              </div>
            </div>
          </div>

          {/* Timeline Tracker */}
          <div
            style={{
              padding: 20,
              backgroundColor: "white",
              borderRadius: 8,
              border: "1px solid #E2E8F0",
              marginBottom: 20,
            }}
          >
            <h3 style={{ fontSize: 14, fontWeight: 700, color: "#1E293B", marginBottom: 16 }}>
              Workflow Timeline
            </h3>
            <div style={{ display: "flex", justifyContent: "space-between", position: "relative" }}>
              {/* Timeline Connector Line */}
              <div
                style={{
                  position: "absolute",
                  top: 14,
                  left: "10%",
                  right: "10%",
                  height: 3,
                  backgroundColor: "#E2E8F0",
                  zIndex: 1,
                }}
              />
              <div
                style={{
                  position: "absolute",
                  top: 14,
                  left: "10%",
                  width: `${(currentStepIdx / (steps.length - 1)) * 80}%`,
                  height: 3,
                  backgroundColor: "#2563EB",
                  zIndex: 1,
                  transition: "width 0.3s ease",
                }}
              />

              {steps.map((step, idx) => {
                const isActive = idx <= currentStepIdx;
                const isCurrent = idx === currentStepIdx;

                return (
                  <div
                    key={step}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      zIndex: 2,
                      width: "20%",
                    }}
                  >
                    <div
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 15,
                        backgroundColor: isCurrent ? "#2563EB" : isActive ? "#3B82F6" : "#E2E8F0",
                        color: isActive ? "white" : "#64748B",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontWeight: "bold",
                        fontSize: 12,
                        border: isCurrent ? "4px solid #DBEAFE" : "none",
                        boxSizing: "content-box",
                      }}
                    >
                      {idx + 1}
                    </div>
                    <span
                      style={{
                        marginTop: 8,
                        fontSize: 11,
                        fontWeight: isCurrent ? 700 : 500,
                        color: isCurrent ? "#2563EB" : "#64748B",
                        textTransform: "capitalize",
                        textAlign: "center",
                      }}
                    >
                      {step.replace("_", " ")}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sidebar Info Panels */}
        <div>
          {/* Payable summary card */}
          <div
            style={{
              padding: 20,
              backgroundColor: "#EFF6FF",
              borderRadius: 8,
              border: "1.5px solid #BFDBFE",
              marginBottom: 20,
            }}
          >
            <h3 style={{ fontSize: 15, fontWeight: 700, color: "#1E3A8A", marginBottom: 12 }}>
              Payable Summary
            </h3>
            <div style={{ fontSize: 13, color: "#1E40AF" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <span>Outstanding:</span>
                <span style={{ fontWeight: 700 }}>₹{po.outstandingAmount.toFixed(2)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <span>Paid Amount:</span>
                <span style={{ fontWeight: 700 }}>₹{po.paidAmount.toFixed(2)}</span>
              </div>
              <hr style={{ border: "none", borderTop: "1px solid #BFDBFE", margin: "8px 0" }} />
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15, fontWeight: 800 }}>
                <span>Remaining:</span>
                <span>₹{po.remainingAmount.toFixed(2)}</span>
              </div>
              {po.remainingAmount > 0 && po.status !== "draft" && (
                <button
                  onClick={() => setPaymentModalOpen(true)}
                  style={{
                    width: "100%",
                    marginTop: 12,
                    padding: "8px 14px",
                    borderRadius: 6,
                    border: "none",
                    backgroundColor: "#1E40AF",
                    color: "white",
                    fontWeight: 600,
                    fontSize: "0.85rem",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6
                  }}
                >
                  <CreditCard size={15} /> Record Payment
                </button>
              )}
            </div>
          </div>
        </div>
      </div>


      {/* Items Table */}
      <div
        style={{
          padding: 20,
          backgroundColor: "white",
          borderRadius: 8,
          border: "1px solid #E2E8F0",
          marginBottom: 24,
        }}
      >
        <h3 style={{ fontSize: 16, fontWeight: 700, color: "#1E293B", marginBottom: 16 }}>
          Ordered Items
        </h3>
        <table className="data-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>HSN/SAC</th>
              <th>Ordered</th>
              <th>Received</th>
              <th>Unit Price (₹)</th>
              <th>GST %</th>
              <th>Line Total (₹)</th>
            </tr>
          </thead>
          <tbody>
            {po.items.map((item) => {
              const itemSub = item.quantity * item.unitPrice;
              const itemGst = itemSub * (item.gstRate / 100);
              const itemTotal = itemSub + itemGst;

              return (
                <tr key={item.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{item.productName}</div>
                    <div style={{ fontSize: 11, color: "#64748B" }}>SKU: {item.productSku}</div>
                  </td>
                  <td>{item.hsnSacCode}</td>
                  <td>{item.quantity} {item.productUom}</td>
                  <td style={{ fontWeight: 600, color: item.quantityReceived === item.quantity ? "#059669" : "#D97706" }}>
                    {item.quantityReceived} {item.productUom}
                  </td>
                  <td>₹{item.unitPrice.toFixed(2)}</td>
                  <td>{item.gstRate}%</td>
                  <td style={{ fontWeight: 600 }}>₹{itemTotal.toFixed(2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Receipt History */}
      {po.receiptHistory && po.receiptHistory.length > 0 && (
        <div
          style={{
            padding: 20,
            backgroundColor: "white",
            borderRadius: 8,
            border: "1px solid #E2E8F0",
            marginBottom: 24,
          }}
        >
          <h3 style={{ fontSize: 16, fontWeight: 700, color: "#1E293B", marginBottom: 16 }}>
            Receipt History
          </h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {po.receiptHistory.map((receipt) => (
              <div
                key={receipt.id}
                style={{
                  padding: 14,
                  backgroundColor: "#F8FAFC",
                  borderRadius: 6,
                  border: "1px solid #E2E8F0",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: 13,
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, color: "#1E293B" }}>
                    Received {receipt.quantityReceived} units of {receipt.productName}
                  </div>
                  <div style={{ fontSize: 11, color: "#64748B", marginTop: 2 }}>
                    SKU: {receipt.productSku} | By: {receipt.receivedBy}
                  </div>
                </div>
                <div style={{ color: "#64748B", fontSize: 12 }}>
                  {new Date(receipt.receivedAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal Render */}
      {receiveModalOpen && (
        <ReceiveGoodsModal
          po={po}
          onClose={() => setReceiveModalOpen(false)}
          onSuccess={(updatedPo) => {
            setReceiveModalOpen(false);
            onRefresh();
          }}
        />
      )}
      {closeModalOpen && <CloseShortfallModal po={po} onClose={() => setCloseModalOpen(false)} onSuccess={() => { setCloseModalOpen(false); onRefresh(); }} />}
      {paymentModalOpen && (
        <RecordVendorPaymentModal
          po={po}
          onClose={() => setPaymentModalOpen(false)}
          onSuccess={() => {
            setPaymentModalOpen(false);
            onRefresh();
          }}
        />
      )}
    </div>
  );
}

