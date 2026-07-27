import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Calendar, Download, AlertCircle, CheckCircle2, Search, Eye, ArrowLeft, Truck } from "lucide-react";
import {
  getVendorLedger,
  getVendorLedgerPdf,
  listVendors,
  getVendorOutstanding,
  type Vendor,
  type VendorLedgerEntry
} from "../auth/api";
import { useAuthStore } from "../auth/store";

export function VendorLedgerPage() {
  const session = useAuthStore((state: any) => state.session);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState<string>();

  // ── View mode: "list" = vendor list, "ledger" = ledger detail ──
  const [viewMode, setViewMode] = useState<"list" | "ledger">("list");

  // ── Vendor list state ──
  const [vendorList, setVendorList] = useState<Vendor[]>([]);
  const [vendorPage, setVendorPage] = useState(1);
  const [vendorSearch, setVendorSearch] = useState("");
  const [vendorListLoading, setVendorListLoading] = useState(false);
  const [outstandingMap, setOutstandingMap] = useState<Record<string, number>>({});
  const [outstandingFilter, setOutstandingFilter] = useState<"all" | "payable" | "zero" | "credit">("all");
  const PAGE_SIZE = 10;

  // ── Selected vendor (ledger view) ──
  const [selectedVendorId, setSelectedVendorId] = useState("");
  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null);

  // ── Searchable autocomplete state ──
  const [autocompleteQuery, setAutocompleteQuery] = useState("");
  const [autocompleteResults, setAutocompleteResults] = useState<Vendor[]>([]);
  const [autocompleteOpen, setAutocompleteOpen] = useState(false);
  const [autocompleteLoading, setAutocompleteLoading] = useState(false);
  const autocompleteRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<any>(null);


  // Ledger data
  const [entries, setEntries] = useState<VendorLedgerEntry[]>([]);
  const [openingBalance, setOpeningBalance] = useState(0);
  const [closingBalance, setClosingBalance] = useState(0);
  const [totalDebit, setTotalDebit] = useState(0);
  const [totalCredit, setTotalCredit] = useState(0);

  // Filters
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // ── Vendor list fetch ──
  const fetchVendorList = useCallback(async () => {
    setVendorListLoading(true);
    try {
      let allVendors: Vendor[] = [];
      let page = 1;
      let hasMore = true;

      while (hasMore) {
        const res = await listVendors(page, 100, vendorSearch || undefined);
        allVendors = [...allVendors, ...res.data];
        if (res.data.length < 100 || allVendors.length >= res.meta.total) {
          hasMore = false;
        } else {
          page++;
        }
      }

      setVendorList(allVendors);

      // Fetch outstanding payable from GET /vendors/{id}/outstanding in parallel
      const balanceMap: Record<string, number> = {};
      await Promise.all(
        allVendors.map(async (v) => {
          try {
            const out = await getVendorOutstanding(v.id);
            balanceMap[v.id] = out;
          } catch {
            balanceMap[v.id] = 0;
          }
        })
      );
      setOutstandingMap(balanceMap);
    } catch {
      setError("Failed to load vendors list.");
    } finally {
      setVendorListLoading(false);
    }
  }, [vendorSearch]);

  useEffect(() => {
    if (viewMode === "list") {
      fetchVendorList();
    }
  }, [viewMode, fetchVendorList]);

  // ── Sort → Filter → Paginate on frontend ──
  const processedVendors = useMemo(() => {
    // 1. Sort by outstanding balance descending (highest payable first)
    const sorted = [...vendorList].sort((a, b) => {
      const balA = outstandingMap[a.id] ?? 0;
      const balB = outstandingMap[b.id] ?? 0;
      return balB - balA;
    });

    // 2. Apply filter
    const filtered = sorted.filter((v) => {
      const bal = outstandingMap[v.id] ?? 0;
      switch (outstandingFilter) {
        case "payable": return bal > 0;
        case "zero": return bal === 0;
        case "credit": return bal < 0;
        default: return true;
      }
    });

    return filtered;
  }, [vendorList, outstandingFilter, outstandingMap]);

  const filteredTotal = processedVendors.length;
  const paginatedVendors = useMemo(() => {
    const start = (vendorPage - 1) * PAGE_SIZE;
    return processedVendors.slice(start, start + PAGE_SIZE);
  }, [processedVendors, vendorPage]);

  // ── Autocomplete search with debounce ──
  const handleAutocompleteSearch = (query: string) => {
    setAutocompleteQuery(query);
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!query.trim()) {
      setAutocompleteResults([]);
      setAutocompleteOpen(false);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      setAutocompleteLoading(true);
      try {
        const res = await listVendors(1, 10, query.trim());
        setAutocompleteResults(res.data);
        setAutocompleteOpen(true);
      } catch {
        setAutocompleteResults([]);
      } finally {
        setAutocompleteLoading(false);
      }
    }, 300);
  };

  // Close autocomplete on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (autocompleteRef.current && !autocompleteRef.current.contains(e.target as Node)) {
        setAutocompleteOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // ── Ledger data loader ──
  const loadLedger = async (vendorId: string) => {
    setLoading(true);
    setError(undefined);
    try {
      const res = await getVendorLedger(
        vendorId,
        startDate ? new Date(startDate).toISOString() : undefined,
        endDate ? new Date(endDate).toISOString() : undefined
      );
      setEntries(res.entries);
      setOpeningBalance(res.openingBalance);
      setClosingBalance(res.closingBalance);
      setTotalDebit(res.totalDebit);
      setTotalCredit(res.totalCredit);
    } catch {
      setError("Failed to load Vendor ledger.");
    } finally {
      setLoading(false);
    }
  };

  // ── Select vendor ──
  const selectVendorForLedger = (vendor: Vendor) => {
    setSelectedVendorId(vendor.id);
    setSelectedVendor(vendor);
    setAutocompleteQuery(vendor.name);
    setAutocompleteOpen(false);
    setSuccess(undefined);
    setError(undefined);
    setViewMode("ledger");
    loadLedger(vendor.id);
  };

  // ── Back to vendor list ──
  const handleBackToList = () => {
    setViewMode("list");
    setSelectedVendorId("");
    setSelectedVendor(null);
    setAutocompleteQuery("");
    setEntries([]);
    setOpeningBalance(0);
    setClosingBalance(0);
    setTotalDebit(0);
    setTotalCredit(0);
    setSuccess(undefined);
    setError(undefined);
    setStartDate("");
    setEndDate("");
  };

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedVendorId) {
      loadLedger(selectedVendorId);
    }
  };

  const handleDownloadPdf = async () => {
    if (!selectedVendor) return;
    setError(undefined);
    try {
      const blob = await getVendorLedgerPdf(
        selectedVendor.id,
        startDate ? new Date(startDate).toISOString() : undefined,
        endDate ? new Date(endDate).toISOString() : undefined
      );
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `VENDOR-STATEMENT-${selectedVendor.name.replace(/\s+/g, "_")}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      setError("Failed to download statement PDF.");
    }
  };

  // ════════════════════════════════════════════════════════════════
  // RENDER: VENDOR LIST VIEW
  // ════════════════════════════════════════════════════════════════
  if (viewMode === "list") {
    return (
      <div className="dash-section" style={{ padding: 28, animation: "fadeSlideUp var(--transition-base)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <div>
            <span style={{ fontSize: "0.75rem", textTransform: "uppercase", fontWeight: 700, color: "var(--primary)", letterSpacing: "0.05em" }}>Purchases & Accounts</span>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--text)" }}>Vendor Ledger Book</h2>
            <p style={{ color: "var(--muted)", margin: "4px 0 0", fontSize: "0.9rem" }}>
              Select a vendor to view their Vendor Ledger Statement, track payables, payments, and balances.
            </p>
          </div>
        </div>

        {/* Search Bar + Filter */}
        <div className="search-row" style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <div className="search-wrapper" style={{ flex: 1 }}>
            <span className="search-icon">
              <Search />
            </span>
            <input
              type="text"
              placeholder="Search by vendor name, contact, state, or GSTIN..."
              value={vendorSearch}
              onChange={(e) => {
                setVendorSearch(e.target.value);
                setVendorPage(1);
              }}
            />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <label style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--muted)", whiteSpace: "nowrap" }}>Outstanding:</label>
            <select
              value={outstandingFilter}
              onChange={(e) => {
                setOutstandingFilter(e.target.value as any);
                setVendorPage(1);
              }}
              style={{
                padding: "8px 14px",
                borderRadius: 8,
                border: "1px solid var(--border)",
                fontSize: "0.85rem",
                fontWeight: 600,
                backgroundColor: "white",
                color: "var(--text)",
                cursor: "pointer",
                minWidth: 160,
              }}
            >
              <option value="all">All</option>
              <option value="payable">Payable </option>
              <option value="zero">Zero Balance</option>
              <option value="credit">Credit Balance </option>
            </select>
          </div>
        </div>

        {error && (
          <div className="form-error-banner" style={{ marginBottom: 20 }}>
            <AlertCircle />
            <span>{error}</span>
          </div>
        )}

        {/* Vendor Table */}
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Vendor Name</th>
                <th>Contact</th>
                <th>State</th>
                <th>Outstanding Payable</th>
                <th style={{ textAlign: "right" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {vendorListLoading ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", padding: 24 }}>
                    <span className="btn-spinner" style={{ borderColor: "var(--primary)" }} /> Loading...
                  </td>
                </tr>
              ) : paginatedVendors.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", padding: 24 }}>
                    {vendorList.length === 0
                      ? "No vendors found. Add vendors from the Vendors page to view their Ledger."
                      : "No vendors match the selected filter."}
                  </td>
                </tr>
              ) : (
                paginatedVendors.map((v) => (
                  <tr key={v.id}>
                    <td style={{ fontWeight: 600, color: "var(--text)" }}>{v.name}</td>
                    <td>{v.contact || <span style={{ color: "var(--muted)" }}>None</span>}</td>
                    <td>
                      <span className="badge badge-state">{v.state}</span>
                    </td>
                    <td style={{ fontWeight: 600, color: (outstandingMap[v.id] ?? 0) > 0 ? "var(--danger)" : "var(--success)" }}>
                      ₹{(outstandingMap[v.id] ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </td>
                    <td>
                      <div className="action-buttons" style={{ justifyContent: "flex-end" }}>
                        <button
                          className="btn-action"
                          onClick={() => selectVendorForLedger(v)}
                          aria-label="View Ledger"
                          title="View Vendor Ledger"
                          style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
                        >
                          <Eye size={14} style={{ color: "var(--primary)" }} />
                          <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--primary)" }}>View Ledger</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="pagination-row">
          <span>Showing {paginatedVendors.length} of {filteredTotal} vendors</span>
          <div className="pagination-controls">
            <button
              className="pagination-btn"
              disabled={vendorPage === 1}
              onClick={() => setVendorPage((p) => p - 1)}
            >
              Previous
            </button>
            <button
              className="pagination-btn"
              disabled={vendorPage * PAGE_SIZE >= filteredTotal}
              onClick={() => setVendorPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ════════════════════════════════════════════════════════════════
  // RENDER: LEDGER DETAIL VIEW
  // ════════════════════════════════════════════════════════════════
  return (
    <div className="dash-section" style={{ padding: 28, animation: "fadeSlideUp var(--transition-base)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {/* Back Button */}
          <button
            onClick={handleBackToList}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: 36,
              height: 36,
              borderRadius: 8,
              border: "1px solid var(--border)",
              backgroundColor: "white",
              cursor: "pointer",
              transition: "all 0.2s ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = "var(--bg-light)";
              e.currentTarget.style.borderColor = "var(--primary)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = "white";
              e.currentTarget.style.borderColor = "var(--border)";
            }}
            title="Back to Vendor List"
            aria-label="Back to Vendor List"
          >
            <ArrowLeft size={18} color="var(--text)" />
          </button>
          <div>
            <span style={{ fontSize: "0.75rem", textTransform: "uppercase", fontWeight: 700, color: "var(--primary)", letterSpacing: "0.05em" }}>Purchases & Accounts</span>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--text)" }}>Vendor Ledger Book</h2>
          </div>
        </div>

        {/* Searchable Vendor Autocomplete */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <label style={{ fontSize: "0.85rem", fontWeight: "600", color: "var(--muted)" }}>Search Vendor:</label>
          <div ref={autocompleteRef} style={{ position: "relative", minWidth: 260 }}>
            <div style={{ position: "relative" }}>
              <Search size={16} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "var(--muted)", pointerEvents: "none" }} />
              <input
                type="text"
                value={autocompleteQuery}
                onChange={(e) => handleAutocompleteSearch(e.target.value)}
                onFocus={() => {
                  if (autocompleteQuery.trim() && autocompleteResults.length > 0) {
                    setAutocompleteOpen(true);
                  }
                }}
                placeholder="Search vendor..."
                style={{
                  width: "100%",
                  padding: "8px 12px 8px 34px",
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  fontSize: "0.9rem",
                  fontWeight: "600",
                  backgroundColor: "white",
                  outline: "none",
                  transition: "border-color 0.2s ease",
                }}
              />
              {autocompleteLoading && (
                <span
                  className="btn-spinner"
                  style={{
                    position: "absolute",
                    right: 10,
                    top: "50%",
                    transform: "translateY(-50%)",
                    width: 16,
                    height: 16,
                    borderColor: "var(--primary)",
                  }}
                />
              )}
            </div>

            {/* Autocomplete Dropdown */}
            {autocompleteOpen && autocompleteResults.length > 0 && (
              <div
                style={{
                  position: "absolute",
                  top: "calc(100% + 4px)",
                  left: 0,
                  right: 0,
                  backgroundColor: "white",
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                  boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
                  zIndex: 100,
                  maxHeight: 280,
                  overflowY: "auto",
                }}
              >
                {autocompleteResults.map((v) => (
                  <div
                    key={v.id}
                    onClick={() => selectVendorForLedger(v)}
                    style={{
                      padding: "10px 14px",
                      cursor: "pointer",
                      borderBottom: "1px solid var(--border)",
                      transition: "background-color 0.15s ease",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = "var(--bg-light)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = "white";
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: "0.9rem", color: "var(--text)" }}>
                      {v.name}
                    </div>
                    <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 2 }}>
                      {v.contact || "No contact"} • {v.state}
                      {v.gstin ? ` • ${v.gstin}` : ""}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {autocompleteOpen && autocompleteResults.length === 0 && autocompleteQuery.trim() && !autocompleteLoading && (
              <div
                style={{
                  position: "absolute",
                  top: "calc(100% + 4px)",
                  left: 0,
                  right: 0,
                  backgroundColor: "white",
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                  boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
                  zIndex: 100,
                  padding: "12px 14px",
                  textAlign: "center",
                  color: "var(--muted)",
                  fontSize: "0.85rem",
                }}
              >
                No vendors found
              </div>
            )}
          </div>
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

      {selectedVendor && (
        <>
          {/* Quick Stats Panel */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginBottom: 24 }}>
            <div style={{ padding: 16, borderRadius: 8, backgroundColor: "var(--bg-light)", border: "1px solid var(--border)" }}>
              <div style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "700" }}>OPENING BALANCE</div>
              <div style={{ fontSize: "1.3rem", fontWeight: "800", marginTop: 6 }}>₹{openingBalance.toFixed(2)}</div>
            </div>
            <div style={{ padding: 16, borderRadius: 8, backgroundColor: "var(--bg-light)", border: "1px solid var(--border)" }}>
              <div style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "700" }}>TOTAL DEBITS (+) [PO Liability]</div>
              <div style={{ fontSize: "1.3rem", fontWeight: "800", marginTop: 6, color: "#EF4444" }}>₹{totalDebit.toFixed(2)}</div>
            </div>
            <div style={{ padding: 16, borderRadius: 8, backgroundColor: "var(--bg-light)", border: "1px solid var(--border)" }}>
              <div style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "700" }}>TOTAL CREDITS (-) [Payments]</div>
              <div style={{ fontSize: "1.3rem", fontWeight: "800", marginTop: 6, color: "#10B981" }}>₹{totalCredit.toFixed(2)}</div>
            </div>
            <div style={{ padding: 16, borderRadius: 8, backgroundColor: "var(--primary-light)", border: "1px solid var(--primary-border)" }}>
              <div style={{ fontSize: "0.75rem", color: "var(--primary-dark)", fontWeight: "700" }}>OUTSTANDING PAYABLE</div>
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
            </div>
          </div>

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
                {loading ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: "center", padding: "32px", color: "var(--muted)", backgroundColor: "white" }}>
                      <span className="btn-spinner" style={{ borderColor: "var(--primary)" }} /> Loading ledger entries...
                    </td>
                  </tr>
                ) : (
                  entries.map((entry) => {
                    const amt = entry.amount;
                    const isDebit = amt > 0;
                    const isCredit = amt < 0;

                    return (
                      <tr key={entry.id} style={{ borderBottom: "1px solid var(--border)", backgroundColor: "white" }}>
                        <td style={{ padding: "12px 16px", whiteSpace: "nowrap", verticalAlign: "top" }}>
                          {new Date(entry.entryDate).toLocaleDateString()}
                        </td>
                        <td style={{ padding: "12px 16px" }}>
                          <div style={{ fontWeight: "600", color: "var(--text)", textTransform: "capitalize" }}>
                            {entry.entryType.replace("_", " ")}
                          </div>
                          <div style={{ fontSize: "0.8rem", color: "var(--muted)", marginTop: 2 }}>
                            {entry.entryType === "purchase_order" && entry.referenceNumber
                              ? `Debited for PO ${entry.referenceNumber}`
                              : entry.entryType === "payment" && entry.referenceNumber
                              ? `Payment for PO ${entry.referenceNumber}`
                              : entry.entryType === "payment"
                              ? "Payment made to vendor"
                              : entry.referenceNumber || ""}
                          </div>
                        </td>
                        <td style={{ padding: "12px 16px", textAlign: "right", verticalAlign: "top", color: isDebit ? "#EF4444" : "inherit", fontWeight: isDebit ? "700" : "normal" }}>
                          {isDebit ? `₹${amt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}` : "-"}
                        </td>
                        <td style={{ padding: "12px 16px", textAlign: "right", verticalAlign: "top", color: isCredit ? "#10B981" : "inherit", fontWeight: isCredit ? "700" : "normal" }}>
                          {isCredit ? `₹${Math.abs(amt).toLocaleString("en-IN", { minimumFractionDigits: 2 })}` : "-"}
                        </td>
                      </tr>
                    );
                  })
                )}
                {!loading && entries.length === 0 && (
                  <tr>
                    <td colSpan={4} style={{ textAlign: "center", padding: "32px", color: "var(--muted)", backgroundColor: "white" }}>
                      No ledger transactions found for this vendor.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
