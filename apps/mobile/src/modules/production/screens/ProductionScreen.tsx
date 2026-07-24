import React, { useEffect, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  FlatList,
  Modal,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from "react-native";
import {
  Menu,
  Plus,
  Search,
  Trash2,
  X,
  AlertCircle,
  Package,
  Layers,
  RefreshCw,
  Box,
  ArrowRight,
  CheckCircle2,
} from "lucide-react-native";
import {
  listProductionBatches,
  createProductionBatch,
  listProducts,
  type ProductionBatch,
  type Product,
} from "../../auth/api";

export function ProductionScreen({ onOpenMenu }: { onOpenMenu?: () => void }) {
  const [batches, setBatches] = useState<ProductionBatch[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [finishedProductId, setFinishedProductId] = useState("");
  const [quantityProduced, setQuantityProduced] = useState("1");
  const [notes, setNotes] = useState("");
  const [inputs, setInputs] = useState<{ productId: string; quantityConsumed: string }[]>([
    { productId: "", quantityConsumed: "" },
  ]);

  // Product Selector Dropdown Modals inside creation flow
  const [finishedPickerOpen, setFinishedPickerOpen] = useState(false);
  const [inputPickerIndex, setInputPickerIndex] = useState<number | null>(null);
  const [productSearch, setProductSearch] = useState("");

  const fetchBatches = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listProductionBatches();
      setBatches(res);
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to load production batches.");
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    try {
      const res = await listProducts(1, 200);
      setProducts(res.data);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchBatches();
    fetchProducts();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchBatches(), fetchProducts()]);
    setRefreshing(false);
  };

  const handleAddInputRow = () => {
    setInputs([...inputs, { productId: "", quantityConsumed: "" }]);
  };

  const handleRemoveInputRow = (index: number) => {
    setInputs(inputs.filter((_, idx) => idx !== index));
  };

  const handleUpdateInputRow = (index: number, field: "productId" | "quantityConsumed", value: string) => {
    const updated = [...inputs];
    updated[index][field] = value;
    setInputs(updated);
  };

  const resetForm = () => {
    setFinishedProductId("");
    setQuantityProduced("1");
    setNotes("");
    setInputs([{ productId: "", quantityConsumed: "" }]);
    setError(null);
  };

  const handleOpenModal = () => {
    resetForm();
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    if (!finishedProductId) {
      Alert.alert("Validation Error", "Please select a finished product.");
      return;
    }
    const qtyProducedNum = parseFloat(quantityProduced);
    if (isNaN(qtyProducedNum) || qtyProducedNum <= 0) {
      Alert.alert("Validation Error", "Quantity produced must be greater than zero.");
      return;
    }

    const validInputs = inputs
      .filter((i) => i.productId && parseFloat(i.quantityConsumed) > 0)
      .map((i) => ({
        productId: i.productId,
        quantityConsumed: parseFloat(i.quantityConsumed),
      }));

    if (validInputs.length === 0) {
      Alert.alert("Validation Error", "Please add at least one valid raw material input with quantity > 0.");
      return;
    }

    setSubmitting(true);
    try {
      await createProductionBatch({
        finishedProductId,
        quantityProduced: qtyProducedNum,
        notes: notes || undefined,
        inputs: validInputs,
      });
      setModalOpen(false);
      Alert.alert("Success", "Production batch recorded successfully!");
      fetchBatches();
    } catch (err: any) {
      Alert.alert("Error", err.response?.data?.detail?.message || "Failed to record production batch.");
    } finally {
      setSubmitting(false);
    }
  };

  // Filter finished goods vs raw materials (or allow all if productType is not strict)
  const finishedGoods = products.filter(
    (p) => !p.productType || p.productType === "finished_good" || p.productType === "finished"
  );
  const rawMaterials = products.filter(
    (p) => !p.productType || p.productType === "raw_material" || p.productType === "raw"
  );

  const selectedFinishedProduct = products.find((p) => p.id === finishedProductId);

  const filteredProductsForPicker = (pickerType: "finished" | "raw") => {
    const list = pickerType === "finished" ? finishedGoods : rawMaterials;
    if (!productSearch) return list;
    return list.filter(
      (p) =>
        p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
        p.sku.toLowerCase().includes(productSearch.toLowerCase())
    );
  };

  return (
    <View style={s.container}>
      {/* Header */}
      <View style={s.header}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          {onOpenMenu && (
            <TouchableOpacity onPress={onOpenMenu} style={{ marginRight: 12, padding: 4 }}>
              <Menu color="#0F172A" size={24} />
            </TouchableOpacity>
          )}
          <Text style={s.title}>Production</Text>
        </View>
        <TouchableOpacity style={s.recordBtn} onPress={handleOpenModal}>
          <Plus size={16} color="white" />
          <Text style={s.recordBtnText}>Record Batch</Text>
        </TouchableOpacity>
      </View>

      {/* Main Content */}
      <ScrollView
        contentContainerStyle={s.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#2563EB"]} />}
      >
        {/* Notice / Banner */}
        {error && (
          <View style={s.errorBanner}>
            <AlertCircle color="#EF4444" size={16} />
            <Text style={s.errorText}>{error}</Text>
          </View>
        )}

        {/* Loading Spinner */}
        {loading && !refreshing && (
          <View style={s.loadingWrap}>
            <ActivityIndicator size="large" color="#2563EB" />
            <Text style={s.loadingText}>Loading production batches...</Text>
          </View>
        )}

        {/* Batch List */}
        {!loading && (
          <View style={{ gap: 12 }}>
            {batches.length === 0 ? (
              <View style={s.emptyState}>
                <Layers size={40} color="#94A3B8" />
                <Text style={s.emptyTitle}>No Production Batches</Text>
                <Text style={s.emptySub}>
                  Record production batches when raw materials are consumed to manufacture finished goods.
                </Text>
                <TouchableOpacity style={[s.recordBtn, { marginTop: 12 }]} onPress={handleOpenModal}>
                  <Plus size={16} color="white" />
                  <Text style={s.recordBtnText}>Record Production</Text>
                </TouchableOpacity>
              </View>
            ) : (
              batches.map((batch) => (
                <View key={batch.id} style={s.batchCard}>
                  {/* Card Header */}
                  <View style={s.batchCardHeader}>
                    <View style={s.batchIdBadge}>
                      <Box size={14} color="#2563EB" />
                      <Text style={s.batchIdText} numberOfLines={1}>
                        Batch #{batch.id.slice(0, 8)}
                      </Text>
                    </View>
                    <Text style={s.batchDate}>
                      {new Date(batch.createdAt).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </Text>
                  </View>

                  {/* Finished Good Output */}
                  <View style={s.finishedSection}>
                    <Text style={s.finishedLabel}>Finished Good Output</Text>
                    <View style={s.finishedRow}>
                      <Text style={s.finishedName}>{batch.finishedProductName}</Text>
                      <View style={s.producedBadge}>
                        <Text style={s.producedBadgeText}>+{batch.quantityProduced} Units</Text>
                      </View>
                    </View>
                  </View>

                  {/* Raw Material Inputs */}
                  <View style={s.inputsSection}>
                    <Text style={s.inputsLabel}>Raw Materials Consumed</Text>
                    {batch.inputs.map((inp, idx) => (
                      <View key={idx} style={s.inputRowItem}>
                        <Text style={s.inputProductName}>• {inp.productName}</Text>
                        <Text style={s.inputQtyConsumed}>{inp.quantityConsumed} consumed</Text>
                      </View>
                    ))}
                  </View>

                  {/* Notes */}
                  {batch.notes && (
                    <View style={s.notesBox}>
                      <Text style={s.notesText}>Note: {batch.notes}</Text>
                    </View>
                  )}
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>

      {/* Record Production Modal */}
      <Modal visible={modalOpen} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={s.modalContainer}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Record Production Batch</Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={s.modalBody} keyboardShouldPersistTaps="handled">
              {/* Finished Product Selector */}
              <View style={s.formGroup}>
                <Text style={s.formLabel}>Finished Good Product *</Text>
                <TouchableOpacity
                  style={s.selectInput}
                  onPress={() => {
                    setProductSearch("");
                    setFinishedPickerOpen(true);
                  }}
                >
                  <Text style={selectedFinishedProduct ? s.selectInputText : s.selectPlaceholder}>
                    {selectedFinishedProduct ? selectedFinishedProduct.name : "Select Finished Good..."}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Quantity Produced */}
              <View style={s.formGroup}>
                <Text style={s.formLabel}>Quantity Produced *</Text>
                <TextInput
                  style={s.textInput}
                  keyboardType="numeric"
                  placeholder="e.g. 10"
                  placeholderTextColor="#94A3B8"
                  value={quantityProduced}
                  onChangeText={setQuantityProduced}
                />
              </View>

              {/* Raw Material Inputs */}
              <View style={s.formGroup}>
                <Text style={s.formLabel}>Raw Material Inputs *</Text>
                {inputs.map((inp, idx) => {
                  const selProd = products.find((p) => p.id === inp.productId);
                  return (
                    <View key={idx} style={s.inputRowForm}>
                      <TouchableOpacity
                        style={[s.selectInput, { flex: 2 }]}
                        onPress={() => {
                          setProductSearch("");
                          setInputPickerIndex(idx);
                        }}
                      >
                        <Text style={selProd ? s.selectInputText : s.selectPlaceholder} numberOfLines={1}>
                          {selProd ? selProd.name : "Select Raw Material..."}
                        </Text>
                      </TouchableOpacity>

                      <TextInput
                        style={[s.textInput, { flex: 1 }]}
                        keyboardType="numeric"
                        placeholder="Qty"
                        placeholderTextColor="#94A3B8"
                        value={inp.quantityConsumed}
                        onChangeText={(v) => handleUpdateInputRow(idx, "quantityConsumed", v)}
                      />

                      {inputs.length > 1 && (
                        <TouchableOpacity style={s.removeBtn} onPress={() => handleRemoveInputRow(idx)}>
                          <Trash2 size={16} color="#EF4444" />
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}

                <TouchableOpacity style={s.addInputBtn} onPress={handleAddInputRow}>
                  <Plus size={15} color="#2563EB" />
                  <Text style={s.addInputBtnText}>Add Raw Material</Text>
                </TouchableOpacity>
              </View>

              {/* Notes */}
              <View style={s.formGroup}>
                <Text style={s.formLabel}>Notes (optional)</Text>
                <TextInput
                  style={[s.textInput, { height: 70, textAlignVertical: "top" }]}
                  multiline
                  placeholder="Additional production batch remarks..."
                  placeholderTextColor="#94A3B8"
                  value={notes}
                  onChangeText={setNotes}
                />
              </View>
            </ScrollView>

            {/* Modal Footer */}
            <View style={s.modalFooter}>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setModalOpen(false)}>
                <Text style={s.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.submitBtn} onPress={handleSubmit} disabled={submitting}>
                {submitting ? (
                  <ActivityIndicator size="small" color="white" />
                ) : (
                  <>
                    <CheckCircle2 size={16} color="white" />
                    <Text style={s.submitBtnText}>Record Batch</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Product Selection Sub-Modal for Finished Goods & Raw Materials */}
      <Modal visible={finishedPickerOpen || inputPickerIndex !== null} animationType="fade" transparent>
        <View style={s.modalOverlay}>
          <View style={[s.modalContainer, { maxHeight: "75%" }]}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>
                {finishedPickerOpen ? "Select Finished Good" : "Select Raw Material"}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setFinishedPickerOpen(false);
                  setInputPickerIndex(null);
                }}
              >
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <View style={{ padding: 12 }}>
              <View style={s.searchBox}>
                <Search size={16} color="#64748B" />
                <TextInput
                  style={s.searchInput}
                  placeholder="Search product by name or SKU..."
                  placeholderTextColor="#94A3B8"
                  value={productSearch}
                  onChangeText={setProductSearch}
                />
              </View>
            </View>

            <FlatList
              data={filteredProductsForPicker(finishedPickerOpen ? "finished" : "raw")}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 16 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={s.pickerItem}
                  onPress={() => {
                    if (finishedPickerOpen) {
                      setFinishedProductId(item.id);
                      setFinishedPickerOpen(false);
                    } else if (inputPickerIndex !== null) {
                      handleUpdateInputRow(inputPickerIndex, "productId", item.id);
                      setInputPickerIndex(null);
                    }
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={s.pickerItemName}>{item.name}</Text>
                    <Text style={s.pickerItemSub}>SKU: {item.sku || "N/A"} • Stock: {item.openingStock || 0}</Text>
                  </View>
                  <Text style={s.pickerItemPrice}>₹{item.sellingPrice.toFixed(2)}</Text>
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <Text style={s.pickerEmptyText}>No matching products found.</Text>
              }
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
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
  title: { fontSize: 18, fontWeight: "700", color: "#0F172A" },
  recordBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#2563EB",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  recordBtnText: { color: "white", fontSize: 12, fontWeight: "700" },
  scrollContent: { padding: 14 },
  loadingWrap: { padding: 40, alignItems: "center", justifyContent: "center", gap: 10 },
  loadingText: { color: "#64748B", fontSize: 13, fontWeight: "500" },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF2F2",
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: "#FCA5A5",
    gap: 8,
    marginBottom: 12,
  },
  errorText: { color: "#B91C1C", fontSize: 13, fontWeight: "500", flex: 1 },
  emptyState: {
    padding: 40,
    backgroundColor: "white",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  emptyTitle: { fontSize: 15, fontWeight: "700", color: "#0F172A" },
  emptySub: { fontSize: 12, color: "#64748B", textAlign: "center", lineHeight: 18 },
  batchCard: {
    backgroundColor: "white",
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    padding: 14,
    gap: 10,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 3,
    elevation: 2,
  },
  batchCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    paddingBottom: 8,
  },
  batchIdBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  batchIdText: { fontSize: 12, fontWeight: "700", color: "#2563EB" },
  batchDate: { fontSize: 11, color: "#64748B", fontWeight: "500" },
  finishedSection: { gap: 4 },
  finishedLabel: { fontSize: 11, fontWeight: "700", color: "#94A3B8", textTransform: "uppercase" },
  finishedRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  finishedName: { fontSize: 14, fontWeight: "700", color: "#0F172A", flex: 1 },
  producedBadge: { backgroundColor: "#ECFDF5", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  producedBadgeText: { fontSize: 12, fontWeight: "800", color: "#059669" },
  inputsSection: {
    backgroundColor: "#F8FAFC",
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#F1F5F9",
    gap: 4,
  },
  inputsLabel: { fontSize: 11, fontWeight: "700", color: "#64748B", marginBottom: 2 },
  inputRowItem: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  inputProductName: { fontSize: 12, color: "#334155", fontWeight: "600" },
  inputQtyConsumed: { fontSize: 12, color: "#64748B", fontWeight: "500" },
  notesBox: { borderTopWidth: 1, borderTopColor: "#F1F5F9", paddingTop: 6 },
  notesText: { fontSize: 11, color: "#64748B", fontStyle: "italic" },
  // Modal styles
  modalOverlay: { flex: 1, backgroundColor: "rgba(15, 23, 42, 0.5)", justifyContent: "center", padding: 16 },
  modalContainer: { backgroundColor: "white", borderRadius: 14, overflow: "hidden", maxHeight: "90%" },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  modalTitle: { fontSize: 16, fontWeight: "700", color: "#0F172A" },
  modalBody: { padding: 16, gap: 14 },
  formGroup: { gap: 6 },
  formLabel: { fontSize: 12, fontWeight: "700", color: "#334155" },
  textInput: {
    height: 42,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 13,
    color: "#0F172A",
    backgroundColor: "#F8FAFC",
  },
  selectInput: {
    height: 42,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    borderRadius: 8,
    paddingHorizontal: 12,
    justifyContent: "center",
    backgroundColor: "#F8FAFC",
  },
  selectInputText: { fontSize: 13, color: "#0F172A", fontWeight: "600" },
  selectPlaceholder: { fontSize: 13, color: "#94A3B8" },
  inputRowForm: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  removeBtn: { padding: 8, justifyContent: "center", alignItems: "center" },
  addInputBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderWidth: 1.5,
    borderColor: "#BFDBFE",
    backgroundColor: "#EFF6FF",
    borderRadius: 8,
    marginTop: 4,
  },
  addInputBtnText: { fontSize: 12, fontWeight: "700", color: "#2563EB" },
  modalFooter: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    backgroundColor: "#F8FAFC",
  },
  cancelBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, borderWidth: 1.5, borderColor: "#CBD5E1" },
  cancelBtnText: { fontSize: 13, fontWeight: "600", color: "#475569" },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: "#2563EB",
  },
  submitBtnText: { fontSize: 13, fontWeight: "700", color: "white" },
  // Picker styles
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 40,
    backgroundColor: "#F8FAFC",
  },
  searchInput: { flex: 1, fontSize: 13, color: "#0F172A" },
  pickerItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  pickerItemName: { fontSize: 13, fontWeight: "600", color: "#0F172A" },
  pickerItemSub: { fontSize: 11, color: "#64748B", marginTop: 2 },
  pickerItemPrice: { fontSize: 12, fontWeight: "700", color: "#2563EB" },
  pickerEmptyText: { textAlign: "center", padding: 24, color: "#94A3B8", fontSize: 13 },
});
