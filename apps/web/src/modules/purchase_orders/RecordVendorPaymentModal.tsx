import { useState } from "react";
import { X, CreditCard, AlertCircle } from "lucide-react";
import { type PurchaseOrder, recordVendorPayment } from "../auth/api";
import { AuthButton } from "../auth/components/AuthButton";

interface RecordVendorPaymentModalProps {
  po: PurchaseOrder;
  onClose: () => void;
  onSuccess: () => void;
}

export function RecordVendorPaymentModal({ po, onClose, onSuccess }: RecordVendorPaymentModalProps) {
  const [amount, setAmount] = useState(po.remainingAmount > 0 ? String(po.remainingAmount) : "");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split("T")[0]);
  const [paymentMethod, setPaymentMethod] = useState("bank_transfer");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(undefined);

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setError("Please enter a valid payment amount greater than zero.");
      return;
    }

    if (numAmount > po.remainingAmount) {
      setError(`Payment amount cannot exceed remaining balance of ₹${po.remainingAmount.toFixed(2)}.`);
      return;
    }

    setSubmitting(true);
    try {
      await recordVendorPayment(po.id, {
        amount: numAmount,
        paymentDate: new Date(paymentDate).toISOString(),
        paymentMethod,
        referenceNumber: referenceNumber.trim() || undefined,
        remarks: remarks.trim() || undefined,
      });
      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to record payment.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-content" style={{ maxWidth: 500 }}>
        <div className="modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 8, backgroundColor: "var(--primary-light)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--primary)" }}>
              <CreditCard size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: "1.1rem" }}>Record Vendor Payment</h3>
              <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>PO: {po.poNumber} • Vendor: {po.vendorName}</span>
            </div>
          </div>
          <button className="modal-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {error && (
              <div className="dash-notice error" style={{ margin: 0 }}>
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <div style={{ padding: 12, borderRadius: 8, backgroundColor: "#EFF6FF", border: "1px solid #BFDBFE", fontSize: "0.85rem", color: "#1E40AF" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <span>Total Outstanding:</span>
                <span style={{ fontWeight: 700 }}>₹{po.outstandingAmount.toFixed(2)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>Remaining Balance:</span>
                <span style={{ fontWeight: 800 }}>₹{po.remainingAmount.toFixed(2)}</span>
              </div>
            </div>

            <div className="form-group">
              <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Payment Amount (₹)</label>
              <div className="input-wrapper" style={{ marginTop: 4 }}>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={po.remainingAmount}
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                />
              </div>
            </div>

            <div className="form-group">
              <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Payment Date</label>
              <div className="input-wrapper" style={{ marginTop: 4 }}>
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                />
              </div>
            </div>

            <div className="form-group">
              <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                style={{ width: "100%", padding: "8px 12px", borderRadius: 8, border: "1px solid var(--border)", fontSize: "0.9rem", marginTop: 4, backgroundColor: "white" }}
              >
                <option value="bank_transfer">Bank Transfer (NEFT/RTGS/IMPS)</option>
                <option value="upi">UPI</option>
                <option value="cheque">Cheque</option>
                <option value="cash">Cash</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div className="form-group">
              <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Reference / UTR Number (Optional)</label>
              <div className="input-wrapper" style={{ marginTop: 4 }}>
                <input
                  type="text"
                  placeholder="e.g. UTR12345678 or Cheque No."
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                />
              </div>
            </div>

            <div className="form-group">
              <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Remarks (Optional)</label>
              <div className="input-wrapper" style={{ marginTop: 4 }}>
                <input
                  type="text"
                  placeholder="Payment notes..."
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="modal-footer" style={{ marginTop: 16 }}>
            <AuthButton type="button" variant="secondary" onClick={onClose} style={{ width: "auto" }}>
              Cancel
            </AuthButton>
            <AuthButton type="submit" loading={submitting} style={{ width: "auto" }}>
              Record Payment
            </AuthButton>
          </div>
        </form>
      </div>
    </div>
  );
}
