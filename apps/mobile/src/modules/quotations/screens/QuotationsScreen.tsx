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
  SafeAreaView,
} from "react-native";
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
  Calendar,
  FileText,
  User,
  Clock,
  CheckCircle2,
  Copy,
  Check,
  RefreshCw,
} from "lucide-react-native";
import {
  listQuotations,
  getQuotation,
  createQuotation,
  updateQuotation,
  deleteQuotation,
  acceptQuotation,
  rejectQuotation,
  duplicateQuotation,
  convertQuotationToInvoice,
  listCustomers,
  listProducts,
  getCompanyProfile,
  getApiFailure,
  type Quotation,
  type Customer,
  type Product,
  type Invoice,
} from "../../auth/api";
import { ShareModal } from "../../auth/components/ShareModal";

interface LineItemInput {
  productId: string;
  productName: string;
  productSku: string;
  productUom: string;
  hsnSacCode: string;
  gstRate: number;
  quantity: number;
  unitPrice: number;
  discount: number;
}

export function QuotationsScreen({
  onOpenMenu,
  onNavigateToInvoice,
}: {
  onOpenMenu?: () => void;
  onNavigateToInvoice?: (invoiceId: string) => void;
}) {
  const [view, setView] = useState<"list" | "create" | "edit" | "detail">("list");
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  // Detail View State
  const [selectedQuotation, setSelectedQuotation] = useState<Quotation | null>(null);

  // Share Modal States
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareChannel, setShareChannel] = useState<"email" | "whatsapp">("email");
  const [shareRecipient, setShareRecipient] = useState("");

  const handleOpenShare = (channel: "email" | "whatsapp") => {
    if (!selectedQuotation) return;
    setShareChannel(channel);
    
    const matchedCustomer = customers.find((c) => c.id === selectedQuotation.customerId);
    const contactInfo = matchedCustomer?.contact || "";
    const isEmail = contactInfo.includes("@");
    
    if (channel === "email") {
      setShareRecipient(isEmail ? contactInfo : "");
    } else {
      setShareRecipient(!isEmail ? contactInfo : "");
    }
    setShareModalOpen(true);
  };
  const [invoicePreview, setInvoicePreview] = useState<Invoice | null>(null);

  // Form States
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [companyState, setCompanyState] = useState("Maharashtra");
  const [quotationDate, setQuotationDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [placeOfSupply, setPlaceOfSupply] = useState("");
  const [notes, setNotes] = useState("");
  const [lineItems, setLineItems] = useState<LineItemInput[]>([]);

  // Product Lookup States
  const [productSearch, setProductSearch] = useState("");
  const [foundProducts, setFoundProducts] = useState<Product[]>([]);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [productModalOpen, setProductModalOpen] = useState(false);

  const [error, setError] = useState<string>();
  const [actionLoading, setActionLoading] = useState(false);

  // Fetch List
  const fetchQuotes = async (p = 1, q = search, s = statusFilter, append = false) => {
    setLoading(true);
    try {
      const res = await listQuotations(p, 10, s || undefined, q || undefined);
      if (append) {
        setQuotations((prev) => [...prev, ...res.data]);
      } else {
        setQuotations(res.data);
      }
      setTotal(res.meta.total);
    } catch {
      Alert.alert("Error", "Failed to load quotations.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (view === "list") {
      fetchQuotes(1, search, statusFilter, false);
      setPage(1);
    }
  }, [view, search, statusFilter]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchQuotes(1, search, statusFilter, false);
    setPage(1);
  };

  const handleLoadMore = () => {
    if (quotations.length < total && !loading) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchQuotes(nextPage, search, statusFilter, true);
    }
  };

  // Setup Form
  const openCreateForm = async () => {
    setSelectedCustomerId("");
    setSelectedCustomer(null);
    setQuotationDate(new Date().toISOString().split("T")[0]);
    setExpiryDate("");
    setPlaceOfSupply("");
    setNotes("");
    setLineItems([]);
    setError(undefined);
    setView("create");

    try {
      const cRes = await listCustomers(1, 100);
      setCustomers(cRes.data);
      const company = await getCompanyProfile();
      setCompanyState(company.state);
      setPlaceOfSupply(company.state);
    } catch {}
  };

  const openEditForm = async (q: Quotation) => {
    setSelectedCustomerId(q.customerId);
    setQuotationDate(q.quotationDate.split("T")[0]);
    setExpiryDate(q.expiryDate ? q.expiryDate.split("T")[0] : "");
    setPlaceOfSupply(q.placeOfSupply);
    setNotes(q.notes || "");
    setError(undefined);

    const items = q.items.map((i) => ({
      productId: i.productId,
      productName: i.productName,
      productSku: i.productSku,
      productUom: i.productUom,
      hsnSacCode: i.hsnSacCode,
      gstRate: i.gstRate,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      discount: i.discount,
    }));
    setLineItems(items);
    setView("edit");

    try {
      const cRes = await listCustomers(1, 100);
      setCustomers(cRes.data);
      const company = await getCompanyProfile();
      setCompanyState(company.state);
    } catch {}
  };

  // Customer selection helper
  useEffect(() => {
    const cust = customers.find((x) => x.id === selectedCustomerId);
    setSelectedCustomer(cust ?? null);
    if (cust && view === "create") {
      setPlaceOfSupply(cust.state);
    }
  }, [selectedCustomerId, customers]);

  // Product Search Lookup
  const handleProductSearch = async () => {
    if (!productSearch.trim()) return;
    setLookupLoading(true);
    try {
      const res = await listProducts(1, 20, productSearch);
      setFoundProducts(res.data);
    } catch {
      Alert.alert("Error", "Product search failed.");
    } finally {
      setLookupLoading(false);
    }
  };

  const addProductToLineItems = (product: Product) => {
    if (lineItems.some((item) => item.productId === product.id)) {
      Alert.alert("Notice", `Product '${product.name}' is already added.`);
      return;
    }

    const newItem: LineItemInput = {
      productId: product.id,
      productName: product.name,
      productSku: product.sku,
      productUom: product.unitOfMeasure,
      hsnSacCode: product.hsnSacCode,
      gstRate: product.gstRate,
      quantity: 1,
      unitPrice: product.sellingPrice ?? 0,
      discount: 0,
    };

    setLineItems((prev) => [...prev, newItem]);
    setProductModalOpen(false);
    setProductSearch("");
    setFoundProducts([]);
  };

  const removeLineItem = (index: number) => {
    setLineItems((prev) => prev.filter((_, i) => i !== index));
  };

  const updateItemQty = (index: number, val: string) => {
    const qty = parseFloat(val) || 0;
    setLineItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, quantity: qty } : item))
    );
  };

  const updateItemPrice = (index: number, val: string) => {
    const price = parseFloat(val) || 0;
    setLineItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, unitPrice: price } : item))
    );
  };

  const updateItemDiscount = (index: number, val: string) => {
    const disc = parseFloat(val) || 0;
    setLineItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, discount: disc } : item))
    );
  };

  // Calculations
  const isIntraState = placeOfSupply.trim().toLowerCase() === companyState.trim().toLowerCase();

  let subtotal = 0;
  let cgstTotal = 0;
  let sgstTotal = 0;
  let igstTotal = 0;

  lineItems.forEach((item) => {
    const itemSub = (item.quantity * item.unitPrice) - item.discount;
    subtotal += itemSub;
    
    const lineGst = itemSub * (item.gstRate / 100);
    if (isIntraState) {
      cgstTotal += lineGst / 2;
      sgstTotal += lineGst / 2;
    } else {
      igstTotal += lineGst;
    }
  });

  const gstTotal = cgstTotal + sgstTotal + igstTotal;
  const grandTotal = subtotal + gstTotal;

  // Submit Handler
  const handleSaveQuotation = async () => {
    setError(undefined);

    if (!selectedCustomerId) {
      setError("Please select a customer.");
      return;
    }
    if (!placeOfSupply) {
      setError("Please specify a place of supply.");
      return;
    }
    if (lineItems.length === 0) {
      setError("Please add at least one product.");
      return;
    }

    for (const item of lineItems) {
      if (item.quantity <= 0 || item.unitPrice <= 0) {
        setError(`Quantity & price for '${item.productName}' must be greater than zero.`);
        return;
      }
    }

    const parseDateSafely = (val: string): string | null => {
      if (!val) return null;
      const d = new Date(val);
      return isNaN(d.getTime()) ? null : d.toISOString();
    };

    const isoQuotationDate = parseDateSafely(quotationDate);
    if (!isoQuotationDate) {
      setError("Please specify a valid quotation date.");
      return;
    }

    const isoExpiryDate = expiryDate ? parseDateSafely(expiryDate) : null;
    if (expiryDate && !isoExpiryDate) {
      setError("Please specify a valid expiry date.");
      return;
    }

    setActionLoading(true);
    try {
      const payload = {
        customerId: selectedCustomerId,
        quotationDate: isoQuotationDate,
        expiryDate: isoExpiryDate,
        placeOfSupply,
        notes: notes || null,
        items: lineItems.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          discount: item.discount,
        })),
      };

      if (view === "edit" && selectedQuotation) {
        await updateQuotation(selectedQuotation.id, payload);
        Alert.alert("Success", "Quotation updated successfully.");
      } else {
        await createQuotation(payload);
        Alert.alert("Success", "Quotation saved as Draft.");
      }
      setView("list");
    } catch (err: any) {
      setError(getApiFailure(err));
    } finally {
      setActionLoading(false);
    }
  };

  // Detail View Actions
  // handleSend replaced by handleOpenShare

  const handleAccept = async () => {
    if (!selectedQuotation) return;
    setActionLoading(true);
    try {
      const res = await acceptQuotation(selectedQuotation.id);
      setSelectedQuotation(res);
      Alert.alert("Success", "Quotation accepted!");
    } catch (err: any) {
      Alert.alert("Error", getApiFailure(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!selectedQuotation) return;
    setActionLoading(true);
    try {
      const res = await rejectQuotation(selectedQuotation.id);
      setSelectedQuotation(res);
      Alert.alert("Success", "Quotation rejected.");
    } catch (err: any) {
      Alert.alert("Error", getApiFailure(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleDuplicate = async () => {
    if (!selectedQuotation) return;
    setActionLoading(true);
    try {
      const res = await duplicateQuotation(selectedQuotation.id);
      Alert.alert("Success", `Duplicated quotation as Draft: ${res.quotationNumber}`);
      setView("list");
    } catch {
      Alert.alert("Error", "Duplication failed.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleConvert = async () => {
    if (!selectedQuotation) return;
    setActionLoading(true);
    try {
      const res = await convertQuotationToInvoice(selectedQuotation.id);
      setInvoicePreview(res);
      // Reload details
      const details = await getQuotation(selectedQuotation.id);
      setSelectedQuotation(details);
      Alert.alert("Success", "Quotation converted. Pre-filled Invoice DTO details generated below.");
    } catch (err: any) {
      Alert.alert("Error", getApiFailure(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteQuote = async (id: string) => {
    Alert.alert(
      "Confirm Delete",
      "Are you sure you want to delete this quotation?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteQuotation(id);
              fetchQuotes(1, search, statusFilter, false);
            } catch {
              Alert.alert("Error", "Failed to delete.");
            }
          },
        },
      ]
    );
  };

  // Status Style Helper
  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case "draft":
        return { bg: "#F1F5F9", text: "#475569" };
      case "sent":
        return { bg: "#EFF6FF", text: "#2563EB" };
      case "accepted":
        return { bg: "#ECFDF5", text: "#059669" };
      case "rejected":
        return { bg: "#FEF2F2", text: "#DC2626" };
      case "expired":
        return { bg: "#FFFBEB", text: "#D97706" };
      case "converted":
        return { bg: "#F5F3FF", text: "#7C3AED" };
      default:
        return { bg: "#F1F5F9", text: "#475569" };
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* ── HEADER ────────────────────────────────────────────────────── */}
      <View style={styles.header}>
        {view === "list" ? (
          <TouchableOpacity onPress={onOpenMenu} style={styles.menuBtn}>
            <Menu color="#1E293B" size={24} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity onPress={() => { setView("list"); setInvoicePreview(null); }} style={styles.menuBtn}>
            <Text style={styles.backLink}>Back</Text>
          </TouchableOpacity>
        )}
        <Text style={styles.headerTitle}>
          {view === "list" && "Quotations"}
          {view === "create" && "New Quote"}
          {view === "edit" && "Edit Quote"}
          {view === "detail" && "Quote Details"}
        </Text>
        {view === "list" && (
          <TouchableOpacity onPress={openCreateForm} style={styles.createBtn}>
            <Plus color="white" size={20} />
          </TouchableOpacity>
        )}
      </View>

      {/* ── LIST VIEW ─────────────────────────────────────────────────── */}
      {view === "list" && (
        <View style={{ flex: 1 }}>
          {/* Search Box */}
          <View style={styles.searchBar}>
            <Search color="#94A3B8" size={18} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search number or customer..."
              value={search}
              onChangeText={(txt) => setSearch(txt)}
            />
          </View>

          {/* Quick Filters */}
          <View style={styles.filtersRow}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {["", "draft", "sent", "accepted", "rejected", "expired", "converted"].map((st) => (
                <TouchableOpacity
                  key={st}
                  onPress={() => setStatusFilter(st)}
                  style={[
                    styles.filterChip,
                    statusFilter === st && styles.filterChipActive,
                  ]}
                >
                  <Text style={[styles.filterChipText, statusFilter === st && styles.filterChipTextActive]}>
                    {st === "" ? "All" : st.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Quotations List */}
          {loading && quotations.length === 0 ? (
            <ActivityIndicator style={{ marginTop: 40 }} size="large" color="#2563EB" />
          ) : (
            <FlatList
              data={quotations}
              keyExtractor={(item) => item.id}
              refreshing={refreshing}
              onRefresh={handleRefresh}
              onEndReached={handleLoadMore}
              onEndReachedThreshold={0.2}
              renderItem={({ item }) => {
                const colors = getStatusColor(item.status);
                return (
                  <TouchableOpacity
                    onPress={async () => {
                      try {
                        const d = await getQuotation(item.id);
                        setSelectedQuotation(d);
                        setView("detail");
                      } catch {
                        Alert.alert("Error", "Could not load quote details.");
                      }
                    }}
                    style={styles.card}
                  >
                    <View style={styles.cardHeader}>
                      <Text style={styles.cardTitle}>{item.quotationNumber}</Text>
                      <View style={[styles.statusChip, { backgroundColor: colors.bg }]}>
                        <Text style={[styles.statusText, { color: colors.text }]}>
                          {item.status.toUpperCase()}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.cardCust}>{item.customerName}</Text>
                    <Text style={styles.cardDate}>
                      Date: {item.quotationDate.split("T")[0]} | Expiry: {item.expiryDate ? item.expiryDate.split("T")[0] : "N/A"}
                    </Text>
                    <View style={styles.cardFooter}>
                      <Text style={styles.cardTotal}>₹{item.totalAmount.toFixed(2)}</Text>
                      <View style={{ flexDirection: "row", gap: 12 }}>
                        {item.status === "draft" && (
                          <TouchableOpacity onPress={() => openEditForm(item)}>
                            <Edit2 size={16} color="#64748B" />
                          </TouchableOpacity>
                        )}
                        {item.status === "draft" && (
                          <TouchableOpacity onPress={() => handleDeleteQuote(item.id)}>
                            <Trash2 size={16} color="#EF4444" />
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Text style={styles.emptyText}>No quotations found.</Text>
                </View>
              }
            />
          )}
        </View>
      )}

      {/* ── CREATE / EDIT VIEW ────────────────────────────────────────── */}
      {(view === "create" || view === "edit") && (
        <ScrollView style={styles.formContainer} keyboardShouldPersistTaps="handled">
          {error && (
            <View style={styles.errorAlert}>
              <AlertCircle color="#DC2626" size={16} />
              <Text style={styles.errorAlertText}>{error}</Text>
            </View>
          )}

          {/* Select Customer */}
          <Text style={styles.label}>Customer *</Text>
          <View style={styles.selectWrapper}>
            <TextInput
              style={[styles.input, { backgroundColor: "#F1F5F9" }]}
              editable={false}
              placeholder="Select customer from below..."
              value={selectedCustomer ? selectedCustomer.name : ""}
            />
          </View>
          {/* Quick list of first few loaded customers for easier selection */}
          <ScrollView horizontal style={{ marginBottom: 12 }} showsHorizontalScrollIndicator={false}>
            {customers.map((c) => (
              <TouchableOpacity
                key={c.id}
                onPress={() => setSelectedCustomerId(c.id)}
                style={[
                  styles.quickCustBtn,
                  selectedCustomerId === c.id && styles.quickCustBtnActive,
                ]}
              >
                <Text style={styles.quickCustText}>{c.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Place of Supply */}
          <Text style={styles.label}>Place of Supply *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Maharashtra"
            value={placeOfSupply}
            onChangeText={setPlaceOfSupply}
          />

          {/* Quotation Date */}
          <Text style={styles.label}>Quotation Date (YYYY-MM-DD) *</Text>
          <TextInput
            style={styles.input}
            placeholder="YYYY-MM-DD"
            value={quotationDate}
            onChangeText={setQuotationDate}
          />

          {/* Expiry Date */}
          <Text style={styles.label}>Expiry Date (YYYY-MM-DD, Optional)</Text>
          <TextInput
            style={styles.input}
            placeholder="YYYY-MM-DD"
            value={expiryDate}
            onChangeText={setExpiryDate}
          />

          {/* Products Panel */}
          <View style={styles.formProductHeader}>
            <Text style={styles.sectionTitle}>Line Items ({lineItems.length})</Text>
            <TouchableOpacity onPress={() => setProductModalOpen(true)} style={styles.addProductBtn}>
              <Plus color="#2563EB" size={16} />
              <Text style={styles.addProductBtnText}>Add Product</Text>
            </TouchableOpacity>
          </View>

          {/* Items list */}
          {lineItems.map((item, idx) => {
            const itemSub = (item.quantity * item.unitPrice) - item.discount;
            const itemGst = itemSub * (item.gstRate / 100);
            const itemTotal = itemSub + itemGst;

            return (
              <View key={idx} style={styles.itemRow}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemName}>{item.productName}</Text>
                    <Text style={styles.itemMeta}>SKU: {item.productSku} | GST: {item.gstRate}%</Text>
                  </View>
                  <TouchableOpacity onPress={() => removeLineItem(idx)}>
                    <Trash2 size={16} color="#EF4444" />
                  </TouchableOpacity>
                </View>

                <View style={styles.itemInputsRow}>
                  <View style={styles.inputCol}>
                    <Text style={styles.inputLabel}>Qty</Text>
                    <TextInput
                      style={styles.smallInput}
                      keyboardType="numeric"
                      value={String(item.quantity)}
                      onChangeText={(val) => updateItemQty(idx, val)}
                    />
                  </View>
                  <View style={styles.inputCol}>
                    <Text style={styles.inputLabel}>Price (₹)</Text>
                    <TextInput
                      style={styles.smallInput}
                      keyboardType="numeric"
                      value={String(item.unitPrice)}
                      onChangeText={(val) => updateItemPrice(idx, val)}
                    />
                  </View>
                  <View style={styles.inputCol}>
                    <Text style={styles.inputLabel}>Disc (₹)</Text>
                    <TextInput
                      style={styles.smallInput}
                      keyboardType="numeric"
                      value={String(item.discount)}
                      onChangeText={(val) => updateItemDiscount(idx, val)}
                    />
                  </View>
                </View>
                <Text style={styles.itemTotalLine}>Total: ₹{itemTotal.toFixed(2)}</Text>
              </View>
            );
          })}

          {/* Notes */}
          <Text style={styles.label}>Notes & Terms</Text>
          <TextInput
            style={[styles.input, { height: 60 }]}
            multiline
            placeholder="Standard quotation terms..."
            value={notes}
            onChangeText={setNotes}
          />

          {/* Totals Box */}
          <View style={styles.totalsBox}>
            <View style={styles.totalItem}>
              <Text style={styles.totalText}>Subtotal (Net):</Text>
              <Text style={styles.totalText}>₹{subtotal.toFixed(2)}</Text>
            </View>
            {cgstTotal > 0 && (
              <View style={styles.totalItem}>
                <Text style={styles.totalText}>CGST:</Text>
                <Text style={styles.totalText}>₹{cgstTotal.toFixed(2)}</Text>
              </View>
            )}
            {sgstTotal > 0 && (
              <View style={styles.totalItem}>
                <Text style={styles.totalText}>SGST:</Text>
                <Text style={styles.totalText}>₹{sgstTotal.toFixed(2)}</Text>
              </View>
            )}
            {igstTotal > 0 && (
              <View style={styles.totalItem}>
                <Text style={styles.totalText}>IGST:</Text>
                <Text style={styles.totalText}>₹{igstTotal.toFixed(2)}</Text>
              </View>
            )}
            <View style={[styles.totalItem, { borderTopWidth: 1, borderColor: "#E2E8F0", paddingTop: 8, marginTop: 8 }]}>
              <Text style={styles.grandTotalText}>Grand Total:</Text>
              <Text style={styles.grandTotalText}>₹{grandTotal.toFixed(2)}</Text>
            </View>
          </View>

          {/* Form Actions */}
          <View style={styles.formActions}>
            <TouchableOpacity onPress={() => setView("list")} style={styles.cancelBtn}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleSaveQuotation} disabled={actionLoading} style={styles.saveBtn}>
              {actionLoading ? (
                <ActivityIndicator color="white" size="small" />
              ) : (
                <Text style={styles.saveBtnText}>{view === "edit" ? "Update Quote" : "Save Draft"}</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}

      {/* ── DETAIL VIEW ────────────────────────────────────────────────── */}
      {view === "detail" && selectedQuotation && (
        <ScrollView style={styles.detailContainer}>
          <View style={styles.detailCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.detailQNumber}>{selectedQuotation.quotationNumber}</Text>
              <View style={[styles.statusChip, { backgroundColor: getStatusColor(selectedQuotation.status).bg }]}>
                <Text style={[styles.statusText, { color: getStatusColor(selectedQuotation.status).text }]}>
                  {selectedQuotation.status.toUpperCase()}
                </Text>
              </View>
            </View>
            <Text style={styles.detailDate}>Date: {selectedQuotation.quotationDate.split("T")[0]}</Text>
            <Text style={styles.detailDate}>Expiry: {selectedQuotation.expiryDate ? selectedQuotation.expiryDate.split("T")[0] : "N/A"}</Text>

            {/* Quick Actions Panel */}
            <View style={styles.quickActionsRow}>
              {selectedQuotation.status === "draft" && (
                <TouchableOpacity onPress={() => handleOpenShare("email")} style={styles.actionBtnPrimary}>
                  <Send color="white" size={14} />
                  <Text style={styles.actionBtnText}>Send</Text>
                </TouchableOpacity>
              )}
              {selectedQuotation.status === "sent" && (
                <>
                  <TouchableOpacity onPress={handleAccept} style={styles.actionBtnSuccess}>
                    <Check color="white" size={14} />
                    <Text style={styles.actionBtnText}>Accept</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={handleReject} style={styles.actionBtnDanger}>
                    <X color="white" size={14} />
                    <Text style={styles.actionBtnText}>Reject</Text>
                  </TouchableOpacity>
                </>
              )}
              {selectedQuotation.status === "accepted" && (
                <TouchableOpacity onPress={handleConvert} style={styles.actionBtnPrimary}>
                  <RefreshCw color="white" size={14} />
                  <Text style={styles.actionBtnText}>Convert</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={handleDuplicate} style={styles.actionBtnSecondary}>
                <Copy color="#475569" size={14} />
                <Text style={styles.actionBtnSecondaryText}>Duplicate</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleOpenShare("email")} style={styles.actionBtnSecondary}>
                <Text style={styles.actionBtnSecondaryText}>Email</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleOpenShare("whatsapp")} style={styles.actionBtnSecondary}>
                <Text style={styles.actionBtnSecondaryText}>WhatsApp</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.divider} />

            {/* Customer Details */}
            <Text style={styles.detailTitle}>Customer info</Text>
            <Text style={styles.detailBody}>Name: {selectedQuotation.customerName}</Text>
            <Text style={styles.detailBody}>Place of Supply: {selectedQuotation.placeOfSupply}</Text>
            {selectedQuotation.notes && <Text style={styles.detailBody}>Notes: {selectedQuotation.notes}</Text>}

            <View style={styles.divider} />

            {/* Items */}
            <Text style={styles.detailTitle}>Line Items</Text>
            {selectedQuotation.items.map((item, index) => (
              <View key={item.id} style={styles.detailItemRow}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={styles.detailItemName}>{item.productName}</Text>
                  <Text style={styles.detailItemPrice}>₹{item.total.toFixed(2)}</Text>
                </View>
                <Text style={styles.detailItemMeta}>
                  {item.quantity} {item.productUom} × ₹{item.unitPrice.toFixed(2)} | Disc: ₹{item.discount.toFixed(2)} | GST: {item.gstRate}%
                </Text>
              </View>
            ))}

            <View style={styles.divider} />

            {/* Totals Summary */}
            <View style={styles.detailTotals}>
              <View style={styles.detailTotalRow}>
                <Text style={styles.detailBody}>Subtotal:</Text>
                <Text style={styles.detailBody}>₹{selectedQuotation.subtotal.toFixed(2)}</Text>
              </View>
              {selectedQuotation.cgst > 0 && (
                <View style={styles.detailTotalRow}>
                  <Text style={styles.detailBody}>CGST:</Text>
                  <Text style={styles.detailBody}>₹{selectedQuotation.cgst.toFixed(2)}</Text>
                </View>
              )}
              {selectedQuotation.sgst > 0 && (
                <View style={styles.detailTotalRow}>
                  <Text style={styles.detailBody}>SGST:</Text>
                  <Text style={styles.detailBody}>₹{selectedQuotation.sgst.toFixed(2)}</Text>
                </View>
              )}
              {selectedQuotation.igst > 0 && (
                <View style={styles.detailTotalRow}>
                  <Text style={styles.detailBody}>IGST:</Text>
                  <Text style={styles.detailBody}>₹{selectedQuotation.igst.toFixed(2)}</Text>
                </View>
              )}
              <View style={[styles.detailTotalRow, { marginTop: 8 }]}>
                <Text style={styles.grandTotalText}>Total Amount:</Text>
                <Text style={styles.grandTotalText}>₹{selectedQuotation.totalAmount.toFixed(2)}</Text>
              </View>
            </View>
          </View>

          {/* Converted Invoice Redirection */}
          {invoicePreview && (
            <View style={styles.successCard}>
              <View style={styles.successCardHeader}>
                <CheckCircle2 color="#15803D" size={20} />
                <Text style={styles.successCardTitle}>Invoice Created Successfully!</Text>
              </View>
              <Text style={styles.successCardDesc}>
                This quotation has been successfully converted into a draft sales invoice. You can click the button below to view or finalize it in the Invoices tab.
              </Text>
              <TouchableOpacity
                onPress={() => {
                  if (onNavigateToInvoice) {
                    onNavigateToInvoice(invoicePreview.id);
                  }
                }}
                style={styles.successBtn}
              >
                <Text style={styles.successBtnText}>Go to Converted Invoice</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      )}

      {/* ── PRODUCT LOOKUP MODAL ─────────────────────────────────────── */}
      <Modal visible={productModalOpen} animationType="slide" transparent>
        <SafeAreaView style={styles.modalBg}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Search Products</Text>
              <TouchableOpacity onPress={() => setProductModalOpen(false)}>
                <X color="#475569" size={24} />
              </TouchableOpacity>
            </View>

            <View style={[styles.searchBar, { marginHorizontal: 0, marginBottom: 12 }]}>
              <Search color="#94A3B8" size={18} />
              <TextInput
                style={styles.searchInput}
                placeholder="Product name or SKU..."
                value={productSearch}
                onChangeText={setProductSearch}
                onSubmitEditing={handleProductSearch}
              />
            </View>

            <TouchableOpacity onPress={handleProductSearch} style={styles.modalSearchBtn}>
              <Text style={styles.modalSearchBtnText}>Search</Text>
            </TouchableOpacity>

            {lookupLoading ? (
              <ActivityIndicator style={{ marginTop: 20 }} color="#2563EB" />
            ) : (
              <FlatList
                data={foundProducts}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <TouchableOpacity onPress={() => addProductToLineItems(item)} style={styles.foundItemRow}>
                    <View>
                      <Text style={styles.foundItemName}>{item.name}</Text>
                      <Text style={styles.foundItemMeta}>SKU: {item.sku} | GST: {item.gstRate}%</Text>
                    </View>
                    <Plus color="#2563EB" size={20} />
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  <View style={{ alignItems: "center", marginTop: 40 }}>
                    <Text style={{ color: "#64748B" }}>No products loaded. Search above.</Text>
                  </View>
                }
              />
            )}
          </View>
        </SafeAreaView>
      </Modal>
      {selectedQuotation && (
        <ShareModal
          isOpen={shareModalOpen}
          onClose={() => setShareModalOpen(false)}
          channel={shareChannel}
          defaultRecipient={shareRecipient}
          documentType="quotation"
          documentId={selectedQuotation.id}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  header: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "white",
  },
  menuBtn: {
    padding: 4,
  },
  backLink: {
    color: "#2563EB",
    fontWeight: "600",
    fontSize: 14,
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "700",
    color: "#1E293B",
    marginRight: 24, // balance back button offset
  },
  createBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  searchBar: {
    height: 40,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 8,
    marginHorizontal: 16,
    marginVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: "#1E293B",
  },
  filtersRow: {
    height: 36,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    height: 28,
    borderRadius: 14,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  filterChipActive: {
    backgroundColor: "#EFF6FF",
    borderColor: "#2563EB",
  },
  filterChipText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#64748B",
  },
  filterChipTextActive: {
    color: "#2563EB",
  },
  card: {
    backgroundColor: "white",
    marginHorizontal: 16,
    marginVertical: 6,
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    ...Platform.select({
      ios: { shadowColor: "black", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 2 },
      android: { elevation: 2 },
    }),
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
  },
  statusChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 10,
    fontWeight: "700",
  },
  cardCust: {
    fontSize: 13,
    fontWeight: "500",
    color: "#475569",
    marginBottom: 4,
  },
  cardDate: {
    fontSize: 11,
    color: "#94A3B8",
    marginBottom: 8,
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderColor: "#F1F5F9",
    paddingTop: 8,
  },
  cardTotal: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
  },
  emptyContainer: {
    alignItems: "center",
    marginTop: 60,
  },
  emptyText: {
    color: "#64748B",
    fontSize: 14,
  },
  formContainer: {
    flex: 1,
    padding: 16,
  },
  errorAlert: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    backgroundColor: "#FEF2F2",
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#FCA5A5",
    marginBottom: 16,
  },
  errorAlertText: {
    fontSize: 12,
    color: "#B91C1C",
    fontWeight: "500",
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
    marginBottom: 4,
  },
  input: {
    height: 40,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 6,
    paddingHorizontal: 12,
    fontSize: 14,
    color: "#1E293B",
    marginBottom: 12,
  },
  selectWrapper: {
    marginBottom: 12,
  },
  quickCustBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: "white",
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginRight: 6,
  },
  quickCustBtnActive: {
    backgroundColor: "#EFF6FF",
    borderColor: "#2563EB",
  },
  quickCustText: {
    fontSize: 11,
    color: "#475569",
  },
  formProductHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
  },
  addProductBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  addProductBtnText: {
    fontSize: 12,
    color: "#2563EB",
    fontWeight: "600",
  },
  itemRow: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 6,
    padding: 12,
    marginBottom: 8,
  },
  itemName: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1E293B",
  },
  itemMeta: {
    fontSize: 11,
    color: "#64748B",
  },
  itemInputsRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  inputCol: {
    flex: 1,
  },
  inputLabel: {
    fontSize: 10,
    color: "#94A3B8",
    marginBottom: 2,
  },
  smallInput: {
    height: 32,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 0,
    fontSize: 12,
    color: "#1E293B",
    textAlign: "center",
  },
  itemTotalLine: {
    fontSize: 12,
    fontWeight: "600",
    color: "#1E293B",
    textAlign: "right",
    marginTop: 6,
  },
  totalsBox: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 6,
    padding: 12,
    marginVertical: 16,
  },
  totalItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  totalText: {
    fontSize: 12,
    color: "#475569",
  },
  grandTotalText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
  },
  formActions: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 40,
  },
  cancelBtn: {
    flex: 1,
    height: 40,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#475569",
  },
  saveBtn: {
    flex: 2,
    height: 40,
    backgroundColor: "#2563EB",
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "white",
  },
  detailContainer: {
    flex: 1,
    padding: 16,
  },
  detailCard: {
    backgroundColor: "white",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 16,
  },
  detailQNumber: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1E293B",
  },
  detailDate: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  quickActionsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
    flexWrap: "wrap",
  },
  actionBtnPrimary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#2563EB",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
  },
  actionBtnSuccess: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#059669",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
  },
  actionBtnDanger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#DC2626",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: "600",
    color: "white",
  },
  actionBtnSecondary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
  },
  actionBtnSecondaryText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
  },
  divider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 16,
  },
  detailTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1E293B",
    marginBottom: 8,
  },
  detailBody: {
    fontSize: 12,
    color: "#475569",
    marginBottom: 4,
  },
  detailItemRow: {
    borderBottomWidth: 1,
    borderColor: "#F1F5F9",
    paddingVertical: 8,
  },
  detailItemName: {
    fontSize: 12,
    fontWeight: "600",
    color: "#1E293B",
  },
  detailItemPrice: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1E293B",
  },
  detailItemMeta: {
    fontSize: 10,
    color: "#64748B",
    marginTop: 2,
  },
  detailTotals: {
    marginTop: 8,
  },
  detailTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  successCard: {
    backgroundColor: "#F0FDF4",
    borderWidth: 1.5,
    borderColor: "#BBF7D0",
    borderRadius: 8,
    padding: 16,
    marginTop: 16,
    marginBottom: 40,
  },
  successCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  successCardTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#166534",
  },
  successCardDesc: {
    fontSize: 12,
    color: "#1E3A1E",
    marginBottom: 16,
    lineHeight: 18,
  },
  successBtn: {
    backgroundColor: "#2563EB",
    height: 40,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    alignSelf: "flex-start",
  },
  successBtnText: {
    color: "white",
    fontSize: 13,
    fontWeight: "600",
  },
  modalBg: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "white",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 16,
    maxHeight: "80%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1E293B",
  },
  modalSearchBtn: {
    height: 36,
    backgroundColor: "#475569",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 6,
    marginBottom: 12,
  },
  modalSearchBtnText: {
    color: "white",
    fontSize: 13,
    fontWeight: "600",
  },
  foundItemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: "#F1F5F9",
  },
  foundItemName: {
    fontSize: 12,
    fontWeight: "600",
    color: "#1E293B",
  },
  foundItemMeta: {
    fontSize: 10,
    color: "#64748B",
  },
});
