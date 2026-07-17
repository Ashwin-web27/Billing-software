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
  Image,
  ScrollView,
} from "react-native";
import { Plus, Search, Edit2, Trash2, X, AlertCircle, Barcode, Menu, Eye } from "lucide-react-native";
import { listProducts, createProduct, updateProduct, deleteProduct, getBarcodeUrl, listTaxRates, type Product, type TaxRate } from "../../auth/api";

export function ProductsScreen({ onOpenMenu }: { onOpenMenu?: () => void }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  // View States
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);

  const handleOpenView = (p: Product) => {
    setViewingProduct(p);
    setViewModalOpen(true);
  };

  // Form States
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [taxRates, setTaxRates] = useState<TaxRate[]>([]);
  
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [hsnSacCode, setHsnSacCode] = useState("");
  const [gstRate, setGstRate] = useState("18");
  const [costPrice, setCostPrice] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [barcode, setBarcode] = useState("");
  const [reorderLevel, setReorderLevel] = useState("0");
  const [unitOfMeasure, setUnitOfMeasure] = useState("pcs");
  const [openingStock, setOpeningStock] = useState("0");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  // Barcode Viewer State
  const [barcodeViewProduct, setBarcodeViewProduct] = useState<Product | null>(null);

  const fetchProducts = async (p = page, q = search) => {
    setLoading(true);
    setError(undefined);
    try {
      const res = await listProducts(p, 10, q || undefined);
      if (p === 1) {
        setProducts(res.data);
      } else {
        setProducts((prev) => [...prev, ...res.data]);
      }
      setTotal(res.meta.total);
    } catch (err: any) {
      setError("Failed to load products");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts(1, search);
    setPage(1);
  }, [search]);

  useEffect(() => {
    listTaxRates().then(setTaxRates).catch(() => {});
  }, []);

  const handleOpenAdd = () => {
    setEditingProduct(null);
    setName("");
    setSku("");
    setHsnSacCode("");
    const firstActiveRate = taxRates.find(r => r.isActive)?.rate ?? 18;
    setGstRate(String(firstActiveRate));
    setCostPrice("");
    setSellingPrice("");
    setBarcode("");
    setReorderLevel("0");
    setUnitOfMeasure("pcs");
    setOpeningStock("0");
    setError(undefined);
    setModalOpen(true);
  };

  const handleOpenEdit = (p: Product) => {
    setEditingProduct(p);
    setName(p.name);
    setSku(p.sku);
    setHsnSacCode(p.hsnSacCode);
    setGstRate(String(p.gstRate));
    setCostPrice(p.costPrice ? String(p.costPrice) : "");
    setSellingPrice(String(p.sellingPrice));
    setBarcode(p.barcode || "");
    setReorderLevel(String(p.reorderLevel));
    setUnitOfMeasure(p.unitOfMeasure || "pcs");
    setOpeningStock(String(p.openingStock || 0));
    setError(undefined);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!name || !sku || !hsnSacCode || !sellingPrice) {
      setError("Required fields are missing");
      return;
    }
    setSaving(true);
    setError(undefined);
    try {
      const payload = {
        name,
        sku,
        hsnSacCode,
        gstRate: parseFloat(gstRate) || 0,
        costPrice: costPrice ? parseFloat(costPrice) : null,
        sellingPrice: parseFloat(sellingPrice) || 0,
        barcode: barcode || null,
        reorderLevel: parseInt(reorderLevel) || 0,
        unitOfMeasure,
        openingStock: parseFloat(openingStock) || 0,
      };

      if (editingProduct) {
        await updateProduct(editingProduct.id, payload);
      } else {
        await createProduct(payload);
      }
      setModalOpen(false);
      fetchProducts(1, search);
      setPage(1);
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to save product");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    Alert.alert(
      "Confirm Delete",
      "Are you sure you want to delete this product?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteProduct(id);
              fetchProducts(1, search);
              setPage(1);
            } catch (err: any) {
              Alert.alert("Error", "Failed to delete product");
            }
          },
        },
      ]
    );
  };

  const loadMore = () => {
    if (products.length < total && !loading) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchProducts(nextPage, search);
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
          <Text style={styles.title}>Products & Services</Text>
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
          placeholder="Search by SKU, name, or barcode..."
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
        data={products}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardMain}>
              <View style={styles.skuRow}>
                <Text style={styles.cardSku}>{item.sku}</Text>
                <Text style={styles.gstBadge}>{item.gstRate}% GST</Text>
              </View>
              <Text style={styles.cardName}>{item.name}</Text>
              <Text style={styles.cardSub}>HSN/SAC: {item.hsnSacCode} | Unit: {item.unitOfMeasure}</Text>
              <Text style={styles.cardSub}>Stock: {item.openingStock}</Text>
              {item.costPrice && <Text style={styles.cardSub}>Cost: ₹{item.costPrice.toLocaleString()}</Text>}
              {item.barcode && (
                <TouchableOpacity
                  style={styles.barcodeLink}
                  onPress={() => setBarcodeViewProduct(item)}
                >
                  <Barcode color="#2563EB" size={16} />
                  <Text style={styles.barcodeLinkText}>View Barcode</Text>
                </TouchableOpacity>
              )}
            </View>
            <View style={styles.cardRight}>
              <Text style={styles.cardPrice}>₹{item.sellingPrice.toLocaleString()}</Text>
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
              <Text style={styles.emptyText}>No products found.</Text>
            </View>
          ) : null
        }
      />

      <Modal visible={modalOpen} animationType="slide">
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{editingProduct ? "Edit Product" : "Add Product"}</Text>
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
                  <Text style={styles.label}>Product Name *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Product name or service label"
                    value={name}
                    onChangeText={setName}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>SKU *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Unique SKU code"
                    value={sku}
                    onChangeText={setSku}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>HSN/SAC Code *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="GST HSN/SAC invoice code"
                    value={hsnSacCode}
                    onChangeText={setHsnSacCode}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>GST Rate (%) *</Text>
                  <View style={styles.selectWrapper}>
                    {taxRates.filter(r => r.isActive).map((rateObj) => {
                      const rateFormatted = parseFloat(String(rateObj.rate)).toString();
                      return (
                        <TouchableOpacity
                          key={rateObj.id}
                          style={[styles.selectOption, gstRate === rateFormatted && styles.selectOptionActive]}
                          onPress={() => setGstRate(rateFormatted)}
                        >
                          <Text style={[styles.selectText, gstRate === rateFormatted && styles.selectTextActive]}>
                            {rateObj.name} ({rateFormatted}%)
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Cost Price (₹)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Purchase cost"
                    keyboardType="numeric"
                    value={costPrice}
                    onChangeText={setCostPrice}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Selling Price (₹) *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Selling price"
                    keyboardType="numeric"
                    value={sellingPrice}
                    onChangeText={setSellingPrice}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Barcode (Optional)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Leave blank to auto-generate"
                    value={barcode}
                    onChangeText={setBarcode}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Unit of Measure *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. pcs, kg, box"
                    value={unitOfMeasure}
                    onChangeText={setUnitOfMeasure}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Opening Stock *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Initial stock quantity"
                    keyboardType="numeric"
                    value={openingStock}
                    onChangeText={setOpeningStock}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Reorder Level</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Alert threshold. 0 = disabled"
                    keyboardType="numeric"
                    value={reorderLevel}
                    onChangeText={setReorderLevel}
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
                    <Text style={styles.saveButtonText}>Save Product</Text>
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
            <Text style={styles.modalTitle}>Product Details</Text>
            <TouchableOpacity onPress={() => setViewModalOpen(false)}>
              <X color="#0F172A" size={24} />
            </TouchableOpacity>
          </View>

          {viewingProduct && (
            <ScrollView contentContainerStyle={styles.viewBody}>
              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>Product Name</Text>
                <Text style={styles.viewVal}>{viewingProduct.name}</Text>
              </View>

              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>SKU</Text>
                <Text style={styles.viewVal}>{viewingProduct.sku}</Text>
              </View>

              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>HSN/SAC Code</Text>
                <Text style={styles.viewVal}>{viewingProduct.hsnSacCode}</Text>
              </View>

              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>GST Rate (%)</Text>
                <Text style={styles.viewVal}>{viewingProduct.gstRate}%</Text>
              </View>

              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>Cost Price</Text>
                <Text style={styles.viewVal}>
                  {viewingProduct.costPrice ? `₹${viewingProduct.costPrice.toLocaleString()}` : "None / Unspecified"}
                </Text>
              </View>

              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>Selling Price</Text>
                <Text style={styles.viewVal}>₹{viewingProduct.sellingPrice.toLocaleString()}</Text>
              </View>

              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>Barcode</Text>
                <Text style={styles.viewVal}>{viewingProduct.barcode || "None"}</Text>
              </View>

              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>Unit of Measure</Text>
                <Text style={styles.viewVal}>{viewingProduct.unitOfMeasure}</Text>
              </View>

              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>Opening Stock</Text>
                <Text style={styles.viewVal}>{viewingProduct.openingStock}</Text>
              </View>

              <View style={styles.viewSection}>
                <Text style={styles.viewLabel}>Reorder Level</Text>
                <Text style={styles.viewVal}>{viewingProduct.reorderLevel}</Text>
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

      {barcodeViewProduct && (
        <Modal visible={true} transparent={true} animationType="fade">
          <View style={styles.backdrop}>
            <View style={styles.dialog}>
              <View style={styles.dialogHeader}>
                <Text style={styles.dialogTitle}>Product Barcode: {barcodeViewProduct.sku}</Text>
                <TouchableOpacity onPress={() => setBarcodeViewProduct(null)}>
                  <X color="#0F172A" size={20} />
                </TouchableOpacity>
              </View>
              <View style={styles.dialogBody}>
                <Image
                  source={{ uri: getBarcodeUrl(barcodeViewProduct.id) }}
                  style={styles.barcodeImage}
                  resizeMode="contain"
                />
                <Text style={styles.barcodeText}>{barcodeViewProduct.barcode}</Text>
                <Text style={styles.barcodeName}>{barcodeViewProduct.name}</Text>
              </View>
            </View>
          </View>
        </Modal>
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
  skuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  cardSku: {
    fontSize: 13,
    fontWeight: "700",
    color: "#475569",
  },
  gstBadge: {
    fontSize: 10,
    fontWeight: "600",
    color: "#2563EB",
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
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
  barcodeLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 8,
  },
  barcodeLinkText: {
    fontSize: 12,
    color: "#2563EB",
    fontWeight: "600",
  },
  cardRight: {
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  cardPrice: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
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
  selectWrapper: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
    marginTop: 4,
  },
  selectOption: {
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: "white",
  },
  selectOptionActive: {
    borderColor: "#2563EB",
    backgroundColor: "#EFF6FF",
  },
  selectText: {
    color: "#475569",
    fontWeight: "600",
    fontSize: 13,
  },
  selectTextActive: {
    color: "#2563EB",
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
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.5)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  dialog: {
    backgroundColor: "white",
    borderRadius: 12,
    width: "100%",
    padding: 16,
    borderColor: "#E2E8F0",
    borderWidth: 1,
  },
  dialogHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    paddingBottom: 10,
    marginBottom: 12,
  },
  dialogTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  dialogBody: {
    alignItems: "center",
    paddingVertical: 12,
  },
  barcodeImage: {
    width: 260,
    height: 100,
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1,
    padding: 8,
    borderRadius: 4,
  },
  barcodeText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
    marginTop: 10,
  },
  barcodeName: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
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
