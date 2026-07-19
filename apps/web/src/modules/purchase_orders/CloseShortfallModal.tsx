import { useState } from "react";
import { X } from "lucide-react";
import { closePurchaseOrderWithShortfall, type PurchaseOrder } from "../auth/api";
import { AuthButton } from "../auth/components/AuthButton";

export function CloseShortfallModal({ po, onClose, onSuccess }: { po: PurchaseOrder; onClose: () => void; onSuccess: () => void }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const shortItems = po.items.filter((item) => item.quantityReceived < item.quantity);

  const submit = async () => {
    if (reason.trim().length < 3) return setError("Provide a brief reason for the shortfall.");
    setSubmitting(true); setError(undefined);
    try { await closePurchaseOrderWithShortfall(po.id, reason.trim()); onSuccess(); }
    catch (err: any) { setError(err.response?.data?.detail?.message || "Failed to close purchase order."); }
    finally { setSubmitting(false); }
  };

  return <div className="modal-overlay"><div className="modal-container" style={{ maxWidth: 560 }}>
    <div className="modal-header"><h2>Close with Shortfall</h2><button className="modal-close" onClick={onClose}><X size={20} /></button></div>
    <div className="modal-body">
      <p>This permanently stops further receipts. Received stock and the payable remain based on actual quantities received.</p>
      <ul>{shortItems.map((item) => <li key={item.id}>{item.productName}: {item.quantity - item.quantityReceived} {item.productUom} not received</li>)}</ul>
      {error && <div className="dash-notice error">{error}</div>}
      <div className="form-group"><label>Reason for shortfall</label><textarea rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Vendor confirmed the remaining items will not be supplied." /></div>
    </div>
    <div className="modal-footer"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><AuthButton type="button" onClick={submit} disabled={submitting} style={{ width: "auto" }}>{submitting ? "Closing..." : "Close PO"}</AuthButton></div>
  </div></div>;
}
