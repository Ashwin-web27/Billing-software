import React, { useEffect, useState, useRef } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
} from "react-native";
import { Package, Search, Trash2, Plus, Minus, Grid, Tag, FileText, Menu } from "lucide-react-native";
import {
  searchProducts,
  generateBarcodePdf,
  getBarcodePreviewUrl,
  type Product
} from "../../auth/api";

interface QueuedItem {
  product: Product;
  quantity: number;
}

export function BarcodeScreen({ onOpenMenu }: { onOpenMenu?: () => void }) {
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [searching, setSearching] = useState(false);
  const [queue, setQueue] = useState<QueuedItem[]>([]);
  const [columns, setColumns] = useState(3);
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);
  const [generating, setGenerating] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  useEffect(() => {
    if (query.length < 2) {
      setSearchResults([]);
      setShowDropdown(false);
      return;
    }
    setSearching(true);
    const delayDebounce = setTimeout(() => {
      searchProducts(undefined, query)
        .then((res) => {
          setSearchResults(res);
          setShowDropdown(res.length > 0);
        })
        .catch(() => {})
        .finally(() => setSearching(false));
    }, 400);
    return () => clearTimeout(delayDebounce);
  }, [query]);

  const addToQueue = (product: Product) => {
    const existing = queue.find((item) => item.product.id === product.id);
    if (existing) {
      setQueue(queue.map((item) => item.product.id === product.id ? { ...item, quantity: item.quantity + 12 } : item));
    } else {
      setQueue([...queue, { product, quantity: 12 }]);
    }
    setQuery("");
    setSearchResults([]);
    setShowDropdown(false);
    setPreviewProduct(product);
  };

  const updateQuantity = (id: string, qty: number) => {
    setQueue(queue.map((item) => item.product.id === id ? { ...item, quantity: Math.max(1, qty) } : item));
  };

  const removeFromQueue = (id: string) => {
    const updated = queue.filter((item) => item.product.id !== id);
    setQueue(updated);
    if (previewProduct?.id === id) {
      setPreviewProduct(updated.length > 0 ? updated[0].product : null);
    }
  };

  const handleGenerate = async () => {
    if (queue.length === 0) return;
    setGenerating(true);
    try {
      const payload = {
        items: queue.map((item) => ({ productId: item.product.id, quantity: item.quantity })),
        columns
      };
      await generateBarcodePdf(payload);
      Alert.alert("Success", "Barcode label sheet PDF generated successfully on server.");
    } catch (err) {
      Alert.alert("Error", "Failed to generate label sheet.");
    } finally {
      setGenerating(false);
    }
  };

  const totalLabels = queue.reduce((sum, item) => sum + item.quantity, 0);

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
          <Text style={styles.title}>Barcode Printing</Text>
        </View>
        <TouchableOpacity
          style={[styles.generateButton, queue.length === 0 && styles.buttonDisabled]}
          onPress={handleGenerate}
          disabled={queue.length === 0 || generating}
        >
          {generating ? (
            <ActivityIndicator color="white" size="small" />
          ) : (
            <>
              <FileText color="white" size={16} />
              <Text style={styles.generateButtonText}>Generate PDF</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Package color="#2563EB" size={20} />
            <View>
              <Text style={styles.statLabel}>Products</Text>
              <Text style={styles.statVal}>{queue.length}</Text>
            </View>
          </View>
          <View style={styles.statBox}>
            <Tag color="#10B981" size={20} />
            <View>
              <Text style={styles.statLabel}>Total Labels</Text>
              <Text style={styles.statVal}>{totalLabels}</Text>
            </View>
          </View>
        </View>

        {/* Columns Config */}
        <View style={styles.configCard}>
          <Text style={styles.configTitle}>Sheet Label Columns</Text>
          <View style={styles.columnSelector}>
            {[2, 3, 4, 5].map((cols) => (
              <TouchableOpacity
                key={cols}
                style={[styles.colBtn, columns === cols && styles.colBtnActive]}
                onPress={() => setColumns(cols)}
              >
                <Text style={[styles.colBtnText, columns === cols && styles.colBtnTextActive]}>
                  {cols} Cols
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Product Search */}
        <View style={styles.searchContainer}>
          <Text style={styles.sectionTitle}>Add Product to Queue</Text>
          <View style={styles.searchWrapper}>
            <Search color="#94A3B8" size={18} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search by name or SKU..."
              value={query}
              onChangeText={setQuery}
            />
            {searching && <ActivityIndicator size="small" color="#2563EB" style={{ marginRight: 8 }} />}
          </View>

          {/* Autocomplete list */}
          {showDropdown && searchResults.length > 0 && (
            <View style={styles.dropdown}>
              {searchResults.map((p) => (
                <TouchableOpacity
                  key={p.id}
                  style={styles.dropdownItem}
                  onPress={() => addToQueue(p)}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dropdownName}>{p.name}</Text>
                    <Text style={styles.dropdownSku}>SKU: {p.sku}</Text>
                  </View>
                  <Text style={styles.dropdownPrice}>₹{p.sellingPrice.toLocaleString()}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Queue Table */}
        <View style={styles.queueCard}>
          <Text style={styles.sectionTitle}>Print Queue</Text>
          {queue.length === 0 ? (
            <View style={styles.emptyQueue}>
              <Tag color="#CBD5E1" size={32} />
              <Text style={styles.emptyQueueText}>Queue is empty</Text>
              <Text style={styles.emptyQueueSub}>Search and select products above to queue labels.</Text>
            </View>
          ) : (
            queue.map((item) => (
              <TouchableOpacity
                key={item.product.id}
                style={[
                  styles.queueItem,
                  previewProduct?.id === item.product.id && styles.queueItemActive,
                ]}
                onPress={() => setPreviewProduct(item.product)}
              >
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={styles.queueItemName}>{item.product.name}</Text>
                  <Text style={styles.queueItemSub}>SKU: {item.product.sku} • ₹{item.product.sellingPrice}</Text>
                </View>

                {/* Stepper */}
                <View style={styles.stepperContainer}>
                  <TouchableOpacity
                    style={styles.stepperBtn}
                    onPress={() => updateQuantity(item.product.id, item.quantity - 1)}
                  >
                    <Minus color="#64748B" size={14} />
                  </TouchableOpacity>
                  <TextInput
                    style={styles.stepperInput}
                    keyboardType="numeric"
                    value={String(item.quantity)}
                    onChangeText={(val) => updateQuantity(item.product.id, parseInt(val) || 1)}
                  />
                  <TouchableOpacity
                    style={styles.stepperBtn}
                    onPress={() => updateQuantity(item.product.id, item.quantity + 1)}
                  >
                    <Plus color="#64748B" size={14} />
                  </TouchableOpacity>
                </View>

                {/* Delete */}
                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => removeFromQueue(item.product.id)}
                >
                  <Trash2 color="#EF4444" size={16} />
                </TouchableOpacity>
              </TouchableOpacity>
            ))
          )}
        </View>

        {/* Live Preview Panel */}
        {previewProduct && (
          <View style={styles.previewCard}>
            <Text style={styles.sectionTitle}>Label Preview</Text>
            <View style={styles.previewBox}>
              <Text style={styles.previewName} numberOfLines={1}>{previewProduct.name}</Text>
              <View style={styles.barcodeContainer}>
                <Image
                  source={{ uri: getBarcodePreviewUrl(previewProduct.id) }}
                  style={styles.barcodeImage}
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.previewSub}>
                {previewProduct.sku} • ₹{previewProduct.sellingPrice.toLocaleString()}
              </Text>
            </View>
            <Text style={styles.previewTip}>Click any queued product to preview its label.</Text>
          </View>
        )}
      </ScrollView>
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
  generateButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2563EB",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    gap: 6,
  },
  generateButtonText: {
    color: "white",
    fontSize: 13,
    fontWeight: "600",
  },
  buttonDisabled: {
    backgroundColor: "#94A3B8",
  },
  scrollContent: {
    padding: 12,
    gap: 12,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
  },
  statBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderRadius: 8,
    padding: 12,
    gap: 10,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
  },
  statLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#64748B",
  },
  statVal: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
    marginTop: 2,
  },
  configCard: {
    backgroundColor: "white",
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    padding: 12,
    gap: 8,
  },
  configTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#64748B",
  },
  columnSelector: {
    flexDirection: "row",
    gap: 8,
  },
  colBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
  },
  colBtnActive: {
    backgroundColor: "#EFF6FF",
    borderColor: "#3B82F6",
  },
  colBtnText: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "600",
  },
  colBtnTextActive: {
    color: "#2563EB",
  },
  searchContainer: {
    backgroundColor: "white",
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    padding: 12,
    gap: 8,
    zIndex: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
  },
  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F1F5F9",
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 40,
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
  dropdown: {
    marginTop: 6,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    borderRadius: 8,
    backgroundColor: "white",
    maxHeight: 180,
    overflow: "hidden",
  },
  dropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  dropdownName: {
    fontSize: 13,
    fontWeight: "600",
    color: "#0F172A",
  },
  dropdownSku: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 1,
  },
  dropdownPrice: {
    fontSize: 13,
    fontWeight: "700",
    color: "#2563EB",
  },
  queueCard: {
    backgroundColor: "white",
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    padding: 12,
    gap: 10,
  },
  emptyQueue: {
    alignItems: "center",
    padding: 24,
    gap: 6,
  },
  emptyQueueText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#94A3B8",
  },
  emptyQueueSub: {
    fontSize: 12,
    color: "#CBD5E1",
    textAlign: "center",
  },
  queueItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 8,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: "#F1F5F9",
    backgroundColor: "#F8FAFC",
  },
  queueItemActive: {
    borderColor: "#DBEAFE",
    backgroundColor: "#EFF6FF",
  },
  queueItemName: {
    fontSize: 13,
    fontWeight: "600",
    color: "#0F172A",
  },
  queueItemSub: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 2,
  },
  stepperContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 6,
    backgroundColor: "white",
    overflow: "hidden",
    marginRight: 8,
  },
  stepperBtn: {
    width: 26,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F8FAFC",
  },
  stepperInput: {
    width: 32,
    height: 26,
    textAlign: "center",
    fontSize: 12,
    fontWeight: "600",
    color: "#0F172A",
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: "#E2E8F0",
    padding: 0,
  },
  deleteBtn: {
    padding: 6,
  },
  previewCard: {
    backgroundColor: "white",
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    padding: 12,
    gap: 10,
  },
  previewBox: {
    borderWidth: 2,
    borderColor: "#E2E8F0",
    borderStyle: "dashed",
    borderRadius: 8,
    padding: 16,
    alignItems: "center",
    backgroundColor: "white",
    gap: 8,
  },
  previewName: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F172A",
    textAlign: "center",
  },
  barcodeContainer: {
    width: "100%",
    height: 50,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "white",
  },
  barcodeImage: {
    width: "90%",
    height: 44,
  },
  previewSub: {
    fontSize: 11,
    color: "#64748B",
    fontFamily: "monospace",
  },
  previewTip: {
    fontSize: 11,
    color: "#94A3B8",
    textAlign: "center",
    marginTop: 2,
  },
});
