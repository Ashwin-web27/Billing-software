import { useState, useEffect } from "react";
import { X, Check } from "lucide-react";
import { recordPayment, type Invoice } from "../../auth/api";
import { AuthButton } from "../../auth/components/AuthButton";

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: Invoice;
  outstanding: number;
  onSuccess: () => void;
}

export function PaymentModal({
  isOpen,
  onClose,
  invoice,
  outstanding,
  onSuccess,
}: PaymentModalProps) {
  const [amount, setAmount] = useState(outstanding.toString());
  const [method, setMethod] = useState("cash");
  const [reference, setReference] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    setAmount(outstanding.toString());
    setError(undefined);
  }, [outstanding, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payVal = parseFloat(amount);
    if (isNaN(payVal) || payVal <= 0) {
      setError("Please enter a valid amount greater than zero.");
      return;
    }

    setLoading(true);
    setError(undefined);
    try {
      await recordPayment({
        invoiceId: invoice.id,
        amount: payVal,
        paymentDate: new Date().toISOString(),
        paymentMethod: method,
        referenceNo: reference.trim() || undefined,
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to record payment.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-content" style={{ maxWidth: 420 }}>
        <div className="modal-header">
          <h3>Record Payment</h3>
          <button onClick={onClose} disabled={loading} className="close-btn" style={{ background: "none", border: "none", cursor: "pointer" }}>
            <X size={20} color="var(--text-secondary)" />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: "20px 0 0" }}>
          {error && (
            <div className="dash-notice error" style={{ marginBottom: 16, fontSize: "0.85rem", padding: "8px 12px" }}>
              {error}
            </div>
          )}

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label style={{ display: "block", marginBottom: 6, fontSize: "0.85rem", fontWeight: "600" }}>
              Outstanding Balance
            </label>
            <div style={{ fontSize: "1.2rem", fontWeight: "700", color: "var(--primary)" }}>
              ₹{outstanding.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label style={{ display: "block", marginBottom: 6, fontSize: "0.85rem", fontWeight: "600" }}>
              Payment Amount (₹)
            </label>
            <input
              type="number"
              step="0.01"
              required
              disabled={loading}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              style={{ width: "100%", padding: "8px 12px", borderRadius: 6, border: "1px solid var(--border)", fontSize: "0.95rem" }}
            />
            {parseFloat(amount) > outstanding && (
              <span style={{ fontSize: "0.75rem", color: "var(--primary)", marginTop: 4, display: "block" }}>
                Overpayment of ₹{(parseFloat(amount) - outstanding).toFixed(2)} will generate an Overpayment Credit Note.
              </span>
            )}
          </div>

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label style={{ display: "block", marginBottom: 6, fontSize: "0.85rem", fontWeight: "600" }}>
              Payment Method
            </label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              disabled={loading}
              style={{ width: "100%", padding: "8px 12px", borderRadius: 6, border: "1px solid var(--border)", fontSize: "0.95rem", backgroundColor: "white" }}
            >
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="cheque">Cheque</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 24 }}>
            <label style={{ display: "block", marginBottom: 6, fontSize: "0.85rem", fontWeight: "600" }}>
              Reference Number (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Transaction ID, Cheque No"
              disabled={loading}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              style={{ width: "100%", padding: "8px 12px", borderRadius: 6, border: "1px solid var(--border)", fontSize: "0.95rem" }}
            />
          </div>

          <div className="modal-footer" style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <AuthButton type="button" variant="secondary" onClick={onClose} disabled={loading} style={{ width: "auto" }}>
              Cancel
            </AuthButton>
            <AuthButton type="submit" disabled={loading} style={{ width: "auto" }}>
              {loading ? "Recording..." : "Record Payment"}
            </AuthButton>
          </div>
        </form>
      </div>
    </div>
  );
}
