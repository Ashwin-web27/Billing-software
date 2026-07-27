import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  Modal,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BookOpen, Calendar, Plus, X } from "lucide-react-native";
import { getKhataLedger, createCreditNote, createDebitNote, applyCreditNote, listCreditNotes, listOutstandingInvoices, listInvoicePayments, type Customer, type KhataEntry, type CreditNote, type Invoice } from "../api";

interface CustomerLedgerModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: Customer;
}

export function CustomerLedgerModal({ isOpen, onClose, customer }: CustomerLedgerModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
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
  const [dnNotes, setDnNotes] = useState("");

  const [creditNotes, setCreditNotes] = useState<CreditNote[]>([]);
  const [outstandingInvoices, setOutstandingInvoices] = useState<Invoice[]>([]);
  const [selectedCreditNoteId, setSelectedCreditNoteId] = useState("");
  const [selectedInvoiceId, setSelectedInvoiceId] = useState("");
  const [applyAmount, setApplyAmount] = useState("");

  const loadLedger = async () => {
    setLoading(true);
    setError(undefined);
    try {
      const res = await getKhataLedger(customer.id);
      setEntries(res.entries);
      setOpeningBalance(res.openingBalance);
      setClosingBalance(res.closingBalance);
      setTotalDebit(res.totalDebit);
      setTotalCredit(res.totalCredit);
    } catch {
      setError("Failed to load Khata ledger.");
    } finally {
      setLoading(false);
    }
  };

  const loadAdjustmentData = async () => {
    try {
      const cnList = await listCreditNotes();
      setCreditNotes(cnList.filter(cn => cn.customerId === customer.id && cn.status !== "fully_applied"));
      const invList = await listOutstandingInvoices(1, 50);
      const custInvoices = invList.data.filter(inv => inv.customerId === customer.id);

      const ledger = await getKhataLedger(customer.id);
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
            if ((isInvoiceRef || isInvoiceNote) && (e.entryType === "payment" || e.amount < 0)) {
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

  useEffect(() => {
    if (isOpen) {
      loadLedger();
      loadAdjustmentData();
      setActiveForm("none");
    }
  }, [customer, isOpen]);

  const handleCreateCreditNote = async () => {
    const amt = parseFloat(cnAmount);
    if (isNaN(amt) || amt <= 0) {
      Alert.alert("Error", "Please enter a valid positive amount.");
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
      Alert.alert("Success", "Credit Note issued.");
      setCnAmount("");
      setCnNotes("");
      setActiveForm("none");
      loadLedger();
      loadAdjustmentData();
    } catch (err: any) {
      const msg = err.response?.data?.detail?.message || err.response?.data?.message || err.message || "Failed to issue credit note.";
      Alert.alert("Error", msg);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateDebitNote = async () => {
    const sub = parseFloat(dnSubtotal);
    if (isNaN(sub) || sub <= 0) {
      Alert.alert("Error", "Please enter a valid subtotal.");
      return;
    }
    setLoading(true);
    try {
      await createDebitNote({
        customerId: customer.id,
        reason: dnReason,
        subtotal: sub,
        cgst: 0,
        sgst: 0,
        igst: 0,
        totalAmount: sub, // simple total for mobile form
        debitNoteDate: new Date().toISOString(),
        notes: dnNotes.trim() || undefined
      });
      Alert.alert("Success", "Debit Note issued.");
      setDnSubtotal("");
      setDnNotes("");
      setActiveForm("none");
      loadLedger();
    } catch (err: any) {
      const msg = err.response?.data?.detail?.message || err.response?.data?.message || err.message || "Failed to issue debit note.";
      Alert.alert("Error", msg);
    } finally {
      setLoading(false);
    }
  };

  const handleApplyCredit = async () => {
    const amt = parseFloat(applyAmount);
    if (!selectedCreditNoteId || !selectedInvoiceId || isNaN(amt) || amt <= 0) {
      Alert.alert("Error", "Please select credit note, invoice, and enter positive amount.");
      return;
    }
    setLoading(true);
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
      loadLedger();
      loadAdjustmentData();
    } catch (err: any) {
      Alert.alert("Error", err.response?.data?.detail?.message || "Failed to apply credit note.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={isOpen} animationType="slide">
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>{customer.name}'s Ledger</Text>
          <TouchableOpacity onPress={onClose} disabled={loading}>
            <X size={24} color="#0F172A" />
          </TouchableOpacity>
        </View>

        {loading && <ActivityIndicator style={{ marginVertical: 12 }} color="#2563EB" />}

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
            <Text style={[styles.statValue, { color: "#2563EB" }]}>₹{closingBalance.toFixed(2)}</Text>
          </View>
        </View>

        {/* Actions Button Bar */}
        <View style={styles.actionsBar}>
          <TouchableOpacity style={styles.actionTab} onPress={() => setActiveForm(activeForm === "credit_note" ? "none" : "credit_note")}>
            <Text style={styles.actionTabText}>+ Credit</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionTab} onPress={() => setActiveForm(activeForm === "debit_note" ? "none" : "debit_note")}>
            <Text style={styles.actionTabText}>+ Debit</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionTab} onPress={() => setActiveForm(activeForm === "apply_credit" ? "none" : "apply_credit")}>
            <Text style={styles.actionTabText}>Apply Credit</Text>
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
              <Text style={styles.submitBtnText}>Submit Credit</Text>
            </TouchableOpacity>
          </View>
        )}

        {activeForm === "debit_note" && (
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Issue Manual Debit Note</Text>
            <TextInput
              style={styles.input}
              placeholder="Subtotal Amount (₹)"
              keyboardType="numeric"
              value={dnSubtotal}
              onChangeText={setDnSubtotal}
            />
            <TextInput
              style={styles.input}
              placeholder="Description"
              value={dnNotes}
              onChangeText={setDnNotes}
            />
            <TouchableOpacity style={[styles.submitBtn, { backgroundColor: "#2563EB" }]} onPress={handleCreateDebitNote}>
              <Text style={styles.submitBtnText}>Submit Debit</Text>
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
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  header: {
    height: 56,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#FFFFFF",
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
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
    height: 32,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  actionTabText: {
    fontSize: 12,
    color: "#475569",
    fontWeight: "600",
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
    height: 36,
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
