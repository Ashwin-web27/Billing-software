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
  listInvoices,
  getInvoice,
  createInvoice,
  updateInvoice,
  deleteInvoice,
  finalizeInvoice,
  listCustomers,
  listProducts,
  getCompanyProfile,
  getApiFailure,
  type Invoice,
  type Customer,
  type Product,
  listInvoicePayments,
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
}: {
  onOpenMenu?: () => void;
  initialInvoiceId?: string;
  onClearInitialInvoiceId?: () => void;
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

  // Product Lookup States
  const [productSearch, setProductSearch] = useState("");
  const [foundProducts, setFoundProducts] = useState<Product[]>([]);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [productModalOpen, setProductModalOpen] = useState(false);

  const [error, setError] = useState<string>();
  const [actionLoading, setActionLoading] = useState(false);

  // Fetch List
  const fetchInvoicesList = async (p = 1, q = search, s = statusFilter, append = false) => {
    setLoading(true);
    try {
      const res = await listInvoices(p, 10, s || undefined, q || undefined);
      if (append) {
        setInvoices((prev) => [...prev, ...res.data]);
      } else {
        setInvoices(res.data);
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
    setInvoiceDate(new Date().toISOString().split("T")[0]);
    
    const future = new Date();
    future.setDate(future.getDate() + 15);
    setDueDate(future.toISOString().split("T")[0]);
    
    setPlaceOfSupply("");
    setNotes("");
    setLineItems([]);
    setError(undefined);

    try {
      const cList = await listCustomers(1, 100);
      setCustomers(cList.data);
      const profile = await getCompanyProfile();
      setCompanyState(profile.state);
      setPlaceOfSupply(profile.state);
      setView("create");
    } catch {
      Alert.alert("Error", "Failed to load customers list.");
    }
  };

  const openEditForm = async (inv: Invoice) => {
    setError(undefined);
    try {
      const cList = await listCustomers(1, 100);
      setCustomers(cList.data);
      const profile = await getCompanyProfile();
      setCompanyState(profile.state);

      setSelectedCustomerId(inv.customerId);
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
  const searchProductsLookup = async () => {
    if (!productSearch.trim()) return;
    setLookupLoading(true);
    try {
      const res = await listProducts(1, 10, productSearch);
      setFoundProducts(res.data);
    } catch {
      Alert.alert("Error", "Product lookup failed.");
    } finally {
      setLookupLoading(false);
    }
  };

  const addProductToLineItems = (prod: Product) => {
    if (!prod.hsnSacCode || !prod.hsnSacCode.trim()) {
      Alert.alert("Error", `Cannot add product '${prod.name}': HSN/SAC code is mandatory on invoice line items.`);
      return;
    }
    if (lineItems.some((item) => item.productId === prod.id)) {
      Alert.alert("Notice", "Product already added.");
      return;
    }
    const newItem: LineItemInput = {
      productId: prod.id,
      productName: prod.name,
      productSku: prod.sku,
      productUom: prod.unitOfMeasure,
      hsnSacCode: prod.hsnSacCode || "",
      gstRate: prod.gstRate,
      quantity: 1,
      unitPrice: prod.sellingPrice || 0,
      discount: 0,
    };
    setLineItems((prev) => [...prev, newItem]);
    setProductModalOpen(false);
    setProductSearch("");
    setFoundProducts([]);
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
  const grandTotal = (subtotal + totalTax) - totalDiscount;

  const handleSaveInvoice = async () => {
    if (!selectedCustomerId) {
      Alert.alert("Error", "Please select a customer.");
      return;
    }
    if (lineItems.length === 0) {
      Alert.alert("Error", "Please add at least one line item.");
      return;
    }
    const missingHsn = lineItems.find((item) => !item.hsnSacCode || !item.hsnSacCode.trim());
    if (missingHsn) {
      Alert.alert("Error", `HSN/SAC code is mandatory for product '${missingHsn.productName}'.`);
      return;
    }

    const parseDateSafely = (val: string): string | null => {
      if (!val) return null;
      const d = new Date(val);
      return isNaN(d.getTime()) ? null : d.toISOString();
    };

    const isoInvoiceDate = parseDateSafely(invoiceDate);
    if (!isoInvoiceDate) {
      setError("Please specify a valid invoice date.");
      return;
    }

    const isoDueDate = parseDateSafely(dueDate);
    if (!isoDueDate) {
      setError("Please specify a valid due date.");
      return;
    }

    setActionLoading(true);
    const payload = {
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

    try {
      if (view === "edit" && selectedInvoice) {
        await updateInvoice(selectedInvoice.id, payload);
        Alert.alert("Success", "Draft invoice updated successfully.");
      } else {
        await createInvoice(payload);
        Alert.alert("Success", "Draft invoice saved successfully.");
      }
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
    <SafeAreaView style={styles.container}>
      {/* Header bar */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {onOpenMenu && (
            <TouchableOpacity onPress={onOpenMenu} style={styles.menuBtn}>
              <Menu size={22} color="#1E293B" />
            </TouchableOpacity>
          )}
          <Text style={styles.headerTitle}>Invoices</Text>
        </View>
        {view === "list" && (
          <TouchableOpacity onPress={openCreateForm} style={styles.createBtn}>
            <Plus size={16} color="#FFF" />
            <Text style={styles.createBtnText}>New</Text>
          </TouchableOpacity>
        )}
      </View>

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
                    <Text style={styles.cardAmount}>
                      ₹{item.totalAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </Text>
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
        <ScrollView style={styles.formContainer}>
          {error && (
            <View style={styles.errorAlert}>
              <AlertCircle size={18} color="#DC2626" />
              <Text style={styles.errorAlertText}>{error}</Text>
            </View>
          )}

          {/* Customer Dropdown */}
          <Text style={styles.formLabel}>Customer</Text>
          <View style={styles.pickerContainer}>
            <FlatList
              horizontal
              data={customers}
              keyExtractor={(c) => c.id}
              showsHorizontalScrollIndicator={false}
              renderItem={({ item }) => (
                <TouchableOpacity
                  onPress={() => handleCustomerChange(item.id)}
                  style={[
                    styles.customerSelectCard,
                    selectedCustomerId === item.id && styles.customerSelectCardActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.customerSelectText,
                      selectedCustomerId === item.id && styles.customerSelectTextActive,
                    ]}
                  >
                    {item.name}
                  </Text>
                </TouchableOpacity>
              )}
            />
          </View>

          {/* Place of Supply */}
          <Text style={styles.formLabel}>Place of Supply (State)</Text>
          <TextInput
            style={styles.formInput}
            value={placeOfSupply}
            onChangeText={setPlaceOfSupply}
            placeholder="e.g. Maharashtra"
          />

          {/* Notes */}
          <Text style={styles.formLabel}>Notes & Terms</Text>
          <TextInput
            style={[styles.formInput, { height: 60 }]}
            value={notes}
            onChangeText={setNotes}
            placeholder="Terms, bank account info..."
            multiline
          />

          {/* Line items section */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Line Items</Text>
            <TouchableOpacity
              onPress={() => setProductModalOpen(true)}
              style={styles.addButton}
            >
              <Plus size={14} color="#FFF" />
              <Text style={styles.addButtonText}>Add Product</Text>
            </TouchableOpacity>
          </View>

          {lineItems.map((item, idx) => (
            <View key={item.productId} style={styles.lineItemCard}>
              <View style={styles.lineItemHeader}>
                <Text style={styles.lineItemName}>{item.productName}</Text>
                <TouchableOpacity onPress={() => removeLineItem(idx)}>
                  <Trash2 size={16} color="#DC2626" />
                </TouchableOpacity>
              </View>
              <View style={styles.lineItemInputs}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={styles.inputLabelSub}>Qty</Text>
                  <TextInput
                    style={styles.subInput}
                    value={String(item.quantity)}
                    onChangeText={(val) => updateLineItem(idx, { quantity: parseFloat(val) || 0 })}
                    keyboardType="numeric"
                  />
                </View>
                <View style={{ flex: 1.5, marginRight: 8 }}>
                  <Text style={styles.inputLabelSub}>Price (₹)</Text>
                  <TextInput
                    style={styles.subInput}
                    value={String(item.unitPrice)}
                    onChangeText={(val) => updateLineItem(idx, { unitPrice: parseFloat(val) || 0 })}
                    keyboardType="numeric"
                  />
                </View>
                <View style={{ flex: 1.5 }}>
                  <Text style={styles.inputLabelSub}>Disc (₹)</Text>
                  <TextInput
                    style={styles.subInput}
                    value={String(item.discount)}
                    onChangeText={(val) => updateLineItem(idx, { discount: parseFloat(val) || 0 })}
                    keyboardType="numeric"
                  />
                </View>
              </View>
            </View>
          ))}

          {/* Form Summary Card */}
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Totals Summary</Text>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Subtotal (Taxable):</Text>
              <Text style={styles.summaryValue}>₹{subtotal.toFixed(2)}</Text>
            </View>
            {isIntrastate ? (
              <>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>CGST (9% / State):</Text>
                  <Text style={styles.summaryValue}>₹{cgst.toFixed(2)}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>SGST (9% / State):</Text>
                  <Text style={styles.summaryValue}>₹{sgst.toFixed(2)}</Text>
                </View>
              </>
            ) : (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>IGST (Interstate):</Text>
                <Text style={styles.summaryValue}>₹{igst.toFixed(2)}</Text>
              </View>
            )}
            <View style={[styles.summaryRow, { borderTopWidth: 1, borderColor: "#E2E8F0", paddingTop: 8, marginTop: 8 }]}>
              <Text style={[styles.summaryLabel, { fontWeight: "700" }]}>Grand Total:</Text>
              <Text style={[styles.summaryValue, { fontWeight: "700", color: "#2563EB" }]}>₹{grandTotal.toFixed(2)}</Text>
            </View>
          </View>

          {/* Form Actions */}
          <View style={styles.formActions}>
            <TouchableOpacity onPress={() => setView("list")} style={[styles.btn, styles.btnSec]}>
              <Text style={styles.btnSecText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleSaveInvoice} disabled={actionLoading} style={[styles.btn, styles.btnPri]}>
              <Text style={styles.btnPriText}>
                {actionLoading ? "Saving..." : "Save Draft"}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}

      {view === "detail" && selectedInvoice && (
        <ScrollView style={styles.detailContainer}>
          <TouchableOpacity onPress={() => setView("list")} style={styles.backLink}>
            <Text style={styles.backLinkText}>← Back to Invoices</Text>
          </TouchableOpacity>

          {/* Load outstanding balance for payment logic */}
          <TouchableOpacity
            style={{ display: "none" }}
            onLayout={async () => {
              if (selectedInvoice && selectedInvoice.status !== "draft") {
                try {
                  const payList = await listInvoicePayments(selectedInvoice.id);
                  const totalPaid = payList.reduce((sum, p) => sum + p.amount, 0);
                  setOutstanding(Math.max(0, selectedInvoice.totalAmount - totalPaid));
                } catch {}
              }
            }}
          />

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
              <TouchableOpacity onPress={searchProductsLookup} style={styles.modalSearchBtn}>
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
    </SafeAreaView>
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
  formLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 6,
  },
  pickerContainer: {
    marginBottom: 12,
    height: 38,
  },
  customerSelectCard: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 20,
    marginRight: 8,
  },
  customerSelectCardActive: {
    backgroundColor: "#2563EB",
    borderColor: "#2563EB",
  },
  customerSelectText: {
    fontSize: 12,
    color: "#475569",
  },
  customerSelectTextActive: {
    color: "#FFF",
    fontWeight: "600",
  },
  formInput: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 6,
    height: 38,
    paddingHorizontal: 10,
    marginBottom: 14,
    fontSize: 13,
    color: "#334155",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2563EB",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 4,
  },
  addButtonText: {
    color: "#FFF",
    fontSize: 11,
    fontWeight: "600",
    marginLeft: 4,
  },
  lineItemCard: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
  },
  lineItemHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  lineItemName: {
    fontWeight: "600",
    fontSize: 13,
    color: "#1E293B",
  },
  lineItemInputs: {
    flexDirection: "row",
  },
  inputLabelSub: {
    fontSize: 10,
    color: "#64748B",
    marginBottom: 3,
  },
  subInput: {
    borderWidth: 1,
    borderColor: "#E2E8F0",
    height: 32,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 0,
    fontSize: 12,
    color: "#334155",
    backgroundColor: "#FAFAFA",
  },
  summaryCard: {
    backgroundColor: "#F1F5F9",
    borderRadius: 8,
    padding: 12,
    marginTop: 16,
    marginBottom: 20,
  },
  summaryTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1E293B",
    marginBottom: 8,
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
  formActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 40,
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
});
