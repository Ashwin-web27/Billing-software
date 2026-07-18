import { useState } from "react";
import { X, Check } from "lucide-react";
import { type PurchaseOrder, receiveGoods } from "../auth/api";
import { AuthButton } from "../auth/components/AuthButton";

interface ReceiveGoodsModalProps {
  po: PurchaseOrder;
  onClose: () => void;
  onSuccess: (updatedPo: PurchaseOrder) => void;
}

export function ReceiveGoodsModal({ po, onClose, onSuccess }: ReceiveGoodsModalProps) {
  const [quantities, setQuantities] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    po.items.forEach((item) => {
      const remaining = item.quantity - item.quantityReceived;
      initial[item.productId] = remaining > 0 ? remaining : 0;
    });
    return initial;
  });

  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  const handleQtyChange = (productId: string, val: string) => {
    const num = parseFloat(val) || 0;
    setQuantities((prev) => ({
      ...prev,
      [productId]: num,
    }));
  };

  const handleReceive = async () => {
    setError(undefined);
    setSubmitting(true);
    try {
      const payloadItems = po.items
        .map((item) => {
          const qty = quantities[item.productId] || 0;
          return {
            productId: item.productId,
            quantityReceived: qty,
          };
        })
        .filter((i) => i.quantityReceived > 0);

      if (payloadItems.length === 0) {
        setError("Please enter a quantity greater than 0 for at least one item.");
        setSubmitting(false);
        return;
      }

      // Validate quantities before sending
      for (const pItem of payloadItems) {
        const poItem = po.items.find((i) => i.productId === pItem.productId);
        if (poItem) {
          const remaining = poItem.quantity - poItem.quantityReceived;
          if (pItem.quantityReceived > remaining) {
            setError(`Cannot receive more than remaining quantity for ${poItem.productName}.`);
            setSubmitting(false);
            return;
          }
        }
      }

      const updated = await receiveGoods(po.id, payloadItems);
      onSuccess(updated);
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to receive goods.");
    } finally {
      setSubmitting(false);
    }
  };

  // Calculate overall reception progress
  const totalOrdered = po.items.reduce((sum, item) => sum + item.quantity, 0);
  const totalAlreadyReceived = po.items.reduce((sum, item) => sum + item.quantityReceived, 0);
  const totalNewReceived = po.items.reduce((sum, item) => sum + (quantities[item.productId] || 0), 0);
  const newProgressPct = Math.min(100, Math.round(((totalAlreadyReceived + totalNewReceived) / totalOrdered) * 100));
  const currentProgressPct = Math.round((totalAlreadyReceived / totalOrdered) * 100);

  return (
    <div className="modal-overlay">
      <div className="modal-container" style={{ maxWidth: 700 }}>
        <div className="modal-header">
          <h2>Receive Goods: {po.poNumber}</h2>
          <button className="modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {error && (
            <div className="dash-notice error" style={{ marginBottom: 16 }}>
              {error}
            </div>
          )}

          {/* Progress Section */}
          <div style={{ marginBottom: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "#64748B", marginBottom: 6 }}>
              <span>Receipt Progress</span>
              <span>
                {currentProgressPct}% received → {newProgressPct}% after this entry
              </span>
            </div>
            <div style={{ width: "100%", height: 8, backgroundColor: "#E2E8F0", borderRadius: 4, overflow: "hidden", position: "relative" }}>
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  height: "100%",
                  backgroundColor: "#93C5FD",
                  width: `${newProgressPct}%`,
                  transition: "width 0.3s ease",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  height: "100%",
                  backgroundColor: "#2563EB",
                  width: `${currentProgressPct}%`,
                  transition: "width 0.3s ease",
                }}
              />
            </div>
          </div>

          {/* Items List */}
          <table className="data-table" style={{ fontSize: 13 }}>
            <thead>
              <tr>
                <th>Product</th>
                <th>Ordered</th>
                <th>Received</th>
                <th>Remaining</th>
                <th style={{ width: 120 }}>Receive Qty</th>
              </tr>
            </thead>
            <tbody>
              {po.items.map((item) => {
                const remaining = item.quantity - item.quantityReceived;
                return (
                  <tr key={item.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{item.productName}</div>
                      <div style={{ fontSize: 11, color: "#64748B" }}>SKU: {item.productSku}</div>
                    </td>
                    <td>{item.quantity} {item.productUom}</td>
                    <td>{item.quantityReceived} {item.productUom}</td>
                    <td>{remaining} {item.productUom}</td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        max={remaining}
                        step="any"
                        value={quantities[item.productId] ?? ""}
                        onChange={(e) => handleQtyChange(item.productId, e.target.value)}
                        disabled={remaining <= 0}
                        style={{
                          width: "100%",
                          padding: "6px 8px",
                          borderRadius: 4,
                          border: "1px solid #CBD5E1",
                          textAlign: "right",
                          backgroundColor: remaining <= 0 ? "#F1F5F9" : "white",
                        }}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="modal-footer" style={{ marginTop: 20 }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            style={{
              padding: "10px 16px",
              borderRadius: 6,
              border: "1px solid #CBD5E1",
              backgroundColor: "white",
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <AuthButton
            type="button"
            onClick={handleReceive}
            disabled={submitting}
            style={{ width: "auto", padding: "10px 20px" }}
          >
            {submitting ? "Processing..." : "Confirm Receipt"}
          </AuthButton>
        </div>
      </div>
    </div>
  );
}
