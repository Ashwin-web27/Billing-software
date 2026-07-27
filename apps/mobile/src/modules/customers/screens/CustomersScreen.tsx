import React, { useEffect, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  FlatList,
  Modal,
  ActivityIndicator,
  Alert,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Plus, Search, Edit2, Trash2, X, AlertCircle, Menu, Eye } from "lucide-react-native";
import { listCustomers, createCustomer, updateCustomer, deleteCustomer, type Customer } from "../../auth/api";
import { ShareModal } from "../../auth/components/ShareModal";
import { CustomerLedgerModal } from "../../auth/components/CustomerLedgerModal";
import { useAuthStore } from "../../auth/store";

export function CustomersScreen({ onOpenMenu }: { onOpenMenu?: () => void }) {
  const session = useAuthStore((state) => state.session);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  // View States
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewingCustomer, setViewingCustomer] = useState<Customer | null>(null);

  // Share Modal States
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareChannel, setShareChannel] = useState<"email" | "whatsapp">("email");
  const [shareRecipient, setShareRecipient] = useState("");
  const [shareDocType, setShareDocType] = useState("customer_statement");

  // Ledger Modal State
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);

  const handleOpenShare = (channel: "email" | "whatsapp", docType: string) => {
    if (!viewingCustomer) return;
    setShareChannel(channel);
    setShareDocType(docType);
    
    const contactInfo = viewingCustomer.contact || "";
    const isEmail = contactInfo.includes("@");
    
    if (channel === "email") {
      setShareRecipient(isEmail ? contactInfo : "");
    } else {
      setShareRecipient(!isEmail ? contactInfo : "");
    }
    setShareModalOpen(true);
  };

  const handleOpenView = (c: Customer) => {
    setViewingCustomer(c);
    setViewModalOpen(true);
  };

  // Form States
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  
  const [name, setName] = useState("");
  const [gstin, setGstin] = useState("");
  const [state, setState] = useState("");
  const [billingAddress, setBillingAddress] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [contact, setContact] = useState("");
  const [creditTerms, setCreditTerms] = useState("Due on Receipt");
  const [creditLimit, setCreditLimit] = useState("0");
  const [openingBalance, setOpeningBalance] = useState("0");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  const fetchCustomers = async (p = page, q = search) => {
    setLoading(true);
    setError(undefined);
    try {
      const res = await listCustomers(p, 10, q || undefined);
      if (p === 1) {
        setCustomers(res.data);
      } else {
        setCustomers((prev) => [...prev, ...res.data]);
      }
      setTotal(res.meta.total);
    } catch (err: any) {
      setError("Failed to load customers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers(1, search);
    setPage(1);
  }, [search, session?.activeCompany?.company_id, session?.user?.id]);

  const handleOpenAdd = () => {
    setEditingCustomer(null);
    setName("");
    setGstin("");
    setState("");
    setBillingAddress("");
    setShippingAddress("");
    setContact("");
    setCreditTerms("Due on Receipt");
    setCreditLimit("0");
    setOpeningBalance("0");
    setError(undefined);
    setModalOpen(true);
  };

  const handleOpenEdit = (c: Customer) => {
    setEditingCustomer(c);
    setName(c.name);
    setGstin(c.gstin || "");
    setState(c.state);
    setBillingAddress(c.billingAddress);
    setShippingAddress(c.shippingAddress || "");
    setContact(c.contact || "");
    setCreditTerms(c.creditTerms || "Due on Receipt");
    setCreditLimit(String(c.creditLimit));
    setOpeningBalance(String(c.openingBalance));
    setError(undefined);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!name || !state || !billingAddress) {
      setError("Required fields are missing");
      return;
    }
    if (gstin && gstin.length !== 15) {
      setError("GSTIN must be exactly 15 characters");
      return;
    }
    setSaving(true);
    setError(undefined);
    try {
      const payload = {
        name,
        gstin: gstin || null,
        state,
        contact: contact || null,
        billingAddress,
        shippingAddress: shippingAddress || null,
        creditTerms: creditTerms || "Due on Receipt",
        creditLimit: parseFloat(creditLimit) || 0,
        openingBalance: parseFloat(openingBalance) || 0,
      };

      if (editingCustomer) {
        await updateCustomer(editingCustomer.id, payload);
      } else {
        await createCustomer(payload);
      }
      setModalOpen(false);
      fetchCustomers(1, search);
      setPage(1);
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to save customer");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    Alert.alert(
      "Confirm Delete",
      "Are you sure you want to delete this customer?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteCustomer(id);
              fetchCustomers(1, search);
              setPage(1);
            } catch (err: any) {
              Alert.alert("Error", "Failed to delete customer");
            }
          },
        },
      ]
    );
  };

  const loadMore = () => {
    if (customers.length < total && !loading) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchCustomers(nextPage, search);
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          {onOpenMenu && (
            <TouchableOpacity onPress={onOpenMenu} style={{ marginRight: 12, padding: 4 }}>
              <Menu color="#0F172A" size={24} />
            </TouchableOpacity>
          )}
          <Text style={styles.title}>Customers</Text>
        </View>
        <TouchableOpacity style={styles.addButton} onPress={handleOpenAdd}>
          <Plus color="white" size={18} />
          <Text style={styles.addButtonText}>Add Customer</Text>
        </TouchableOpacity>
      </View>

      {/* Search Input */}
      <View style={styles.searchWrapper}>
        <Search color="#94A3B8" size={18} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name, GSTIN, or state..."
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {error && (
        <View style={styles.errorBanner}>
          <AlertCircle color="#EF4444" size={18} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Customers List */}
      <FlatList
        data={customers}
        keyExtractor={(item) => item.id}
        refreshing={loading && page === 1}
        onRefresh={() => {
          setPage(1);
          fetchCustomers(1, search);
        }}
        renderItem={({ item }) => (
          <View style={styles.card}>
            {/* Avatar Initials Container */}
            <View style={styles.avatarContainer}>
              <Text style={styles.avatarText}>
                {item.name
                  ? item.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .toUpperCase()
                      .slice(0, 2)
                  : "CS"}
              </Text>
            </View>

            {/* Main Info */}
            <View style={styles.cardMain}>
              <Text style={styles.cardName} numberOfLines={1}>{item.name}</Text>
              
              <View style={styles.badgeRow}>
                <View style={styles.stateBadge}>
                  <Text style={styles.stateBadgeText}>{item.state}</Text>
                </View>
                <View style={[styles.gstBadge, !item.gstin && styles.gstBadgeB2C]}>
                  <Text style={[styles.gstBadgeText, !item.gstin && styles.gstBadgeTextB2C]}>
                    {item.gstin ? `GST: ${item.gstin}` : "B2C"}
                  </Text>
                </View>
              </View>

              {item.contact && (
                <Text style={styles.cardSub} numberOfLines={1}>Contact: {item.contact}</Text>
              )}
              <Text style={styles.cardAddress} numberOfLines={1}>{item.billingAddress}</Text>
            </View>

            {/* Right Metrics & Actions */}
            <View style={styles.cardRight}>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={styles.cardOutstandingTitle}>Balance</Text>
                <Text
                  style={[
                    styles.cardOutstandingVal,
                    item.openingBalance > 0 ? styles.balanceDues : styles.balanceClean,
                  ]}
                >
                  ₹{item.openingBalance.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </Text>
              </View>

              <View style={styles.cardActions}>
                <TouchableOpacity style={styles.actionBtn} onPress={() => handleOpenView(item)}>
                  <Eye color="#2563EB" size={14} />
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionBtn} onPress={() => handleOpenEdit(item)}>
                  <Edit2 color="#64748B" size={14} />
                </TouchableOpacity>
                <TouchableOpacity style={[styles.actionBtn, styles.deleteBtn]} onPress={() => handleDelete(item.id)}>
                  <Trash2 color="#EF4444" size={14} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
        onEndReached={loadMore}
        onEndReachedThreshold={0.2}
        contentContainerStyle={{ paddingBottom: 40 }}
        ListFooterComponent={loading ? <ActivityIndicator style={{ padding: 16 }} color="#2563EB" /> : null}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No customers found.</Text>
            </View>
          ) : null
        }
      />

      {/* ADD/EDIT MODAL */}
      <Modal visible={modalOpen} animationType="slide">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{editingCustomer ? "Edit Customer" : "Add Customer"}</Text>
            <TouchableOpacity onPress={() => setModalOpen(false)}>
              <X color="#0F172A" size={24} />
            </TouchableOpacity>
          </View>

          <FlatList
            data={[{ key: "form" }]}
            renderItem={() => (
              <View style={styles.modalBody}>
                {error && (
                  <View style={[styles.errorBanner, { marginBottom: 12 }]}>
                    <AlertCircle color="#EF4444" size={18} />
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                )}

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Customer Name *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Business or Individual name"
                    value={name}
                    onChangeText={setName}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>GSTIN (Optional)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. 22AAAAA0000A1Z5"
                    value={gstin}
                    onChangeText={setGstin}
                    maxLength={15}
                    autoCapitalize="characters"
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>State *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. Maharashtra"
                    value={state}
                    onChangeText={setState}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Contact Info (Optional)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Phone number or email address"
                    value={contact}
                    onChangeText={setContact}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Billing Address *</Text>
                  <TextInput
                    style={[styles.input, { height: 64, textAlignVertical: "top", paddingTop: 8 }]}
                    placeholder="Full registered billing address"
                    value={billingAddress}
                    onChangeText={setBillingAddress}
                    multiline
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Shipping Address (Optional)</Text>
                  <TextInput
                    style={[styles.input, { height: 64, textAlignVertical: "top", paddingTop: 8 }]}
                    placeholder="Leave blank if same as billing"
                    value={shippingAddress}
                    onChangeText={setShippingAddress}
                    multiline
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Credit Terms (Optional)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. Net 30, Due on Receipt"
                    value={creditTerms}
                    onChangeText={setCreditTerms}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Credit Limit (₹)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="0 for no limit"
                    keyboardType="numeric"
                    value={creditLimit}
                    onChangeText={setCreditLimit}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Opening Balance (₹)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Amount owed at onboarding"
                    keyboardType="numeric"
                    value={openingBalance}
                    onChangeText={setOpeningBalance}
                  />
                </View>

                <TouchableOpacity
                  style={styles.saveButton}
                  onPress={handleSave}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator color="white" size="small" />
                  ) : (
                    <Text style={styles.saveButtonText}>Save Customer</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
            keyExtractor={(item) => item.key}
          />
        </SafeAreaView>
      </Modal>

      {/* VIEW MODAL */}
      <Modal visible={viewModalOpen} animationType="slide">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Customer Details</Text>
            <TouchableOpacity onPress={() => setViewModalOpen(false)}>
              <X color="#0F172A" size={24} />
            </TouchableOpacity>
          </View>

          {viewingCustomer && (
            <ScrollView contentContainerStyle={styles.viewBody}>
              <View style={styles.avatarSection}>
                <View style={[styles.avatarContainer, { width: 64, height: 64, borderRadius: 32 }]}>
                  <Text style={[styles.avatarText, { fontSize: 22 }]}>
                    {viewingCustomer.name
                      ? viewingCustomer.name
                          .split(" ")
                          .map((n) => n[0])
                          .join("")
                          .toUpperCase()
                          .slice(0, 2)
                      : "CS"}
                  </Text>
                </View>
                <Text style={styles.viewHeadline}>{viewingCustomer.name}</Text>
                <Text style={styles.viewSubHeadline}>{viewingCustomer.state} • {viewingCustomer.gstin ? "GST Registered" : "Consumer"}</Text>
              </View>

              <View style={styles.viewGrid}>
                <View style={styles.viewSection}>
                  <Text style={styles.viewLabel}>GSTIN</Text>
                  <Text style={styles.viewVal}>{viewingCustomer.gstin || "B2C / None"}</Text>
                </View>

                <View style={styles.viewSection}>
                  <Text style={styles.viewLabel}>Contact Info</Text>
                  <Text style={styles.viewVal}>{viewingCustomer.contact || "None"}</Text>
                </View>

                <View style={styles.viewSection}>
                  <Text style={styles.viewLabel}>Credit Terms</Text>
                  <Text style={styles.viewVal}>{viewingCustomer.creditTerms || "Due on Receipt"}</Text>
                </View>

                <View style={styles.viewSection}>
                  <Text style={styles.viewLabel}>Credit Limit</Text>
                  <Text style={styles.viewVal}>
                    {viewingCustomer.creditLimit > 0 ? `₹${viewingCustomer.creditLimit.toLocaleString()}` : "No Limit"}
                  </Text>
                </View>

                <View style={styles.viewSection}>
                  <Text style={styles.viewLabel}>Outstanding Balance</Text>
                  <Text style={[styles.viewVal, viewingCustomer.openingBalance > 0 ? { color: "#EF4444" } : { color: "#10B981" }]}>
                    ₹{viewingCustomer.openingBalance.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </Text>
                </View>
              </View>

              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>Billing Address</Text>
                <Text style={[styles.viewVal, { fontWeight: "500", color: "#334155" }]}>{viewingCustomer.billingAddress}</Text>
              </View>

              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>Shipping Address</Text>
                <Text style={[styles.viewVal, { fontWeight: "500", color: "#334155" }]}>
                  {viewingCustomer.shippingAddress || "Same as Billing Address"}
                </Text>
              </View>

              <View style={styles.sharingSection}>
                <Text style={styles.viewLabel}>Share Statements</Text>
                <View style={styles.shareButtonsGrid}>
                  <TouchableOpacity
                    onPress={() => handleOpenShare("email", "customer_statement")}
                    style={styles.shareBtn}
                  >
                    <Text style={styles.shareBtnText}>Email Account Statement</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleOpenShare("whatsapp", "customer_statement")}
                    style={styles.shareBtn}
                  >
                    <Text style={styles.shareBtnText}>WhatsApp Statement</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleOpenShare("email", "khata_statement")}
                    style={styles.shareBtn}
                  >
                    <Text style={styles.shareBtnText}>Email Khata ledger</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleOpenShare("whatsapp", "khata_statement")}
                    style={styles.shareBtn}
                  >
                    <Text style={styles.shareBtnText}>WhatsApp Khata</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setViewModalOpen(false)}
              >
                <Text style={styles.closeButtonText}>Done</Text>
              </TouchableOpacity>
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>

      {shareModalOpen && viewingCustomer && (
        <ShareModal
          isOpen={shareModalOpen}
          onClose={() => setShareModalOpen(false)}
          channel={shareChannel}
          defaultRecipient={shareRecipient}
          documentType={shareDocType}
          documentId={viewingCustomer.id}
        />
      )}
    </View>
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
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "white",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2563EB",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    gap: 4,
  },
  addButtonText: {
    color: "white",
    fontWeight: "600",
    fontSize: 13,
  },
  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 8,
    marginHorizontal: 12,
    marginTop: 12,
    paddingHorizontal: 12,
    height: 42,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: "#0F172A",
    padding: 0,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF2F2",
    borderColor: "#FCA5A5",
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginHorizontal: 12,
    marginTop: 12,
    borderRadius: 8,
    gap: 8,
  },
  errorText: {
    color: "#B91C1C",
    fontSize: 13,
    fontWeight: "500",
    flex: 1,
  },
  card: {
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 10,
    marginHorizontal: 12,
    marginTop: 12,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 2,
  },
  avatarContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#EFF6FF",
    borderColor: "#DBEAFE",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  avatarText: {
    color: "#2563EB",
    fontWeight: "700",
    fontSize: 14,
  },
  cardMain: {
    flex: 1,
    paddingRight: 10,
  },
  cardName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 4,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    marginBottom: 4,
  },
  stateBadge: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  stateBadgeText: {
    fontSize: 10,
    color: "#475569",
    fontWeight: "600",
  },
  gstBadge: {
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  gstBadgeB2C: {
    backgroundColor: "#FFF7ED",
  },
  gstBadgeText: {
    fontSize: 10,
    color: "#2563EB",
    fontWeight: "600",
  },
  gstBadgeTextB2C: {
    color: "#EA580C",
  },
  cardSub: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 1,
  },
  cardAddress: {
    fontSize: 11,
    color: "#94A3B8",
    marginTop: 2,
  },
  cardRight: {
    alignItems: "flex-end",
    justifyContent: "space-between",
    alignSelf: "stretch",
    minWidth: 90,
  },
  cardOutstandingTitle: {
    fontSize: 10,
    color: "#94A3B8",
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  cardOutstandingVal: {
    fontSize: 14,
    fontWeight: "700",
    marginTop: 1,
  },
  balanceDues: {
    color: "#EF4444",
  },
  balanceClean: {
    color: "#64748B",
  },
  cardActions: {
    flexDirection: "row",
    gap: 6,
    marginTop: 14,
  },
  actionBtn: {
    padding: 6,
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 6,
    backgroundColor: "#F8FAFC",
  },
  deleteBtn: {
    borderColor: "#FCA5A5",
    backgroundColor: "#FEF2F2",
  },
  emptyContainer: {
    padding: 48,
    alignItems: "center",
  },
  emptyText: {
    color: "#94A3B8",
    fontSize: 14,
    fontWeight: "500",
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "white",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
  },
  modalBody: {
    padding: 16,
    gap: 14,
  },
  inputGroup: {
    gap: 4,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#475569",
  },
  input: {
    backgroundColor: "#F8FAFC",
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 8,
    height: 42,
    paddingHorizontal: 12,
    fontSize: 14,
    color: "#0F172A",
  },
  saveButton: {
    backgroundColor: "#2563EB",
    height: 44,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },
  saveButtonText: {
    color: "white",
    fontSize: 14,
    fontWeight: "700",
  },
  viewBody: {
    padding: 16,
    gap: 16,
  },
  avatarSection: {
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 20,
    gap: 6,
  },
  viewHeadline: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
  },
  viewSubHeadline: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "500",
  },
  viewGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  viewSection: {
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 8,
    padding: 12,
    flex: 1,
    minWidth: 140,
    gap: 4,
  },
  viewLabel: {
    fontSize: 10,
    color: "#94A3B8",
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  viewVal: {
    fontSize: 14,
    color: "#0F172A",
    fontWeight: "700",
  },
  sharingSection: {
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 8,
    padding: 12,
    gap: 8,
  },
  shareButtonsGrid: {
    gap: 8,
    marginTop: 4,
  },
  shareBtn: {
    height: 38,
    borderColor: "#CBD5E1",
    borderWidth: 1,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F8FAFC",
  },
  shareBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
  },
  closeButton: {
    height: 44,
    backgroundColor: "#0F172A",
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },
  closeButtonText: {
    color: "white",
    fontSize: 14,
    fontWeight: "700",
  },
});
