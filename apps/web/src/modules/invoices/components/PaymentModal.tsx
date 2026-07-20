import { useState, useEffect } from "react";
import { X, Check, Banknote, QrCode, Landmark, FileCheck, CircleDollarSign, AlertCircle } from "lucide-react";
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

  const paymentMethods = [
    { id: "cash", label: "Cash", icon: Banknote },
    { id: "upi", label: "UPI", icon: QrCode },
    { id: "bank_transfer", label: "Bank Transfer", icon: Landmark },
    { id: "cheque", label: "Cheque", icon: FileCheck },
    { id: "other", label: "Other Method", icon: CircleDollarSign },
  ];

  return (
    <div className="payment-modal-backdrop">
      <style>{`
        .payment-modal-backdrop {
          position: fixed;
          top: 0; left: 0; right: 0; bottom: 0;
          background: rgba(15, 23, 42, 0.4);
          backdrop-filter: blur(8px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 9999;
          animation: paymentFadeIn 0.2s ease-out;
        }
        .payment-modal-content {
          background: var(--surface);
          border: 1.5px solid var(--border);
          border-radius: 16px;
          width: 100%;
          max-width: 440px;
          box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(0, 0, 0, 0.02);
          overflow: hidden;
          animation: paymentScaleIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        .payment-modal-header {
          padding: 20px 24px;
          border-bottom: 1px solid var(--border);
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .payment-modal-header h3 {
          margin: 0;
          font-size: 1.15rem;
          font-weight: 800;
          color: var(--text);
          letter-spacing: -0.2px;
        }
        .payment-modal-body {
          padding: 24px;
        }
        .payment-balance-card {
          background: linear-gradient(135deg, rgba(99, 102, 241, 0.05) 0%, rgba(168, 85, 247, 0.05) 100%);
          border: 1.5px solid rgba(99, 102, 241, 0.12);
          border-radius: 12px;
          padding: 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
          transition: all 0.3s ease;
        }
        .payment-balance-card:hover {
          border-color: rgba(99, 102, 241, 0.25);
          box-shadow: 0 4px 12px rgba(99, 102, 241, 0.05);
        }
        .payment-method-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 10px;
          margin-bottom: 20px;
        }
        .payment-method-card {
          display: flex;
          flex-direction: row;
          align-items: center;
          gap: 10px;
          padding: 12px 14px;
          border: 1.5px solid var(--border);
          border-radius: 10px;
          background: var(--surface);
          cursor: pointer;
          transition: all 0.2s ease;
          user-select: none;
        }
        .payment-method-card:hover {
          border-color: var(--text-secondary);
          background: rgba(0, 0, 0, 0.01);
        }
        .payment-method-card.active {
          border-color: var(--primary);
          background: rgba(99, 102, 241, 0.04);
          box-shadow: 0 0 0 1px var(--primary);
        }
        .payment-method-icon {
          color: var(--muted);
          transition: color 0.2s ease;
        }
        .payment-method-card.active .payment-method-icon {
          color: var(--primary);
        }
        .payment-input-group {
          position: relative;
          display: flex;
          align-items: center;
        }
        .payment-input-prefix {
          position: absolute;
          left: 14px;
          font-size: 1.05rem;
          font-weight: 600;
          color: var(--text-secondary);
          pointer-events: none;
        }
        .payment-input-field {
          width: 100%;
          padding: 12px 14px 12px 28px;
          border-radius: 10px;
          border: 1.5px solid var(--border);
          font-size: 1rem;
          font-weight: 500;
          outline: none;
          transition: all 0.2s ease;
          background: var(--surface);
          color: var(--text);
        }
        .payment-input-field:focus {
          border-color: var(--primary);
          box-shadow: 0 0 0 3.5px rgba(99, 102, 241, 0.15);
        }
        .payment-modal-footer {
          padding: 16px 24px;
          border-top: 1px solid var(--border);
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          background: #F8FAFC;
        }
        @keyframes paymentFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes paymentScaleIn {
          from { opacity: 0; transform: scale(0.95) translateY(10px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>
      <div className="payment-modal-content">
        <div className="payment-modal-header">
          <h3>Record Payment</h3>
          <button
            onClick={onClose}
            disabled={loading}
            style={{ background: "none", border: "none", cursor: "pointer", display: "flex", padding: 4 }}
          >
            <X size={18} color="var(--text-secondary)" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="payment-modal-body">
            {error && (
              <div className="form-error-banner" style={{ margin: "0 0 20px 0" }}>
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <div className="payment-balance-card">
              <div>
                <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 3 }}>
                  Outstanding Balance
                </div>
                <div style={{ fontSize: "1.4rem", fontWeight: 800, color: "var(--primary)" }}>
                  ₹{outstanding.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
              <div style={{ width: 40, height: 40, borderRadius: "50%", backgroundColor: "rgba(99, 102, 241, 0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <CircleDollarSign size={22} color="var(--primary)" />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <label style={{ fontSize: "0.85rem", fontWeight: "700", color: "var(--text)" }}>
                  Payment Amount
                </label>
                {amount !== outstanding.toString() && (
                  <button
                    type="button"
                    onClick={() => setAmount(outstanding.toString())}
                    style={{ background: "none", border: "none", color: "var(--primary)", fontSize: "0.78rem", fontWeight: 700, cursor: "pointer", padding: 0 }}
                  >
                    Pay Full Amount
                  </button>
                )}
              </div>
              <div className="payment-input-group">
                <span className="payment-input-prefix">₹</span>
                <input
                  type="number"
                  step="0.01"
                  required
                  disabled={loading}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="payment-input-field"
                />
              </div>
              {parseFloat(amount) > outstanding && (
                <span style={{ fontSize: "0.75rem", color: "var(--primary)", marginTop: 5, display: "block", fontWeight: 500 }}>
                  Overpayment of ₹{(parseFloat(amount) - outstanding).toFixed(2)} will generate an Overpayment Credit Note.
                </span>
              )}
            </div>

            <div className="form-group" style={{ marginBottom: 20 }}>
              <label style={{ display: "block", marginBottom: 8, fontSize: "0.85rem", fontWeight: "700", color: "var(--text)" }}>
                Payment Method
              </label>
              <div className="payment-method-grid">
                {paymentMethods.map((pm) => {
                  const IconComponent = pm.icon;
                  const isActive = method === pm.id;
                  return (
                    <div
                      key={pm.id}
                      onClick={() => !loading && setMethod(pm.id)}
                      className={`payment-method-card ${isActive ? "active" : ""}`}
                      style={pm.id === "other" ? { gridColumn: "span 2" } : undefined}
                    >
                      <IconComponent size={18} className="payment-method-icon" />
                      <span style={{ fontSize: "0.82rem", fontWeight: 700, color: isActive ? "var(--primary)" : "var(--text-secondary)" }}>
                        {pm.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 8 }}>
              <label style={{ display: "block", marginBottom: 6, fontSize: "0.85rem", fontWeight: "700", color: "var(--text)" }}>
                Reference Number <span style={{ fontWeight: 500, color: "var(--muted)" }}>(Optional)</span>
              </label>
              <input
                type="text"
                placeholder="e.g. UPI Transaction ID, Cheque No"
                disabled={loading}
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                className="payment-input-field"
                style={{ paddingLeft: 14 }}
              />
            </div>
          </div>

          <div className="payment-modal-footer">
            <AuthButton type="button" variant="secondary" onClick={onClose} disabled={loading} style={{ width: "auto", height: 40 }}>
              Cancel
            </AuthButton>
            <AuthButton type="submit" disabled={loading} style={{ width: "auto", height: 40 }}>
              {loading ? "Recording..." : "Record Payment"}
            </AuthButton>
          </div>
        </form>
      </div>
    </div>
  );
}
