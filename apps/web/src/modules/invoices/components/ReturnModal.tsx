import { useState, useEffect } from "react";
import { X, AlertCircle } from "lucide-react";
import { createInvoiceReturn, listInvoiceReturns, type Invoice, type InvoiceReturn } from "../../auth/api";
import { AuthButton } from "../../auth/components/AuthButton";

interface ReturnModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: Invoice;
  onSuccess: () => void;
}

export function ReturnModal({ isOpen, onClose, invoice, onSuccess }: ReturnModalProps) {
  const [returnType, setReturnType] = useState<"saleable" | "defective">("saleable");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  
  // Quantities currently being returned keyed by product ID
  const [returnQuantities, setReturnQuantities] = useState<Record<string, number>>({});
  // Max returnable quantities keyed by product ID
  const [maxQuantities, setMaxQuantities] = useState<Record<string, number>>({});
  
  useEffect(() => {
    if (!isOpen) return;
    
    const fetchReturnHistory = async () => {
      setLoading(true);
      setError(undefined);
      try {
        const history = await listInvoiceReturns(invoice.id);
        const returnedMap: Record<string, number> = {};
        for (const ret of history) {
          for (const item of ret.items) {
            returnedMap[item.productId] = (returnedMap[item.productId] || 0) + item.quantity;
          }
        }
        
        const maxMap: Record<string, number> = {};
        const initialReturnMap: Record<string, number> = {};
        for (const item of invoice.items) {
          const alreadyReturned = returnedMap[item.productId] || 0;
          const maxAvail = Math.max(0, item.quantity - alreadyReturned);
          maxMap[item.productId] = maxAvail;
          initialReturnMap[item.productId] = 0; // default return qty is 0
        }
        
        setMaxQuantities(maxMap);
        setReturnQuantities(initialReturnMap);
      } catch (err: any) {
        setError("Failed to load return history for validation.");
      } finally {
        setLoading(false);
      }
    };
    
    fetchReturnHistory();
    setNotes("");
  }, [invoice, isOpen]);

  if (!isOpen) return null;

  const handleQtyChange = (productId: string, val: string) => {
    const qty = parseFloat(val);
    const maxVal = maxQuantities[productId] || 0;
    
    setReturnQuantities(prev => ({
      ...prev,
      [productId]: isNaN(qty) ? 0 : Math.min(maxVal, Math.max(0, qty))
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(undefined);

    const itemsToSend = Object.entries(returnQuantities)
      .filter(([_, qty]) => qty > 0)
      .map(([productId, qty]) => ({
        productId,
        quantity: qty
      }));

    if (itemsToSend.length === 0) {
      setError("Please specify return quantities for at least one item.");
      return;
    }

    setLoading(true);
    try {
      await createInvoiceReturn({
        invoiceId: invoice.id,
        returnDate: new Date().toISOString(),
        returnType,
        items: itemsToSend,
        notes: notes.trim() || undefined
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to process return.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-content" style={{ maxWidth: 600 }}>
        <div className="modal-header">
          <h3>Record Invoice Return</h3>
          <button onClick={onClose} disabled={loading} className="close-btn" style={{ background: "none", border: "none", cursor: "pointer" }}>
            <X size={20} color="var(--text-secondary)" />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: "20px 0 0" }}>
          {error && (
            <div className="dash-notice error" style={{ marginBottom: 16 }}>
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
            <div className="form-group">
              <label style={{ display: "block", marginBottom: 6, fontSize: "0.85rem", fontWeight: "600" }}>Return Type</label>
              <select
                value={returnType}
                onChange={(e) => setReturnType(e.target.value as any)}
                disabled={loading}
                style={{ width: "100%", padding: "8px 12px", borderRadius: 6, border: "1px solid var(--border)", fontSize: "0.95rem", backgroundColor: "white" }}
              >
                <option value="saleable">Saleable (Put back to stock)</option>
                <option value="defective">Defective (Write off from stock)</option>
              </select>
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label style={{ display: "block", marginBottom: 8, fontSize: "0.85rem", fontWeight: "600" }}>Items to Return</label>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--border)", textAlign: "left" }}>
                  <th style={{ padding: "8px 4px", color: "var(--muted)" }}>Product</th>
                  <th style={{ padding: "8px 4px", color: "var(--muted)", textAlign: "center" }}>Sold Qty</th>
                  <th style={{ padding: "8px 4px", color: "var(--muted)", textAlign: "center" }}>Max Returnable</th>
                  <th style={{ padding: "8px 4px", color: "var(--muted)", textAlign: "right", width: 100 }}>Return Qty</th>
                </tr>
              </thead>
              <tbody>
                {invoice.items.map((item) => {
                  const maxAvail = maxQuantities[item.productId] ?? item.quantity;
                  const qty = returnQuantities[item.productId] ?? 0;
                  
                  return (
                    <tr key={item.id} style={{ borderBottom: "1px solid var(--border)" }}>
                      <td style={{ padding: "10px 4px" }}>
                        <div style={{ fontWeight: "600" }}>{item.productName || "Product"}</div>
                        <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>SKU: {item.productSku}</div>
                      </td>
                      <td style={{ padding: "10px 4px", textAlign: "center" }}>{item.quantity}</td>
                      <td style={{ padding: "10px 4px", textAlign: "center", color: maxAvail === 0 ? "var(--muted)" : "inherit" }}>
                        {maxAvail}
                      </td>
                      <td style={{ padding: "10px 4px", textAlign: "right" }}>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max={maxAvail}
                          disabled={loading || maxAvail <= 0}
                          value={qty || ""}
                          placeholder="0"
                          onChange={(e) => handleQtyChange(item.productId, e.target.value)}
                          style={{
                            width: "80px",
                            padding: "4px 8px",
                            borderRadius: 4,
                            border: "1px solid var(--border)",
                            textAlign: "right",
                            fontSize: "0.85rem"
                          }}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="form-group" style={{ marginBottom: 20 }}>
            <label style={{ display: "block", marginBottom: 6, fontSize: "0.85rem", fontWeight: "600" }}>Return Notes</label>
            <textarea
              placeholder="Provide reason for return..."
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={loading}
              style={{ width: "100%", padding: "8px 12px", borderRadius: 6, border: "1px solid var(--border)", fontSize: "0.9rem", resize: "vertical" }}
            />
          </div>

          <div className="modal-footer" style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <AuthButton type="button" variant="secondary" onClick={onClose} disabled={loading} style={{ width: "auto" }}>
              Cancel
            </AuthButton>
            <AuthButton type="submit" disabled={loading} style={{ width: "auto" }}>
              {loading ? "Processing..." : "Process Return"}
            </AuthButton>
          </div>
        </form>
      </div>
    </div>
  );
}
