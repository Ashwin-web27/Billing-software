import React, { useEffect, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Alert,
  SafeAreaView,
} from "react-native";
import {
  Plus,
  Search,
  Receipt,
  Tag,
  FileText,
  Trash2,
  Edit2,
  Eye,
  X,
  RefreshCw,
  Menu,
} from "lucide-react-native";

import {
  listExpenses,
  createExpense,
  updateExpense,
  deleteExpense,
  restoreExpense,
  listExpenseCategories,
  createExpenseCategory,
  deleteExpenseCategory,
  listVendors,
  type Expense,
  type ExpenseCategory,
  type Vendor,
} from "../../auth/api";
import { useAuthStore } from "../../auth/store";

const PAYMENT_METHODS = ["Cash", "UPI", "Bank Transfer", "Cheque", "Credit Card", "Debit Card", "Other"];

export function ExpensesScreen({ onOpenMenu }: { onOpenMenu?: () => void }) {
  const session = useAuthStore((state) => state.session);
  const isAdmin = session?.activeCompany?.role === "admin";

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Search & Filter
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedPayment, setSelectedPayment] = useState("");

  // Modals
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [viewingExpense, setViewingExpense] = useState<Expense | null>(null);
  const [showCategoryModal, setShowCategoryModal] = useState(false);

  // Form states
  const [formCategoryId, setFormCategoryId] = useState("");
  const [formVendorId, setFormVendorId] = useState("");
  const [formExpenseDate, setFormExpenseDate] = useState(new Date().toISOString().split("T")[0]);
  const [formAmount, setFormAmount] = useState("");
  const [formPaymentMethod, setFormPaymentMethod] = useState("Cash");
  const [formNotes, setFormNotes] = useState("");
  const [formSubmitting, setFormSubmitting] = useState(false);

  // Category modal states
  const [newCatName, setNewCatName] = useState("");
  const [newCatDesc, setNewCatDesc] = useState("");

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    setLoading(true);
    await Promise.all([fetchCategories(), fetchVendors(), fetchExpensesList()]);
    setLoading(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchExpensesList();
    setRefreshing(false);
  };

  const fetchCategories = async () => {
    try {
      const data = await listExpenseCategories();
      setCategories(data);
    } catch (err) {
      console.error("Failed fetching categories", err);
    }
  };

  const fetchVendors = async () => {
    try {
      const res = await listVendors(1, 100);
      setVendors(res.data);
    } catch (err) {
      console.error("Failed fetching vendors", err);
    }
  };

  const fetchExpensesList = async () => {
    try {
      const res = await listExpenses({
        page: 1,
        limit: 50,
        search: search.trim() || undefined,
        categoryId: selectedCategory || undefined,
        paymentMethod: selectedPayment || undefined,
      });
      setExpenses(res.items);
    } catch (err) {
      console.error("Failed fetching expenses", err);
    }
  };

  const resetForm = () => {
    setEditingExpense(null);
    setFormCategoryId(categories[0]?.id || "");
    setFormVendorId("");
    setFormExpenseDate(new Date().toISOString().split("T")[0]);
    setFormAmount("");
    setFormPaymentMethod("Cash");
    setFormNotes("");
  };

  const handleOpenCreate = () => {
    resetForm();
    setShowFormModal(true);
  };

  const handleOpenEdit = (exp: Expense) => {
    setEditingExpense(exp);
    setFormCategoryId(exp.category_id);
    setFormVendorId(exp.vendor_id || "");
    setFormExpenseDate(exp.expense_date.split("T")[0]);
    setFormAmount(String(exp.amount));
    setFormPaymentMethod(exp.payment_method);
    setFormNotes(exp.notes || "");
    setShowFormModal(true);
  };

  const handleSaveExpense = async () => {
    if (!formCategoryId) {
      Alert.alert("Required", "Please select an expense category.");
      return;
    }
    const amt = parseFloat(formAmount);
    if (isNaN(amt) || amt <= 0) {
      Alert.alert("Invalid Amount", "Please enter a valid amount greater than zero.");
      return;
    }

    setFormSubmitting(true);
    try {
      if (editingExpense) {
        await updateExpense(editingExpense.id, {
          category_id: formCategoryId,
          vendor_id: formVendorId || undefined,
          expense_date: new Date(formExpenseDate).toISOString(),
          amount: amt,
          payment_method: formPaymentMethod,
          notes: formNotes || undefined,
        });
        Alert.alert("Success", `Expense updated successfully.`);
      } else {
        await createExpense({
          category_id: formCategoryId,
          vendor_id: formVendorId || undefined,
          expense_date: new Date(formExpenseDate).toISOString(),
          amount: amt,
          payment_method: formPaymentMethod,
          notes: formNotes || undefined,
        });
        Alert.alert("Success", `Expense recorded successfully.`);
      }
      setShowFormModal(false);
      resetForm();
      fetchExpensesList();
    } catch (err: any) {
      Alert.alert("Error", err?.response?.data?.detail?.message || "Failed saving expense.");
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleDeleteExpense = async (exp: Expense) => {
    if (!isAdmin) return;
    Alert.alert(
      "Confirm Delete",
      `Are you sure you want to delete ${exp.expense_number}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteExpense(exp.id);
              fetchExpensesList();
            } catch (err: any) {
              Alert.alert("Error", err?.response?.data?.detail?.message || "Delete failed.");
            }
          },
        },
      ]
    );
  };

  const handleCreateCategory = async () => {
    if (!newCatName.trim()) {
      Alert.alert("Required", "Please enter a category name.");
      return;
    }
    try {
      await createExpenseCategory(newCatName.trim(), newCatDesc.trim() || undefined);
      setNewCatName("");
      setNewCatDesc("");
      fetchCategories();
      Alert.alert("Success", "Category created.");
    } catch (err: any) {
      Alert.alert("Error", err?.response?.data?.detail?.message || "Failed creating category.");
    }
  };

  const activeExpenses = expenses.filter((e) => e.status === "ACTIVE");
  const totalSum = activeExpenses.reduce((acc, e) => acc + e.amount, 0);

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          {onOpenMenu && (
            <TouchableOpacity onPress={onOpenMenu} style={{ marginRight: 12, padding: 4 }}>
              <Menu color="#0F172A" size={24} />
            </TouchableOpacity>
          )}
          <View>
            <Text style={styles.headerTitle}>Expense Tracker</Text>
            <Text style={styles.headerSubtitle}>Operational Expenses & Receipts</Text>
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {isAdmin && (
            <TouchableOpacity style={styles.categoryBtn} onPress={() => setShowCategoryModal(true)}>
              <Tag size={18} color="#2563EB" />
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.addBtn} onPress={handleOpenCreate}>
            <Plus size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2563EB" />}
      >
        {/* Total Summary Card */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryLeft}>
            <Text style={styles.summaryLabel}>Total Expenses</Text>
            <Text style={styles.summaryValue}>
              ₹{totalSum.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </Text>
          </View>
          <View style={styles.summaryRight}>
            <View style={styles.iconCircle}>
              <Receipt size={18} color="#EF4444" />
            </View>
            <Text style={styles.summarySub}>{activeExpenses.length} Records</Text>
          </View>
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <Search size={18} color="#94A3B8" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search expense #, category, notes..."
            placeholderTextColor="#94A3B8"
            value={search}
            onChangeText={(txt) => {
              setSearch(txt);
              fetchExpensesList();
            }}
          />
        </View>

        {/* Expenses List */}
        {loading && !refreshing ? (
          <ActivityIndicator size="large" color="#2563EB" style={{ marginTop: 40 }} />
        ) : expenses.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Receipt size={48} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No Expenses Recorded</Text>
            <Text style={styles.emptySub}>Tap '+' button above to record your operational expenses.</Text>
          </View>
        ) : (
          expenses.map((exp) => (
            <TouchableOpacity
              key={exp.id}
              style={styles.expenseCard}
              onPress={() => {
                setViewingExpense(exp);
                setShowDetailModal(true);
              }}
            >
              <View style={styles.cardMain}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <View style={styles.numberRow}>
                    <Text style={styles.expNumber}>{exp.expense_number}</Text>
                    <View style={styles.categoryPill}>
                      <Text style={styles.categoryPillText} numberOfLines={1} ellipsizeMode="tail">
                        {exp.category_name || "General"}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.expDate}>
                    {new Date(exp.expense_date).toLocaleDateString()} • {exp.payment_method}
                  </Text>
                  {exp.vendor_name && <Text style={styles.expVendor}>Vendor: {exp.vendor_name}</Text>}
                </View>

                <View style={{ alignItems: "flex-end", minWidth: 80 }}>
                  <Text style={styles.expAmount}>
                    ₹{exp.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </Text>
                  {exp.receipt_url ? (
                    <View style={styles.receiptTag}>
                      <FileText size={12} color="#059669" />
                      <Text style={styles.receiptTagText}>Receipt Attached</Text>
                    </View>
                  ) : (
                    <Text style={styles.noReceipt}>No receipt</Text>
                  )}
                </View>
              </View>

              <View style={styles.cardActions}>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => {
                    setViewingExpense(exp);
                    setShowDetailModal(true);
                  }}
                >
                  <Eye size={15} color="#64748B" />
                  <Text style={styles.actionBtnText}>View</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.actionBtn} onPress={() => handleOpenEdit(exp)}>
                  <Edit2 size={15} color="#2563EB" />
                  <Text style={[styles.actionBtnText, { color: "#2563EB" }]}>Edit</Text>
                </TouchableOpacity>

                {isAdmin && (
                  <TouchableOpacity style={styles.actionBtn} onPress={() => handleDeleteExpense(exp)}>
                    <Trash2 size={15} color="#EF4444" />
                    <Text style={[styles.actionBtnText, { color: "#EF4444" }]}>Delete</Text>
                  </TouchableOpacity>
                )}
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* RECORD / EDIT EXPENSE FORM MODAL */}
      <Modal visible={showFormModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingExpense ? "Edit Expense" : "Record Expense"}
              </Text>
              <TouchableOpacity onPress={() => setShowFormModal(false)}>
                <X size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 500 }} showsVerticalScrollIndicator={false}>
              <Text style={styles.fieldLabel}>Category *</Text>
              <View style={styles.pickerContainer}>
                {categories.map((c) => (
                  <TouchableOpacity
                    key={c.id}
                    style={[
                      styles.chip,
                      formCategoryId === c.id && styles.chipActive,
                    ]}
                    onPress={() => setFormCategoryId(c.id)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        formCategoryId === c.id && styles.chipTextActive,
                      ]}
                    >
                      {c.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.fieldLabel}>Amount (₹) *</Text>
              <TextInput
                style={styles.input}
                placeholder="0.00"
                placeholderTextColor="#94A3B8"
                keyboardType="decimal-pad"
                value={formAmount}
                onChangeText={setFormAmount}
              />

              <Text style={styles.fieldLabel}>Expense Date (YYYY-MM-DD) *</Text>
              <TextInput
                style={styles.input}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#94A3B8"
                value={formExpenseDate}
                onChangeText={setFormExpenseDate}
              />

              <Text style={styles.fieldLabel}>Vendor (Optional)</Text>
              <View style={styles.pickerContainer}>
                <TouchableOpacity
                  style={[styles.chip, !formVendorId && styles.chipActive]}
                  onPress={() => setFormVendorId("")}
                >
                  <Text style={[styles.chipText, !formVendorId && styles.chipTextActive]}>
                    None / Direct
                  </Text>
                </TouchableOpacity>
                {vendors.map((v) => (
                  <TouchableOpacity
                    key={v.id}
                    style={[
                      styles.chip,
                      formVendorId === v.id && styles.chipActive,
                    ]}
                    onPress={() => setFormVendorId(v.id)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        formVendorId === v.id && styles.chipTextActive,
                      ]}
                    >
                      {v.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.fieldLabel}>Payment Method *</Text>
              <View style={styles.pickerContainer}>
                {PAYMENT_METHODS.map((pm) => (
                  <TouchableOpacity
                    key={pm}
                    style={[
                      styles.chip,
                      formPaymentMethod === pm && styles.chipActive,
                    ]}
                    onPress={() => setFormPaymentMethod(pm)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        formPaymentMethod === pm && styles.chipTextActive,
                      ]}
                    >
                      {pm}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.fieldLabel}>Notes / Description</Text>
              <TextInput
                style={[styles.input, { height: 70, textAlignVertical: "top" }]}
                placeholder="Notes or reference number..."
                placeholderTextColor="#94A3B8"
                multiline
                value={formNotes}
                onChangeText={setFormNotes}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setShowFormModal(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleSaveExpense}
                disabled={formSubmitting}
              >
                {formSubmitting ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>
                    {editingExpense ? "Save Changes" : "Record Expense"}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* EXPENSE DETAIL MODAL */}
      <Modal visible={showDetailModal} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {viewingExpense?.expense_number} Details
              </Text>
              <TouchableOpacity onPress={() => setShowDetailModal(false)}>
                <X size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            {viewingExpense && (
              <View style={{ gap: 8 }}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Amount</Text>
                  <Text style={[styles.detailValueBold, { color: "#2563EB" }]}>
                    ₹{viewingExpense.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Category</Text>
                  <Text style={styles.detailValue}>{viewingExpense.category_name || "General"}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Vendor</Text>
                  <Text style={styles.detailValue}>{viewingExpense.vendor_name || "Direct Payment"}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Payment Method</Text>
                  <Text style={styles.detailValue}>{viewingExpense.payment_method}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Expense Date</Text>
                  <Text style={styles.detailValue}>
                    {new Date(viewingExpense.expense_date).toLocaleDateString()}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Recorded By</Text>
                  <Text style={styles.detailValue}>{viewingExpense.created_by_name || "System"}</Text>
                </View>

                {viewingExpense.notes && (
                  <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: "#E2E8F0" }}>
                    <Text style={[styles.detailLabel, { fontWeight: "600" }]}>Notes:</Text>
                    <Text style={[styles.detailValue, { marginTop: 2 }]}>{viewingExpense.notes}</Text>
                  </View>
                )}
              </View>
            )}

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setShowDetailModal(false)}
              >
                <Text style={styles.cancelBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* CATEGORY MANAGEMENT MODAL */}
      <Modal visible={showCategoryModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Manage Categories</Text>
              <TouchableOpacity onPress={() => setShowCategoryModal(false)}>
                <X size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            <View style={{ gap: 10, marginBottom: 16 }}>
              <TextInput
                style={styles.input}
                placeholder="Category Name"
                placeholderTextColor="#94A3B8"
                value={newCatName}
                onChangeText={setNewCatName}
              />
              <TextInput
                style={styles.input}
                placeholder="Description (Optional)"
                placeholderTextColor="#94A3B8"
                value={newCatDesc}
                onChangeText={setNewCatDesc}
              />
              <TouchableOpacity style={styles.submitBtn} onPress={handleCreateCategory}>
                <Text style={styles.submitBtnText}>Add Category</Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.fieldLabel, { marginBottom: 8 }]}>Existing Categories</Text>
            <ScrollView style={{ maxHeight: 200 }}>
              {categories.map((c) => (
                <View key={c.id} style={styles.catItem}>
                  <Text style={styles.catName}>
                    {c.name} {c.is_system ? "(System)" : ""}
                  </Text>
                </View>
              ))}
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setShowCategoryModal(false)}
              >
                <Text style={styles.cancelBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#0F172A",
  },
  headerSubtitle: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  addBtn: {
    backgroundColor: "#2563EB",
    padding: 10,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  categoryBtn: {
    backgroundColor: "#EFF6FF",
    padding: 10,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  scrollContent: {
    padding: 16,
  },
  summaryCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  summaryLeft: {
    justifyContent: "center",
  },
  summaryRight: {
    alignItems: "flex-end",
    justifyContent: "center",
  },
  summaryLabel: {
    color: "#64748B",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  summaryValue: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    marginTop: 2,
  },
  iconCircle: {
    padding: 6,
    backgroundColor: "#FEF2F2",
    borderRadius: 8,
    marginBottom: 4,
  },
  summarySub: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "500",
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    height: 44,
    color: "#0F172A",
    fontSize: 14,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#475569",
    marginTop: 12,
  },
  emptySub: {
    fontSize: 13,
    color: "#64748B",
    textAlign: "center",
    marginTop: 4,
    paddingHorizontal: 20,
  },
  expenseCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  cardMain: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  numberRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 4,
  },
  expNumber: {
    fontSize: 15,
    fontWeight: "700",
    color: "#2563EB",
  },
  categoryPill: {
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    maxWidth: 160,
    flexShrink: 1,
  },
  categoryPillText: {
    fontSize: 11,
    color: "#1D4ED8",
    fontWeight: "600",
  },
  expDate: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  expVendor: {
    fontSize: 12,
    color: "#475569",
    marginTop: 2,
  },
  expAmount: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
  },
  receiptTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  receiptTagText: {
    fontSize: 11,
    color: "#059669",
    fontWeight: "600",
  },
  noReceipt: {
    fontSize: 11,
    color: "#94A3B8",
    marginTop: 4,
  },
  cardActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 16,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    marginTop: 12,
    paddingTop: 10,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  actionBtnText: {
    fontSize: 13,
    color: "#64748B",
    fontWeight: "500",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.5)",
    justifyContent: "center",
    padding: 20,
  },
  modalContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 5,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    paddingBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
  },
  fieldLabel: {
    color: "#475569",
    fontSize: 13,
    fontWeight: "600",
    marginTop: 12,
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#F8FAFC",
    borderRadius: 8,
    padding: 12,
    color: "#0F172A",
    fontSize: 14,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
  },
  pickerContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    backgroundColor: "#F1F5F9",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  chipActive: {
    backgroundColor: "#EFF6FF",
    borderColor: "#2563EB",
  },
  chipText: {
    fontSize: 12,
    color: "#475569",
  },
  chipTextActive: {
    color: "#2563EB",
    fontWeight: "600",
  },
  modalFooter: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    marginTop: 20,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    paddingTop: 14,
  },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: "transparent",
  },
  cancelBtnText: {
    color: "#64748B",
    fontWeight: "600",
  },
  submitBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: "#2563EB",
    alignItems: "center",
  },
  submitBtnText: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  detailLabel: {
    color: "#64748B",
    fontSize: 14,
  },
  detailValue: {
    color: "#0F172A",
    fontSize: 14,
    fontWeight: "500",
  },
  detailValueBold: {
    color: "#0F172A",
    fontSize: 15,
    fontWeight: "700",
  },
  catItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 12,
    backgroundColor: "#F8FAFC",
    borderRadius: 8,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  catName: {
    color: "#0F172A",
    fontSize: 14,
    fontWeight: "500",
  },
});
