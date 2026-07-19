import { useState, useEffect } from "react";
import { X, Calendar, Download, Plus, AlertCircle, FileText, CheckCircle2 } from "lucide-react";
import {
  getKhataLedger,
  getKhataLedgerPdf,
  createCreditNote,
  createDebitNote,
  applyCreditNote,
  listCreditNotes,
  getDebitNotePdf,
  listOutstandingInvoices,
  type Customer,
  type KhataEntry,
  type CreditNote,
  type Invoice
} from "../../auth/api";
import { AuthButton } from "../../auth/components/AuthButton";
import { useAuthStore } from "../../auth/store";

interface CustomerLedgerModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: Customer;
}

export function CustomerLedgerModal({ isOpen, onClose, customer }: CustomerLedgerModalProps) {
  const session = useAuthStore(state => state.session);
  const isAdmin = session?.activeCompany?.role === "admin";

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState<string>();
  
  // Ledger data
  const [entries, setEntries] = useState<KhataEntry[]>([]);
  const [openingBalance, setOpeningBalance] = useState(0);
  const [closingBalance, setClosingBalance] = useState(0);
  const [totalDebit, setTotalDebit] = useState(0);
  const [totalCredit, setTotalCredit] = useState(0);

  // Filters
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Sub-forms visibility
  const [activeForm, setActiveForm] = useState<"none" | "credit_note" | "debit_note" | "apply_credit">("none");

  // Manual Credit Note Form States
  const [cnAmount, setCnAmount] = useState("");
  const [cnNotes, setCnNotes] = useState("");

  // Manual Debit Note Form States
  const [dnReason, setDnReason] = useState<"freight" | "packing" | "penalty" | "correction" | "other">("freight");
  const [dnSubtotal, setDnSubtotal] = useState("");
  const [dnCgst, setDnCgst] = useState("0");
  const [dnSgst, setDnSgst] = useState("0");
  const [dnIgst, setDnIgst] = useState("0");
  const [dnNotes, setDnNotes] = useState("");

  // Apply Credit Form States
  const [selectedCreditNoteId, setSelectedCreditNoteId] = useState("");
  const [creditNotes, setCreditNotes] = useState<CreditNote[]>([]);
  const [outstandingInvoices, setOutstandingInvoices] = useState<Invoice[]>([]);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState("");
  const [applyAmount, setApplyAmount] = useState("");

  const loadLedger = async () => {
    setLoading(true);
    setError(undefined);
    try {
      const res = await getKhataLedger(
        customer.id,
        startDate ? new Date(startDate).toISOString() : undefined,
        endDate ? new Date(endDate).toISOString() : undefined
      );
      setEntries(res.entries);
      setOpeningBalance(res.openingBalance);
      setClosingBalance(res.closingBalance);
      setTotalDebit(res.totalDebit);
      setTotalCredit(res.totalCredit);
    } catch (err: any) {
      setError("Failed to load Khata ledger.");
    } finally {
      setLoading(false);
    }
  };

  const loadAdjustmentData = async () => {
    try {
      // Load customer's open credit notes
      const cnList = await listCreditNotes();
      setCreditNotes(cnList.filter(cn => cn.customerId === customer.id && cn.status !== "fully_applied"));
      
      // Load outstanding invoices to apply credit
      const invList = await listOutstandingInvoices(1, 50);
      setOutstandingInvoices(invList.data.filter(inv => inv.customerId === customer.id));
    } catch {}
  };

  useEffect(() => {
    if (isOpen) {
      loadLedger();
      loadAdjustmentData();
      setActiveForm("none");
    }
  }, [customer, isOpen]);

  if (!isOpen) return null;

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadLedger();
  };

  const handleDownloadPdf = async () => {
    setError(undefined);
    try {
      const blob = await getKhataLedgerPdf(
        customer.id,
        startDate ? new Date(startDate).toISOString() : undefined,
        endDate ? new Date(endDate).toISOString() : undefined
      );
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `STATEMENT-${customer.name.replace(/\s+/g, "_")}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      setError("Failed to download statement PDF.");
    }
  };

  const handleCreateCreditNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(cnAmount);
    if (isNaN(amt) || amt <= 0) {
      setError("Please enter a valid amount.");
      return;
    }
    setLoading(true);
    try {
      await createCreditNote({
        customerId: customer.id,
        creditNoteDate: new Date().toISOString(),
        totalAmount: amt,
        notes: cnNotes.trim() || undefined
      });
      setSuccess("Credit Note created successfully!");
      setCnAmount("");
      setCnNotes("");
      setActiveForm("none");
      loadLedger();
      loadAdjustmentData();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to create Credit Note.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateDebitNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const sub = parseFloat(dnSubtotal);
    const cg = parseFloat(dnCgst) || 0;
    const sg = parseFloat(dnSgst) || 0;
    const ig = parseFloat(dnIgst) || 0;
    const total = sub + cg + sg + ig;

    if (isNaN(sub) || sub <= 0) {
      setError("Please enter a valid subtotal.");
      return;
    }
    setLoading(true);
    try {
      await createDebitNote({
        customerId: customer.id,
        debitNoteDate: new Date().toISOString(),
        reason: dnReason,
        subtotal: sub,
        cgst: cg,
        sgst: sg,
        igst: ig,
        totalAmount: total,
        notes: dnNotes.trim() || undefined
      });
      setSuccess("Debit Note created successfully!");
      setDnSubtotal("");
      setDnCgst("0");
      setDnSgst("0");
      setDnIgst("0");
      setDnNotes("");
      setActiveForm("none");
      loadLedger();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to create Debit Note.");
    } finally {
      setLoading(false);
    }
  };

  const handleApplyCredit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(applyAmount);
    if (!selectedCreditNoteId || !selectedInvoiceId || isNaN(amt) || amt <= 0) {
      setError("Please select a Credit Note, Invoice, and valid amount.");
      return;
    }
    setLoading(true);
    try {
      await applyCreditNote(selectedCreditNoteId, {
        invoiceId: selectedInvoiceId,
        amount: amt
      });
      setSuccess("Credit Note applied successfully!");
      setSelectedCreditNoteId("");
      setSelectedInvoiceId("");
      setApplyAmount("");
      setActiveForm("none");
      loadLedger();
      loadAdjustmentData();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to apply Credit Note.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-content" style={{ maxWidth: 850, width: "95%" }}>
        <div className="modal-header">
          <div>
            <span style={{ fontSize: "0.75rem", textTransform: "uppercase", fontWeight: 700, color: "var(--muted)" }}>Financial Records</span>
            <h3 style={{ marginTop: 2 }}>Khata Ledger - {customer.name}</h3>
          </div>
          <button onClick={onClose} disabled={loading} className="close-btn" style={{ background: "none", border: "none", cursor: "pointer" }}>
            <X size={22} color="var(--text-secondary)" />
          </button>
        </div>

        <div className="modal-body" style={{ padding: "16px 0 0", maxHeight: "75vh", overflowY: "auto" }}>
          {error && (
            <div className="dash-notice error" style={{ marginBottom: 16 }}>
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="dash-notice success" style={{ marginBottom: 16 }}>
              <CheckCircle2 size={16} />
              <span>{success}</span>
            </div>
          )}

          {/* Quick Stats Panel */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 16 }}>
            <div style={{ padding: 12, borderRadius: 8, backgroundColor: "var(--bg-light)", border: "1px solid var(--border)" }}>
              <div style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600" }}>OPENING BALANCE</div>
              <div style={{ fontSize: "1.1rem", fontWeight: "700", marginTop: 4 }}>₹{openingBalance.toFixed(2)}</div>
            </div>
            <div style={{ padding: 12, borderRadius: 8, backgroundColor: "var(--bg-light)", border: "1px solid var(--border)" }}>
              <div style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600" }}>TOTAL DEBITS (+)</div>
              <div style={{ fontSize: "1.1rem", fontWeight: "700", marginTop: 4, color: "#EF4444" }}>₹{totalDebit.toFixed(2)}</div>
            </div>
            <div style={{ padding: 12, borderRadius: 8, backgroundColor: "var(--bg-light)", border: "1px solid var(--border)" }}>
              <div style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600" }}>TOTAL CREDITS (-)</div>
              <div style={{ fontSize: "1.1rem", fontWeight: "700", marginTop: 4, color: "#10B981" }}>₹{totalCredit.toFixed(2)}</div>
            </div>
            <div style={{ padding: 12, borderRadius: 8, backgroundColor: "var(--primary-light)", border: "1px solid var(--primary-border)" }}>
              <div style={{ fontSize: "0.75rem", color: "var(--primary-dark)", fontWeight: "600" }}>OUTSTANDING BALANCE</div>
              <div style={{ fontSize: "1.1rem", fontWeight: "700", marginTop: 4, color: "var(--primary)" }}>₹{closingBalance.toFixed(2)}</div>
            </div>
          </div>

          {/* Filters & Actions Header */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, marginBottom: 16, flexWrap: "wrap" }}>
            <form onSubmit={handleFilterSubmit} style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Calendar size={14} color="var(--muted)" />
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  style={{ padding: "4px 8px", borderRadius: 4, border: "1px solid var(--border)", fontSize: "0.8rem" }}
                />
              </div>
              <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                style={{ padding: "4px 8px", borderRadius: 4, border: "1px solid var(--border)", fontSize: "0.8rem" }}
              />
              <button type="submit" className="auth-btn" style={{ width: "auto", height: 28, padding: "0 10px", fontSize: "0.75rem" }}>
                Filter
              </button>
            </form>

            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="auth-btn auth-btn-secondary"
                style={{ width: "auto", height: 30, padding: "0 12px", fontSize: "0.8rem" }}
              >
                <Download size={12} style={{ marginRight: 6, display: "inline" }} /> Statement PDF
              </button>
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveForm(activeForm === "credit_note" ? "none" : "credit_note")}
                    className="auth-btn"
                    style={{ width: "auto", height: 30, padding: "0 12px", fontSize: "0.8rem", backgroundColor: "#D97706" }}
                  >
                    + Credit Note
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveForm(activeForm === "debit_note" ? "none" : "debit_note")}
                    className="auth-btn"
                    style={{ width: "auto", height: 30, padding: "0 12px", fontSize: "0.8rem", backgroundColor: "#2563EB" }}
                  >
                    + Debit Note
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setActiveForm(activeForm === "apply_credit" ? "none" : "apply_credit")}
                className="auth-btn auth-btn-secondary"
                style={{ width: "auto", height: 30, padding: "0 12px", fontSize: "0.8rem" }}
              >
                Apply Credit
              </button>
            </div>
          </div>

          {/* Sub-form Panels */}
          {activeForm === "credit_note" && (
            <form onSubmit={handleCreateCreditNote} style={{ padding: 16, borderRadius: 8, border: "1px solid #F59E0B", backgroundColor: "#FEF3C7", marginBottom: 16 }}>
              <h4 style={{ color: "#B45309", marginBottom: 10 }}>Create Manual Credit Note (Admin Only)</h4>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 12, marginBottom: 12 }}>
                <div className="form-group">
                  <label style={{ fontSize: "0.8rem", fontWeight: "600" }}>Total Credit Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={cnAmount}
                    onChange={(e) => setCnAmount(e.target.value)}
                    style={{ width: "100%", padding: "6px 10px", borderRadius: 4, border: "1px solid var(--border)", fontSize: "0.85rem", marginTop: 4 }}
                  />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: "0.8rem", fontWeight: "600" }}>Internal Notes</label>
                  <input
                    type="text"
                    placeholder="Provide pricing correction detail..."
                    value={cnNotes}
                    onChange={(e) => setCnNotes(e.target.value)}
                    style={{ width: "100%", padding: "6px 10px", borderRadius: 4, border: "1px solid var(--border)", fontSize: "0.85rem", marginTop: 4 }}
                  />
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <AuthButton type="button" variant="secondary" onClick={() => setActiveForm("none")} style={{ width: "auto", height: 30, padding: "0 12px" }}>
                  Cancel
                </AuthButton>
                <AuthButton type="submit" style={{ width: "auto", height: 30, padding: "0 12px", backgroundColor: "#B45309" }}>
                  Issue Credit
                </AuthButton>
              </div>
            </form>
          )}

          {activeForm === "debit_note" && (
            <form onSubmit={handleCreateDebitNote} style={{ padding: 16, borderRadius: 8, border: "1px solid #3B82F6", backgroundColor: "#DBEAFE", marginBottom: 16 }}>
              <h4 style={{ color: "#1D4ED8", marginBottom: 10 }}>Create Debit Note (Admin Only)</h4>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8, marginBottom: 12 }}>
                <div className="form-group">
                  <label style={{ fontSize: "0.75rem", fontWeight: "600" }}>Reason</label>
                  <select
                    value={dnReason}
                    onChange={(e) => setDnReason(e.target.value as any)}
                    style={{ width: "100%", padding: "6px", borderRadius: 4, border: "1px solid var(--border)", fontSize: "0.8rem", backgroundColor: "white", marginTop: 4 }}
                  >
                    <option value="freight">Freight</option>
                    <option value="packing">Packing</option>
                    <option value="penalty">Penalty</option>
                    <option value="correction">Correction</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div className="form-group">
                  <label style={{ fontSize: "0.75rem", fontWeight: "600" }}>Subtotal (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={dnSubtotal}
                    onChange={(e) => setDnSubtotal(e.target.value)}
                    style={{ width: "100%", padding: "6px", borderRadius: 4, border: "1px solid var(--border)", fontSize: "0.8rem", marginTop: 4 }}
                  />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: "0.75rem", fontWeight: "600" }}>CGST (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={dnCgst}
                    onChange={(e) => setDnCgst(e.target.value)}
                    style={{ width: "100%", padding: "6px", borderRadius: 4, border: "1px solid var(--border)", fontSize: "0.8rem", marginTop: 4 }}
                  />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: "0.75rem", fontWeight: "600" }}>SGST (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={dnSgst}
                    onChange={(e) => setDnSgst(e.target.value)}
                    style={{ width: "100%", padding: "6px", borderRadius: 4, border: "1px solid var(--border)", fontSize: "0.8rem", marginTop: 4 }}
                  />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: "0.75rem", fontWeight: "600" }}>IGST (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={dnIgst}
                    onChange={(e) => setDnIgst(e.target.value)}
                    style={{ width: "100%", padding: "6px", borderRadius: 4, border: "1px solid var(--border)", fontSize: "0.8rem", marginTop: 4 }}
                  />
                </div>
              </div>
              <div className="form-group" style={{ marginBottom: 12 }}>
                <label style={{ fontSize: "0.75rem", fontWeight: "600" }}>Debit Notes description / reason info</label>
                <input
                  type="text"
                  placeholder="Packing charges or penalty reasons..."
                  value={dnNotes}
                  onChange={(e) => setDnNotes(e.target.value)}
                  style={{ width: "100%", padding: "6px 10px", borderRadius: 4, border: "1px solid var(--border)", fontSize: "0.85rem", marginTop: 4 }}
                />
              </div>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <AuthButton type="button" variant="secondary" onClick={() => setActiveForm("none")} style={{ width: "auto", height: 30, padding: "0 12px" }}>
                  Cancel
                </AuthButton>
                <AuthButton type="submit" style={{ width: "auto", height: 30, padding: "0 12px", backgroundColor: "#1D4ED8" }}>
                  Issue Debit Note
                </AuthButton>
              </div>
            </form>
          )}

          {activeForm === "apply_credit" && (
            <form onSubmit={handleApplyCredit} style={{ padding: 16, borderRadius: 8, border: "1px solid var(--border)", backgroundColor: "var(--bg-light)", marginBottom: 16 }}>
              <h4 style={{ marginBottom: 10 }}>Apply Outstanding Credit Balance to Finalized Invoice</h4>
              <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1.5fr 1fr", gap: 12, marginBottom: 12 }}>
                <div className="form-group">
                  <label style={{ fontSize: "0.8rem", fontWeight: "600" }}>Select Credit Note</label>
                  <select
                    value={selectedCreditNoteId}
                    onChange={(e) => setSelectedCreditNoteId(e.target.value)}
                    required
                    style={{ width: "100%", padding: "6px", borderRadius: 4, border: "1px solid var(--border)", fontSize: "0.8rem", backgroundColor: "white", marginTop: 4 }}
                  >
                    <option value="">-- Choose Credit Note --</option>
                    {creditNotes.map(cn => (
                      <option key={cn.id} value={cn.id}>
                        {cn.creditNoteNumber} (Bal: ₹{cn.balanceAmount.toFixed(2)})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label style={{ fontSize: "0.8rem", fontWeight: "600" }}>Select Invoice</label>
                  <select
                    value={selectedInvoiceId}
                    onChange={(e) => setSelectedInvoiceId(e.target.value)}
                    required
                    style={{ width: "100%", padding: "6px", borderRadius: 4, border: "1px solid var(--border)", fontSize: "0.8rem", backgroundColor: "white", marginTop: 4 }}
                  >
                    <option value="">-- Choose Finalized Invoice --</option>
                    {outstandingInvoices.map(inv => (
                      <option key={inv.id} value={inv.id}>
                        {inv.invoiceNumber} (Total: ₹{inv.totalAmount.toFixed(2)})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label style={{ fontSize: "0.8rem", fontWeight: "600" }}>Amount to Apply (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={applyAmount}
                    onChange={(e) => setApplyAmount(e.target.value)}
                    style={{ width: "100%", padding: "6px", borderRadius: 4, border: "1px solid var(--border)", fontSize: "0.8rem", marginTop: 4 }}
                  />
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <AuthButton type="button" variant="secondary" onClick={() => setActiveForm("none")} style={{ width: "auto", height: 30, padding: "0 12px" }}>
                  Cancel
                </AuthButton>
                <AuthButton type="submit" style={{ width: "auto", height: 30, padding: "0 12px" }}>
                  Apply Credit Note
                </AuthButton>
              </div>
            </form>
          )}

          {/* Entries Table */}
          <div style={{ marginTop: 8 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
              <thead>
                <tr style={{ borderBottom: "2px solid var(--border)", textAlign: "left", backgroundColor: "var(--bg-light)" }}>
                  <th style={{ padding: "10px 8px" }}>Date</th>
                  <th style={{ padding: "10px 8px" }}>Transaction Description</th>
                  <th style={{ padding: "10px 8px", textAlign: "right" }}>Debit (+)</th>
                  <th style={{ padding: "10px 8px", textAlign: "right" }}>Credit (-)</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => {
                  const amt = entry.amount;
                  return (
                    <tr key={entry.id} style={{ borderBottom: "1px solid var(--border)" }}>
                      <td style={{ padding: "10px 8px" }}>
                        {new Date(entry.entryDate).toLocaleDateString()}
                      </td>
                      <td style={{ padding: "10px 8px" }}>
                        <div style={{ fontWeight: "600", textTransform: "capitalize" }}>
                          {entry.entryType.replace("_", " ")}
                        </div>
                        {entry.notes && (
                          <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
                            {entry.notes}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: "10px 8px", textAlign: "right", color: amt > 0 ? "#EF4444" : "inherit", fontWeight: amt > 0 ? "700" : "normal" }}>
                        {amt > 0 ? `₹${amt.toFixed(2)}` : "-"}
                      </td>
                      <td style={{ padding: "10px 8px", textAlign: "right", color: amt < 0 ? "#10B981" : "inherit", fontWeight: amt < 0 ? "700" : "normal" }}>
                        {amt < 0 ? `₹${Math.abs(amt).toFixed(2)}` : "-"}
                      </td>
                    </tr>
                  );
                })}
                {entries.length === 0 && (
                  <tr>
                    <td colSpan={4} style={{ textAlign: "center", padding: "24px", color: "var(--muted)" }}>
                      No ledger transactions found in the specified date range.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
