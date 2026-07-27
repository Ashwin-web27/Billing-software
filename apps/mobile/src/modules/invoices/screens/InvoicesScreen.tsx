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
  listInvoices,
  getInvoice,
  createInvoice,
  updateInvoice,
  deleteInvoice,
  finalizeInvoice,
  listCustomers,
  createCustomer,
  listProducts,
  searchProducts,
  getCompanyProfile,
  getApiFailure,
  type Invoice,
  type Customer,
  type Product,
  listInvoicePayments,
  getKhataLedger,
} from "../../auth/api";
import { ShareModal } from "../../auth/components/ShareModal";
import { PaymentModal } from "../../auth/components/PaymentModal";
import { ReturnModal } from "../../auth/components/ReturnModal";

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

export function InvoicesScreen({
  onOpenMenu,
  initialInvoiceId,
  onClearInitialInvoiceId,
  initialCreateOpen,
  onClearInitialCreateOpen,
}: {
  onOpenMenu?: () => void;
  initialInvoiceId?: string;
  onClearInitialInvoiceId?: () => void;
  initialCreateOpen?: boolean;
  onClearInitialCreateOpen?: () => void;
}) {
  const [view, setView] = useState<"list" | "create" | "edit" | "detail">("list");
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  // Detail View State
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  // Share Modal States
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareChannel, setShareChannel] = useState<"email" | "whatsapp">("email");
  const [shareRecipient, setShareRecipient] = useState("");

  // Payment & Return States
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [outstanding, setOutstanding] = useState(0);

  // Scanner State (Identical scanner implementation as in Products module)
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
  const [invoiceDate, setInvoiceDate] = useState("");
  const [dueDate, setDueDate] = useState("");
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
    if (!selectedInvoice) return;
    setShareChannel(channel);

    const matchedCustomer = customers.find((c) => c.id === selectedInvoice.customerId);
    const contactInfo = matchedCustomer?.contact || "";
    const isEmail = contactInfo.includes("@");

    if (channel === "email") {
      setShareRecipient(isEmail ? contactInfo : "");
    } else {
      setShareRecipient(!isEmail ? contactInfo : "");
    }
    setShareModalOpen(true);
  };

  const fetchOutstandingBalance = async (inv: Invoice) => {
    if (inv.status === "draft") {
      setOutstanding(inv.totalAmount);
      return;
    }
    if (inv.status === "paid") {
      setOutstanding(0);
      return;
    }
    try {
      let paidFromApi = 0;
      try {
        const payList = await listInvoicePayments(inv.id);
        paidFromApi = payList.reduce((sum, p) => sum + (p.amount || 0), 0);
      } catch {}

      let paidFromKhata = 0;
      try {
        const ledger = await getKhataLedger(inv.customerId);
        (ledger.entries || []).forEach((e) => {
          const isInvoiceRef = e.referenceType === "invoice" && e.referenceId === inv.id;
          const isInvoiceNote = Boolean(inv.invoiceNumber && e.notes && e.notes.includes(inv.invoiceNumber));
          if ((isInvoiceRef || isInvoiceNote) && (e.entryType === "payment" || e.amount < 0)) {
            paidFromKhata += Math.abs(e.amount);
          }
        });
      } catch {}

      const totalPaid = Math.max(paidFromApi, paidFromKhata);
      setOutstanding(Math.max(0, inv.totalAmount - totalPaid));
    } catch {
      setOutstanding(inv.totalAmount);
    }
  };

  useEffect(() => {
    if (view === "detail" && selectedInvoice) {
      fetchOutstandingBalance(selectedInvoice);
    }
  }, [view, selectedInvoice?.id, selectedInvoice?.status]);

  // Fetch List
  const fetchInvoicesList = async (p = 1, q = search, s = statusFilter, append = false) => {
    setLoading(true);
    try {
      const res = await listInvoices(p, 10, s || undefined, q || undefined);
      const mappedInvoices = await Promise.all(
        res.data.map(async (inv) => {
          if (inv.status === "draft" || inv.status === "paid") {
            return { ...inv, outstandingAmount: inv.status === "paid" ? 0 : inv.totalAmount };
          }
          try {
            let paidFromApi = 0;
            try {
              const payList = await listInvoicePayments(inv.id);
              paidFromApi = payList.reduce((sum, p) => sum + (p.amount || 0), 0);
            } catch {}

            let paidFromKhata = 0;
            try {
              const ledger = await getKhataLedger(inv.customerId);
              (ledger.entries || []).forEach((e) => {
                const isInvoiceRef = e.referenceType === "invoice" && e.referenceId === inv.id;
                const isInvoiceNote = Boolean(inv.invoiceNumber && e.notes && e.notes.includes(inv.invoiceNumber));
                if ((isInvoiceRef || isInvoiceNote) && (e.entryType === "payment" || e.amount < 0)) {
                  paidFromKhata += Math.abs(e.amount);
                }
              });
            } catch {}

            const totalPaid = Math.max(paidFromApi, paidFromKhata);
            const pending = Math.max(0, inv.totalAmount - totalPaid);
            return { ...inv, outstandingAmount: pending };
          } catch {
            return inv;
          }
        })
      );

      if (append) {
        setInvoices((prev) => [...prev, ...mappedInvoices]);
      } else {
        setInvoices(mappedInvoices);
      }
      setTotal(res.meta.total);
    } catch {
      Alert.alert("Error", "Failed to load invoices.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (view === "list") {
      fetchInvoicesList(1, search, statusFilter, false);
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
    fetchInvoicesList(1, search, statusFilter, false);
    setPage(1);
  };

  const handleLoadMore = () => {
    if (invoices.length < total && !loading) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchInvoicesList(nextPage, search, statusFilter, true);
    }
  };

  // Setup Form
  const openCreateForm = async () => {
    setSelectedCustomerId("");
    setSelectedCustomer(null);
    setCustomerSearch("");
    setInvoiceDate(new Date().toISOString().split("T")[0]);

    const future = new Date();
    future.setDate(future.getDate() + 15);
    setDueDate(future.toISOString().split("T")[0]);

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
      const cList = await listCustomers(1, 100);
      setCustomers(cList.data);

      let walkIn = cList.data.find(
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
          if (cList.data.length > 0) {
            walkIn = cList.data[0];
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

  const openEditForm = async (inv: Invoice) => {
    setError(undefined);
    setShowAdvancedDetails(false);
    try {
      const cList = await listCustomers(1, 100);
      setCustomers(cList.data);
      const profile = await getCompanyProfile();
      setCompanyState(profile.state);

      setSelectedCustomerId(inv.customerId);
      const matched = cList.data.find((c) => c.id === inv.customerId);
      setSelectedCustomer(matched || null);
      setCustomerSearch("");
      setInvoiceDate(inv.invoiceDate.split("T")[0]);
      setDueDate(inv.dueDate.split("T")[0]);
      setPlaceOfSupply(inv.placeOfSupply);
      setNotes(inv.notes || "");

      const items = inv.items.map((i) => ({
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
      Alert.alert("Error", "Failed to load invoice configuration.");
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

  // Product Lookup
  const searchProductsLookup = async (customQuery?: string) => {
    const query = customQuery !== undefined ? customQuery : productSearch;
    setLookupLoading(true);
    try {
      const res = await listProducts(1, 100, query.trim() || undefined);
      setFoundProducts(res.data);
    } catch {
      Alert.alert("Error", "Product lookup failed.");
    } finally {
      setLookupLoading(false);
    }
  };

  useEffect(() => {
    if (productModalOpen) {
      searchProductsLookup("");
    }
  }, [productModalOpen]);

  const addProductToLineItems = (prod: Product) => {
    if (!prod.hsnSacCode || !prod.hsnSacCode.trim()) {
      Alert.alert("Error", `Cannot add product '${prod.name}': HSN/SAC code is mandatory on invoice line items.`);
      return;
    }
    
    setLineItems((prev) => {
      const existingIdx = prev.findIndex((item) => item.productId === prod.id);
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
            productId: prod.id,
            productName: prod.name,
            productSku: prod.sku,
            productUom: prod.unitOfMeasure,
            hsnSacCode: prod.hsnSacCode || "",
            gstRate: prod.gstRate,
            quantity: 1,
            unitPrice: prod.sellingPrice || 0,
            discount: 0,
          },
        ];
      }
    });

    setProductModalOpen(false);
    setProductSearch("");
    setFoundProducts([]);
  };

  // Barcode Scanner Handler (matches Product module scanner logic)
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
        Alert.alert("Error", `Cannot add product '${matchedProduct.name}': HSN/SAC code is mandatory on invoice line items.`);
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
      Alert.alert("Success", `Added product '${matchedProduct.name}' to invoice.`);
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
  const isIntrastate = placeOfSupply.toLowerCase().trim() === companyState.toLowerCase().trim();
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

  const cgst = isIntrastate ? totalTax / 2 : 0;
  const sgst = isIntrastate ? totalTax / 2 : 0;
  const igst = !isIntrastate ? totalTax : 0;
  const grandTotal = subtotal + totalTax - totalDiscount;

  const validateAndPreparePayload = () => {
    if (!selectedCustomerId) {
      Alert.alert("Error", "Please select a customer.");
      return null;
    }
    if (lineItems.length === 0) {
      Alert.alert("Error", "Please add at least one line item.");
      return null;
    }
    const missingHsn = lineItems.find((item) => !item.hsnSacCode || !item.hsnSacCode.trim());
    if (missingHsn) {
      Alert.alert("Error", `HSN/SAC code is mandatory for product '${missingHsn.productName}'.`);
      return null;
    }

    const parseDateSafely = (val: string): string | null => {
      if (!val) return null;
      const d = new Date(val);
      return isNaN(d.getTime()) ? null : d.toISOString();
    };

    const isoInvoiceDate = parseDateSafely(invoiceDate);
    if (!isoInvoiceDate) {
      setError("Please specify a valid invoice date.");
      return null;
    }

    const isoDueDate = parseDateSafely(dueDate);
    if (!isoDueDate) {
      setError("Please specify a valid due date.");
      return null;
    }

    return {
      customerId: selectedCustomerId,
      invoiceDate: isoInvoiceDate,
      dueDate: isoDueDate,
      placeOfSupply,
      notes: notes || undefined,
      items: lineItems.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discount: item.discount,
      })),
    };
  };

  const handleSaveInvoice = async () => {
    const payload = validateAndPreparePayload();
    if (!payload) return;

    setActionLoading(true);
    try {
      if (view === "edit" && selectedInvoice) {
        await updateInvoice(selectedInvoice.id, payload);
        Alert.alert("Success", "Draft invoice updated successfully.");
      } else {
        await createInvoice(payload);
        Alert.alert("Success", "Draft invoice saved successfully.");
      }
      fetchInvoicesList(1, search, statusFilter, false);
      setView("list");
    } catch (err: any) {
      setError(getApiFailure(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleFinalizeDirectly = async () => {
    const payload = validateAndPreparePayload();
    if (!payload) return;

    setActionLoading(true);
    try {
      let inv: Invoice;
      if (view === "edit" && selectedInvoice) {
        inv = await updateInvoice(selectedInvoice.id, payload);
      } else {
        inv = await createInvoice(payload);
      }

      const finalized = await finalizeInvoice(inv.id);
      Alert.alert("Success", "Invoice finalized successfully. Stock deducted and posted to Khata.");
      fetchInvoicesList(1, search, statusFilter, false);
      setView("list");
    } catch (err: any) {
      setError(getApiFailure(err));
    } finally {
      setActionLoading(false);
    }
  };

  // Actions
  const handleViewInvoiceDetails = async (id: string) => {
    setLoading(true);
    try {
      const res = await getInvoice(id);
      setSelectedInvoice(res);
      setView("detail");
    } catch {
      Alert.alert("Error", "Failed to retrieve invoice details.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialInvoiceId) {
      handleViewInvoiceDetails(initialInvoiceId);
      if (onClearInitialInvoiceId) {
        onClearInitialInvoiceId();
      }
    }
  }, [initialInvoiceId]);

  const handleFinalizeInvoice = async () => {
    if (!selectedInvoice) return;
    Alert.alert(
      "Confirm",
      "Are you sure you want to finalize this invoice? Once finalized, stock will be deducted, Khata debited, and items locked.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Finalize",
          onPress: async () => {
            setActionLoading(true);
            try {
              const res = await finalizeInvoice(selectedInvoice.id);
              setSelectedInvoice(res);
              fetchOutstandingBalance(res);
              Alert.alert("Success", "Invoice finalized successfully.");
            } catch (err: any) {
              const errMsg = getApiFailure(err);
              Alert.alert("Failure", errMsg);
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleDeleteDraft = async (id: string) => {
    Alert.alert(
      "Confirm Delete",
      "Are you sure you want to delete this draft invoice?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteInvoice(id);
              Alert.alert("Success", "Draft deleted.");
              fetchInvoicesList(1, search, statusFilter, false);
            } catch {
              Alert.alert("Error", "Delete failed.");
            }
          },
        },
      ]
    );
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
            <Text style={styles.headerTitle}>Invoices</Text>
          </View>
          <TouchableOpacity onPress={openCreateForm} style={styles.createBtn}>
            <Plus size={16} color="#FFF" />
            <Text style={styles.createBtnText}>New</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Main content switches */}
      {view === "list" && (
        <View style={{ flex: 1 }}>
          {/* Search bar & Filters */}
          <View style={styles.searchContainer}>
            <View style={styles.searchWrapper}>
              <Search size={18} color="#94A3B8" style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search invoices..."
                value={search}
                onChangeText={setSearch}
              />
            </View>
          </View>

          {loading && invoices.length === 0 ? (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color="#2563EB" />
            </View>
          ) : (
            <FlatList
              data={invoices}
              keyExtractor={(item) => item.id}
              refreshing={refreshing}
              onRefresh={handleRefresh}
              onEndReached={handleLoadMore}
              onEndReachedThreshold={0.2}
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  <FileText size={40} color="#94A3B8" />
                  <Text style={styles.emptyText}>No Invoices found.</Text>
                </View>
              }
              renderItem={({ item }) => (
                <TouchableOpacity
                  onPress={() => handleViewInvoiceDetails(item.id)}
                  style={styles.card}
                >
                  <View style={styles.cardHeader}>
                    <Text style={styles.cardTitle}>
                      {item.invoiceNumber || "Draft Invoice"}
                    </Text>
                    <View
                      style={[
                        styles.badge,
                        item.status === "draft"
                          ? styles.badgeDraft
                          : item.status === "finalized"
                            ? styles.badgeSent
                            : styles.badgePaid,
                      ]}
                    >
                      <Text style={styles.badgeText}>{item.status.toUpperCase()}</Text>
                    </View>
                  </View>
                  <Text style={styles.cardCustomer}>{item.customerName}</Text>
                  <View style={styles.cardFooter}>
                    <Text style={styles.cardDate}>
                      Date: {new Date(item.invoiceDate).toLocaleDateString()}
                    </Text>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text style={styles.cardAmount}>
                        Total: ₹{item.totalAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </Text>
                      {item.status !== "draft" && item.status !== "paid" && (
                        <Text style={{ fontSize: 11, color: "#DC2626", fontWeight: "700", marginTop: 2 }}>
                          Pending: ₹{(item.outstandingAmount ?? item.totalAmount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </Text>
                      )}
                    </View>
                  </View>
                  {item.status === "draft" && (
                    <View style={styles.cardActions}>
                      <TouchableOpacity
                        onPress={() => openEditForm(item)}
                        style={styles.cardActionBtn}
                      >
                        <Edit2 size={14} color="#D97706" />
                        <Text style={[styles.cardActionText, { color: "#D97706" }]}>Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleDeleteDraft(item.id)}
                        style={styles.cardActionBtn}
                      >
                        <Trash2 size={14} color="#DC2626" />
                        <Text style={[styles.cardActionText, { color: "#DC2626" }]}>Delete</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </TouchableOpacity>
              )}
            />
          )}
        </View>
      )}

      {(view === "create" || view === "edit") && (
        <View style={{ flex: 1, backgroundColor: "#F8FAFC" }}>
          {/* Top Form Header */}
          <View style={styles.formHeader}>
            <TouchableOpacity onPress={() => setView("list")} style={styles.backBtn}>
              <ArrowLeft size={20} color="#0F172A" />
            </TouchableOpacity>
            <Text style={styles.formHeaderTitle}>
              {view === "create" ? "New Invoice" : "Edit Invoice"}
            </Text>
            <TouchableOpacity onPress={handleSaveInvoice} disabled={actionLoading}>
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

              {isIntrastate ? (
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
                onPress={handleFinalizeDirectly}
              >
                <Text style={styles.finalizeCtaText}>
                  {actionLoading ? "Processing..." : "Finalize Invoice"}
                </Text>
              </TouchableOpacity>
              <Text style={styles.ctaSubtext}>Deducts stock · posts to Khata</Text>
            </View>

            {/* COLLAPSIBLE ADDITIONAL DETAILS (Dates, Place of Supply, Notes) */}
            <TouchableOpacity
              style={styles.advancedToggleHeader}
              onPress={() => setShowAdvancedDetails(!showAdvancedDetails)}
            >
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <SlidersHorizontal size={14} color="#64748B" style={{ marginRight: 6 }} />
                <Text style={styles.advancedToggleTitle}>Invoice Dates & Details</Text>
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
                    <Text style={styles.formLabel}>Invoice Date</Text>
                    <TextInput
                      style={styles.formInput}
                      value={invoiceDate}
                      onChangeText={setInvoiceDate}
                      placeholder="YYYY-MM-DD"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.formLabel}>Due Date</Text>
                    <TextInput
                      style={styles.formInput}
                      value={dueDate}
                      onChangeText={setDueDate}
                      placeholder="YYYY-MM-DD"
                    />
                  </View>
                </View>

                <Text style={styles.formLabel}>Notes & Terms</Text>
                <TextInput
                  style={[styles.formInput, { height: 60 }]}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Terms, payment instructions..."
                  multiline
                />
              </View>
            )}
          </ScrollView>
        </View>
      )}

      {view === "detail" && selectedInvoice && (
        <ScrollView style={styles.detailContainer}>
          <TouchableOpacity onPress={() => setView("list")} style={styles.backLink}>
            <Text style={styles.backLinkText}>← Back to Invoices</Text>
          </TouchableOpacity>

          <View style={styles.detailCard}>
            <View style={styles.detailHeader}>
              <Text style={styles.detailTitle}>
                {selectedInvoice.invoiceNumber || "Draft Invoice"}
              </Text>
              <Text style={styles.detailStatus}>
                Status: {selectedInvoice.status.toUpperCase()}
              </Text>
            </View>
            <Text style={styles.detailText}>Customer: {selectedInvoice.customerName}</Text>
            <Text style={styles.detailText}>Supply State: {selectedInvoice.placeOfSupply}</Text>
            <Text style={styles.detailText}>
              Date: {new Date(selectedInvoice.invoiceDate).toLocaleDateString()}
            </Text>
            <Text style={styles.detailText}>
              Due Date: {new Date(selectedInvoice.dueDate).toLocaleDateString()}
            </Text>

            <View style={styles.detailDivider} />

            <Text style={[styles.sectionTitle, { marginBottom: 8 }]}>Items</Text>
            {selectedInvoice.items.map((item) => (
              <View key={item.id} style={styles.detailItemRow}>
                <View>
                  <Text style={styles.detailItemName}>{item.productName}</Text>
                  <Text style={styles.detailItemSku}>SKU: {item.productSku}</Text>
                </View>
                <Text style={styles.detailItemPrice}>
                  {item.quantity} x ₹{item.unitPrice.toFixed(2)} = ₹{item.total.toFixed(2)}
                </Text>
              </View>
            ))}

            <View style={styles.detailDivider} />

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Subtotal:</Text>
              <Text style={styles.summaryValue}>₹{selectedInvoice.subtotal.toFixed(2)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Tax Amount:</Text>
              <Text style={styles.summaryValue}>₹{(selectedInvoice.cgst + selectedInvoice.sgst + selectedInvoice.igst).toFixed(2)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { fontWeight: "700" }]}>Total:</Text>
              <Text style={[styles.summaryValue, { fontWeight: "700", color: "#2563EB" }]}>₹{selectedInvoice.totalAmount.toFixed(2)}</Text>
            </View>
          </View>

          {/* Action Row */}
          <View style={styles.detailActions}>
            {selectedInvoice.status === "draft" ? (
              <TouchableOpacity
                onPress={handleFinalizeInvoice}
                disabled={actionLoading}
                style={[styles.btn, styles.btnPri, { flex: 1 }]}
              >
                <Text style={styles.btnPriText}>Finalize & Lock</Text>
              </TouchableOpacity>
            ) : (
              <View style={{ gap: 8 }}>
                {selectedInvoice.status !== "paid" && (
                  <TouchableOpacity
                    onPress={() => setPaymentModalOpen(true)}
                    style={[styles.btn, styles.btnPri]}
                  >
                    <Text style={styles.btnPriText}>Record Payment (Outstanding: ₹{outstanding.toFixed(2)})</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => setReturnModalOpen(true)}
                  style={[styles.btn, styles.btnSec, { borderColor: "#E11D48", marginRight: 0 }]}
                >
                  <Text style={[styles.btnSecText, { color: "#E11D48" }]}>Return Items</Text>
                </TouchableOpacity>
                <View style={styles.shareButtonsGrid}>
                  <TouchableOpacity
                    onPress={() => handleOpenShare("email")}
                    disabled={actionLoading}
                    style={[styles.btn, styles.btnSec, { flex: 1, marginRight: 8 }]}
                  >
                    <Text style={styles.btnSecText}>Email Invoice</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleOpenShare("whatsapp")}
                    disabled={actionLoading}
                    style={[styles.btn, styles.btnSec, { flex: 1 }]}
                  >
                    <Text style={styles.btnSecText}>WhatsApp Invoice</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </ScrollView>
      )}

      {/* Barcode Scanner Modal (Identical implementation as Product module) */}
      <Modal visible={scanModalOpen} animationType="slide" transparent={false}>
        <SafeAreaView style={styles.scannerFullScreen}>
          {/* Header */}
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

          {/* Camera Viewfinder or Permission Request */}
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
                  {/* Reticle Overlay */}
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

          {/* Manual Input Fallback */}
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
              <TouchableOpacity onPress={() => searchProductsLookup()} style={styles.modalSearchBtn}>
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

      {selectedInvoice && (
        <ShareModal
          isOpen={shareModalOpen}
          onClose={() => setShareModalOpen(false)}
          channel={shareChannel}
          defaultRecipient={shareRecipient}
          documentType="invoice"
          documentId={selectedInvoice.id}
        />
      )}
      {selectedInvoice && (
        <PaymentModal
          isOpen={paymentModalOpen}
          onClose={() => setPaymentModalOpen(false)}
          invoice={selectedInvoice}
          outstanding={outstanding}
          onSuccess={async () => {
            try {
              const payList = await listInvoicePayments(selectedInvoice.id);
              const totalPaid = payList.reduce((sum, p) => sum + p.amount, 0);
              setOutstanding(Math.max(0, selectedInvoice.totalAmount - totalPaid));
              if (selectedInvoice.totalAmount - totalPaid <= 0) {
                selectedInvoice.status = "paid";
              } else if (totalPaid > 0) {
                selectedInvoice.status = "partially_paid";
              }
              setSelectedInvoice({ ...selectedInvoice });
            } catch {}
          }}
        />
      )}
      {selectedInvoice && (
        <ReturnModal
          isOpen={returnModalOpen}
          onClose={() => setReturnModalOpen(false)}
          invoice={selectedInvoice}
          onSuccess={() => {
            // refresh invoice state
          }}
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
  sectionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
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
  searchContainer: {
    padding: 12,
  },
  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 8,
    paddingHorizontal: 10,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    height: 38,
    fontSize: 14,
    color: "#334155",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 40,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyText: {
    marginTop: 12,
    color: "#64748B",
    fontSize: 14,
  },
  card: {
    backgroundColor: "#FFF",
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 14,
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
    marginBottom: 4,
  },
  cardTitle: {
    fontWeight: "700",
    fontSize: 14,
    color: "#1E293B",
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeDraft: {
    backgroundColor: "#FEF3C7",
  },
  badgeSent: {
    backgroundColor: "#DBEAFE",
  },
  badgePaid: {
    backgroundColor: "#D1FAE5",
  },
  badgeText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#374151",
  },
  cardCustomer: {
    fontSize: 13,
    color: "#475569",
    marginBottom: 8,
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardDate: {
    fontSize: 11,
    color: "#64748B",
  },
  cardAmount: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
  },
  cardActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    borderTopWidth: 1,
    borderColor: "#F1F5F9",
    paddingTop: 10,
    marginTop: 10,
  },
  cardActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    marginLeft: 16,
  },
  cardActionText: {
    fontSize: 12,
    fontWeight: "600",
    marginLeft: 4,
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
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  summaryLabel: {
    fontSize: 12,
    color: "#475569",
  },
  summaryValue: {
    fontSize: 12,
    fontWeight: "600",
    color: "#1E293B",
  },
  btn: {
    height: 40,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },
  btnSec: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    flex: 1,
    marginRight: 10,
  },
  btnSecText: {
    color: "#475569",
    fontWeight: "600",
    fontSize: 13,
  },
  btnPri: {
    backgroundColor: "#2563EB",
    flex: 1,
  },
  btnPriText: {
    color: "#FFF",
    fontWeight: "600",
    fontSize: 13,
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
    borderRadius: 8,
    padding: 16,
  },
  detailHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  detailTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1E293B",
  },
  detailStatus: {
    fontSize: 11,
    color: "#64748B",
  },
  detailText: {
    fontSize: 13,
    color: "#475569",
    marginBottom: 4,
  },
  detailDivider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 12,
  },
  detailItemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  detailItemName: {
    fontWeight: "600",
    fontSize: 13,
    color: "#334155",
  },
  detailItemSku: {
    fontSize: 11,
    color: "#94A3B8",
  },
  detailItemPrice: {
    fontSize: 12,
    color: "#475569",
  },
  detailActions: {
    marginTop: 20,
    marginBottom: 40,
  },
  shareButtonsGrid: {
    flexDirection: "row",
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
  // Scanner Styles (identical to product module)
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
