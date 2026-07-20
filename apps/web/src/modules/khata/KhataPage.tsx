import { useState, useEffect } from "react";
import { Calendar, Download, Plus, AlertCircle, FileText, CheckCircle2, BookOpen, Users } from "lucide-react";
import {
  getKhataLedger,
  getKhataLedgerPdf,
  createCreditNote,
  createDebitNote,
  applyCreditNote,
  listCreditNotes,
  listOutstandingInvoices,
  listCustomers,
  type Customer,
  type KhataEntry,
  type CreditNote,
  type Invoice
} from "../auth/api";
import { AuthButton } from "../auth/components/AuthButton";
import { useAuthStore } from "../auth/store";

export function KhataPage() {
  const session = useAuthStore((state: any) => state.session);
  const isAdmin = session?.activeCompany?.role === "admin";

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState<string>();
  
  // Customers list
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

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
  const [dnGstRate, setDnGstRate] = useState("18");
  const [dnNotes, setDnNotes] = useState("");

  const companyState = session?.activeCompany?.state || "Maharashtra";
  const isCustomerIntrastate = selectedCustomer
    ? selectedCustomer.state.toLowerCase().trim() === companyState.toLowerCase().trim()
    : true;

  const sub = parseFloat(dnSubtotal) || 0;
  const rate = parseFloat(dnGstRate) || 0;
  const totalTax = sub * (rate / 100);

  const computedCgst = isCustomerIntrastate ? totalTax / 2 : 0;
  const computedSgst = isCustomerIntrastate ? totalTax / 2 : 0;
  const computedIgst = !isCustomerIntrastate ? totalTax : 0;
  const computedTotal = sub + computedCgst + computedSgst + computedIgst;

  // Apply Credit Form States
  const [selectedCreditNoteId, setSelectedCreditNoteId] = useState("");
  const [creditNotes, setCreditNotes] = useState<CreditNote[]>([]);
  const [outstandingInvoices, setOutstandingInvoices] = useState<Invoice[]>([]);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState("");
  const [applyAmount, setApplyAmount] = useState("");

  // Load customers on mount
  useEffect(() => {
    const loadCustomersList = async () => {
      try {
        const res = await listCustomers(1, 100);
        setCustomers(res.data);
      } catch {
        setError("Failed to load customers list.");
      }
    };
    loadCustomersList();
  }, []);

  const loadLedger = async (customerId: string) => {
    setLoading(true);
    setError(undefined);
    try {
      const res = await getKhataLedger(
        customerId,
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

  const loadAdjustmentData = async (customerId: string) => {
    try {
      const cnList = await listCreditNotes();
      setCreditNotes(cnList.filter(cn => cn.customerId === customerId && cn.status !== "fully_applied"));
      
      const invList = await listOutstandingInvoices(1, 50);
      setOutstandingInvoices(invList.data.filter(inv => inv.customerId === customerId));
    } catch {}
  };

  const handleCustomerChange = (customerId: string) => {
    setSelectedCustomerId(customerId);
    const cust = customers.find(c => c.id === customerId) || null;
    setSelectedCustomer(cust);
    setActiveForm("none");
    setSuccess(undefined);
    setError(undefined);
    if (cust) {
      loadLedger(customerId);
      loadAdjustmentData(customerId);
    } else {
      setEntries([]);
      setOpeningBalance(0);
      setClosingBalance(0);
      setTotalDebit(0);
      setTotalCredit(0);
    }
  };

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedCustomerId) {
      loadLedger(selectedCustomerId);
    }
  };

  const handleDownloadPdf = async () => {
    if (!selectedCustomer) return;
    setError(undefined);
    try {
      const blob = await getKhataLedgerPdf(
        selectedCustomer.id,
        startDate ? new Date(startDate).toISOString() : undefined,
        endDate ? new Date(endDate).toISOString() : undefined
      );
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `STATEMENT-${selectedCustomer.name.replace(/\s+/g, "_")}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      setError("Failed to download statement PDF.");
    }
  };

  const handleCreateCreditNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    const amt = parseFloat(cnAmount);
    if (isNaN(amt) || amt <= 0) {
      setError("Please enter a valid amount.");
      return;
    }
    setLoading(true);
    try {
      await createCreditNote({
        customerId: selectedCustomer.id,
        creditNoteDate: new Date().toISOString(),
        totalAmount: amt,
        notes: cnNotes.trim() || undefined
      });
      setSuccess("Credit Note created successfully!");
      setCnAmount("");
      setCnNotes("");
      setActiveForm("none");
      loadLedger(selectedCustomer.id);
      loadAdjustmentData(selectedCustomer.id);
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to create Credit Note.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateDebitNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;

    if (sub <= 0) {
      setError("Please enter a valid subtotal.");
      return;
    }
    setLoading(true);
    try {
      await createDebitNote({
        customerId: selectedCustomer.id,
        debitNoteDate: new Date().toISOString(),
        reason: dnReason,
        subtotal: sub,
        cgst: computedCgst,
        sgst: computedSgst,
        igst: computedIgst,
        totalAmount: computedTotal,
        notes: dnNotes.trim() || undefined
      });
      setSuccess("Debit Note created successfully!");
      setDnSubtotal("");
      setDnGstRate("18");
      setDnNotes("");
      setActiveForm("none");
      loadLedger(selectedCustomer.id);
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to create Debit Note.");
    } finally {
      setLoading(false);
    }
  };

  const handleApplyCredit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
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
      loadLedger(selectedCustomer.id);
      loadAdjustmentData(selectedCustomer.id);
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to apply Credit Note.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dash-section" style={{ padding: 28, animation: "fadeSlideUp var(--transition-base)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <span style={{ fontSize: "0.75rem", textTransform: "uppercase", fontWeight: 700, color: "var(--primary)", letterSpacing: "0.05em" }}>Accounting</span>
          <h2 style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--text)" }}>Khata Ledger Book</h2>
        </div>

        {/* Customer Selector Dropdown */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <label style={{ fontSize: "0.85rem", fontWeight: "600", color: "var(--muted)" }}>Select Customer:</label>
          <select
            value={selectedCustomerId}
            onChange={(e) => handleCustomerChange(e.target.value)}
            style={{
              padding: "8px 16px",
              borderRadius: 8,
              border: "1px solid var(--border)",
              fontSize: "0.9rem",
              backgroundColor: "white",
              fontWeight: "600",
              minWidth: 220
            }}
          >
            <option value="">-- Choose Customer --</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="dash-notice error" style={{ marginBottom: 20 }}>
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="dash-notice success" style={{ marginBottom: 20 }}>
          <CheckCircle2 size={16} />
          <span>{success}</span>
        </div>
      )}

      {selectedCustomer ? (
        <>
          {/* Quick Stats Panel */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginBottom: 24 }}>
            <div style={{ padding: 16, borderRadius: 8, backgroundColor: "var(--bg-light)", border: "1px solid var(--border)" }}>
              <div style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "700" }}>OPENING BALANCE</div>
              <div style={{ fontSize: "1.3rem", fontWeight: "800", marginTop: 6 }}>₹{openingBalance.toFixed(2)}</div>
            </div>
            <div style={{ padding: 16, borderRadius: 8, backgroundColor: "var(--bg-light)", border: "1px solid var(--border)" }}>
              <div style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "700" }}>TOTAL DEBITS (+)</div>
              <div style={{ fontSize: "1.3rem", fontWeight: "800", marginTop: 6, color: "#EF4444" }}>₹{totalDebit.toFixed(2)}</div>
            </div>
            <div style={{ padding: 16, borderRadius: 8, backgroundColor: "var(--bg-light)", border: "1px solid var(--border)" }}>
              <div style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "700" }}>TOTAL CREDITS (-)</div>
              <div style={{ fontSize: "1.3rem", fontWeight: "800", marginTop: 6, color: "#10B981" }}>₹{totalCredit.toFixed(2)}</div>
            </div>
            <div style={{ padding: 16, borderRadius: 8, backgroundColor: "var(--primary-light)", border: "1px solid var(--primary-border)" }}>
              <div style={{ fontSize: "0.75rem", color: "var(--primary-dark)", fontWeight: "700" }}>OUTSTANDING BALANCE</div>
              <div style={{ fontSize: "1.3rem", fontWeight: "800", marginTop: 6, color: "var(--primary)" }}>₹{closingBalance.toFixed(2)}</div>
            </div>
          </div>

          {/* Filters & Actions Panel */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, marginBottom: 20, flexWrap: "wrap" }}>
            <form onSubmit={handleFilterSubmit} style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Calendar size={16} color="var(--muted)" />
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  style={{ padding: "6px 12px", borderRadius: 6, border: "1px solid var(--border)", fontSize: "0.85rem" }}
                />
              </div>
              <span style={{ fontSize: "0.85rem", color: "var(--muted)" }}>to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                style={{ padding: "6px 12px", borderRadius: 6, border: "1px solid var(--border)", fontSize: "0.85rem" }}
              />
              <button type="submit" className="auth-btn" style={{ width: "auto", height: 34, padding: "0 16px", fontSize: "0.85rem" }}>
                Filter Range
              </button>
            </form>

            <div style={{ display: "flex", gap: 10 }}>
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="auth-btn auth-btn-secondary"
                style={{ width: "auto", height: 36, padding: "0 16px", fontSize: "0.85rem" }}
              >
                <Download size={14} style={{ marginRight: 6, display: "inline" }} /> PDF Statement
              </button>
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveForm(activeForm === "credit_note" ? "none" : "credit_note")}
                    className="auth-btn"
                    style={{ width: "auto", height: 36, padding: "0 16px", fontSize: "0.85rem", backgroundColor: "#D97706" }}
                  >
                    + Credit Note
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveForm(activeForm === "debit_note" ? "none" : "debit_note")}
                    className="auth-btn"
                    style={{ width: "auto", height: 36, padding: "0 16px", fontSize: "0.85rem", backgroundColor: "#2563EB" }}
                  >
                    + Debit Note
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setActiveForm(activeForm === "apply_credit" ? "none" : "apply_credit")}
                className="auth-btn auth-btn-secondary"
                style={{ width: "auto", height: 36, padding: "0 16px", fontSize: "0.85rem" }}
              >
                Apply Credit
              </button>
            </div>
          </div>

          {/* Sub-form Panels */}
          {activeForm === "credit_note" && (
            <form onSubmit={handleCreateCreditNote} style={{ padding: 20, borderRadius: 8, border: "1px solid #F59E0B", backgroundColor: "#FEF3C7", marginBottom: 20 }}>
              <h4 style={{ color: "#B45309", marginBottom: 12 }}>Issue Manual Credit Note (Admin Only)</h4>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 16, marginBottom: 16 }}>
                <div className="form-group">
                  <label style={{ fontSize: "0.85rem", fontWeight: "600" }}>Total Credit Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={cnAmount}
                    onChange={(e) => setCnAmount(e.target.value)}
                    style={{ width: "100%", padding: "8px 12px", borderRadius: 6, border: "1px solid var(--border)", fontSize: "0.9rem", marginTop: 6 }}
                  />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: "0.85rem", fontWeight: "600" }}>Internal Notes</label>
                  <input
                    type="text"
                    placeholder="Provide pricing correction details..."
                    value={cnNotes}
                    onChange={(e) => setCnNotes(e.target.value)}
                    style={{ width: "100%", padding: "8px 12px", borderRadius: 6, border: "1px solid var(--border)", fontSize: "0.9rem", marginTop: 6 }}
                  />
                </div>
              </div>
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <AuthButton type="button" variant="secondary" onClick={() => setActiveForm("none")} style={{ width: "auto", height: 34, padding: "0 16px" }}>
                  Cancel
                </AuthButton>
                <AuthButton type="submit" style={{ width: "auto", height: 34, padding: "0 16px", backgroundColor: "#B45309" }}>
                  Issue Credit
                </AuthButton>
              </div>
            </form>
          )}

          {activeForm === "debit_note" && (
            <form onSubmit={handleCreateDebitNote} style={{ padding: 20, borderRadius: 8, border: "1px solid #3B82F6", backgroundColor: "#DBEAFE", marginBottom: 20 }}>
              <h4 style={{ color: "#1D4ED8", marginBottom: 12 }}>Issue Manual Debit Note (Admin Only)</h4>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 12, marginBottom: 16 }}>
                <div className="form-group">
                  <label style={{ fontSize: "0.85rem", fontWeight: "600" }}>Reason</label>
                  <select
                    value={dnReason}
                    onChange={(e) => setDnReason(e.target.value as any)}
                    style={{ width: "100%", padding: "8px", borderRadius: 6, border: "1px solid var(--border)", fontSize: "0.85rem", backgroundColor: "white", marginTop: 6 }}
                  >
                    <option value="freight">Freight</option>
                    <option value="packing">Packing</option>
                    <option value="penalty">Penalty</option>
                    <option value="correction">Correction</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div className="form-group">
                  <label style={{ fontSize: "0.85rem", fontWeight: "600" }}>Subtotal (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={dnSubtotal}
                    onChange={(e) => setDnSubtotal(e.target.value)}
                    style={{ width: "100%", padding: "8px", borderRadius: 6, border: "1px solid var(--border)", fontSize: "0.85rem", marginTop: 6 }}
                  />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: "0.85rem", fontWeight: "600" }}>GST Rate (%)</label>
                  <select
                    value={dnGstRate}
                    onChange={(e) => setDnGstRate(e.target.value)}
                    style={{ width: "100%", padding: "8px", borderRadius: 6, border: "1px solid var(--border)", fontSize: "0.85rem", backgroundColor: "white", marginTop: 6 }}
                  >
                    <option value="0">0% (Exempt)</option>
                    <option value="5">5%</option>
                    <option value="12">12%</option>
                    <option value="18">18%</option>
                    <option value="28">28%</option>
                  </select>
                </div>
                <div className="form-group">
                  <label style={{ fontSize: "0.85rem", fontWeight: "600" }}>CGST (₹)</label>
                  <input
                    type="text"
                    disabled
                    value={computedCgst.toFixed(2)}
                    style={{ width: "100%", padding: "8px", borderRadius: 6, border: "1px solid var(--border)", fontSize: "0.85rem", backgroundColor: "#F1F5F9", marginTop: 6 }}
                  />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: "0.85rem", fontWeight: "600" }}>SGST (₹)</label>
                  <input
                    type="text"
                    disabled
                    value={computedSgst.toFixed(2)}
                    style={{ width: "100%", padding: "8px", borderRadius: 6, border: "1px solid var(--border)", fontSize: "0.85rem", backgroundColor: "#F1F5F9", marginTop: 6 }}
                  />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: "0.85rem", fontWeight: "600" }}>IGST (₹)</label>
                  <input
                    type="text"
                    disabled
                    value={computedIgst.toFixed(2)}
                    style={{ width: "100%", padding: "8px", borderRadius: 6, border: "1px solid var(--border)", fontSize: "0.85rem", backgroundColor: "#F1F5F9", marginTop: 6 }}
                  />
                </div>
              </div>
              <div className="form-group" style={{ marginBottom: 16 }}>
                <label style={{ fontSize: "0.85rem", fontWeight: "600" }}>Debit Notes details / reference reasons</label>
                <input
                  type="text"
                  placeholder="Packing charges, penalties, or correction reasons..."
                  value={dnNotes}
                  onChange={(e) => setDnNotes(e.target.value)}
                  style={{ width: "100%", padding: "8px 12px", borderRadius: 6, border: "1px solid var(--border)", fontSize: "0.9rem", marginTop: 6 }}
                />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid #CBD5E1", paddingTop: 12, marginTop: 4 }}>
                <div style={{ fontSize: "0.85rem", color: "#1D4ED8" }}>
                  Place of Supply: <span style={{ fontWeight: 700 }}>{selectedCustomer.state}</span> ({isCustomerIntrastate ? "Intra-state" : "Inter-state"}) | Grand Total: <span style={{ fontWeight: 700 }}>₹{computedTotal.toFixed(2)}</span>
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                  <AuthButton type="button" variant="secondary" onClick={() => setActiveForm("none")} style={{ width: "auto", height: 34, padding: "0 16px" }}>
                    Cancel
                  </AuthButton>
                  <AuthButton type="submit" style={{ width: "auto", height: 34, padding: "0 16px", backgroundColor: "#2563EB" }}>
                    Issue Debit Note
                  </AuthButton>
                </div>
              </div>
            </form>
          )}

          {activeForm === "apply_credit" && (
            <form onSubmit={handleApplyCredit} style={{ padding: 20, borderRadius: 8, border: "1px solid var(--border)", backgroundColor: "var(--bg-light)", marginBottom: 20 }}>
              <h4 style={{ marginBottom: 12 }}>Apply Outstanding Credit Balance to Finalized Invoice</h4>
              <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1.5fr 1fr", gap: 16, marginBottom: 16 }}>
                <div className="form-group">
                  <label style={{ fontSize: "0.85rem", fontWeight: "600" }}>Select Credit Note</label>
                  <select
                    value={selectedCreditNoteId}
                    onChange={(e) => setSelectedCreditNoteId(e.target.value)}
                    required
                    style={{ width: "100%", padding: "8px", borderRadius: 6, border: "1px solid var(--border)", fontSize: "0.85rem", backgroundColor: "white", marginTop: 6 }}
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
                  <label style={{ fontSize: "0.85rem", fontWeight: "600" }}>Select Invoice</label>
                  <select
                    value={selectedInvoiceId}
                    onChange={(e) => setSelectedInvoiceId(e.target.value)}
                    required
                    style={{ width: "100%", padding: "8px", borderRadius: 6, border: "1px solid var(--border)", fontSize: "0.85rem", backgroundColor: "white", marginTop: 6 }}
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
                  <label style={{ fontSize: "0.85rem", fontWeight: "600" }}>Amount to Apply (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={applyAmount}
                    onChange={(e) => setApplyAmount(e.target.value)}
                    style={{ width: "100%", padding: "8px", borderRadius: 6, border: "1px solid var(--border)", fontSize: "0.85rem", marginTop: 6 }}
                  />
                </div>
              </div>
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <AuthButton type="button" variant="secondary" onClick={() => setActiveForm("none")} style={{ width: "auto", height: 34, padding: "0 16px" }}>
                  Cancel
                </AuthButton>
                <AuthButton type="submit" style={{ width: "auto", height: 34, padding: "0 16px" }}>
                  Apply Credit Note
                </AuthButton>
              </div>
            </form>
          )}

          {/* Entries Table */}
          <div className="dash-section" style={{ padding: 0, overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
              <thead>
                <tr style={{ borderBottom: "2px solid var(--border)", textAlign: "left", backgroundColor: "var(--bg-light)" }}>
                  <th style={{ padding: "12px 16px" }}>Date</th>
                  <th style={{ padding: "12px 16px" }}>Transaction Description</th>
                  <th style={{ padding: "12px 16px", textAlign: "right" }}>Debit (+)</th>
                  <th style={{ padding: "12px 16px", textAlign: "right" }}>Credit (-)</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => {
                  const amt = entry.amount;
                  return (
                    <tr key={entry.id} style={{ borderBottom: "1px solid var(--border)", backgroundColor: "white" }}>
                      <td style={{ padding: "12px 16px" }}>
                        {new Date(entry.entryDate).toLocaleDateString()}
                      </td>
                      <td style={{ padding: "12px 16px" }}>
                        <div style={{ fontWeight: "700", textTransform: "capitalize", color: "var(--text)" }}>
                          {entry.entryType.replace("_", " ")}
                        </div>
                        {entry.notes && (
                          <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 2 }}>
                            {entry.notes}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: "12px 16px", textAlign: "right", color: amt > 0 ? "#EF4444" : "inherit", fontWeight: amt > 0 ? "700" : "normal" }}>
                        {amt > 0 ? `₹${amt.toFixed(2)}` : "-"}
                      </td>
                      <td style={{ padding: "12px 16px", textAlign: "right", color: amt < 0 ? "#10B981" : "inherit", fontWeight: amt < 0 ? "700" : "normal" }}>
                        {amt < 0 ? `₹${Math.abs(amt).toFixed(2)}` : "-"}
                      </td>
                    </tr>
                  );
                })}
                {entries.length === 0 && (
                  <tr>
                    <td colSpan={4} style={{ textAlign: "center", padding: "32px", color: "var(--muted)", backgroundColor: "white" }}>
                      No ledger transactions found in the specified date range.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div style={{ padding: "60px 20px", textAlign: "center", border: "2px dashed var(--border)", borderRadius: 12, marginTop: 16 }}>
          <Users size={48} color="var(--muted)" style={{ margin: "0 auto 16px" }} />
          <h3 style={{ color: "var(--text)", fontWeight: 700, fontSize: "1.1rem" }}>No Customer Selected</h3>
          <p style={{ color: "var(--muted)", fontSize: "0.9rem", marginTop: 4 }}>
            Please select a customer from the dropdown menu above to view their Khata Ledger Statement, filter dates, and issue adjustments.
          </p>
        </div>
      )}
    </div>
  );
}
