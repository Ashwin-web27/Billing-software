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
import { Plus, Search, Edit2, Trash2, X, AlertCircle, Menu, Eye } from "lucide-react-native";
import { listCustomers, createCustomer, updateCustomer, deleteCustomer, type Customer } from "../../auth/api";

export function CustomersScreen({ onOpenMenu }: { onOpenMenu?: () => void }) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  // View States
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewingCustomer, setViewingCustomer] = useState<Customer | null>(null);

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
  }, [search]);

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
          <Text style={styles.addButtonText}>Add</Text>
        </TouchableOpacity>
      </View>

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

      <FlatList
        data={customers}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardMain}>
              <Text style={styles.cardName}>{item.name}</Text>
              <Text style={styles.cardSub}>Contact: {item.contact || "None"}</Text>
              <Text style={styles.cardSub}>State: {item.state}</Text>
              <Text style={styles.cardSub}>GST: {item.gstin || "B2C / None"}</Text>
              <Text style={styles.cardSub}>Billing: {item.billingAddress}</Text>
              <Text style={styles.cardSub}>Shipping: {item.shippingAddress || "Same as Billing"}</Text>
              <Text style={styles.cardSub}>Terms: {item.creditTerms || "Due on Receipt"}</Text>
            </View>
            <View style={styles.cardRight}>
              <Text style={styles.cardOutstandingTitle}>Outstanding</Text>
              <Text style={styles.cardOutstandingVal}>₹{item.openingBalance.toLocaleString()}</Text>
              <View style={styles.cardActions}>
                <TouchableOpacity style={styles.actionBtn} onPress={() => handleOpenView(item)}>
                  <Eye color="#64748B" size={14} />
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
        ListFooterComponent={loading ? <ActivityIndicator style={{ padding: 16 }} color="#2563EB" /> : null}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No customers found.</Text>
            </View>
          ) : null
        }
      />

      <Modal visible={modalOpen} animationType="slide">
        <View style={styles.modalContainer}>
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
                    placeholder="22AAAAA0000A1Z5"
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
                    placeholder="Phone number or email"
                    value={contact}
                    onChangeText={setContact}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Billing Address *</Text>
                  <TextInput
                    style={[styles.input, { height: 60 }]}
                    placeholder="Full registered billing address"
                    value={billingAddress}
                    onChangeText={setBillingAddress}
                    multiline
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Shipping Address (Optional)</Text>
                  <TextInput
                    style={[styles.input, { height: 60 }]}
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
                    <ActivityIndicator color="white" />
                  ) : (
                    <Text style={styles.saveButtonText}>Save Customer</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
            keyExtractor={(item) => item.key}
          />
        </View>
      </Modal>

      <Modal visible={viewModalOpen} animationType="slide">
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Customer Details</Text>
            <TouchableOpacity onPress={() => setViewModalOpen(false)}>
              <X color="#0F172A" size={24} />
            </TouchableOpacity>
          </View>

          {viewingCustomer && (
            <ScrollView contentContainerStyle={styles.viewBody}>
              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>Customer Name</Text>
                <Text style={styles.viewVal}>{viewingCustomer.name}</Text>
              </View>

              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>GSTIN</Text>
                <Text style={styles.viewVal}>{viewingCustomer.gstin || "B2C / None"}</Text>
              </View>

              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>State</Text>
                <Text style={styles.viewVal}>{viewingCustomer.state}</Text>
              </View>

              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>Contact Info</Text>
                <Text style={styles.viewVal}>{viewingCustomer.contact || "None"}</Text>
              </View>

              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>Billing Address</Text>
                <Text style={styles.viewVal}>{viewingCustomer.billingAddress}</Text>
              </View>

              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>Shipping Address</Text>
                <Text style={styles.viewVal}>{viewingCustomer.shippingAddress || "None / Same as Billing"}</Text>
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
                <Text style={styles.viewLabel}>Opening / Outstanding Balance</Text>
                <Text style={styles.viewVal}>₹{viewingCustomer.openingBalance.toLocaleString()}</Text>
              </View>

              <TouchableOpacity
                style={[styles.saveButton, { backgroundColor: "#64748B", marginTop: 24 }]}
                onPress={() => setViewModalOpen(false)}
              >
                <Text style={styles.saveButtonText}>Close</Text>
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
      </Modal>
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
    paddingTop: 16,
    paddingBottom: 12,
  },
  title: {
    fontSize: 20,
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
    borderWidth: 1,
    borderRadius: 8,
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 12,
    height: 40,
  },
  searchIcon: {
    marginRight: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: "#0F172A",
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF2F2",
    borderColor: "#FCA5A5",
    borderWidth: 1,
    padding: 10,
    borderRadius: 8,
    marginHorizontal: 16,
    marginBottom: 12,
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
    borderWidth: 1,
    borderRadius: 8,
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 14,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  cardMain: {
    flex: 1,
    paddingRight: 12,
  },
  cardName: {
    fontSize: 15,
    fontWeight: "600",
    color: "#0F172A",
    marginBottom: 4,
  },
  cardSub: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  cardRight: {
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  cardOutstandingTitle: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "600",
    textTransform: "uppercase",
  },
  cardOutstandingVal: {
    fontSize: 14,
    fontWeight: "700",
    color: "#EF4444",
    marginTop: 2,
  },
  cardActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },
  actionBtn: {
    padding: 6,
    borderColor: "#E2E8F0",
    borderWidth: 1,
    borderRadius: 4,
    backgroundColor: "#F8FAFC",
  },
  deleteBtn: {
    borderColor: "#FECACA",
    backgroundColor: "#FEF2F2",
  },
  emptyContainer: {
    padding: 32,
    alignItems: "center",
  },
  emptyText: {
    color: "#64748B",
    fontSize: 14,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "white",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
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
  },
  inputGroup: {
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 4,
  },
  input: {
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 6,
    height: 40,
    paddingHorizontal: 10,
    fontSize: 14,
    color: "#0F172A",
  },
  saveButton: {
    backgroundColor: "#2563EB",
    height: 44,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
  },
  saveButtonText: {
    color: "white",
    fontSize: 15,
    fontWeight: "600",
  },
  viewBody: {
    padding: 20,
    backgroundColor: "white",
  },
  viewSection: {
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    paddingBottom: 12,
  },
  viewLabel: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  viewVal: {
    fontSize: 14,
    color: "#0F172A",
    fontWeight: "700",
    marginTop: 4,
  },
});
