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
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Plus, Search, X, AlertCircle, Truck, Menu, Calendar, ShieldAlert } from "lucide-react-native";
import {
  listEwayBills,
  createEwayBill,
  cancelEwayBill,
  updateEwayBillVehicle,
  getApiFailure,
  listInvoices,
  type EwayBill,
  type Invoice,
} from "../../auth/api";

export function EwayBillScreen({ onOpenMenu }: { onOpenMenu?: () => void }) {
  const [list, setList] = useState<EwayBill[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "generated" | "cancelled">("");
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string>();

  // Modals / forms state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [invoiceId, setInvoiceId] = useState("");
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(false);
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [transporterName, setTransporterName] = useState("");
  const [transporterId, setTransporterId] = useState("");
  const [distanceKm, setDistanceKm] = useState("");
  const [saving, setSaving] = useState(false);
  const [createError, setCreateError] = useState<string>();

  // Cancellation and Update states
  const [selectedEway, setSelectedEway] = useState<EwayBill | null>(null);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  
  const [updateVehicleModalOpen, setUpdateVehicleModalOpen] = useState(false);
  const [newVehicleNumber, setNewVehicleNumber] = useState("");

  const fetchList = async (p = page, clear = false) => {
    if (clear) {
      setLoading(true);
    }
    setError(undefined);
    try {
      const res = await listEwayBills(
        p,
        10,
        statusFilter || undefined,
        search || undefined
      );
      if (p === 1 || clear) {
        setList(res.data);
      } else {
        setList((prev) => [...prev, ...res.data]);
      }
      setTotal(res.meta.total);
    } catch (err) {
      setError("Failed to fetch E-Way Bills.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchList(1, true);
    setPage(1);
  }, [statusFilter, search]);

  useEffect(() => {
    if (createModalOpen) {
      setLoadingInvoices(true);
      listInvoices(1, 50, "finalized")
        .then((res) => {
          setInvoices(res.data.filter((inv) => inv.totalAmount > 50000));
        })
        .catch(() => {})
        .finally(() => setLoadingInvoices(false));
    }
  }, [createModalOpen]);

  const handleRefresh = () => {
    setRefreshing(true);
    setPage(1);
    fetchList(1, false);
  };

  const loadMore = () => {
    if (list.length < total && !loading) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchList(nextPage, false);
    }
  };

  const handleCreate = async () => {
    if (!invoiceId || !vehicleNumber || !distanceKm) {
      setCreateError("Invoice ID, Vehicle Number, and Distance are required.");
      return;
    }
    setCreateError(undefined);
    setSaving(true);
    try {
      await createEwayBill({
        invoiceId,
        vehicleNumber,
        transporterName: transporterName || undefined,
        transporterId: transporterId || undefined,
        distanceKm: parseFloat(distanceKm),
      });
      setCreateModalOpen(false);
      // Reset inputs
      setInvoiceId("");
      setVehicleNumber("");
      setTransporterName("");
      setTransporterId("");
      setDistanceKm("");
      fetchList(1, true);
      setPage(1);
      Alert.alert("Success", "E-Way Bill generated successfully.");
    } catch (err: any) {
      setCreateError(getApiFailure(err));
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async () => {
    if (!selectedEway || !cancelReason) {
      Alert.alert("Error", "Please provide a cancellation reason.");
      return;
    }
    try {
      await cancelEwayBill(selectedEway.id, cancelReason);
      setCancelModalOpen(false);
      setCancelReason("");
      setSelectedEway(null);
      fetchList(1, true);
      setPage(1);
      Alert.alert("Success", "E-Way Bill cancelled.");
    } catch (err: any) {
      Alert.alert("Error", getApiFailure(err));
    }
  };

  const handleUpdateVehicle = async () => {
    if (!selectedEway || !newVehicleNumber) {
      Alert.alert("Error", "Please provide a new vehicle number.");
      return;
    }
    try {
      await updateEwayBillVehicle(selectedEway.id, newVehicleNumber);
      setUpdateVehicleModalOpen(false);
      setNewVehicleNumber("");
      setSelectedEway(null);
      fetchList(1, true);
      setPage(1);
      Alert.alert("Success", "Vehicle details updated.");
    } catch (err: any) {
      Alert.alert("Error", getApiFailure(err));
    }
  };

  const handleOpenCancel = (bill: EwayBill) => {
    setSelectedEway(bill);
    setCancelReason("");
    setCancelModalOpen(true);
  };

  const handleOpenUpdateVehicle = (bill: EwayBill) => {
    setSelectedEway(bill);
    setNewVehicleNumber(bill.vehicleNumber);
    setUpdateVehicleModalOpen(true);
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
          <Text style={styles.title}>E-Way Bills</Text>
        </View>
        <TouchableOpacity style={styles.addButton} onPress={() => setCreateModalOpen(true)}>
          <Plus color="white" size={18} />
          <Text style={styles.addButtonText}>Generate Bill</Text>
        </TouchableOpacity>
      </View>

      {/* Search & Filter wrapper */}
      <View style={styles.filterWrapper}>
        <View style={styles.searchWrapper}>
          <Search color="#94A3B8" size={18} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by bill number, vehicle..."
            value={search}
            onChangeText={setSearch}
          />
        </View>
        <View style={styles.badgeFilters}>
          <TouchableOpacity
            style={[styles.filterBadge, statusFilter === "" && styles.filterBadgeActive]}
            onPress={() => setStatusFilter("")}
          >
            <Text style={[styles.filterBadgeText, statusFilter === "" && styles.filterBadgeTextActive]}>All Bills</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterBadge, statusFilter === "generated" && styles.filterBadgeActive]}
            onPress={() => setStatusFilter("generated")}
          >
            <Text style={[styles.filterBadgeText, statusFilter === "generated" && styles.filterBadgeTextActive]}>Active</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterBadge, statusFilter === "cancelled" && styles.filterBadgeActive]}
            onPress={() => setStatusFilter("cancelled")}
          >
            <Text style={[styles.filterBadgeText, statusFilter === "cancelled" && styles.filterBadgeTextActive]}>Cancelled</Text>
          </TouchableOpacity>
        </View>
      </View>

      {error && (
        <View style={styles.errorBanner}>
          <AlertCircle color="#EF4444" size={18} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* E-way Bills List */}
      <FlatList
        data={list}
        keyExtractor={(item) => item.id}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        onEndReached={loadMore}
        onEndReachedThreshold={0.2}
        ListFooterComponent={loading ? <ActivityIndicator style={{ padding: 16 }} color="#2563EB" /> : null}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No E-Way bills found.</Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.headerInfo}>
                <View style={styles.billNumberRow}>
                  <Truck size={16} color="#2563EB" style={{ marginRight: 6 }} />
                  <Text style={styles.billNumber}>{item.ewayBillNumber || "Processing"}</Text>
                </View>
                <Text style={styles.subText}>Invoice: {item.invoiceNumber || "N/A"}</Text>
              </View>
              <View
                style={[
                  styles.statusBadge,
                  item.status === "generated" ? styles.statusBadgeActive : styles.statusBadgeCancelled,
                ]}
              >
                <Text
                  style={[
                    styles.statusBadgeText,
                    item.status === "generated" ? styles.statusBadgeTextActive : styles.statusBadgeTextCancelled,
                  ]}
                >
                  {item.status === "generated" ? "Active" : "Cancelled"}
                </Text>
              </View>
            </View>

            <View style={styles.cardBody}>
              <View style={styles.infoRow}>
                <Text style={styles.boldLabel}>Customer</Text>
                <Text style={styles.valText} numberOfLines={1}>{item.customerName || "N/A"}</Text>
              </View>

              <View style={styles.detailsGrid}>
                <View style={styles.gridItem}>
                  <Text style={styles.boldLabel}>Vehicle Number</Text>
                  <View style={styles.vehicleBadge}>
                    <Text style={styles.vehicleBadgeText}>{item.vehicleNumber}</Text>
                  </View>
                </View>
                <View style={styles.gridItem}>
                  <Text style={styles.boldLabel}>Distance</Text>
                  <Text style={[styles.valText, { fontWeight: "700", color: "#2563EB" }]}>{item.distanceKm} km</Text>
                </View>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.boldLabel}>Generated At</Text>
                <Text style={styles.valText}>{new Date(item.generatedAt).toLocaleString("en-IN")}</Text>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.boldLabel}>Valid Until</Text>
                <Text style={[styles.valText, { fontWeight: "600" }]}>{new Date(item.validUntil).toLocaleString("en-IN")}</Text>
              </View>

              {item.cancelledAt && (
                <View style={styles.cancelledBox}>
                  <ShieldAlert size={14} color="#B91C1C" style={{ marginRight: 6 }} />
                  <Text style={styles.cancelledReasonText}>
                    Cancelled: {item.cancelReason || "Reason unspecified"}
                  </Text>
                </View>
              )}
            </View>

            {item.status === "generated" && (
              <View style={styles.cardActions}>
                <TouchableOpacity style={styles.actionButton} onPress={() => handleOpenUpdateVehicle(item)}>
                  <Text style={styles.actionButtonText}>Update Vehicle</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.actionButton, styles.cancelButton]} onPress={() => handleOpenCancel(item)}>
                  <Text style={styles.cancelButtonText}>Cancel Bill</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      />

      {/* GENERATE E-WAY BILL MODAL */}
      <Modal visible={createModalOpen} animationType="slide">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Generate E-Way Bill</Text>
            <TouchableOpacity onPress={() => setCreateModalOpen(false)}>
              <X color="#0F172A" size={24} />
            </TouchableOpacity>
          </View>

          <FlatList
            data={[{ key: "form" }]}
            renderItem={() => (
              <View style={styles.modalBody}>
                {createError && (
                  <View style={[styles.errorBanner, { marginBottom: 12 }]}>
                    <AlertCircle color="#EF4444" size={18} />
                    <Text style={styles.errorText}>{createError}</Text>
                  </View>
                )}

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Invoice Number / ID *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. INV-000001 or Invoice UUID"
                    value={invoiceId}
                    onChangeText={setInvoiceId}
                  />
                  {invoices.length > 0 && (
                    <View style={{ marginTop: 6 }}>
                      <Text style={{ fontSize: 11, color: "#64748B", marginBottom: 4, fontWeight: "600" }}>
                        Select eligible invoice (&gt; ₹50,000):
                      </Text>
                      {invoices.map((inv) => (
                        <TouchableOpacity
                          key={inv.id}
                          style={{
                            padding: 8,
                            borderRadius: 6,
                            backgroundColor: invoiceId === inv.id || invoiceId === inv.invoiceNumber ? "#EFF6FF" : "#F8FAFC",
                            borderWidth: 1,
                            borderColor: invoiceId === inv.id || invoiceId === inv.invoiceNumber ? "#3B82F6" : "#E2E8F0",
                            marginBottom: 4,
                            flexDirection: "row",
                            justifyContent: "space-between",
                          }}
                          onPress={() => setInvoiceId(inv.invoiceNumber || inv.id)}
                        >
                          <Text style={{ fontSize: 12, fontWeight: "700", color: "#1E293B" }}>
                            {inv.invoiceNumber || inv.id}
                          </Text>
                          <Text style={{ fontSize: 12, fontWeight: "700", color: "#2563EB" }}>
                            ₹{inv.totalAmount.toFixed(2)}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Vehicle Number *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. MH-12-XX-1234"
                    value={vehicleNumber}
                    onChangeText={setVehicleNumber}
                    autoCapitalize="characters"
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Distance (in KM) *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. 150"
                    value={distanceKm}
                    onChangeText={setDistanceKm}
                    keyboardType="numeric"
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Transporter Name (Optional)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. Blue Dart Logistics"
                    value={transporterName}
                    onChangeText={setTransporterName}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Transporter ID (Optional)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. GSTIN/PAN of Transporter"
                    value={transporterId}
                    onChangeText={setTransporterId}
                  />
                </View>

                <TouchableOpacity
                  style={[styles.saveButton, saving && styles.buttonDisabled]}
                  onPress={handleCreate}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator color="white" size="small" />
                  ) : (
                    <Text style={styles.saveButtonText}>Generate E-Way Bill</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
            keyExtractor={(item) => item.key}
          />
        </SafeAreaView>
      </Modal>

      {/* CANCEL MODAL */}
      <Modal visible={cancelModalOpen} transparent animationType="fade">
        <View style={styles.popupOverlay}>
          <View style={styles.popupContainer}>
            <View style={styles.popupHeader}>
              <Text style={styles.popupTitle}>Cancel E-Way Bill</Text>
              <TouchableOpacity onPress={() => setCancelModalOpen(false)}>
                <X color="#64748B" size={20} />
              </TouchableOpacity>
            </View>
            <View style={styles.popupBody}>
              <Text style={styles.popupLabel}>Reason for Cancellation *</Text>
              <TextInput
                style={styles.popupInput}
                placeholder="e.g. Order Cancelled, Wrong details"
                value={cancelReason}
                onChangeText={setCancelReason}
              />
              <View style={styles.popupActions}>
                <TouchableOpacity style={styles.popupCancelBtn} onPress={() => setCancelModalOpen(false)}>
                  <Text style={styles.popupCancelText}>Back</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.popupConfirmBtn} onPress={handleCancel}>
                  <Text style={styles.popupConfirmText}>Confirm</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* UPDATE VEHICLE MODAL */}
      <Modal visible={updateVehicleModalOpen} transparent animationType="fade">
        <View style={styles.popupOverlay}>
          <View style={styles.popupContainer}>
            <View style={styles.popupHeader}>
              <Text style={styles.popupTitle}>Update Vehicle Number</Text>
              <TouchableOpacity onPress={() => setUpdateVehicleModalOpen(false)}>
                <X color="#64748B" size={20} />
              </TouchableOpacity>
            </View>
            <View style={styles.popupBody}>
              <Text style={styles.popupLabel}>New Vehicle Number *</Text>
              <TextInput
                style={styles.popupInput}
                placeholder="e.g. MH-12-YY-9999"
                value={newVehicleNumber}
                onChangeText={setNewVehicleNumber}
                autoCapitalize="characters"
              />
              <View style={styles.popupActions}>
                <TouchableOpacity style={styles.popupCancelBtn} onPress={() => setUpdateVehicleModalOpen(false)}>
                  <Text style={styles.popupCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.popupConfirmBtn, { backgroundColor: "#2563EB" }]} onPress={handleUpdateVehicle}>
                  <Text style={styles.popupConfirmText}>Update</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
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
    fontSize: 13,
    fontWeight: "600",
  },
  filterWrapper: {
    padding: 12,
    backgroundColor: "white",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    gap: 10,
  },
  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 8,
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
  badgeFilters: {
    flexDirection: "row",
    gap: 8,
  },
  filterBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9999,
    backgroundColor: "#F1F5F9",
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  filterBadgeActive: {
    backgroundColor: "#EFF6FF",
    borderColor: "#3B82F6",
  },
  filterBadgeText: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "600",
  },
  filterBadgeTextActive: {
    color: "#2563EB",
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FCA5A5",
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
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    padding: 48,
  },
  emptyText: {
    color: "#94A3B8",
    fontSize: 14,
    fontWeight: "500",
  },
  card: {
    backgroundColor: "white",
    marginHorizontal: 12,
    marginTop: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    padding: 14,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    paddingBottom: 10,
    marginBottom: 10,
  },
  headerInfo: {
    flex: 1,
  },
  billNumberRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  billNumber: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
    fontFamily: Platform.select({ ios: "Courier", android: "monospace" }),
  },
  subText: {
    fontSize: 11,
    color: "#94A3B8",
    marginTop: 2,
    fontWeight: "500",
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusBadgeActive: {
    backgroundColor: "#ECFDF5",
    borderColor: "#A7F3D0",
    borderWidth: 1,
  },
  statusBadgeCancelled: {
    backgroundColor: "#FEF2F2",
    borderColor: "#FCA5A5",
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: "700",
  },
  statusBadgeTextActive: {
    color: "#047857",
  },
  statusBadgeTextCancelled: {
    color: "#B91C1C",
  },
  cardBody: {
    gap: 8,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  boldLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#94A3B8",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  valText: {
    fontSize: 13,
    color: "#334155",
    fontWeight: "600",
  },
  detailsGrid: {
    flexDirection: "row",
    gap: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#F1F5F9",
    paddingVertical: 8,
    marginVertical: 2,
  },
  gridItem: {
    flex: 1,
    gap: 4,
  },
  vehicleBadge: {
    backgroundColor: "#F1F5F9",
    borderColor: "#CBD5E1",
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: "flex-start",
  },
  vehicleBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1E293B",
    fontFamily: Platform.select({ ios: "Courier", android: "monospace" }),
  },
  cancelledBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF2F2",
    borderColor: "#FCA5A5",
    borderWidth: 1,
    padding: 8,
    borderRadius: 6,
    marginTop: 4,
  },
  cancelledReasonText: {
    fontSize: 12,
    color: "#B91C1C",
    fontWeight: "600",
    flex: 1,
  },
  cardActions: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    marginTop: 12,
    paddingTop: 12,
    justifyContent: "flex-end",
    gap: 8,
  },
  actionButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    backgroundColor: "white",
  },
  actionButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#2563EB",
  },
  cancelButton: {
    borderColor: "#FCA5A5",
    backgroundColor: "#FEF2F2",
  },
  cancelButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#EF4444",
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
    height: 42,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
    color: "#0F172A",
    backgroundColor: "#F8FAFC",
  },
  saveButton: {
    height: 44,
    backgroundColor: "#2563EB",
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },
  buttonDisabled: {
    backgroundColor: "#93C5FD",
  },
  saveButtonText: {
    color: "white",
    fontSize: 14,
    fontWeight: "700",
  },
  // Popup Dialog Styles
  popupOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.4)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  popupContainer: {
    width: "100%",
    maxWidth: 320,
    backgroundColor: "white",
    borderRadius: 12,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 8,
  },
  popupHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    paddingBottom: 8,
    marginBottom: 12,
  },
  popupTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
  },
  popupBody: {
    gap: 8,
  },
  popupLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
  },
  popupInput: {
    height: 38,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    borderRadius: 6,
    paddingHorizontal: 10,
    fontSize: 13,
    color: "#0F172A",
    backgroundColor: "#F8FAFC",
  },
  popupActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
    marginTop: 12,
  },
  popupCancelText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },
  popupConfirmText: {
    fontSize: 12,
    fontWeight: "600",
    color: "white",
  },
  popupCancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  popupConfirmBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: "#EF4444",
  },
});
