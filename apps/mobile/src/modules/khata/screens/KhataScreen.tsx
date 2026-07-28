import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowLeft,
  BookOpen,
  Eye,
  Filter,
  Menu,
  Search,
  Users,
  X,
  ChevronLeft,
  ChevronRight
} from "lucide-react-native";
import {
  getKhataLedger,
  createCreditNote,
  createDebitNote,
  applyCreditNote,
  listCreditNotes,
  listOutstandingInvoices,
  listInvoicePayments,
  listCustomers,
  getCompanyProfile,
  type Customer,
  type KhataEntry,
  type CreditNote,
  type Invoice
} from "../../auth/api";
import { useAuthStore } from "../../auth/store";

export function KhataScreen({ onOpenMenu }: { onOpenMenu?: () => void }) {
  const session = useAuthStore(state => state.session);
  const isAdmin = session?.activeCompany?.role === "admin";

  // ── View Mode: "list" = Customer Table view, "ledger" = Selected Customer Ledger ──
  const [viewMode, setViewMode] = useState<"list" | "ledger">("list");

  // ── Customer List & Table State ──
  const [customerList, setCustomerList] = useState<Customer[]>([]);
  const [customerListLoading, setCustomerListLoading] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");
  const [outstandingMap, setOutstandingMap] = useState<Record<string, number>>({});
  const [outstandingFilter, setOutstandingFilter] = useState<"all" | "receivable" | "zero" | "credit">("all");
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);
  const [customerPage, setCustomerPage] = useState(1);
  const PAGE_SIZE = 10;

  // ── Selected Customer & Ledger State ──
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [error, setError] = useState<string>();

  // Ledger data
  const [entries, setEntries] = useState<KhataEntry[]>([]);
  const [openingBalance, setOpeningBalance] = useState(0);
  const [closingBalance, setClosingBalance] = useState(0);
  const [totalDebit, setTotalDebit] = useState(0);
  const [totalCredit, setTotalCredit] = useState(0);

  const [activeForm, setActiveForm] = useState<"none" | "credit_note" | "debit_note" | "apply_credit">("none");

  // Adjustments states
  const [cnAmount, setCnAmount] = useState("");
  const [cnNotes, setCnNotes] = useState("");

  const [dnReason, setDnReason] = useState<"freight" | "packing" | "penalty" | "correction" | "other">("freight");
  const [dnSubtotal, setDnSubtotal] = useState("");
  const [dnGstRate, setDnGstRate] = useState("18");
  const [dnNotes, setDnNotes] = useState("");

  const [companyState, setCompanyState] = useState("Maharashtra");

  useEffect(() => {
    const fetchCompany = async () => {
      try {
        const profile = await getCompanyProfile();
        setCompanyState(profile.state || "Maharashtra");
      } catch {
        // Fallback
      }
    };
    fetchCompany();
  }, []);

  // ── Fetch all customers & build outstanding balances map ──
  const fetchCustomerList = useCallback(async () => {
    setCustomerListLoading(true);
    try {
      let allCustomers: Customer[] = [];
      let page = 1;
      let hasMore = true;

      while (hasMore) {
        const res = await listCustomers(page, 100, customerSearch.trim() || undefined);
        allCustomers = [...allCustomers, ...res.data];
        if (res.data.length < 100 || allCustomers.length >= res.meta.total) {
          hasMore = false;
        } else {
          page++;
        }
      }

      setCustomerList(allCustomers);

      // Fetch outstanding (closing balance) for each customer from Khata
      const balanceMap: Record<string, number> = {};
      await Promise.all(
        allCustomers.map(async (c) => {
          try {
            const ledger = await getKhataLedger(c.id);
            balanceMap[c.id] = ledger.closingBalance;
          } catch {
            balanceMap[c.id] = 0;
          }
        })
      );
      setOutstandingMap(balanceMap);
    } catch {
      setError("Failed to load customer list.");
    } finally {
      setCustomerListLoading(false);
    }
  }, [customerSearch]);

  useEffect(() => {
    if (viewMode === "list") {
      fetchCustomerList();
    }
  }, [viewMode, fetchCustomerList]);

  // ── Filter & Paginate Customer List ──
  const processedCustomers = useMemo(() => {
    // 1. Sort by outstanding balance descending
    const sorted = [...customerList].sort((a, b) => {
      const balA = outstandingMap[a.id] ?? 0;
      const balB = outstandingMap[b.id] ?? 0;
      return balB - balA;
    });

    // 2. Apply filter
    return sorted.filter((c) => {
      const bal = outstandingMap[c.id] ?? 0;
      switch (outstandingFilter) {
        case "receivable":
          return bal > 0;
        case "zero":
          return bal === 0;
        case "credit":
          return bal < 0;
        default:
          return true;
      }
    });
  }, [customerList, outstandingFilter, outstandingMap]);

  const totalFilteredCount = processedCustomers.length;
  const totalPages = Math.ceil(totalFilteredCount / PAGE_SIZE) || 1;

  const paginatedCustomers = useMemo(() => {
    const start = (customerPage - 1) * PAGE_SIZE;
    return processedCustomers.slice(start, start + PAGE_SIZE);
  }, [processedCustomers, customerPage]);

  // Reset page when filter changes
  useEffect(() => {
    setCustomerPage(1);
  }, [customerSearch, outstandingFilter]);

  // ── Single Customer Ledger Load ──
  const loadLedger = async (customerId: string) => {
    setLedgerLoading(true);
    setError(undefined);
    try {
      const res = await getKhataLedger(customerId);
      setEntries(res.entries);
      setOpeningBalance(res.openingBalance);
      setClosingBalance(res.closingBalance);
      setTotalDebit(res.totalDebit);
      setTotalCredit(res.totalCredit);
    } catch {
      setError("Failed to load Khata ledger.");
    } finally {
      setLedgerLoading(false);
    }
  };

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

  const [creditNotes, setCreditNotes] = useState<CreditNote[]>([]);
  const [outstandingInvoices, setOutstandingInvoices] = useState<Invoice[]>([]);
  const [selectedCreditNoteId, setSelectedCreditNoteId] = useState("");
  const [selectedInvoiceId, setSelectedInvoiceId] = useState("");
  const [applyAmount, setApplyAmount] = useState("");

  const loadAdjustmentData = async (customerId: string) => {
    try {
      const cnList = await listCreditNotes();
      setCreditNotes(cnList.filter(cn => cn.customerId === customerId && cn.status !== "fully_applied"));
      const invList = await listOutstandingInvoices(1, 50);
      const custInvoices = invList.data.filter(inv => inv.customerId === customerId);

      const ledger = await getKhataLedger(customerId);
      const entries = ledger.entries || [];

      const updatedInvoices = await Promise.all(
        custInvoices.map(async (inv) => {
          let paidFromApi = 0;
          try {
            const payList = await listInvoicePayments(inv.id);
            paidFromApi = payList.reduce((sum, p) => sum + (p.amount || 0), 0);
          } catch {}

          let paidFromKhata = 0;
          entries.forEach((e) => {
            const isInvoiceRef = e.referenceType === "invoice" && e.referenceId === inv.id;
            const isInvoiceNote = Boolean(inv.invoiceNumber && e.notes && e.notes.includes(inv.invoiceNumber));
            if ((isInvoiceRef || isInvoiceNote) && (e.entryType === "payment" || e.entryType === "credit_note_applied" || e.amount < 0)) {
              paidFromKhata += Math.abs(e.amount);
            }
          });

          const totalPaid = Math.max(paidFromApi, paidFromKhata);
          const pending = Math.max(0, inv.totalAmount - totalPaid);

          return {
            ...inv,
            outstandingAmount: pending,
          };
        })
      );

      setOutstandingInvoices(updatedInvoices.filter((inv) => (inv.outstandingAmount ?? 0) > 0.009));
    } catch {}
  };

  // Open specific customer's ledger view
  const handleViewCustomerLedger = (customer: Customer) => {
    setSelectedCustomer(customer);
    setSelectedCustomerId(customer.id);
    setActiveForm("none");
    setError(undefined);
    setViewMode("ledger");
    loadLedger(customer.id);
    loadAdjustmentData(customer.id);
  };

  const handleCreateCreditNote = async () => {
    if (!selectedCustomer) return;
    const amt = parseFloat(cnAmount);
    if (isNaN(amt) || amt <= 0) {
      Alert.alert("Error", "Please enter a valid positive amount.");
      return;
    }
    setLedgerLoading(true);
    try {
      await createCreditNote({
        customerId: selectedCustomer.id,
        creditNoteDate: new Date().toISOString(),
        totalAmount: amt,
        notes: cnNotes.trim() || undefined
      });
      Alert.alert("Success", "Credit Note issued.");
      setCnAmount("");
      setCnNotes("");
      setActiveForm("none");
      loadLedger(selectedCustomer.id);
      loadAdjustmentData(selectedCustomer.id);
    } catch (err: any) {
      const msg = err.response?.data?.detail?.message || err.response?.data?.message || err.message || "Failed to issue credit note.";
      Alert.alert("Error", msg);
    } finally {
      setLedgerLoading(false);
    }
  };

  const handleCreateDebitNote = async () => {
    if (!selectedCustomer) return;
    if (sub <= 0) {
      Alert.alert("Error", "Please enter a valid subtotal.");
      return;
    }
    setLedgerLoading(true);
    try {
      await createDebitNote({
        customerId: selectedCustomer.id,
        reason: dnReason,
        subtotal: sub,
        cgst: computedCgst,
        sgst: computedSgst,
        igst: computedIgst,
        totalAmount: computedTotal,
        debitNoteDate: new Date().toISOString(),
        notes: dnNotes.trim() || undefined
      });
      Alert.alert("Success", "Debit Note issued.");
      setDnSubtotal("");
      setDnGstRate("18");
      setDnNotes("");
      setActiveForm("none");
      loadLedger(selectedCustomer.id);
    } catch (err: any) {
      const msg = err.response?.data?.detail?.message || err.response?.data?.message || err.message || "Failed to issue debit note.";
      Alert.alert("Error", msg);
    } finally {
      setLedgerLoading(false);
    }
  };

  const handleApplyCredit = async () => {
    if (!selectedCustomer) return;
    const amt = parseFloat(applyAmount);
    if (!selectedCreditNoteId || !selectedInvoiceId || isNaN(amt) || amt <= 0) {
      Alert.alert("Error", "Please select credit note, invoice, and enter positive amount.");
      return;
    }
    setLedgerLoading(true);
    try {
      await applyCreditNote(selectedCreditNoteId, {
        invoiceId: selectedInvoiceId,
        amount: amt
      });
      Alert.alert("Success", "Credit applied successfully.");
      setSelectedCreditNoteId("");
      setSelectedInvoiceId("");
      setApplyAmount("");
      setActiveForm("none");
      loadLedger(selectedCustomer.id);
      loadAdjustmentData(selectedCustomer.id);
    } catch (err: any) {
      Alert.alert("Error", err.response?.data?.detail?.message || "Failed to apply credit note.");
    } finally {
      setLedgerLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* App Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity onPress={onOpenMenu} style={styles.menuBtn}>
            <Menu color="#1E293B" size={24} />
          </TouchableOpacity>

          {viewMode === "ledger" ? (
            <TouchableOpacity
              onPress={() => setViewMode("list")}
              style={styles.backBtn}
            >
              <ArrowLeft color="#2563EB" size={18} />
              <Text style={styles.backBtnText}>Customer List</Text>
            </TouchableOpacity>
          ) : (
            <View>
              <Text style={styles.headerSubtitle}>ACCOUNTING</Text>
              <Text style={styles.headerTitle}>Khata Ledger Book</Text>
            </View>
          )}
        </View>
      </View>

      {/* VIEW MODE 1: CUSTOMER TABLE LIST (Matches Web App Page) */}
      {viewMode === "list" && (
        <ScrollView style={styles.contentScrollView}>
          {/* Header Card */}
          <View style={styles.titleCard}>
            <Text style={styles.cardCategory}>ACCOUNTING</Text>
            <Text style={styles.cardTitle}>Khata Ledger Book</Text>
            <Text style={styles.cardSubtitle}>
              Select a customer to view their Khata Ledger Statement, filter dates, and issue adjustments.
            </Text>
          </View>

          {/* Controls: Search Bar & Outstanding Filter */}
          <View style={styles.controlsRow}>
            {/* Search Input */}
            <View style={styles.searchBox}>
              <Search size={16} color="#94A3B8" style={{ marginRight: 8 }} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search by name, mobile, email, or GSTIN..."
                placeholderTextColor="#94A3B8"
                value={customerSearch}
                onChangeText={setCustomerSearch}
              />
            </View>

            {/* Filter Selector Button */}
            <TouchableOpacity
              style={styles.filterBtn}
              onPress={() => setShowFilterDropdown(!showFilterDropdown)}
            >
              <Filter size={14} color="#475569" style={{ marginRight: 6 }} />
              <Text style={styles.filterBtnText}>
                Outstanding: <Text style={{ fontWeight: "700" }}>{outstandingFilter.toUpperCase()}</Text>
              </Text>
            </TouchableOpacity>
          </View>

          {/* Dropdown Options */}
          {showFilterDropdown && (
            <View style={styles.dropdownBox}>
              {(["all", "receivable", "zero", "credit"] as const).map((filterOpt) => (
                <TouchableOpacity
                  key={filterOpt}
                  style={[
                    styles.dropdownItem,
                    outstandingFilter === filterOpt && styles.dropdownItemActive
                  ]}
                  onPress={() => {
                    setOutstandingFilter(filterOpt);
                    setShowFilterDropdown(false);
                  }}
                >
                  <Text
                    style={[
                      styles.dropdownItemText,
                      outstandingFilter === filterOpt && styles.dropdownItemTextActive
                    ]}
                  >
                    {filterOpt === "all" ? "All Customers" : filterOpt.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {customerListLoading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color="#2563EB" />
              <Text style={styles.loadingText}>Loading Khata customers...</Text>
            </View>
          ) : (
            <View style={styles.tableCard}>
              {/* Horizontal Scrollable Table */}
              <ScrollView horizontal showsHorizontalScrollIndicator={true}>
                <View style={{ minWidth: 620 }}>
                  {/* Table Header Row */}
                  <View style={styles.tableHeaderRow}>
                    <Text style={[styles.th, { width: 140 }]}>CUSTOMER NAME</Text>
                    <Text style={[styles.th, { width: 110 }]}>CONTACT</Text>
                    <Text style={[styles.th, { width: 120 }]}>STATE</Text>
                    <Text style={[styles.th, { width: 150 }]}>OUTSTANDING BALANCE</Text>
                    <Text style={[styles.th, { width: 90, textAlign: "center" }]}>ACTION</Text>
                  </View>

                  {/* Table Body Rows */}
                  {paginatedCustomers.length > 0 ? (
                    paginatedCustomers.map((cust) => {
                      const bal = outstandingMap[cust.id] ?? 0;
                      return (
                        <View key={cust.id} style={styles.tableBodyRow}>
                          {/* Name */}
                          <View style={{ width: 140, justifyContent: "center" }}>
                            <Text style={styles.tdName} numberOfLines={1}>
                              {cust.name}
                            </Text>
                          </View>

                          {/* Contact */}
                          <View style={{ width: 110, justifyContent: "center" }}>
                            <Text style={styles.tdText} numberOfLines={1}>
                              {cust.contact || "None"}
                            </Text>
                          </View>

                          {/* State Pill */}
                          <View style={{ width: 120, justifyContent: "center" }}>
                            <View style={styles.stateBadge}>
                              <Text style={styles.stateBadgeText} numberOfLines={1}>
                                {(cust.state || "MAHARASHTRA").toUpperCase()}
                              </Text>
                            </View>
                          </View>

                          {/* Outstanding Balance */}
                          <View style={{ width: 150, justifyContent: "center" }}>
                            <Text
                              style={[
                                styles.tdBalance,
                                {
                                  color:
                                    bal < 0
                                      ? "#10B981"
                                      : bal > 0
                                      ? "#EF4444"
                                      : "#64748B"
                                }
                              ]}
                            >
                              ₹{bal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </Text>
                          </View>

                          {/* Action Button: Eye View */}
                          <View style={{ width: 90, alignItems: "center", justifyContent: "center" }}>
                            <TouchableOpacity
                              style={styles.viewBtn}
                              onPress={() => handleViewCustomerLedger(cust)}
                            >
                              <Eye size={14} color="#2563EB" style={{ marginRight: 4 }} />
                              <Text style={styles.viewBtnText}>View</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      );
                    })
                  ) : (
                    <View style={styles.emptyTableBox}>
                      <Users size={32} color="#94A3B8" />
                      <Text style={styles.emptyTableText}>No matching customers found.</Text>
                    </View>
                  )}
                </View>
              </ScrollView>

              {/* Table Footer Pagination */}
              <View style={styles.tableFooter}>
                <Text style={styles.footerText}>
                  Showing {paginatedCustomers.length} of {totalFilteredCount} customers
                </Text>
                <View style={styles.paginationBox}>
                  <TouchableOpacity
                    disabled={customerPage <= 1}
                    style={[styles.pageBtn, customerPage <= 1 && styles.pageBtnDisabled]}
                    onPress={() => setCustomerPage((prev) => Math.max(1, prev - 1))}
                  >
                    <ChevronLeft size={14} color={customerPage <= 1 ? "#94A3B8" : "#1E293B"} />
                    <Text style={[styles.pageBtnText, customerPage <= 1 && styles.pageBtnTextDisabled]}>
                      Previous
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    disabled={customerPage >= totalPages}
                    style={[styles.pageBtn, customerPage >= totalPages && styles.pageBtnDisabled]}
                    onPress={() => setCustomerPage((prev) => Math.min(totalPages, prev + 1))}
                  >
                    <Text style={[styles.pageBtnText, customerPage >= totalPages && styles.pageBtnTextDisabled]}>
                      Next
                    </Text>
                    <ChevronRight size={14} color={customerPage >= totalPages ? "#94A3B8" : "#1E293B"} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </ScrollView>
      )}

      {/* VIEW MODE 2: CUSTOMER KHATA LEDGER DETAIL STATEMENT */}
      {viewMode === "ledger" && selectedCustomer && (
        <View style={{ flex: 1 }}>
          {/* Customer Detail Banner */}
          <View style={styles.customerBanner}>
            <Text style={styles.bannerCustomerName}>{selectedCustomer.name}</Text>
            <Text style={styles.bannerCustomerSub}>
              {selectedCustomer.billingAddress || "No billing address"} • {selectedCustomer.state || "State N/A"}
            </Text>
          </View>

          {ledgerLoading && <ActivityIndicator style={{ marginVertical: 12 }} color="#2563EB" />}

          {/* Stats Panel */}
          <View style={styles.statsPanel}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Total Debits (+)</Text>
              <Text style={[styles.statValue, { color: "#EF4444" }]}>₹{totalDebit.toFixed(2)}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Total Credits (-)</Text>
              <Text style={[styles.statValue, { color: "#10B981" }]}>₹{totalCredit.toFixed(2)}</Text>
            </View>
            <View style={[styles.statCard, { borderRightWidth: 0 }]}>
              <Text style={styles.statLabel}>Outstanding</Text>
              <Text style={[styles.statValue, { color: closingBalance < 0 ? "#10B981" : "#2563EB" }]}>
                ₹{closingBalance.toFixed(2)}
              </Text>
            </View>
          </View>

          {/* Actions Bar */}
          <View style={styles.actionsBar}>
            <TouchableOpacity
              style={[styles.actionTab, activeForm === "credit_note" && styles.actionTabActive]}
              onPress={() => setActiveForm(activeForm === "credit_note" ? "none" : "credit_note")}
            >
              <Text style={[styles.actionTabText, activeForm === "credit_note" && styles.actionTabTextActive]}>
                + Credit Note
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionTab, activeForm === "debit_note" && styles.actionTabActive]}
              onPress={() => setActiveForm(activeForm === "debit_note" ? "none" : "debit_note")}
            >
              <Text style={[styles.actionTabText, activeForm === "debit_note" && styles.actionTabTextActive]}>
                + Debit Note
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionTab, activeForm === "apply_credit" && styles.actionTabActive]}
              onPress={() => setActiveForm(activeForm === "apply_credit" ? "none" : "apply_credit")}
            >
              <Text style={[styles.actionTabText, activeForm === "apply_credit" && styles.actionTabTextActive]}>
                Apply Credit
              </Text>
            </TouchableOpacity>
          </View>

          {/* Dynamic Forms */}
          {activeForm === "credit_note" && (
            <View style={styles.formCard}>
              <Text style={styles.formTitle}>Issue Manual Credit Note</Text>
              <TextInput
                style={styles.input}
                placeholder="Amount (₹)"
                keyboardType="numeric"
                value={cnAmount}
                onChangeText={setCnAmount}
              />
              <TextInput
                style={styles.input}
                placeholder="Internal Notes"
                value={cnNotes}
                onChangeText={setCnNotes}
              />
              <TouchableOpacity style={styles.submitBtn} onPress={handleCreateCreditNote}>
                <Text style={styles.submitBtnText}>Submit Credit Note</Text>
              </TouchableOpacity>
            </View>
          )}

          {activeForm === "debit_note" && (
            <View style={styles.formCard}>
              <Text style={styles.formTitle}>Issue Manual Debit Note</Text>

              <Text style={styles.dropdownLabel}>Debit Reason</Text>
              <ScrollView horizontal style={{ marginVertical: 6 }} showsHorizontalScrollIndicator={false}>
                {(["freight", "packing", "penalty", "correction", "other"] as const).map((r) => (
                  <TouchableOpacity
                    key={r}
                    style={[styles.selectorItem, dnReason === r && styles.selectorItemActive]}
                    onPress={() => setDnReason(r)}
                  >
                    <Text style={[styles.selectorItemText, dnReason === r && styles.selectorItemTextActive]}>
                      {r.replace("_", " ").toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <TextInput
                style={styles.input}
                placeholder="Subtotal Amount (₹)"
                keyboardType="numeric"
                value={dnSubtotal}
                onChangeText={setDnSubtotal}
              />

              <Text style={styles.dropdownLabel}>GST Rate</Text>
              <ScrollView horizontal style={{ marginVertical: 6 }} showsHorizontalScrollIndicator={false}>
                {["0", "5", "12", "18", "28"].map((r) => (
                  <TouchableOpacity
                    key={r}
                    style={[styles.selectorItem, dnGstRate === r && styles.selectorItemActive]}
                    onPress={() => setDnGstRate(r)}
                  >
                    <Text style={[styles.selectorItemText, dnGstRate === r && styles.selectorItemTextActive]}>
                      {r}%
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <View style={{ backgroundColor: "#F1F5F9", padding: 10, borderRadius: 6, marginBottom: 12 }}>
                <Text style={{ fontSize: 12, color: "#475569" }}>
                  Place of Supply: <Text style={{ fontWeight: "700" }}>{selectedCustomer.state || "N/A"}</Text> ({isCustomerIntrastate ? "Intra-state" : "Inter-state"})
                </Text>
                <Text style={{ fontSize: 12, color: "#475569", marginTop: 4 }}>
                  CGST: ₹{computedCgst.toFixed(2)} | SGST: ₹{computedSgst.toFixed(2)} | IGST: ₹{computedIgst.toFixed(2)}
                </Text>
                <Text style={{ fontSize: 14, color: "#1E3A8A", fontWeight: "700", marginTop: 6 }}>
                  Grand Total: ₹{computedTotal.toFixed(2)}
                </Text>
              </View>

              <TextInput
                style={styles.input}
                placeholder="Description / notes..."
                value={dnNotes}
                onChangeText={setDnNotes}
              />

              <TouchableOpacity style={[styles.submitBtn, { backgroundColor: "#2563EB" }]} onPress={handleCreateDebitNote}>
                <Text style={styles.submitBtnText}>Submit Debit Note</Text>
              </TouchableOpacity>
            </View>
          )}

          {activeForm === "apply_credit" && (
            <View style={styles.formCard}>
              <Text style={styles.formTitle}>Apply Outstanding Credit</Text>

              <Text style={styles.dropdownLabel}>Select Credit Note</Text>
              <ScrollView horizontal style={{ marginVertical: 6 }}>
                {creditNotes.map(cn => (
                  <TouchableOpacity
                    key={cn.id}
                    style={[styles.selectorItem, selectedCreditNoteId === cn.id && styles.selectorItemActive]}
                    onPress={() => setSelectedCreditNoteId(cn.id)}
                  >
                    <Text style={[styles.selectorItemText, selectedCreditNoteId === cn.id && styles.selectorItemTextActive]}>
                      {cn.creditNoteNumber} (₹{cn.balanceAmount})
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.dropdownLabel}>Select Outstanding Invoice</Text>
              <ScrollView horizontal style={{ marginVertical: 6 }}>
                {outstandingInvoices.map(inv => (
                  <TouchableOpacity
                    key={inv.id}
                    style={[styles.selectorItem, selectedInvoiceId === inv.id && styles.selectorItemActive]}
                    onPress={() => setSelectedInvoiceId(inv.id)}
                  >
                    <Text style={[styles.selectorItemText, selectedInvoiceId === inv.id && styles.selectorItemTextActive]}>
                      {inv.invoiceNumber} (Pending: ₹{(inv.outstandingAmount ?? inv.totalAmount).toFixed(2)} | Total: ₹{inv.totalAmount.toFixed(2)})
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <TextInput
                style={[styles.input, { marginTop: 10 }]}
                placeholder="Amount to Apply (₹)"
                keyboardType="numeric"
                value={applyAmount}
                onChangeText={setApplyAmount}
              />

              <TouchableOpacity style={styles.submitBtn} onPress={handleApplyCredit}>
                <Text style={styles.submitBtnText}>Apply Balance</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Transactions List */}
          <FlatList
            data={entries}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => {
              const amt = item.amount;
              return (
                <View style={styles.entryRow}>
                  <View style={{ flex: 2 }}>
                    <Text style={styles.entryType}>{item.entryType.replace("_", " ").toUpperCase()}</Text>
                    <Text style={styles.entryDate}>{new Date(item.entryDate).toLocaleDateString()}</Text>
                    {item.notes && <Text style={styles.entryNotes}>{item.notes}</Text>}
                  </View>
                  <View style={{ flex: 1, alignItems: "flex-end", justifyContent: "center" }}>
                    <Text style={[styles.entryAmount, { color: amt > 0 ? "#EF4444" : "#10B981" }]}>
                      {amt > 0 ? `+ ₹${amt.toFixed(2)}` : `- ₹${Math.abs(amt).toFixed(2)}`}
                    </Text>
                  </View>
                </View>
              );
            }}
            ListEmptyComponent={
              <View style={{ padding: 32, alignItems: "center" }}>
                <Text style={{ color: "#64748B" }}>No transactions loaded.</Text>
              </View>
            }
          />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#FFFFFF",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  menuBtn: {
    marginRight: 12,
  },
  headerSubtitle: {
    fontSize: 9,
    fontWeight: "800",
    color: "#2563EB",
    letterSpacing: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 4,
    paddingHorizontal: 8,
    backgroundColor: "#EFF6FF",
    borderRadius: 6,
  },
  backBtnText: {
    color: "#2563EB",
    fontWeight: "700",
    fontSize: 13,
    marginLeft: 4,
  },
  contentScrollView: {
    flex: 1,
    padding: 14,
  },
  titleCard: {
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 12,
  },
  cardCategory: {
    fontSize: 10,
    fontWeight: "800",
    color: "#2563EB",
    letterSpacing: 1,
    marginBottom: 2,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 12,
    color: "#64748B",
    lineHeight: 17,
  },
  controlsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
  },
  searchBox: {
    flex: 1,
    height: 38,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 8,
    paddingHorizontal: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 12,
    color: "#0F172A",
  },
  filterBtn: {
    height: 38,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 8,
    paddingHorizontal: 10,
  },
  filterBtnText: {
    fontSize: 12,
    color: "#334155",
  },
  dropdownBox: {
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    marginBottom: 12,
    overflow: "hidden",
  },
  dropdownItem: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  dropdownItemActive: {
    backgroundColor: "#EFF6FF",
  },
  dropdownItemText: {
    fontSize: 12,
    color: "#334155",
  },
  dropdownItemTextActive: {
    color: "#2563EB",
    fontWeight: "700",
  },
  loadingBox: {
    padding: 32,
    alignItems: "center",
  },
  loadingText: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 8,
  },
  tableCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    overflow: "hidden",
    marginBottom: 24,
  },
  tableHeaderRow: {
    flexDirection: "row",
    backgroundColor: "#F8FAFC",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  th: {
    fontSize: 11,
    fontWeight: "700",
    color: "#475569",
    letterSpacing: 0.5,
  },
  tableBodyRow: {
    flexDirection: "row",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    alignItems: "center",
  },
  tdName: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F172A",
  },
  tdText: {
    fontSize: 12,
    color: "#64748B",
  },
  stateBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  stateBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#475569",
  },
  tdBalance: {
    fontSize: 13,
    fontWeight: "700",
  },
  viewBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    backgroundColor: "#EFF6FF",
  },
  viewBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#2563EB",
  },
  emptyTableBox: {
    padding: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTableText: {
    fontSize: 13,
    color: "#94A3B8",
    marginTop: 8,
  },
  tableFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 12,
    backgroundColor: "#F8FAFC",
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
  },
  footerText: {
    fontSize: 11,
    color: "#64748B",
  },
  paginationBox: {
    flexDirection: "row",
    gap: 8,
  },
  pageBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    backgroundColor: "#FFFFFF",
  },
  pageBtnDisabled: {
    borderColor: "#E2E8F0",
    backgroundColor: "#F8FAFC",
  },
  pageBtnText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#1E293B",
    marginHorizontal: 2,
  },
  pageBtnTextDisabled: {
    color: "#94A3B8",
  },
  customerBanner: {
    backgroundColor: "#1E293B",
    padding: 14,
  },
  bannerCustomerName: {
    fontSize: 16,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  bannerCustomerSub: {
    fontSize: 11,
    color: "#94A3B8",
    marginTop: 2,
  },
  statsPanel: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderColor: "#E2E8F0",
    paddingVertical: 12,
  },
  statCard: {
    flex: 1,
    alignItems: "center",
    borderRightWidth: 1,
    borderColor: "#F1F5F9",
  },
  statLabel: {
    fontSize: 10,
    color: "#64748B",
    fontWeight: "600",
    textTransform: "uppercase",
  },
  statValue: {
    fontSize: 13,
    fontWeight: "700",
    marginTop: 4,
  },
  actionsBar: {
    flexDirection: "row",
    padding: 8,
    gap: 8,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderColor: "#E2E8F0",
  },
  actionTab: {
    flex: 1,
    height: 34,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  actionTabActive: {
    backgroundColor: "#EFF6FF",
    borderColor: "#2563EB",
  },
  actionTabText: {
    fontSize: 12,
    color: "#475569",
    fontWeight: "600",
  },
  actionTabTextActive: {
    color: "#2563EB",
    fontWeight: "700",
  },
  formCard: {
    backgroundColor: "#FFFFFF",
    padding: 14,
    margin: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  formTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 8,
  },
  input: {
    height: 38,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 6,
    paddingHorizontal: 8,
    fontSize: 13,
    color: "#0F172A",
    backgroundColor: "#F8FAFC",
    marginBottom: 8,
  },
  submitBtn: {
    height: 36,
    borderRadius: 6,
    backgroundColor: "#D97706",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  submitBtnText: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 13,
  },
  dropdownLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#475569",
    marginTop: 4,
  },
  selectorItem: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    backgroundColor: "#F8FAFC",
    marginRight: 6,
  },
  selectorItemActive: {
    backgroundColor: "#EFF6FF",
    borderColor: "#2563EB",
  },
  selectorItemText: {
    fontSize: 11,
    color: "#475569",
  },
  selectorItemTextActive: {
    color: "#2563EB",
    fontWeight: "600",
  },
  entryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    padding: 12,
    borderBottomWidth: 1,
    borderColor: "#F1F5F9",
  },
  entryType: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1E293B",
  },
  entryDate: {
    fontSize: 10,
    color: "#94A3B8",
    marginTop: 2,
  },
  entryNotes: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 4,
  },
  entryAmount: {
    fontSize: 13,
    fontWeight: "700",
  },
});
