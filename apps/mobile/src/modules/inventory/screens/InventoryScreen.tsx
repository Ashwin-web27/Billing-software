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
import {
  Search,
  Plus,
  X,
  AlertTriangle,
  History,
  Menu,
  ChevronRight,
  TrendingUp,
  Filter,
} from "lucide-react-native";
import {
  listStock,
  listLedger,
  createAdjustment,
  getStockSummary,
  listProducts,
  getProductLedger,
  getApiFailure,
  type StockItem,
  type LedgerItem,
  type StockSummary,
  type Product,
} from "../../auth/api";
import { useAuthStore } from "../../auth/store";

export function InventoryScreen({ onOpenMenu }: { onOpenMenu?: () => void }) {
  const session = useAuthStore((state) => state.session);
  const isAdmin = session?.activeCompany?.role === "admin";

  const [subTab, setSubTab] = useState<"stock" | "ledger">("stock");

  // Stock listing states
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [stockLoading, setStockLoading] = useState(false);
  const [stockSearch, setStockSearch] = useState("");
  const [stockPage, setStockPage] = useState(1);
  const [stockTotal, setStockTotal] = useState(0);
  const [lowStockOnly, setLowStockOnly] = useState(false);

  // Ledger listing states
  const [ledgerItems, setLedgerItems] = useState<LedgerItem[]>([]);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [ledgerPage, setLedgerPage] = useState(1);
  const [ledgerTotal, setLedgerTotal] = useState(0);
  const [ledgerTxType, setLedgerTxType] = useState("");

  // Adjustment Modal
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [txType, setTxType] = useState("manual_adjustment");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [adjustError, setAdjustError] = useState<string>();

  // Product Detail Modal
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [summary, setSummary] = useState<StockSummary | null>(null);
  const [prodHistory, setProdHistory] = useState<LedgerItem[]>([]);
  const [prodHistoryPage, setProdHistoryPage] = useState(1);
  const [prodHistoryTotal, setProdHistoryTotal] = useState(0);
  const [detailLoading, setDetailLoading] = useState(false);

  const fetchStock = async (p = 1, searchVal = stockSearch, lowStock = lowStockOnly) => {
    setStockLoading(true);
    try {
      const res = await listStock(p, 10, searchVal || undefined, lowStock);
      if (p === 1) {
        setStockItems(res.data);
      } else {
        setStockItems((prev) => [...prev, ...res.data]);
      }
      setStockTotal(res.meta.total);
    } catch {
      Alert.alert("Error", "Failed to load inventory stock");
    } finally {
      setStockLoading(false);
    }
  };

  const fetchLedger = async (p = 1, searchVal = ledgerSearch, txFilter = ledgerTxType) => {
    setLedgerLoading(true);
    try {
      const res = await listLedger(
        p,
        15,
        searchVal || undefined,
        undefined,
        txFilter || undefined
      );
      if (p === 1) {
        setLedgerItems(res.data);
      } else {
        setLedgerItems((prev) => [...prev, ...res.data]);
      }
      setLedgerTotal(res.meta.total);
    } catch {
      Alert.alert("Error", "Failed to load transaction history");
    } finally {
      setLedgerLoading(false);
    }
  };

  useEffect(() => {
    if (subTab === "stock") {
      fetchStock(1, stockSearch, lowStockOnly);
      setStockPage(1);
    } else {
      fetchLedger(1, ledgerSearch, ledgerTxType);
      setLedgerPage(1);
    }
  }, [subTab, stockSearch, lowStockOnly, ledgerSearch, ledgerTxType]);

  const loadProductsForSelection = async () => {
    try {
      const res = await listProducts(1, 100);
      setProducts(res.data);
    } catch {
      // silent fail
    }
  };

  const handleOpenAdjust = () => {
    loadProductsForSelection();
    setSelectedProductId("");
    setQuantity("");
    setTxType("manual_adjustment");
    setReason("");
    setAdjustError(undefined);
    setAdjustModalOpen(true);
  };

  const handleSaveAdjustment = async () => {
    if (!selectedProductId || !quantity || !reason) {
      setAdjustError("All fields are required");
      return;
    }
    const qtyVal = parseFloat(quantity);
    if (isNaN(qtyVal) || qtyVal === 0) {
      setAdjustError("Quantity change cannot be zero");
      return;
    }
    setSaving(true);
    setAdjustError(undefined);
    try {
      await createAdjustment({
        productId: selectedProductId,
        quantity: qtyVal,
        transactionType: txType,
        reason,
      });
      setAdjustModalOpen(false);
      Alert.alert("Success", "Stock adjusted successfully");
      if (subTab === "stock") {
        fetchStock(1, stockSearch, lowStockOnly);
        setStockPage(1);
      } else {
        fetchLedger(1, ledgerSearch, ledgerTxType);
        setLedgerPage(1);
      }
    } catch (err: any) {
      setAdjustError(getApiFailure(err));
    } finally {
      setSaving(false);
    }
  };

  const handleOpenDetails = async (productId: string) => {
    setDetailLoading(true);
    try {
      const summaryRes = await getStockSummary(productId);
      setSummary(summaryRes);
      setProdHistoryPage(1);

      const historyRes = await getProductLedger(productId, 1, 5);
      setProdHistory(historyRes.data);
      setProdHistoryTotal(historyRes.meta.total);

      setDetailModalOpen(true);
    } catch {
      Alert.alert("Error", "Failed to load product details");
    } finally {
      setDetailLoading(false);
    }
  };

  const handleLoadMoreProdHistory = async () => {
    if (!summary || prodHistory.length >= prodHistoryTotal) return;
    const nextPage = prodHistoryPage + 1;
    try {
      const historyRes = await getProductLedger(summary.productId, nextPage, 5);
      setProdHistory((prev) => [...prev, ...historyRes.data]);
      setProdHistoryPage(nextPage);
    } catch {
      // fail silent
    }
  };

  const loadMoreStock = () => {
    if (stockItems.length < stockTotal && !stockLoading) {
      const nextPage = stockPage + 1;
      setStockPage(nextPage);
      fetchStock(nextPage, stockSearch, lowStockOnly);
    }
  };

  const loadMoreLedger = () => {
    if (ledgerItems.length < ledgerTotal && !ledgerLoading) {
      const nextPage = ledgerPage + 1;
      setLedgerPage(nextPage);
      fetchLedger(nextPage, ledgerSearch, ledgerTxType);
    }
  };

  const formatTxType = (type: string) => {
    return type
      .split("_")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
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
          <Text style={styles.title}>Inventory Ledger</Text>
        </View>
        {isAdmin && (
          <TouchableOpacity style={styles.addButton} onPress={handleOpenAdjust}>
            <Plus color="white" size={18} />
            <Text style={styles.addButtonText}>Adjust</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Sub Tabs */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tabItem, subTab === "stock" && styles.tabItemActive]}
          onPress={() => setSubTab("stock")}
        >
          <Text style={[styles.tabText, subTab === "stock" && styles.tabTextActive]}>Current Stock</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabItem, subTab === "ledger" && styles.tabItemActive]}
          onPress={() => setSubTab("ledger")}
        >
          <Text style={[styles.tabText, subTab === "ledger" && styles.tabTextActive]}>Ledger History</Text>
        </TouchableOpacity>
      </View>

      {/* Main Lists */}
      {subTab === "stock" ? (
        <View style={{ flex: 1 }}>
          <View style={styles.searchRow}>
            <View style={styles.searchWrapper}>
              <Search color="#94A3B8" size={18} style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search stock..."
                value={stockSearch}
                onChangeText={setStockSearch}
              />
            </View>
            <TouchableOpacity
              style={[styles.filterBtn, lowStockOnly && styles.filterBtnActive]}
              onPress={() => setLowStockOnly(!lowStockOnly)}
            >
              <Filter color={lowStockOnly ? "#2563EB" : "#64748B"} size={16} />
              <Text style={[styles.filterBtnText, lowStockOnly && styles.filterBtnTextActive]}>
                Low Stock
              </Text>
            </TouchableOpacity>
          </View>

          <FlatList
            data={stockItems}
            keyExtractor={(item) => item.productId}
            renderItem={({ item }) => {
              const isLow = item.currentStock <= item.reorderLevel;
              return (
                <View style={styles.card}>
                  <View style={styles.cardMain}>
                    <Text style={styles.cardSku}>{item.sku}</Text>
                    <Text style={styles.cardName}>{item.name}</Text>
                    <Text style={styles.cardSub}>UoM: {item.unitOfMeasure} | Price: ₹{item.sellingPrice.toLocaleString()}</Text>
                    {isLow && (
                      <View style={styles.alertBadge}>
                        <AlertTriangle color="#EF4444" size={12} />
                        <Text style={styles.alertBadgeText}>Low Stock Alert (Level: {item.reorderLevel})</Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.cardRight}>
                    <Text style={[styles.stockVal, isLow && styles.stockValLow]}>
                      {item.currentStock}
                    </Text>
                    <TouchableOpacity style={styles.historyBtn} onPress={() => handleOpenDetails(item.productId)}>
                      <History color="#2563EB" size={12} />
                      <Text style={styles.historyBtnText}>History</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            }}
            onEndReached={loadMoreStock}
            onEndReachedThreshold={0.2}
            refreshing={stockLoading && stockPage === 1}
            onRefresh={() => fetchStock(1, stockSearch, lowStockOnly)}
            ListFooterComponent={stockLoading && stockPage > 1 ? <ActivityIndicator style={{ padding: 16 }} color="#2563EB" /> : null}
            ListEmptyComponent={
              !stockLoading ? (
                <View style={styles.emptyContainer}>
                  <Text style={styles.emptyText}>No stock items found.</Text>
                </View>
              ) : null
            }
          />
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <View style={styles.searchRow}>
            <View style={styles.searchWrapper}>
              <Search color="#94A3B8" size={18} style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search history..."
                value={ledgerSearch}
                onChangeText={setLedgerSearch}
              />
            </View>
          </View>

          <FlatList
            data={ledgerItems}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <View style={styles.historyCard}>
                <View style={styles.historyHeader}>
                  <Text style={styles.historyTime}>{new Date(item.createdAt).toLocaleDateString()} {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
                  <Text style={[
                    styles.qtyVal,
                    item.quantityChange > 0 ? styles.qtyAdd : styles.qtySub
                  ]}>
                    {item.quantityChange > 0 ? `+${item.quantityChange}` : item.quantityChange}
                  </Text>
                </View>
                <Text style={styles.historyProductName}>{item.productName} ({item.productSku})</Text>
                <View style={styles.historyFooter}>
                  <Text style={styles.historyType}>{formatTxType(item.transactionType)}</Text>
                  {item.reason && <Text style={styles.historyReason} numberOfLines={1}>Reason: {item.reason}</Text>}
                </View>
              </View>
            )}
            onEndReached={loadMoreLedger}
            onEndReachedThreshold={0.2}
            refreshing={ledgerLoading && ledgerPage === 1}
            onRefresh={() => fetchLedger(1, ledgerSearch, ledgerTxType)}
            ListFooterComponent={ledgerLoading && ledgerPage > 1 ? <ActivityIndicator style={{ padding: 16 }} color="#2563EB" /> : null}
            ListEmptyComponent={
              !ledgerLoading ? (
                <View style={styles.emptyContainer}>
                  <Text style={styles.emptyText}>No transactions recorded.</Text>
                </View>
              ) : null
            }
          />
        </View>
      )}

      {/* Adjust Stock Modal */}
      <Modal visible={adjustModalOpen} animationType="slide">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Stock Adjustment</Text>
            <TouchableOpacity onPress={() => setAdjustModalOpen(false)}>
              <X color="#0F172A" size={24} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalBody}>
            {adjustError && (
              <View style={styles.modalError}>
                <AlertTriangle color="#EF4444" size={16} />
                <Text style={styles.modalErrorText}>{adjustError}</Text>
              </View>
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Select Product *</Text>
              <View style={styles.selectScroll}>
                {products.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    style={[styles.selectOption, selectedProductId === p.id && styles.selectOptionActive]}
                    onPress={() => setSelectedProductId(p.id)}
                  >
                    <Text style={[styles.selectOptionText, selectedProductId === p.id && styles.selectOptionTextActive]}>
                      {p.name} ({p.sku})
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Adjustment Type *</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {[
                  { key: "manual_adjustment", val: "Manual" },
                  { key: "stock_correction", val: "Correction" },
                  { key: "damage", val: "Damage" },
                  { key: "expired", val: "Expired" },
                  { key: "lost", val: "Lost" },
                  { key: "purchase", val: "Purchase" },
                  { key: "sale", val: "Sale" },
                  { key: "sale_return", val: "Sales Return" },
                  { key: "purchase_return", val: "Purchase Return" },
                ].map((typeItem) => (
                  <TouchableOpacity
                    key={typeItem.key}
                    style={[styles.typeOption, txType === typeItem.key && styles.typeOptionActive]}
                    onPress={() => setTxType(typeItem.key)}
                  >
                    <Text style={[styles.typeOptionText, txType === typeItem.key && styles.typeOptionTextActive]}>
                      {typeItem.val}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Quantity Change *</Text>
              <Text style={styles.helperText}>Use positive numbers to add stock, negative (e.g. -5) to deduct.</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 10 or -5"
                keyboardType="numeric"
                value={quantity}
                onChangeText={setQuantity}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Reason / Audit Notes *</Text>
              <TextInput
                style={styles.input}
                placeholder="Detailed reason for audit..."
                value={reason}
                onChangeText={setReason}
              />
            </View>

            <TouchableOpacity
              style={styles.saveButton}
              onPress={handleSaveAdjustment}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={styles.saveButtonText}>Apply Adjustment</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Product stock details and ledger history modal */}
      <Modal visible={detailModalOpen} animationType="slide">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Product Summary</Text>
            <TouchableOpacity onPress={() => setDetailModalOpen(false)}>
              <X color="#0F172A" size={24} />
            </TouchableOpacity>
          </View>

          {summary && (
            <FlatList
              data={prodHistory}
              keyExtractor={(item) => item.id}
              ListHeaderComponent={() => (
                <View style={styles.detailHeader}>
                  <Text style={styles.detailSku}>{summary.sku}</Text>
                  <Text style={styles.detailName}>{summary.name}</Text>

                  <View style={styles.gridContainer}>
                    <View style={styles.gridCol}>
                      <Text style={styles.gridLabel}>Current Stock</Text>
                      <Text style={styles.gridValue}>{summary.currentStock} {summary.unitOfMeasure}</Text>
                    </View>
                    <View style={styles.gridCol}>
                      <Text style={styles.gridLabel}>Opening Stock</Text>
                      <Text style={styles.gridValue}>{summary.openingStock}</Text>
                    </View>
                    <View style={styles.gridCol}>
                      <Text style={styles.gridLabel}>Total Added</Text>
                      <Text style={[styles.gridValue, { color: "#10B981" }]}>+{summary.totalIn}</Text>
                    </View>
                    <View style={styles.gridCol}>
                      <Text style={styles.gridLabel}>Total Deduct</Text>
                      <Text style={[styles.gridValue, { color: "#EF4444" }]}>{summary.totalOut}</Text>
                    </View>
                  </View>

                  <Text style={styles.historyTitle}>Product Movements</Text>
                </View>
              )}
              renderItem={({ item }) => (
                <View style={styles.miniLogItem}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={styles.miniLogDate}>{new Date(item.createdAt).toLocaleDateString()}</Text>
                    <Text style={[
                      styles.miniLogQty,
                      item.quantityChange > 0 ? { color: "#10B981" } : { color: "#EF4444" }
                    ]}>
                      {item.quantityChange > 0 ? `+${item.quantityChange}` : item.quantityChange}
                    </Text>
                  </View>
                  <Text style={styles.miniLogType}>{formatTxType(item.transactionType)}</Text>
                  {item.reason && <Text style={styles.miniLogReason}>Notes: {item.reason}</Text>}
                </View>
              )}
              onEndReached={handleLoadMoreProdHistory}
              onEndReachedThreshold={0.2}
              ListFooterComponent={
                prodHistory.length < prodHistoryTotal ? (
                  <TouchableOpacity style={styles.loadMoreBtn} onPress={handleLoadMoreProdHistory}>
                    <Text style={styles.loadMoreText}>Load More</Text>
                  </TouchableOpacity>
                ) : null
              }
            />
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
  tabContainer: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    backgroundColor: "white",
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabItemActive: {
    borderBottomColor: "#2563EB",
  },
  tabText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#64748B",
  },
  tabTextActive: {
    color: "#2563EB",
  },
  searchRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 8,
    flex: 1,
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
  filterBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 40,
    gap: 4,
  },
  filterBtnActive: {
    borderColor: "#2563EB",
    backgroundColor: "#EFF6FF",
  },
  filterBtnText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },
  filterBtnTextActive: {
    color: "#2563EB",
  },
  card: {
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 14,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  cardMain: {
    flex: 1,
    paddingRight: 8,
  },
  cardSku: {
    fontSize: 12,
    fontWeight: "700",
    color: "#64748B",
    marginBottom: 2,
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
  },
  alertBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF2F2",
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginTop: 6,
    alignSelf: "flex-start",
    gap: 4,
  },
  alertBadgeText: {
    color: "#EF4444",
    fontSize: 10,
    fontWeight: "600",
  },
  cardRight: {
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  stockVal: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
  },
  stockValLow: {
    color: "#EF4444",
  },
  historyBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EFF6FF",
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 4,
  },
  historyBtnText: {
    color: "#2563EB",
    fontSize: 10,
    fontWeight: "600",
  },
  historyCard: {
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 12,
  },
  historyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  historyTime: {
    fontSize: 11,
    color: "#64748B",
  },
  qtyVal: {
    fontSize: 14,
    fontWeight: "700",
  },
  qtyAdd: {
    color: "#10B981",
  },
  qtySub: {
    color: "#EF4444",
  },
  historyProductName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#0F172A",
    marginBottom: 6,
  },
  historyFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  historyType: {
    fontSize: 11,
    fontWeight: "600",
    color: "#2563EB",
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  historyReason: {
    fontSize: 11,
    color: "#64748B",
    flex: 1,
    marginLeft: 12,
    textAlign: "right",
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
  modalError: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF2F2",
    borderColor: "#FCA5A5",
    borderWidth: 1,
    padding: 10,
    borderRadius: 6,
    marginBottom: 16,
    gap: 8,
  },
  modalErrorText: {
    color: "#B91C1C",
    fontSize: 13,
    fontWeight: "500",
    flex: 1,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 6,
  },
  helperText: {
    fontSize: 11,
    color: "#64748B",
    marginBottom: 4,
  },
  input: {
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 6,
    height: 40,
    paddingHorizontal: 10,
    fontSize: 14,
    color: "#0F172A",
    backgroundColor: "white",
  },
  selectScroll: {
    maxHeight: 120,
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 6,
    padding: 4,
  },
  selectOption: {
    padding: 8,
    borderRadius: 4,
  },
  selectOptionActive: {
    backgroundColor: "#EFF6FF",
  },
  selectOptionText: {
    fontSize: 13,
    color: "#475569",
    fontWeight: "500",
  },
  selectOptionTextActive: {
    color: "#2563EB",
    fontWeight: "700",
  },
  typeOption: {
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  typeOptionActive: {
    borderColor: "#2563EB",
    backgroundColor: "#EFF6FF",
  },
  typeOptionText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },
  typeOptionTextActive: {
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
  detailHeader: {
    padding: 16,
    backgroundColor: "#F8FAFC",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  detailSku: {
    fontSize: 12,
    fontWeight: "700",
    color: "#64748B",
  },
  detailName: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
    marginTop: 2,
    marginBottom: 12,
  },
  gridContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  gridCol: {
    flex: 1,
    minWidth: "45%",
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1,
    borderRadius: 6,
    padding: 8,
  },
  gridLabel: {
    fontSize: 9,
    fontWeight: "800",
    color: "#94A3B8",
    textTransform: "uppercase",
  },
  gridValue: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F172A",
    marginTop: 2,
  },
  historyTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#334155",
    marginTop: 16,
  },
  miniLogItem: {
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    padding: 14,
  },
  miniLogDate: {
    fontSize: 12,
    color: "#64748B",
  },
  miniLogQty: {
    fontSize: 13,
    fontWeight: "700",
  },
  miniLogType: {
    fontSize: 11,
    color: "#2563EB",
    marginTop: 2,
    fontWeight: "600",
  },
  miniLogReason: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 2,
  },
  loadMoreBtn: {
    alignItems: "center",
    padding: 12,
  },
  loadMoreText: {
    color: "#2563EB",
    fontSize: 13,
    fontWeight: "600",
  },
});
