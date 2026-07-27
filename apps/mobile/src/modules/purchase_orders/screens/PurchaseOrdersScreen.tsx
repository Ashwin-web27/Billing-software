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
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  AlertCircle,
  Menu,
  Eye,
  Send,
  PackageOpen,
  Calendar,
  FileText,
  User,
  Clock,
  CheckCircle2,
} from "lucide-react-native";
import {
  listPurchaseOrders,
  getPurchaseOrder,
  createPurchaseOrder,
  updatePurchaseOrder,
  deletePurchaseOrder,
  sendPurchaseOrder,
  receiveGoods,
  listVendors,
  listProducts,
  getCompanyProfile,
  getApiFailure,
  type PurchaseOrder,
  type Vendor,
  type Product,
} from "../../auth/api";

interface LineItemInput {
  productId: string;
  productName: string;
  productSku: string;
  productUom: string;
  hsnSacCode: string;
  gstRate: number;
  quantity: number;
  unitPrice: number;
}

export function PurchaseOrdersScreen({ onOpenMenu }: { onOpenMenu?: () => void }) {
  const [view, setView] = useState<"list" | "create" | "edit" | "detail">("list");
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  // Detail View State
  const [selectedPo, setSelectedPo] = useState<PurchaseOrder | null>(null);

  // Form States
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [selectedVendorId, setSelectedVendorId] = useState("");
  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null);
  const [companyState, setCompanyState] = useState("Maharashtra");
  const [notes, setNotes] = useState("");
  const [lineItems, setLineItems] = useState<LineItemInput[]>([]);

  // Vendor Modal States
  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [vendorSearch, setVendorSearch] = useState("");

  // Product Lookup States
  const [productSearch, setProductSearch] = useState("");
  const [foundProducts, setFoundProducts] = useState<Product[]>([]);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [productModalOpen, setProductModalOpen] = useState(false);

  // Goods Receipt States
  const [receiveModalOpen, setReceiveModalOpen] = useState(false);
  const [receiveQtys, setReceiveQtys] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const [actionLoading, setActionLoading] = useState(false);

  // Fetch PO List
  const fetchPOs = async (p = 1, q = search, s = statusFilter, append = false) => {
    setLoading(true);
    try {
      const res = await listPurchaseOrders(p, 10, s || undefined, q || undefined);
      if (append) {
        setPurchaseOrders((prev) => [...prev, ...res.data]);
      } else {
        setPurchaseOrders(res.data);
      }
      setTotal(res.meta.total);
    } catch {
      Alert.alert("Error", "Failed to load purchase orders.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (view === "list") {
      fetchPOs(1, search, statusFilter, false);
      setPage(1);
    }
  }, [view, search, statusFilter]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchPOs(1, search, statusFilter, false);
    setPage(1);
  };

  const handleLoadMore = () => {
    if (purchaseOrders.length < total && !loading) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchPOs(nextPage, search, statusFilter, true);
    }
  };

  // Setup Form
  const openCreateForm = async () => {
    setSelectedVendorId("");
    setSelectedVendor(null);
    setNotes("");
    setLineItems([]);
    setError(undefined);
    setView("create");

    try {
      const vRes = await listVendors(1, 100);
      setVendors(vRes.data);
      const cRes = await getCompanyProfile();
      setCompanyState(cRes.state);
    } catch { }
  };

  const openEditForm = async (po: PurchaseOrder) => {
    setError(undefined);
    setActionLoading(true);
    try {
      const poDetails = await getPurchaseOrder(po.id);
      const vRes = await listVendors(1, 100);
      setVendors(vRes.data);
      const cRes = await getCompanyProfile();
      setCompanyState(cRes.state);

      setSelectedVendorId(poDetails.vendorId);
      setNotes(poDetails.notes || "");
      setLineItems(
        poDetails.items.map((i) => ({
          productId: i.productId,
          productName: i.productName,
          productSku: i.productSku,
          productUom: i.productUom,
          hsnSacCode: i.hsnSacCode,
          gstRate: i.gstRate,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
        }))
      );
      setSelectedPo(poDetails);
      setView("edit");
    } catch {
      Alert.alert("Error", "Failed to load purchase order.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleViewDetails = async (poId: string) => {
    setLoading(true);
    try {
      const details = await getPurchaseOrder(poId);
      setSelectedPo(details);
      setView("detail");
    } catch {
      Alert.alert("Error", "Failed to load purchase order details.");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = (id: string) => {
    Alert.alert(
      "Confirm Delete",
      "Are you sure you want to delete this purchase order?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deletePurchaseOrder(id);
              fetchPOs(1, search, statusFilter, false);
              setPage(1);
            } catch (err: any) {
              Alert.alert("Error", getApiFailure(err));
            }
          },
        },
      ]
    );
  };

  // Vendor selection handler
  const handleSelectVendor = (vId: string) => {
    setSelectedVendorId(vId);
    const v = vendors.find((x) => x.id === vId);
    setSelectedVendor(v ?? null);
  };

  // Product Lookup
  const searchForProducts = async (customQuery?: string) => {
    const query = customQuery !== undefined ? customQuery : productSearch;
    setLookupLoading(true);
    try {
      const res = await listProducts(1, 100, query.trim() || undefined);
      setFoundProducts(res.data);
    } catch {
      Alert.alert("Error", "Failed to query products");
    } finally {
      setLookupLoading(false);
    }
  };

  useEffect(() => {
    if (productModalOpen) {
      searchForProducts("");
    }
  }, [productModalOpen]);

  const addProductToItems = (p: Product) => {
    if (lineItems.some((i) => i.productId === p.id)) {
      Alert.alert("Warning", "Product already added");
      return;
    }
    const newItem: LineItemInput = {
      productId: p.id,
      productName: p.name,
      productSku: p.sku,
      productUom: p.unitOfMeasure,
      hsnSacCode: p.hsnSacCode,
      gstRate: p.gstRate,
      quantity: 1,
      unitPrice: p.costPrice ?? p.sellingPrice ?? 0,
    };
    setLineItems((prev) => [...prev, newItem]);
    setProductModalOpen(false);
    setProductSearch("");
    setFoundProducts([]);
  };

  // Line Item actions
  const removeLineItem = (productId: string) => {
    setLineItems((prev) => prev.filter((i) => i.productId !== productId));
  };

  const updateItemQty = (productId: string, val: string) => {
    const clean = val.replace(/[^0-9.]/g, "");
    setLineItems((prev) =>
      prev.map((i) => (i.productId === productId ? { ...i, quantity: clean === "" ? 0 : parseFloat(clean) } : i))
    );
  };

  const updateItemPrice = (productId: string, val: string) => {
    const clean = val.replace(/[^0-9.]/g, "");
    setLineItems((prev) =>
      prev.map((i) => (i.productId === productId ? { ...i, unitPrice: clean === "" ? 0 : parseFloat(clean) } : i))
    );
  };

  // PO Save
  const handleSavePO = async () => {
    if (!selectedVendorId) {
      setError("Please select a vendor");
      return;
    }
    if (lineItems.length === 0) {
      setError("Please add at least one line item");
      return;
    }
    for (const item of lineItems) {
      if (item.quantity <= 0) {
        setError(`Quantity for '${item.productName}' must be greater than zero`);
        return;
      }
      if (item.unitPrice <= 0) {
        setError(`Unit price for '${item.productName}' must be greater than zero`);
        return;
      }
    }

    setActionLoading(true);
    setError(undefined);
    try {
      const payload = {
        vendorId: selectedVendorId,
        notes: notes || null,
        items: lineItems.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
        })),
      };

      if (view === "edit" && selectedPo) {
        await updatePurchaseOrder(selectedPo.id, payload);
      } else {
        await createPurchaseOrder(payload);
      }
      setView("list");
    } catch (err: any) {
      setError(getApiFailure(err));
    } finally {
      setActionLoading(false);
    }
  };

  // PO Status Transitions
  const handleMarkSent = async () => {
    if (!selectedPo) return;
    setActionLoading(true);
    try {
      const updated = await sendPurchaseOrder(selectedPo.id);
      setSelectedPo(updated);
    } catch (err: any) {
      Alert.alert("Error", getApiFailure(err));
    } finally {
      setActionLoading(false);
    }
  };

  // Launch Receipt Modal
  const openReceiveModal = () => {
    if (!selectedPo) return;
    const initial: Record<string, string> = {};
    selectedPo.items.forEach((item) => {
      const remaining = item.quantity - item.quantityReceived;
      initial[item.productId] = remaining > 0 ? String(remaining) : "0";
    });
    setReceiveQtys(initial);
    setError(undefined);
    setReceiveModalOpen(true);
  };

  const handleReceiveGoods = async () => {
    if (!selectedPo) return;
    const payloadItems = selectedPo.items
      .map((item) => {
        const qty = parseFloat(receiveQtys[item.productId] || "0") || 0;
        return {
          productId: item.productId,
          quantityReceived: qty,
        };
      })
      .filter((i) => i.quantityReceived > 0);

    if (payloadItems.length === 0) {
      setError("Please specify receive quantities greater than zero");
      return;
    }

    // Validate
    for (const pItem of payloadItems) {
      const poItem = selectedPo.items.find((i) => i.productId === pItem.productId);
      if (poItem) {
        const remaining = poItem.quantity - poItem.quantityReceived;
        if (pItem.quantityReceived > remaining) {
          setError(`Cannot receive more than remaining units for ${poItem.productName}`);
          return;
        }
      }
    }

    setActionLoading(true);
    setError(undefined);
    try {
      const updated = await receiveGoods(selectedPo.id, payloadItems);
      setSelectedPo(updated);
      setReceiveModalOpen(false);
      Alert.alert("Success", "Goods receipt recorded successfully");
    } catch (err: any) {
      setError(getApiFailure(err));
    } finally {
      setActionLoading(false);
    }
  };

  // Calculations
  const isIntraState = selectedVendor
    ? selectedVendor.state.trim().toLowerCase() === companyState.trim().toLowerCase()
    : true;

  let subtotal = 0;
  let gstTotal = 0;
  lineItems.forEach((item) => {
    const itemSub = item.quantity * item.unitPrice;
    subtotal += itemSub;
    gstTotal += itemSub * (item.gstRate / 100);
  });
  const grandTotal = subtotal + gstTotal;

  // Status Colors
  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case "draft":
        return { bg: "#F1F5F9", text: "#475569" };
      case "sent":
        return { bg: "#EFF6FF", text: "#2563EB" };
      case "partially_received":
        return { bg: "#FEF3C7", text: "#D97706" };
      case "received":
        return { bg: "#ECFDF5", text: "#059669" };
      default:
        return { bg: "#F1F5F9", text: "#475569" };
    }
  };

  // ── Render Views ───────────────────────────────────────────────────

  if (view === "list") {
    return (
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onOpenMenu} style={styles.menuBtn}>
            <Menu color="#334155" size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Purchase Orders</Text>
          <TouchableOpacity onPress={openCreateForm} style={styles.addBtn}>
            <Plus color="white" size={20} />
          </TouchableOpacity>
        </View>

        {/* Filters */}
        <View style={styles.filterRow}>
          <View style={styles.searchContainer}>
            <Search color="#94A3B8" size={18} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search POs..."
              value={search}
              onChangeText={setSearch}
            />
          </View>
        </View>

        {loading && page === 1 ? (
          <ActivityIndicator size="large" color="#2563EB" style={{ marginTop: 40 }} />
        ) : (
          <FlatList
            data={purchaseOrders}
            keyExtractor={(item) => item.id}
            refreshing={refreshing}
            onRefresh={handleRefresh}
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.3}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>No purchase orders found.</Text>
              </View>
            }
            renderItem={({ item }) => {
              const sc = getStatusColor(item.status);
              return (
                <View style={styles.poCard}>
                  <View style={styles.poCardMain}>
                    <Text style={styles.poCardNumber}>{item.poNumber}</Text>
                    <Text style={styles.poCardVendor}>{item.vendorName}</Text>
                    <Text style={styles.poCardDate}>
                      {new Date(item.poDate).toLocaleDateString()}
                    </Text>
                  </View>
                  <View style={styles.poCardRight}>
                    <Text style={styles.poCardTotal}>₹{item.totalAmount.toFixed(2)}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: sc.bg, marginTop: 6 }]}>
                      <Text style={[styles.statusText, { color: sc.text }]}>
                        {item.status.replace("_", " ").toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.poCardActions}>
                      <TouchableOpacity
                        onPress={() => handleViewDetails(item.id)}
                        style={styles.actionBtn}
                      >
                        <Eye color="#2563EB" size={16} />
                      </TouchableOpacity>
                      {item.status !== "received" && (
                        <>
                          <TouchableOpacity
                            onPress={() => openEditForm(item)}
                            style={styles.actionBtn}
                          >
                            <Edit2 color="#64748B" size={16} />
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => handleDelete(item.id)}
                            style={[styles.actionBtn, styles.deleteBtn]}
                          >
                            <Trash2 color="#EF4444" size={16} />
                          </TouchableOpacity>
                        </>
                      )}
                    </View>
                  </View>
                </View>
              );
            }}
          />
        )}
      </View>
    );
  }

  if (view === "detail" && selectedPo) {
    const sc = getStatusColor(selectedPo.status);
    const steps = ["draft", "sent", "partially_received", "received"];
    const currentIdx = steps.indexOf(selectedPo.status);

    return (
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setView("list")} style={styles.menuBtn}>
            <X color="#334155" size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{selectedPo.poNumber}</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView style={styles.scrollContainer} contentContainerStyle={{ paddingBottom: 30 }}>
          {/* Status badge & Vendor info */}
          <View style={styles.section}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <Text style={styles.sectionHeader}>PO Details</Text>
              <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
                <Text style={[styles.statusText, { color: sc.text }]}>
                  {selectedPo.status.replace("_", " ").toUpperCase()}
                </Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Vendor:</Text>
              <Text style={styles.infoValue}>{selectedPo.vendorName}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Date:</Text>
              <Text style={styles.infoValue}>
                {new Date(selectedPo.poDate).toLocaleDateString()}
              </Text>
            </View>
            {selectedPo.notes && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Notes:</Text>
                <Text style={styles.infoValue}>{selectedPo.notes}</Text>
              </View>
            )}
          </View>

          {/* Workflow Timeline */}
          <View style={styles.section}>
            <Text style={styles.sectionHeader}>Workflow Timeline</Text>
            <View style={styles.timelineContainer}>
              {steps.map((step, idx) => {
                const isActive = idx <= currentIdx;
                return (
                  <View key={step} style={styles.timelineStep}>
                    <View
                      style={[
                        styles.timelineCircle,
                        {
                          backgroundColor: idx === currentIdx ? "#2563EB" : isActive ? "#3B82F6" : "#E2E8F0",
                        },
                      ]}
                    >
                      <Text style={styles.timelineStepText}>{idx + 1}</Text>
                    </View>
                    <Text
                      style={[
                        styles.timelineStepLabel,
                        { fontWeight: idx === currentIdx ? "700" : "500" },
                      ]}
                    >
                      {step.replace("_", " ")}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Payables tracking summary */}
          <View style={[styles.section, { backgroundColor: "#EFF6FF", borderColor: "#BFDBFE", borderWidth: 1 }]}>
            <Text style={[styles.sectionHeader, { color: "#1E3A8A" }]}>Payable Tracking</Text>
            <View style={styles.payableRow}>
              <Text style={styles.payableLabel}>Outstanding Amount:</Text>
              <Text style={styles.payableValue}>₹{selectedPo.outstandingAmount.toFixed(2)}</Text>
            </View>
            <View style={styles.payableRow}>
              <Text style={styles.payableLabel}>Paid Amount:</Text>
              <Text style={styles.payableValue}>₹{selectedPo.paidAmount.toFixed(2)}</Text>
            </View>
            <View style={[styles.payableRow, { borderTopWidth: 1, borderTopColor: "#BFDBFE", paddingTop: 8, marginTop: 4 }]}>
              <Text style={[styles.payableLabel, { fontWeight: "700", color: "#1E3A8A" }]}>Remaining Dues:</Text>
              <Text style={[styles.payableValue, { fontWeight: "800", color: "#1E3A8A", fontSize: 15 }]}>₹{selectedPo.remainingAmount.toFixed(2)}</Text>
            </View>
          </View>

          {/* Line items list */}
          <View style={styles.section}>
            <Text style={styles.sectionHeader}>Line Items</Text>
            {selectedPo.items.map((item) => {
              const itemTotal = item.quantity * item.unitPrice * (1 + item.gstRate / 100);
              return (
                <View key={item.id} style={styles.itemRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemName}>{item.productName}</Text>
                    <Text style={styles.itemSku}>SKU: {item.productSku}</Text>
                    <Text style={styles.itemSku}>HSN/SAC: {item.hsnSacCode} | Tax: {item.gstRate}%</Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={styles.itemQty}>Ordered: {item.quantity} {item.productUom}</Text>
                    <Text style={[styles.itemQty, { color: item.quantityReceived === item.quantity ? "#059669" : "#D97706" }]}>
                      Received: {item.quantityReceived} {item.productUom}
                    </Text>
                    <Text style={styles.itemPrice}>₹{itemTotal.toFixed(2)}</Text>
                  </View>
                </View>
              );
            })}
          </View>

          {/* Action Panel */}
          <View style={{ paddingHorizontal: 16, marginTop: 10, gap: 10 }}>
            {selectedPo.status === "draft" && (
              <TouchableOpacity
                onPress={handleMarkSent}
                disabled={actionLoading}
                style={[styles.btn, styles.btnPrimary, { flexDirection: "row", gap: 8 }]}
              >
                <Send color="white" size={18} />
                <Text style={styles.btnText}>Mark as Sent</Text>
              </TouchableOpacity>
            )}

            {(selectedPo.status === "sent" || selectedPo.status === "partially_received") && (
              <TouchableOpacity
                onPress={openReceiveModal}
                disabled={actionLoading}
                style={[styles.btn, styles.btnSuccess, { flexDirection: "row", gap: 8 }]}
              >
                <PackageOpen color="white" size={18} />
                <Text style={styles.btnText}>Receive Goods</Text>
              </TouchableOpacity>
            )}

            {selectedPo.status !== "received" && (
              <TouchableOpacity
                onPress={() => openEditForm(selectedPo)}
                disabled={actionLoading}
                style={[styles.btn, styles.btnSecondary, { flexDirection: "row", gap: 8 }]}
              >
                <Edit2 color="#334155" size={18} />
                <Text style={[styles.btnText, { color: "#334155" }]}>Edit Purchase Order</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Receipts History */}
          {selectedPo.receiptHistory && selectedPo.receiptHistory.length > 0 && (
            <View style={[styles.section, { marginTop: 20 }]}>
              <Text style={styles.sectionHeader}>Receipt Logs</Text>
              {selectedPo.receiptHistory.map((receipt) => (
                <View key={receipt.id} style={styles.receiptCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: "700", fontSize: 13, color: "#1E293B" }}>
                      Received {receipt.quantityReceived} units
                    </Text>
                    <Text style={{ fontSize: 11, color: "#64748B", marginTop: 2 }}>
                      Product: {receipt.productName}
                    </Text>
                    <Text style={{ fontSize: 11, color: "#64748B" }}>
                      By: {receipt.receivedBy}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 10, color: "#94A3B8" }}>
                    {new Date(receipt.receivedAt).toLocaleDateString()}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </ScrollView>

        {/* Receive Goods Modal */}
        <Modal visible={receiveModalOpen} animationType="slide" transparent>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Receive Goods</Text>
                <TouchableOpacity onPress={() => setReceiveModalOpen(false)}>
                  <X color="#334155" size={24} />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalBody}>
                {error && (
                  <View style={styles.errorBanner}>
                    <AlertCircle color="#B91C1C" size={18} />
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                )}

                {selectedPo.items.map((item) => {
                  const remaining = item.quantity - item.quantityReceived;
                  return (
                    <View key={item.id} style={styles.modalItemRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.modalItemName}>{item.productName}</Text>
                        <Text style={styles.modalItemSku}>
                          Ordered: {item.quantity} | Received: {item.quantityReceived}
                        </Text>
                        <Text style={{ fontSize: 12, color: "#475569", fontWeight: "600", marginTop: 2 }}>
                          Remaining to Receive: {remaining} {item.productUom}
                        </Text>
                      </View>
                      <TextInput
                        style={[
                          styles.qtyInput,
                          remaining <= 0 && { backgroundColor: "#F1F5F9", color: "#94A3B8" },
                        ]}
                        keyboardType="numeric"
                        editable={remaining > 0}
                        value={receiveQtys[item.productId] ?? ""}
                        onChangeText={(val) =>
                          setReceiveQtys((prev) => ({ ...prev, [item.productId]: val }))
                        }
                      />
                    </View>
                  );
                })}

                <TouchableOpacity
                  onPress={handleReceiveGoods}
                  disabled={actionLoading}
                  style={styles.saveButton}
                >
                  <Text style={styles.saveButtonText}>Confirm Receipt</Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  if (view === "create" || view === "edit") {
    return (
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setView("list")} style={styles.menuBtn}>
            <X color="#334155" size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{view === "create" ? "Create PO" : "Edit PO"}</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView style={styles.scrollContainer} contentContainerStyle={{ paddingBottom: 40 }}>
          {error && (
            <View style={styles.errorBanner}>
              <AlertCircle color="#B91C1C" size={18} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* Vendor Picker */}
          <View style={styles.section}>
            <Text style={styles.label}>Select Vendor</Text>
            <TouchableOpacity
              onPress={() => setVendorModalOpen(true)}
              style={styles.customerSelector}
            >
              <Text style={{ fontSize: 14, color: selectedVendor ? "#1E293B" : "#94A3B8", fontWeight: selectedVendor ? "600" : "400" }}>
                {selectedVendor ? `${selectedVendor.name} (${selectedVendor.state})` : "-- Tap to select Vendor --"}
              </Text>
              <Search size={16} color="#64748B" />
            </TouchableOpacity>
          </View>

          {/* Notes */}
          <View style={styles.section}>
            <Text style={styles.label}>Internal Notes</Text>
            <TextInput
              style={[styles.input, { height: 60, textAlignVertical: "top", paddingTop: 8 }]}
              multiline
              numberOfLines={3}
              placeholder="Supplier instructions, terms..."
              value={notes}
              onChangeText={setNotes}
            />
          </View>

          {/* Line Items Listing */}
          <View style={styles.section}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <Text style={styles.sectionHeader}>Items</Text>
              <TouchableOpacity
                onPress={() => setProductModalOpen(true)}
                style={styles.addItemsBtn}
              >
                <Text style={styles.addItemsText}>+ Add Product</Text>
              </TouchableOpacity>
            </View>

            {lineItems.length === 0 ? (
              <Text style={styles.noItemsText}>No products added yet. Tap "+ Add Product".</Text>
            ) : (
              lineItems.map((item, idx) => {
                const total = item.quantity * item.unitPrice * (1 + item.gstRate / 100);
                return (
                  <View key={item.productId} style={styles.formItemCard}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemName}>{item.productName}</Text>
                        <Text style={styles.itemSku}>SKU: {item.productSku} | Tax: {item.gstRate}%</Text>
                      </View>
                      <TouchableOpacity onPress={() => removeLineItem(item.productId)}>
                        <Trash2 color="#EF4444" size={16} />
                      </TouchableOpacity>
                    </View>

                    <View style={{ flexDirection: "row", gap: 12, marginTop: 10 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.formInputLabel}>Qty</Text>
                        <TextInput
                          keyboardType="numeric"
                          style={styles.formInput}
                          value={String(item.quantity)}
                          onChangeText={(val) => updateItemQty(item.productId, val)}
                        />
                      </View>
                      <View style={{ flex: 1.5 }}>
                        <Text style={styles.formInputLabel}>Price (₹)</Text>
                        <TextInput
                          keyboardType="numeric"
                          style={styles.formInput}
                          value={String(item.unitPrice)}
                          onChangeText={(val) => updateItemPrice(item.productId, val)}
                        />
                      </View>
                    </View>
                    <Text style={styles.formItemTotal}>Line Total: ₹{total.toFixed(2)}</Text>
                  </View>
                );
              })
            )}
          </View>

          {/* Pricing calculations */}
          {lineItems.length > 0 && (
            <View style={styles.summaryCard}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Subtotal:</Text>
                <Text style={styles.summaryVal}>₹{subtotal.toFixed(2)}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>GST Taxes:</Text>
                <Text style={styles.summaryVal}>₹{gstTotal.toFixed(2)}</Text>
              </View>
              <View style={[styles.summaryRow, { borderTopWidth: 1, borderTopColor: "#E2E8F0", paddingTop: 8, marginTop: 4 }]}>
                <Text style={[styles.summaryLabel, { fontWeight: "700" }]}>Total Payable:</Text>
                <Text style={[styles.summaryVal, { fontWeight: "800", fontSize: 16 }]}>₹{grandTotal.toFixed(2)}</Text>
              </View>
            </View>
          )}

          {/* Submit controls */}
          <View style={{ paddingHorizontal: 16 }}>
            <TouchableOpacity
              onPress={handleSavePO}
              disabled={actionLoading}
              style={styles.saveButton}
            >
              <Text style={styles.saveButtonText}>
                {actionLoading ? "Saving..." : view === "create" ? "Create PO" : "Update PO"}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* Vendor Search Modal */}
        <Modal visible={vendorModalOpen} animationType="slide">
          <SafeAreaView style={styles.container}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Vendor ({vendors.length} Available)</Text>
              <TouchableOpacity onPress={() => setVendorModalOpen(false)}>
                <X color="#334155" size={24} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalSearchRow}>
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Search vendor name, GSTIN, or contact..."
                value={vendorSearch}
                onChangeText={setVendorSearch}
              />
            </View>

            <FlatList
              data={vendors.filter(
                (v) =>
                  v.name.toLowerCase().includes(vendorSearch.toLowerCase()) ||
                  (v.gstin && v.gstin.toLowerCase().includes(vendorSearch.toLowerCase())) ||
                  (v.contact && v.contact.includes(vendorSearch))
              )}
              keyExtractor={(v) => v.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  onPress={() => {
                    handleSelectVendor(item.id);
                    setVendorModalOpen(false);
                    setVendorSearch("");
                  }}
                  style={styles.productSearchResult}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: "700", color: "#1E293B" }}>{item.name}</Text>
                    <Text style={{ fontSize: 12, color: "#64748B", marginTop: 2 }}>
                      State: {item.state} {item.contact ? `| Contact: ${item.contact}` : ""}
                    </Text>
                  </View>
                  {selectedVendorId === item.id && <CheckCircle2 size={20} color="#2563EB" />}
                </TouchableOpacity>
              )}
            />
          </SafeAreaView>
        </Modal>

        {/* Product Search Modal */}
        <Modal visible={productModalOpen} animationType="slide">
          <SafeAreaView style={styles.container}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Search Products</Text>
              <TouchableOpacity onPress={() => setProductModalOpen(false)}>
                <X color="#334155" size={24} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalSearchRow}>
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Product name or SKU..."
                value={productSearch}
                onChangeText={setProductSearch}
              />
              <TouchableOpacity onPress={() => searchForProducts()} style={styles.modalSearchBtn}>
                <Text style={{ color: "white", fontWeight: "700" }}>Search</Text>
              </TouchableOpacity>
            </View>

            {lookupLoading ? (
              <ActivityIndicator size="large" color="#2563EB" style={{ marginTop: 20 }} />
            ) : (
              <FlatList
                data={foundProducts}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    onPress={() => addProductToItems(item)}
                    style={styles.productSearchResult}
                  >
                    <View>
                      <Text style={{ fontWeight: "700", color: "#1E293B" }}>{item.name}</Text>
                      <Text style={{ fontSize: 12, color: "#64748B", marginTop: 2 }}>
                        SKU: {item.sku} | Tax: {item.gstRate}%
                      </Text>
                    </View>
                    <Plus color="#2563EB" size={20} />
                  </TouchableOpacity>
                )}
              />
            )}
          </SafeAreaView>
        </Modal>
      </View>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  header: {
    flexDirection: "row",
    height: 56,
    backgroundColor: "white",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    ...Platform.select({
      ios: { paddingTop: 0 },
      android: { paddingTop: 0 },
    }),
  },
  menuBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
  },
  addBtn: {
    padding: 8,
    backgroundColor: "#2563EB",
    borderRadius: 6,
  },
  filterRow: {
    padding: 12,
    backgroundColor: "white",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  searchContainer: {
    flexDirection: "row",
    backgroundColor: "#F1F5F9",
    borderRadius: 6,
    paddingHorizontal: 10,
    alignItems: "center",
    height: 38,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    color: "#0F172A",
  },
  emptyContainer: {
    padding: 40,
    alignItems: "center",
  },
  emptyText: {
    color: "#64748B",
    fontSize: 14,
  },
  poCard: {
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1,
    borderRadius: 8,
    marginHorizontal: 16,
    marginTop: 12,
    padding: 14,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  poCardMain: {
    flex: 1.2,
  },
  poCardNumber: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  poCardVendor: {
    fontSize: 13,
    color: "#475569",
    marginTop: 4,
    fontWeight: "500",
  },
  poCardDate: {
    fontSize: 11,
    color: "#94A3B8",
    marginTop: 4,
  },
  poCardRight: {
    flex: 1,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  poCardTotal: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 10,
    fontWeight: "700",
  },
  poCardActions: {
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
  // ── Detail Screens ──────────────────────────────────────────────────
  scrollContainer: {
    flex: 1,
  },
  section: {
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1,
    borderRadius: 8,
    marginHorizontal: 16,
    marginTop: 12,
    padding: 14,
  },
  sectionHeader: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
  },
  infoRow: {
    flexDirection: "row",
    marginTop: 6,
  },
  infoLabel: {
    width: 80,
    fontSize: 13,
    color: "#64748B",
    fontWeight: "500",
  },
  infoValue: {
    flex: 1,
    fontSize: 13,
    color: "#1E293B",
    fontWeight: "600",
  },
  // Timeline Track
  timelineContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
  },
  timelineStep: {
    alignItems: "center",
    width: "25%",
  },
  timelineCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  timelineStepText: {
    color: "white",
    fontSize: 10,
    fontWeight: "bold",
  },
  timelineStepLabel: {
    fontSize: 9,
    color: "#64748B",
    marginTop: 4,
    textAlign: "center",
    textTransform: "capitalize",
  },
  // Payables Summary
  payableRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
  },
  payableLabel: {
    fontSize: 13,
    color: "#475569",
  },
  payableValue: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1E293B",
  },
  // Item Row
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    paddingVertical: 8,
  },
  itemName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1E293B",
  },
  itemSku: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 1,
  },
  itemQty: {
    fontSize: 12,
    color: "#475569",
  },
  itemPrice: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1E293B",
    marginTop: 2,
  },
  // Action Buttons
  btn: {
    height: 40,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  btnPrimary: {
    backgroundColor: "#2563EB",
  },
  btnSuccess: {
    backgroundColor: "#059669",
  },
  btnSecondary: {
    backgroundColor: "white",
    borderColor: "#CBD5E1",
    borderWidth: 1.5,
  },
  btnText: {
    color: "white",
    fontSize: 14,
    fontWeight: "700",
  },
  receiptCard: {
    backgroundColor: "#F8FAFC",
    borderColor: "#E2E8F0",
    borderWidth: 1,
    borderRadius: 6,
    padding: 10,
    marginTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  // ── Form Screens ───────────────────────────────────────────────────
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 6,
  },
  pickerContainer: {
    borderColor: "#E2E8F0",
    borderWidth: 1,
    borderRadius: 6,
    maxHeight: 150,
    backgroundColor: "white",
  },
  pickerItem: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  pickerItemActive: {
    backgroundColor: "#EFF6FF",
  },
  pickerItemText: {
    fontSize: 13,
    color: "#475569",
  },
  pickerItemTextActive: {
    color: "#2563EB",
    fontWeight: "700",
  },
  input: {
    backgroundColor: "white",
    borderColor: "#CBD5E1",
    borderWidth: 1.5,
    borderRadius: 6,
    height: 40,
    paddingHorizontal: 10,
    fontSize: 14,
  },
  addItemsBtn: {
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
  },
  addItemsText: {
    color: "#2563EB",
    fontWeight: "700",
    fontSize: 12,
  },
  noItemsText: {
    color: "#64748B",
    fontSize: 13,
    fontStyle: "italic",
    textAlign: "center",
    paddingVertical: 12,
  },
  formItemCard: {
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1,
    borderRadius: 6,
    padding: 12,
    marginBottom: 8,
  },
  formInputLabel: {
    fontSize: 11,
    color: "#64748B",
    marginBottom: 2,
  },
  formInput: {
    borderColor: "#CBD5E1",
    borderWidth: 1,
    borderRadius: 4,
    height: 32,
    paddingHorizontal: 8,
    paddingVertical: 0,
    fontSize: 13,
    backgroundColor: "#F8FAFC",
  },
  formItemTotal: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1E293B",
    marginTop: 8,
    textAlign: "right",
  },
  summaryCard: {
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1,
    borderRadius: 8,
    marginHorizontal: 16,
    marginVertical: 12,
    padding: 14,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 4,
  },
  summaryLabel: {
    fontSize: 13,
    color: "#475569",
  },
  summaryVal: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F172A",
  },
  saveButton: {
    backgroundColor: "#2563EB",
    height: 44,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
    marginBottom: 20,
  },
  saveButtonText: {
    color: "white",
    fontSize: 15,
    fontWeight: "700",
  },
  // Product Search Modals
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    backgroundColor: "white",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
  },
  modalSearchRow: {
    flexDirection: "row",
    padding: 12,
    backgroundColor: "white",
    gap: 10,
  },
  modalSearchInput: {
    flex: 1,
    borderColor: "#CBD5E1",
    borderWidth: 1.5,
    borderRadius: 6,
    height: 38,
    paddingHorizontal: 10,
  },
  modalSearchBtn: {
    backgroundColor: "#2563EB",
    paddingHorizontal: 16,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  productSearchResult: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "white",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    padding: 14,
  },
  // ── Receive Modal ──────────────────────────────────────────────────
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.4)",
    justifyContent: "flex-end",
  },
  modalContainer: {
    backgroundColor: "white",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingTop: 8,
    maxHeight: "85%",
  },
  modalBody: {
    padding: 16,
    backgroundColor: "white",
  },
  errorBanner: {
    backgroundColor: "#FEE2E2",
    borderColor: "#FCA5A5",
    borderWidth: 1,
    borderRadius: 6,
    padding: 10,
    flexDirection: "row",
    marginBottom: 16,
    gap: 8,
  },
  errorText: {
    color: "#B91C1C",
    fontSize: 13,
    fontWeight: "500",
    flex: 1,
  },
  modalItemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  modalItemName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
  },
  modalItemSku: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  qtyInput: {
    width: 80,
    height: 36,
    borderColor: "#CBD5E1",
    borderWidth: 1.5,
    borderRadius: 6,
    paddingHorizontal: 8,
    textAlign: "right",
    fontSize: 14,
  },
  customerSelector: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderColor: "#CBD5E1",
    borderWidth: 1.5,
    borderRadius: 6,
    height: 44,
    paddingHorizontal: 12,
    backgroundColor: "white",
  },
});
