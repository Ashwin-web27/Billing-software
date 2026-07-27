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
import { listVendors, createVendor, updateVendor, deleteVendor, type Vendor } from "../../auth/api";
import { useAuthStore } from "../../auth/store";

export function VendorsScreen({ onOpenMenu }: { onOpenMenu?: () => void }) {
  const session = useAuthStore((state) => state.session);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  // View States
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewingVendor, setViewingVendor] = useState<Vendor | null>(null);

  const handleOpenView = (v: Vendor) => {
    setViewingVendor(v);
    setViewModalOpen(true);
  };

  // Form States
  const [modalOpen, setModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
  
  const [name, setName] = useState("");
  const [gstin, setGstin] = useState("");
  const [state, setState] = useState("");
  const [contact, setContact] = useState("");
  const [address, setAddress] = useState("");
  const [bankDetails, setBankDetails] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  const fetchVendors = async (p = page, q = search) => {
    setLoading(true);
    setError(undefined);
    try {
      const res = await listVendors(p, 10, q || undefined);
      if (p === 1) {
        setVendors(res.data);
      } else {
        setVendors((prev) => [...prev, ...res.data]);
      }
      setTotal(res.meta.total);
    } catch (err: any) {
      setError("Failed to load vendors");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVendors(1, search);
    setPage(1);
  }, [search, session?.activeCompany?.company_id, session?.user?.id]);

  const handleOpenAdd = () => {
    setEditingVendor(null);
    setName("");
    setGstin("");
    setState("");
    setContact("");
    setAddress("");
    setBankDetails("");
    setError(undefined);
    setModalOpen(true);
  };

  const handleOpenEdit = (v: Vendor) => {
    setEditingVendor(v);
    setName(v.name);
    setGstin(v.gstin || "");
    setState(v.state);
    setContact(v.contact || "");
    setAddress(v.address || "");
    setBankDetails(v.bankDetails || "");
    setError(undefined);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!name || !state) {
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
        address: address || null,
        bankDetails: bankDetails || null,
      };

      if (editingVendor) {
        await updateVendor(editingVendor.id, payload);
      } else {
        await createVendor(payload);
      }
      setModalOpen(false);
      fetchVendors(1, search);
      setPage(1);
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to save vendor");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    Alert.alert(
      "Confirm Delete",
      "Are you sure you want to delete this vendor?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteVendor(id);
              fetchVendors(1, search);
              setPage(1);
            } catch (err: any) {
              Alert.alert("Error", "Failed to delete vendor");
            }
          },
        },
      ]
    );
  };

  const loadMore = () => {
    if (vendors.length < total && !loading) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchVendors(nextPage, search);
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
          <Text style={styles.title}>Vendors</Text>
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
        data={vendors}
        keyExtractor={(item) => item.id}
        refreshing={loading && page === 1}
        onRefresh={() => {
          setPage(1);
          fetchVendors(1, search);
        }}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardMain}>
              <Text style={styles.cardName}>{item.name}</Text>
              <Text style={styles.cardSub}>Contact: {item.contact || "None"}</Text>
              <Text style={styles.cardSub}>Address: {item.address || "None"}</Text>
              <Text style={styles.cardSub}>State: {item.state}</Text>
              <Text style={styles.cardSub}>GST: {item.gstin || "None / Unregistered"}</Text>
              <Text style={styles.cardSub}>Bank: {item.bankDetails || "None"}</Text>
            </View>
            <View style={styles.cardRight}>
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
              <Text style={styles.emptyText}>No vendors found.</Text>
            </View>
          ) : null
        }
      />

      <Modal visible={modalOpen} animationType="slide">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{editingVendor ? "Edit Vendor" : "Add Vendor"}</Text>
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
                  <Text style={styles.label}>Vendor Name *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Vendor or company name"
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
                  <Text style={styles.label}>Address (Optional)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Vendor address details"
                    value={address}
                    onChangeText={setAddress}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Bank Details (Optional)</Text>
                  <TextInput
                    style={[styles.input, { height: 60 }]}
                    placeholder="IFSC, Account Number, Bank Name"
                    value={bankDetails}
                    onChangeText={setBankDetails}
                    multiline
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
                    <Text style={styles.saveButtonText}>Save Vendor</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
            keyExtractor={(item) => item.key}
          />
        </SafeAreaView>
      </Modal>

      <Modal visible={viewModalOpen} animationType="slide">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Vendor Details</Text>
            <TouchableOpacity onPress={() => setViewModalOpen(false)}>
              <X color="#0F172A" size={24} />
            </TouchableOpacity>
          </View>

          {viewingVendor && (
            <ScrollView contentContainerStyle={styles.viewBody}>
              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>Vendor Name</Text>
                <Text style={styles.viewVal}>{viewingVendor.name}</Text>
              </View>

              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>GSTIN</Text>
                <Text style={styles.viewVal}>{viewingVendor.gstin || "None / Unregistered"}</Text>
              </View>

              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>State</Text>
                <Text style={styles.viewVal}>{viewingVendor.state}</Text>
              </View>

              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>Contact Info</Text>
                <Text style={styles.viewVal}>{viewingVendor.contact || "None"}</Text>
              </View>

              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>Address</Text>
                <Text style={styles.viewVal}>{viewingVendor.address || "None"}</Text>
              </View>

              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>Bank Details</Text>
                <Text style={styles.viewVal}>{viewingVendor.bankDetails || "None"}</Text>
              </View>

              <TouchableOpacity
                style={[styles.saveButton, { backgroundColor: "#64748B", marginTop: 24 }]}
                onPress={() => setViewModalOpen(false)}
              >
                <Text style={styles.saveButtonText}>Close</Text>
              </TouchableOpacity>
            </ScrollView>
          )}
        </SafeAreaView>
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
    justifyContent: "center",
  },
  cardActions: {
    flexDirection: "row",
    gap: 8,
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
