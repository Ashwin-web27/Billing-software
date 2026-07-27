import React, { useEffect, useState, useRef } from "react";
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
  Calendar,
  FileText,
  User,
  Clock,
  CheckCircle2,
  Copy,
  Check,
  RefreshCw,
  ChevronDown,
  Scan,
  Camera,
  ArrowLeft,
  Minus,
  SlidersHorizontal,
  ChevronUp,
} from "lucide-react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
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
  createCustomer,
  listProducts,
  searchProducts,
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
  initialCreateOpen,
  onClearInitialCreateOpen,
}: {
  onOpenMenu?: () => void;
  onNavigateToInvoice?: (invoiceId: string) => void;
  initialCreateOpen?: boolean;
  onClearInitialCreateOpen?: () => void;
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
  const [invoicePreview, setInvoicePreview] = useState<Invoice | null>(null);

  // Share Modal States
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareChannel, setShareChannel] = useState<"email" | "whatsapp">("email");
  const [shareRecipient, setShareRecipient] = useState("");

  // Scanner State (Identical scanner implementation as Product & Invoice modules)
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [scannedCode, setScannedCode] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const scanLockRef = useRef(false);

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
  const [showAdvancedDetails, setShowAdvancedDetails] = useState(false);

  // Product Lookup States
  const [productSearch, setProductSearch] = useState("");
  const [foundProducts, setFoundProducts] = useState<Product[]>([]);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [productModalOpen, setProductModalOpen] = useState(false);

  const [error, setError] = useState<string>();
  const [actionLoading, setActionLoading] = useState(false);

  // Customer Dropdown Modal States
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");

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

  // Fetch List
  const fetchQuotes = async (p = 1, q = search, st = statusFilter, append = false) => {
    setLoading(true);
    try {
      const res = await listQuotations(p, 10, st || undefined, q || undefined);
      if (append) {
        setQuotations((prev) => [...prev, ...res.data]);
      } else {
        setQuotations(res.data);
      }
      setTotal(res.meta.total);
    } catch {
      Alert.alert("Error", "Failed to fetch quotations list.");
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

  useEffect(() => {
    if (initialCreateOpen) {
      openCreateForm();
      if (onClearInitialCreateOpen) onClearInitialCreateOpen();
    }
  }, [initialCreateOpen]);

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
    setCustomerSearch("");
    setQuotationDate(new Date().toISOString().split("T")[0]);

    const future = new Date();
    future.setDate(future.getDate() + 15);
    setExpiryDate(future.toISOString().split("T")[0]);

    setPlaceOfSupply("");
    setNotes("");
    setLineItems([]);
    setError(undefined);
    setShowAdvancedDetails(false);

    let currentCompanyState = "Maharashtra";
    try {
      const profile = await getCompanyProfile();
      currentCompanyState = profile.state || "Maharashtra";
      setCompanyState(currentCompanyState);
      setPlaceOfSupply(currentCompanyState);
    } catch {
      setCompanyState("Delhi");
      setPlaceOfSupply("Delhi");
      currentCompanyState = "Delhi";
    }

    try {
      const cRes = await listCustomers(1, 100);
      setCustomers(cRes.data);

      let walkIn = cRes.data.find(
        (c) =>
          c.name.toLowerCase().includes("walk-in-customer") ||
          c.name.toLowerCase().includes("walk-in") ||
          c.name.toLowerCase().includes("walkin")
      );

      // Auto-create Walk-in-Customer if it does not exist in DB yet
      if (!walkIn) {
        try {
          walkIn = await createCustomer({
            name: "Walk-in-Customer",
            gstin: null,
            state: currentCompanyState,
            contact: null,
            billingAddress: "Walk-in Counter",
            shippingAddress: null,
            creditTerms: null,
            creditLimit: 0,
            openingBalance: 0,
          });
          setCustomers((prev) => [walkIn!, ...prev]);
        } catch {
          if (cRes.data.length > 0) {
            walkIn = cRes.data[0];
          }
        }
      }

      if (walkIn) {
        setSelectedCustomerId(walkIn.id);
        setSelectedCustomer(walkIn);
        setPlaceOfSupply(walkIn.state);
      }
    } catch {
      setCustomers([]);
    }

    setView("create");
  };

  const openEditForm = async (q: Quotation) => {
    setError(undefined);
    setShowAdvancedDetails(false);
    try {
      const cRes = await listCustomers(1, 100);
      setCustomers(cRes.data);
      const company = await getCompanyProfile();
      setCompanyState(company.state);

      setSelectedCustomerId(q.customerId);
      const matched = cRes.data.find((c) => c.id === q.customerId);
      setSelectedCustomer(matched || null);
      setCustomerSearch("");
      setQuotationDate(q.quotationDate.split("T")[0]);
      setExpiryDate(q.expiryDate ? q.expiryDate.split("T")[0] : "");
      setPlaceOfSupply(q.placeOfSupply);
      setNotes(q.notes || "");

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
    } catch {
      Alert.alert("Error", "Failed to load quotation details.");
    }
  };

  const handleCustomerChange = (cId: string) => {
    setSelectedCustomerId(cId);
    const cust = customers.find((c) => c.id === cId);
    setSelectedCustomer(cust || null);
    if (cust) {
      setPlaceOfSupply(cust.state);
    }
  };

  // Product Search Lookup
  const handleProductSearch = async (customQuery?: string) => {
    const query = customQuery !== undefined ? customQuery : productSearch;
    setLookupLoading(true);
    try {
      const res = await listProducts(1, 100, query.trim() || undefined);
      setFoundProducts(res.data);
    } catch {
      Alert.alert("Error", "Product search failed.");
    } finally {
      setLookupLoading(false);
    }
  };

  useEffect(() => {
    if (productModalOpen) {
      handleProductSearch("");
    }
  }, [productModalOpen]);

  const addProductToLineItems = (product: Product) => {
    if (!product.hsnSacCode || !product.hsnSacCode.trim()) {
      Alert.alert("Error", `Cannot add product '${product.name}': HSN/SAC code is mandatory on line items.`);
      return;
    }

    setLineItems((prev) => {
      const existingIdx = prev.findIndex((item) => item.productId === product.id);
      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx] = {
          ...updated[existingIdx],
          quantity: updated[existingIdx].quantity + 1,
        };
        return updated;
      } else {
        return [
          ...prev,
          {
            productId: product.id,
            productName: product.name,
            productSku: product.sku,
            productUom: product.unitOfMeasure,
            hsnSacCode: product.hsnSacCode || "",
            gstRate: product.gstRate,
            quantity: 1,
            unitPrice: product.sellingPrice || 0,
            discount: 0,
          },
        ];
      }
    });

    setProductModalOpen(false);
    setProductSearch("");
    setFoundProducts([]);
  };

  // Barcode Scanner Handler (matches Product & Invoice modules scanner logic)
  const handleBarcodeScanned = async (code: string) => {
    const trimmed = code.trim();
    if (!trimmed) return;

    try {
      let foundList = await searchProducts(trimmed);
      if (foundList.length === 0) {
        const searchRes = await listProducts(1, 20, trimmed);
        foundList = searchRes.data;
      }

      if (foundList.length === 0) {
        Alert.alert("Barcode Scanned", `No product found matching barcode: ${trimmed}`);
        scanLockRef.current = false;
        return;
      }

      const matchedProduct = foundList.find((p) => p.barcode === trimmed || p.sku === trimmed) || foundList[0];

      if (!matchedProduct.hsnSacCode || !matchedProduct.hsnSacCode.trim()) {
        Alert.alert("Error", `Cannot add product '${matchedProduct.name}': HSN/SAC code is mandatory on line items.`);
        scanLockRef.current = false;
        return;
      }

      setLineItems((prev) => {
        const existingIdx = prev.findIndex((item) => item.productId === matchedProduct.id);
        if (existingIdx >= 0) {
          const updated = [...prev];
          updated[existingIdx] = {
            ...updated[existingIdx],
            quantity: updated[existingIdx].quantity + 1,
          };
          return updated;
        } else {
          return [
            ...prev,
            {
              productId: matchedProduct.id,
              productName: matchedProduct.name,
              productSku: matchedProduct.sku,
              productUom: matchedProduct.unitOfMeasure,
              hsnSacCode: matchedProduct.hsnSacCode || "",
              gstRate: matchedProduct.gstRate,
              quantity: 1,
              unitPrice: matchedProduct.sellingPrice || 0,
              discount: 0,
            },
          ];
        }
      });

      setScannedCode("");
      setCameraActive(false);
      setScanModalOpen(false);
      scanLockRef.current = false;
      Alert.alert("Success", `Added product '${matchedProduct.name}' to quotation.`);
    } catch (err) {
      Alert.alert("Error", `Failed to lookup product for barcode: ${trimmed}`);
      scanLockRef.current = false;
    }
  };

  const updateLineItem = (index: number, fields: Partial<LineItemInput>) => {
    setLineItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...fields } : item))
    );
  };

  const removeLineItem = (index: number) => {
    setLineItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  // Real-time calculations
  const isIntraState = placeOfSupply.trim().toLowerCase() === companyState.trim().toLowerCase();
  let subtotal = 0;
  let totalTax = 0;
  let totalDiscount = 0;

  lineItems.forEach((item) => {
    const gross = item.quantity * item.unitPrice;
    const tax = gross * (item.gstRate / 100);
    subtotal += gross;
    totalTax += tax;
    totalDiscount += item.discount;
  });

  const cgst = isIntraState ? totalTax / 2 : 0;
  const sgst = isIntraState ? totalTax / 2 : 0;
  const igst = !isIntraState ? totalTax : 0;
  const grandTotal = subtotal + totalTax - totalDiscount;

  const handleSaveQuotation = async () => {
    setError(undefined);

    if (!selectedCustomerId) {
      Alert.alert("Error", "Please select a customer.");
      return;
    }
    if (lineItems.length === 0) {
      Alert.alert("Error", "Please add at least one line item.");
      return;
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
      fetchQuotes(1, search, statusFilter, false);
      setView("list");
    } catch (err: any) {
      setError(getApiFailure(err));
    } finally {
      setActionLoading(false);
    }
  };

  // Detail Actions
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
      fetchQuotes(1, search, statusFilter, false);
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
      const details = await getQuotation(selectedQuotation.id);
      setSelectedQuotation(details);
      Alert.alert("Success", "Quotation converted to draft invoice!");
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
    <View style={styles.container}>
      {/* Header bar for List view */}
      {view === "list" && (
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {onOpenMenu && (
              <TouchableOpacity onPress={onOpenMenu} style={styles.menuBtn}>
                <Menu size={22} color="#1E293B" />
              </TouchableOpacity>
            )}
            <Text style={styles.headerTitle}>Quotations</Text>
          </View>
          <TouchableOpacity onPress={openCreateForm} style={styles.createBtn}>
            <Plus size={16} color="#FFF" />
            <Text style={styles.createBtnText}>New</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* List View */}
      {view === "list" && (
        <View style={{ flex: 1 }}>
          <View style={styles.searchBar}>
            <Search color="#94A3B8" size={18} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search number or customer..."
              value={search}
              onChangeText={(txt) => setSearch(txt)}
            />
          </View>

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
                      <Text style={styles.cardTotal}>₹{item.totalAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</Text>
                      <View style={{ flexDirection: "row", gap: 12 }}>
                        {item.status === "draft" && (
                          <TouchableOpacity onPress={() => openEditForm(item)}>
                            <Edit2 size={16} color="#D97706" />
                          </TouchableOpacity>
                        )}
                        {item.status === "draft" && (
                          <TouchableOpacity onPress={() => handleDeleteQuote(item.id)}>
                            <Trash2 size={16} color="#DC2626" />
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <FileText size={40} color="#94A3B8" />
                  <Text style={styles.emptyText}>No quotations found.</Text>
                </View>
              }
            />
          )}
        </View>
      )}

      {/* CREATE / EDIT VIEW (Matching exact invoice form design) */}
      {(view === "create" || view === "edit") && (
        <View style={{ flex: 1, backgroundColor: "#F8FAFC" }}>
          {/* Top Form Header */}
          <View style={styles.formHeader}>
            <TouchableOpacity onPress={() => setView("list")} style={styles.backBtn}>
              <ArrowLeft size={20} color="#0F172A" />
            </TouchableOpacity>
            <Text style={styles.formHeaderTitle}>
              {view === "create" ? "New Quotation" : "Edit Quotation"}
            </Text>
            <TouchableOpacity onPress={handleSaveQuotation} disabled={actionLoading}>
              <Text style={styles.headerSaveText}>{actionLoading ? "Saving..." : "Save"}</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.formContainer} contentContainerStyle={{ paddingBottom: 60 }}>
            {error && (
              <View style={styles.errorAlert}>
                <AlertCircle size={18} color="#DC2626" />
                <Text style={styles.errorAlertText}>{error}</Text>
              </View>
            )}

            {/* BILL TO SECTION */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionCapsLabel}>BILL TO</Text>
              <View style={styles.billToCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.customerNameTitle}>
                    {selectedCustomer ? selectedCustomer.name : "Walk-in-Customer"}
                  </Text>
                  {selectedCustomer?.contact ? (
                    <Text style={styles.customerContactSub}>{selectedCustomer.contact}</Text>
                  ) : null}
                </View>
                <TouchableOpacity
                  style={styles.changeCustomerBtn}
                  onPress={() => setCustomerModalOpen(true)}
                >
                  <Text style={styles.changeCustomerText}>Change</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* BARCODE SCANNER ACTION BUTTON */}
            <TouchableOpacity
              style={styles.scanBarcodeCard}
              onPress={async () => {
                if (!permission?.granted) {
                  await requestPermission();
                }
                scanLockRef.current = false;
                setCameraActive(true);
                setScanModalOpen(true);
              }}
            >
              <Camera size={18} color="#2563EB" style={{ marginRight: 8 }} />
              <Text style={styles.scanBarcodeText}>Scan barcode to add item</Text>
            </TouchableOpacity>

            {/* ITEMS SECTION */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionCapsLabel}>ITEMS</Text>

              {lineItems.length === 0 ? (
                <View style={styles.emptyItemsBox}>
                  <Text style={styles.emptyItemsText}>No items added yet. Scan a barcode or add manually.</Text>
                </View>
              ) : (
                lineItems.map((item, idx) => {
                  const lineTotal = item.quantity * item.unitPrice - item.discount;
                  return (
                    <View key={`${item.productId}-${idx}`} style={styles.itemCardDesign}>
                      <View style={styles.itemCardTopRow}>
                        <Text style={styles.itemCardName} numberOfLines={1}>
                          {item.productName}
                        </Text>
                        <Text style={styles.itemCardUnitPrice}>
                          ₹{item.unitPrice.toLocaleString("en-IN", { minimumFractionDigits: 0 })}
                        </Text>
                      </View>

                      <View style={styles.itemCardBottomRow}>
                        <View style={styles.itemCardQtyGroup}>
                          <TouchableOpacity
                            style={styles.qtyBtn}
                            onPress={() => {
                              if (item.quantity > 1) {
                                updateLineItem(idx, { quantity: item.quantity - 1 });
                              } else {
                                removeLineItem(idx);
                              }
                            }}
                          >
                            <Minus size={12} color="#475569" />
                          </TouchableOpacity>
                          <Text style={styles.qtyText}>Qty {item.quantity}</Text>
                          <TouchableOpacity
                            style={styles.qtyBtn}
                            onPress={() => updateLineItem(idx, { quantity: item.quantity + 1 })}
                          >
                            <Plus size={12} color="#475569" />
                          </TouchableOpacity>
                          <Text style={styles.gstText}> · GST {item.gstRate}%</Text>
                        </View>

                        <View style={{ flexDirection: "row", alignItems: "center" }}>
                          <Text style={styles.itemCardLineTotal}>
                            ₹{lineTotal.toLocaleString("en-IN", { minimumFractionDigits: 0 })}
                          </Text>
                          <TouchableOpacity
                            onPress={() => removeLineItem(idx)}
                            style={{ marginLeft: 10, padding: 2 }}
                          >
                            <Trash2 size={16} color="#DC2626" />
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}

              <TouchableOpacity
                style={styles.addManualBtn}
                onPress={() => setProductModalOpen(true)}
              >
                <Plus size={16} color="#0F172A" style={{ marginRight: 6 }} />
                <Text style={styles.addManualBtnText}>+ Add item manually</Text>
              </TouchableOpacity>
            </View>

            {/* DARK SUMMARY CARD */}
            <View style={styles.darkSummaryCard}>
              <View style={styles.darkSummaryRow}>
                <Text style={styles.darkSummaryLabel}>Subtotal</Text>
                <Text style={styles.darkSummaryValue}>
                  ₹{subtotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </Text>
              </View>

              {isIntraState ? (
                <View style={styles.darkSummaryRow}>
                  <Text style={styles.darkSummaryLabel}>CGST + SGST (18%)</Text>
                  <Text style={styles.darkSummaryValue}>
                    ₹{(cgst + sgst).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </Text>
                </View>
              ) : (
                <View style={styles.darkSummaryRow}>
                  <Text style={styles.darkSummaryLabel}>IGST</Text>
                  <Text style={styles.darkSummaryValue}>
                    ₹{igst.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </Text>
                </View>
              )}

              <View style={styles.darkSummaryDivider} />

              <View style={styles.darkSummaryTotalRow}>
                <Text style={styles.darkSummaryTotalLabel}>Total</Text>
                <Text style={styles.darkSummaryTotalValue}>
                  ₹{grandTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </Text>
              </View>
            </View>

            {/* MAIN CTA BUTTON & SUBTEXT */}
            <View style={styles.ctaContainer}>
              <TouchableOpacity
                style={[styles.finalizeCtaBtn, actionLoading && { opacity: 0.7 }]}
                disabled={actionLoading}
                onPress={handleSaveQuotation}
              >
                <Text style={styles.finalizeCtaText}>
                  {actionLoading ? "Processing..." : "Finalize Quotation"}
                </Text>
              </TouchableOpacity>
              <Text style={styles.ctaSubtext}>Generates quotation · posts to system</Text>
            </View>

            {/* COLLAPSIBLE ADDITIONAL DETAILS (Dates, Place of Supply, Notes) */}
            <TouchableOpacity
              style={styles.advancedToggleHeader}
              onPress={() => setShowAdvancedDetails(!showAdvancedDetails)}
            >
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <SlidersHorizontal size={14} color="#64748B" style={{ marginRight: 6 }} />
                <Text style={styles.advancedToggleTitle}>Quotation Dates & Details</Text>
              </View>
              {showAdvancedDetails ? <ChevronUp size={16} color="#64748B" /> : <ChevronDown size={16} color="#64748B" />}
            </TouchableOpacity>

            {showAdvancedDetails && (
              <View style={styles.advancedFormBox}>
                <Text style={styles.formLabel}>Place of Supply (State)</Text>
                <TextInput
                  style={styles.formInput}
                  value={placeOfSupply}
                  onChangeText={setPlaceOfSupply}
                  placeholder="e.g. Maharashtra"
                />

                <View style={{ flexDirection: "row", gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.formLabel}>Quotation Date</Text>
                    <TextInput
                      style={styles.formInput}
                      value={quotationDate}
                      onChangeText={setQuotationDate}
                      placeholder="YYYY-MM-DD"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.formLabel}>Expiry Date</Text>
                    <TextInput
                      style={styles.formInput}
                      value={expiryDate}
                      onChangeText={setExpiryDate}
                      placeholder="YYYY-MM-DD"
                    />
                  </View>
                </View>

                <Text style={styles.formLabel}>Notes & Terms</Text>
                <TextInput
                  style={[styles.formInput, { height: 60 }]}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Standard quotation terms..."
                  multiline
                />
              </View>
            )}
          </ScrollView>
        </View>
      )}

      {/* DETAIL VIEW */}
      {view === "detail" && selectedQuotation && (
        <ScrollView style={styles.detailContainer}>
          <TouchableOpacity onPress={() => { setView("list"); setInvoicePreview(null); }} style={styles.backLink}>
            <Text style={styles.backLinkText}>← Back to Quotations</Text>
          </TouchableOpacity>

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
            {selectedQuotation.items.map((item) => (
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

      {/* Barcode Scanner Modal (Identical implementation as Product & Invoice modules) */}
      <Modal visible={scanModalOpen} animationType="slide" transparent={false}>
        <SafeAreaView style={styles.scannerFullScreen}>
          <View style={styles.scannerHeader}>
            <View style={styles.scannerTitleRow}>
              <Scan color="#2563EB" size={20} style={{ marginRight: 6 }} />
              <Text style={styles.scannerTitle}>Scan Product Barcode</Text>
            </View>
            <TouchableOpacity onPress={() => { setScanModalOpen(false); setCameraActive(false); scanLockRef.current = false; }}>
              <X color="#64748B" size={22} />
            </TouchableOpacity>
          </View>

          <Text style={styles.scannerSubtext}>
            Point your camera at the barcode on the product packaging (e.g. Bourbon biscuit, Lays packet).
          </Text>

          {cameraActive ? (
            <View style={styles.cameraContainer}>
              {permission?.granted ? (
                <>
                  <CameraView
                    style={styles.cameraView}
                    facing="back"
                    barcodeScannerSettings={{
                      barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "code128", "code39", "code93", "itf14", "codabar", "qr"],
                    }}
                    onBarcodeScanned={(result) => {
                      if (scanLockRef.current) return;
                      scanLockRef.current = true;
                      handleBarcodeScanned(result.data);
                    }}
                  />
                  <View style={styles.reticleOverlay}>
                    <View style={styles.viewfinderFrame}>
                      <View style={[styles.reticleCorner, styles.cornerTL]} />
                      <View style={[styles.reticleCorner, styles.cornerTR]} />
                      <View style={[styles.reticleCorner, styles.cornerBL]} />
                      <View style={[styles.reticleCorner, styles.cornerBR]} />
                      <View style={styles.laserBeam} />
                    </View>
                    <Text style={styles.viewfinderHint}>Align barcode within the frame</Text>
                  </View>
                </>
              ) : (
                <View style={styles.permissionBox}>
                  <Camera color="#64748B" size={40} />
                  <Text style={styles.permissionText}>Camera permission is required to scan barcodes</Text>
                  <TouchableOpacity style={styles.grantBtn} onPress={requestPermission}>
                    <Text style={styles.grantBtnText}>Grant Camera Access</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ) : (
            <TouchableOpacity
              style={styles.openCameraBtn}
              onPress={async () => {
                if (!permission?.granted) {
                  await requestPermission();
                }
                scanLockRef.current = false;
                setCameraActive(true);
              }}
            >
              <Camera color="white" size={22} style={{ marginRight: 8 }} />
              <Text style={styles.openCameraBtnText}>Open Camera Scanner</Text>
            </TouchableOpacity>
          )}

          <Text style={styles.orDivider}>— OR ENTER MANUALLY —</Text>
          <View style={styles.scanInputContainer}>
            <TextInput
              style={styles.scanCodeInput}
              placeholder="Type barcode number..."
              value={scannedCode}
              onChangeText={setScannedCode}
              keyboardType="numeric"
            />
            <TouchableOpacity
              style={[styles.applyBtn, !scannedCode.trim() && { opacity: 0.5 }]}
              disabled={!scannedCode.trim()}
              onPress={() => {
                if (scannedCode.trim()) {
                  handleBarcodeScanned(scannedCode.trim());
                }
              }}
            >
              <Check color="white" size={16} style={{ marginRight: 4 }} />
              <Text style={styles.applyBtnText}>Apply</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>

      {/* Product Lookup Modal */}
      <Modal visible={productModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Search Products</Text>
              <TouchableOpacity onPress={() => setProductModalOpen(false)}>
                <X size={20} color="#1E293B" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalSearchBox}>
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Product name, sku, or code..."
                value={productSearch}
                onChangeText={setProductSearch}
              />
              <TouchableOpacity onPress={() => handleProductSearch()} style={styles.modalSearchBtn}>
                <Text style={{ color: "#FFF", fontSize: 13, fontWeight: "600" }}>Search</Text>
              </TouchableOpacity>
            </View>

            {lookupLoading ? (
              <ActivityIndicator size="small" color="#2563EB" style={{ marginTop: 20 }} />
            ) : (
              <FlatList
                data={foundProducts}
                keyExtractor={(p) => p.id}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    onPress={() => addProductToLineItems(item)}
                    style={styles.productLookupRow}
                  >
                    <View>
                      <Text style={styles.productLookupName}>{item.name}</Text>
                      <Text style={styles.productLookupSku}>SKU: {item.sku} | Price: ₹{item.sellingPrice}</Text>
                    </View>
                    <Plus size={18} color="#2563EB" />
                  </TouchableOpacity>
                )}
              />
            )}
          </View>
        </View>
      </Modal>

      {/* Customer Selection Modal Dropdown */}
      <Modal visible={customerModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Customer</Text>
              <TouchableOpacity onPress={() => setCustomerModalOpen(false)}>
                <X size={20} color="#1E293B" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalSearchBox}>
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Search customer by name or contact..."
                value={customerSearch}
                onChangeText={setCustomerSearch}
              />
            </View>

            <FlatList
              data={customers.filter(
                (c) =>
                  c.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
                  (c.contact && c.contact.toLowerCase().includes(customerSearch.toLowerCase()))
              )}
              keyExtractor={(c) => c.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.customerDropdownItem,
                    selectedCustomerId === item.id && styles.customerDropdownItemActive,
                  ]}
                  onPress={() => {
                    handleCustomerChange(item.id);
                    setCustomerModalOpen(false);
                    setCustomerSearch("");
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.customerDropdownName,
                        selectedCustomerId === item.id && styles.customerDropdownNameActive,
                      ]}
                    >
                      {item.name}
                    </Text>
                    {item.contact && <Text style={styles.customerDropdownSub}>{item.contact}</Text>}
                  </View>
                  {selectedCustomerId === item.id && <Check size={18} color="#2563EB" />}
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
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
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#FFF",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  menuBtn: {
    marginRight: 10,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1E293B",
  },
  createBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2563EB",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  createBtnText: {
    color: "#FFF",
    fontWeight: "600",
    marginLeft: 4,
    fontSize: 12,
  },
  formHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderColor: "#E2E8F0",
  },
  backBtn: {
    padding: 4,
  },
  formHeaderTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#0F172A",
  },
  headerSaveText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#2563EB",
  },
  searchBar: {
    height: 40,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#E2E8F0",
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
    borderColor: "#E2E8F0",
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
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  statusChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 10,
    fontWeight: "700",
  },
  cardCust: {
    fontSize: 13,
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
    borderTopColor: "#F1F5F9",
    paddingTop: 8,
  },
  cardTotal: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyText: {
    marginTop: 12,
    color: "#64748B",
    fontSize: 14,
  },
  formContainer: {
    flex: 1,
    padding: 16,
  },
  sectionBlock: {
    marginBottom: 16,
  },
  sectionCapsLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: "#94A3B8",
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  billToCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  customerNameTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  customerContactSub: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  changeCustomerBtn: {
    paddingLeft: 12,
  },
  changeCustomerText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#2563EB",
  },
  scanBarcodeCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F0F6FF",
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#3B82F6",
    borderRadius: 12,
    paddingVertical: 14,
    marginBottom: 20,
  },
  scanBarcodeText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#2563EB",
  },
  emptyItemsBox: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 10,
    padding: 20,
    alignItems: "center",
    marginBottom: 12,
  },
  emptyItemsText: {
    fontSize: 13,
    color: "#94A3B8",
  },
  itemCardDesign: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  itemCardTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  itemCardName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
    flex: 1,
    marginRight: 8,
  },
  itemCardUnitPrice: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
  },
  itemCardBottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  itemCardQtyGroup: {
    flexDirection: "row",
    alignItems: "center",
  },
  qtyBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  qtyText: {
    fontSize: 12,
    color: "#64748B",
    marginHorizontal: 6,
    fontWeight: "600",
  },
  gstText: {
    fontSize: 12,
    color: "#94A3B8",
    fontWeight: "500",
  },
  itemCardLineTotal: {
    fontSize: 14,
    fontWeight: "600",
    color: "#64748B",
  },
  addManualBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 10,
    paddingVertical: 12,
    marginTop: 4,
  },
  addManualBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
  },
  darkSummaryCard: {
    backgroundColor: "#0F172A",
    borderRadius: 16,
    padding: 18,
    marginVertical: 16,
  },
  darkSummaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  darkSummaryLabel: {
    fontSize: 13,
    color: "#94A3B8",
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
  },
  darkSummaryValue: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFF",
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
  },
  darkSummaryDivider: {
    height: 1,
    backgroundColor: "#1E293B",
    marginVertical: 8,
  },
  darkSummaryTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },
  darkSummaryTotalLabel: {
    fontSize: 17,
    fontWeight: "700",
    color: "#FFF",
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
  },
  darkSummaryTotalValue: {
    fontSize: 20,
    fontWeight: "800",
    color: "#FFF",
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
  },
  ctaContainer: {
    marginBottom: 16,
  },
  finalizeCtaBtn: {
    backgroundColor: "#2563EB",
    borderRadius: 12,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  finalizeCtaText: {
    color: "#FFF",
    fontWeight: "700",
    fontSize: 16,
  },
  ctaSubtext: {
    textAlign: "center",
    fontSize: 11,
    color: "#64748B",
    marginTop: 8,
  },
  advancedToggleHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderTopWidth: 1,
    borderColor: "#E2E8F0",
    marginTop: 8,
  },
  advancedToggleTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#64748B",
  },
  advancedFormBox: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 10,
    padding: 12,
    marginTop: 6,
    marginBottom: 20,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
    marginBottom: 4,
  },
  formInput: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 6,
    height: 38,
    paddingHorizontal: 10,
    marginBottom: 10,
    fontSize: 13,
    color: "#334155",
  },
  errorAlert: {
    backgroundColor: "#FEE2E2",
    padding: 10,
    borderRadius: 6,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },
  errorAlertText: {
    color: "#DC2626",
    fontSize: 12,
    marginLeft: 6,
    flex: 1,
  },
  detailContainer: {
    flex: 1,
    padding: 16,
  },
  backLink: {
    marginBottom: 12,
  },
  backLinkText: {
    color: "#2563EB",
    fontWeight: "600",
    fontSize: 13,
  },
  detailCard: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    padding: 16,
  },
  detailQNumber: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
  },
  detailDate: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  quickActionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 12,
  },
  actionBtnPrimary: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2563EB",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    gap: 4,
  },
  actionBtnSuccess: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#059669",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    gap: 4,
  },
  actionBtnDanger: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#DC2626",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    gap: 4,
  },
  actionBtnSecondary: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    gap: 4,
  },
  actionBtnText: {
    color: "#FFF",
    fontWeight: "600",
    fontSize: 12,
  },
  actionBtnSecondaryText: {
    color: "#475569",
    fontWeight: "600",
    fontSize: 12,
  },
  divider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 12,
  },
  detailTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 6,
  },
  detailBody: {
    fontSize: 12,
    color: "#475569",
    marginBottom: 4,
  },
  detailItemRow: {
    marginBottom: 8,
  },
  detailItemName: {
    fontSize: 13,
    fontWeight: "600",
    color: "#0F172A",
  },
  detailItemPrice: {
    fontSize: 13,
    fontWeight: "600",
    color: "#0F172A",
  },
  detailItemMeta: {
    fontSize: 11,
    color: "#64748B",
  },
  detailTotals: {
    marginTop: 4,
  },
  detailTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  grandTotalText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  successCard: {
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
  },
  successCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  successCardTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#15803D",
  },
  successCardDesc: {
    fontSize: 12,
    color: "#166534",
    lineHeight: 18,
    marginBottom: 12,
  },
  successBtn: {
    backgroundColor: "#16A34A",
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
  },
  successBtnText: {
    color: "#FFF",
    fontWeight: "700",
    fontSize: 13,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 16,
    height: "70%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1E293B",
  },
  modalSearchBox: {
    flexDirection: "row",
    marginBottom: 12,
  },
  modalSearchInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 6,
    height: 38,
    paddingHorizontal: 10,
    fontSize: 13,
    marginRight: 8,
  },
  modalSearchBtn: {
    backgroundColor: "#2563EB",
    height: 38,
    paddingHorizontal: 16,
    justifyContent: "center",
    borderRadius: 6,
  },
  productLookupRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: "#F1F5F9",
  },
  productLookupName: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
  },
  productLookupSku: {
    fontSize: 11,
    color: "#64748B",
  },
  customerDropdownItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    borderRadius: 6,
  },
  customerDropdownItemActive: {
    backgroundColor: "#EFF6FF",
  },
  customerDropdownName: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1E293B",
  },
  customerDropdownNameActive: {
    color: "#2563EB",
  },
  customerDropdownSub: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 2,
  },
  scannerFullScreen: {
    flex: 1,
    backgroundColor: "white",
    padding: 16,
    paddingTop: 50,
  },
  scannerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  scannerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  scannerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
  },
  scannerSubtext: {
    fontSize: 12,
    color: "#64748B",
    marginBottom: 16,
    lineHeight: 18,
  },
  cameraContainer: {
    height: 280,
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 16,
    backgroundColor: "#0F172A",
  },
  cameraView: {
    flex: 1,
  },
  reticleOverlay: {
    ...(StyleSheet.absoluteFill as object),
    justifyContent: "center",
    alignItems: "center",
  },
  viewfinderFrame: {
    width: 240,
    height: 120,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  reticleCorner: {
    position: "absolute",
    width: 18,
    height: 18,
    borderColor: "#2563EB",
  },
  cornerTL: { top: -2, left: -2, borderTopWidth: 3, borderLeftWidth: 3 },
  cornerTR: { top: -2, right: -2, borderTopWidth: 3, borderRightWidth: 3 },
  cornerBL: { bottom: -2, left: -2, borderBottomWidth: 3, borderLeftWidth: 3 },
  cornerBR: { bottom: -2, right: -2, borderBottomWidth: 3, borderRightWidth: 3 },
  laserBeam: {
    width: "85%",
    height: 2,
    backgroundColor: "#EF4444",
    shadowColor: "#EF4444",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
  },
  viewfinderHint: {
    color: "rgba(255, 255, 255, 0.7)",
    fontSize: 11,
    marginTop: 12,
    fontWeight: "600",
  },
  permissionBox: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    gap: 12,
  },
  permissionText: {
    fontSize: 13,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 18,
  },
  grantBtn: {
    backgroundColor: "#2563EB",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  grantBtnText: {
    color: "white",
    fontWeight: "700",
    fontSize: 14,
  },
  openCameraBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0F172A",
    height: 56,
    borderRadius: 12,
    marginBottom: 16,
  },
  openCameraBtnText: {
    color: "white",
    fontWeight: "700",
    fontSize: 15,
  },
  orDivider: {
    textAlign: "center",
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    marginBottom: 12,
  },
  scanInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    gap: 8,
  },
  scanCodeInput: {
    flex: 1,
    height: 44,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: "600",
    color: "#0F172A",
    backgroundColor: "#F8FAFC",
  },
  applyBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2563EB",
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  applyBtnText: {
    color: "white",
    fontWeight: "700",
    fontSize: 13,
  },
});
