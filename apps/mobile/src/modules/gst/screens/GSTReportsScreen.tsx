import React, { useEffect, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Linking,
} from "react-native";
import {
  Menu,
  Calendar,
  ArrowRight,
  AlertCircle,
  Download,
  FileText,
  TrendingUp,
  ShoppingBag,
  Hash,
  Landmark,
  ArrowUpRight,
  ArrowDownRight,
  MapPin,
  Layers,
  Package,
  RefreshCw,
} from "lucide-react-native";
import {
  getGstr1Report,
  getGstr2Report,
  getHsnSummary,
  getGstSummary,
  downloadGstFile,
  getGstExportUrl,
  type GSTR1Response,
  type GSTR2Response,
  type HSNSummaryResponse,
  type GSTSummaryResponse,
} from "../../auth/api";
import { useAuthStore } from "../../auth/store";

type GSTReportType = "summary" | "gstr1" | "gstr2" | "hsn";

export function GSTReportsScreen({ onOpenMenu }: { onOpenMenu?: () => void }) {
  const session = useAuthStore((state) => state.session);
  const [activeTab, setActiveTab] = useState<GSTReportType>("summary");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [gstr1Data, setGstr1Data] = useState<GSTR1Response | null>(null);
  const [gstr2Data, setGstr2Data] = useState<GSTR2Response | null>(null);
  const [hsnData, setHsnData] = useState<HSNSummaryResponse | null>(null);
  const [summaryData, setSummaryData] = useState<GSTSummaryResponse | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchGstData = async () => {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const filters = {
        startDate: startDate ? new Date(startDate).toISOString() : undefined,
        endDate: endDate ? new Date(endDate + "T23:59:59").toISOString() : undefined,
      };

      if (activeTab === "summary") {
        const res = await getGstSummary(filters);
        setSummaryData(res);
      } else if (activeTab === "gstr1") {
        const res = await getGstr1Report(filters);
        setGstr1Data(res);
      } else if (activeTab === "gstr2") {
        const res = await getGstr2Report(filters);
        setGstr2Data(res);
      } else if (activeTab === "hsn") {
        const res = await getHsnSummary(filters);
        setHsnData(res);
      }
    } catch (err) {
      setError("Failed to fetch GST report data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGstData();
  }, [activeTab, startDate, endDate, session?.activeCompany.company_id]);

  const handleExport = async (reportType: "gstr1" | "gstr2" | "hsn", format: "csv" | "pdf") => {
    try {
      const filters = {
        startDate: startDate ? new Date(startDate).toISOString() : undefined,
        endDate: endDate ? new Date(endDate + "T23:59:59").toISOString() : undefined,
      };
      const exportUrl = getGstExportUrl(reportType, format, filters);
      const canOpen = await Linking.canOpenURL(exportUrl);
      if (canOpen) {
        await Linking.openURL(exportUrl);
      } else {
        await downloadGstFile(reportType, format, filters);
        Alert.alert("Success", `${reportType.toUpperCase()} ${format.toUpperCase()} generated successfully.`);
      }
    } catch {
      Alert.alert("Error", `Failed to download ${reportType.toUpperCase()} ${format.toUpperCase()}.`);
    }
  };

  const formatINR = (v: number) => `₹${v.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

  const tabConfig: { id: GSTReportType; label: string; icon: any }[] = [
    { id: "summary", label: "GST Computation", icon: Landmark },
    { id: "gstr1", label: "GSTR-1 Sales", icon: TrendingUp },
    { id: "gstr2", label: "GSTR-2 Purchases", icon: ShoppingBag },
    { id: "hsn", label: "HSN Summary", icon: Hash },
  ];

  const SectionTitle = ({ title, icon: Icon }: { title: string; icon: any }) => (
    <View style={s.sectionTitleRow}>
      <View style={s.sectionIconWrap}>
        <Icon size={14} color="#2563EB" />
      </View>
      <Text style={s.sectionTitleText}>{title}</Text>
    </View>
  );

  const StatKV = ({ label, value, color }: { label: string; value: string; color?: string }) => (
    <View style={s.statKVRow}>
      <Text style={s.statKVLabel}>{label}</Text>
      <Text style={[s.statKVValue, color ? { color } : undefined]}>{value}</Text>
    </View>
  );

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
          <Text style={s.title}>GST Returns & Filing</Text>
        </View>
        <TouchableOpacity onPress={fetchGstData} style={{ padding: 6 }}>
          <RefreshCw color="#64748B" size={18} />
        </TouchableOpacity>
      </View>

      {/* Tab Selector */}
      <View style={s.tabContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabsScroll}>
          {tabConfig.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[s.tabBtn, isActive && s.tabBtnActive]}
                onPress={() => setActiveTab(tab.id)}
              >
                <Icon size={14} color={isActive ? "#2563EB" : "#64748B"} />
                <Text style={[s.tabBtnText, isActive && s.tabBtnTextActive]}>{tab.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={s.scrollContent}>
        {/* Date Filters + Export */}
        <View style={s.filterCard}>
          <View style={s.filterRow}>
            <Calendar size={16} color="#64748B" />
            <Text style={s.filterLabel}>Tax Period (YYYY-MM-DD)</Text>
          </View>
          <View style={s.dateRow}>
            <TextInput
              style={s.dateInput}
              placeholder="Start Date"
              placeholderTextColor="#94A3B8"
              value={startDate}
              onChangeText={setStartDate}
            />
            <ArrowRight size={14} color="#94A3B8" />
            <TextInput
              style={s.dateInput}
              placeholder="End Date"
              placeholderTextColor="#94A3B8"
              value={endDate}
              onChangeText={setEndDate}
            />
          </View>
          {activeTab !== "summary" && (
            <View style={s.exportRow}>
              <TouchableOpacity
                style={s.btnSecondary}
                onPress={() => handleExport(activeTab as "gstr1" | "gstr2" | "hsn", "csv")}
              >
                <Download size={14} color="#475569" />
                <Text style={s.btnSecondaryText}>Export CSV</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.btnPrimary}
                onPress={() => handleExport(activeTab as "gstr1" | "gstr2" | "hsn", "pdf")}
              >
                <FileText size={14} color="white" />
                <Text style={s.btnPrimaryText}>Export PDF</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Loading */}
        {loading && (
          <View style={s.loadingContainer}>
            <ActivityIndicator size="large" color="#2563EB" />
            <Text style={s.loadingText}>Computing GST tax metrics...</Text>
          </View>
        )}

        {/* Error */}
        {error && !loading && (
          <View style={s.errorBanner}>
            <AlertCircle color="#EF4444" size={16} />
            <Text style={s.errorText}>{error}</Text>
          </View>
        )}

        {/* ── CONTENT ── */}
        {!loading && !error && (
          <View style={{ gap: 14 }}>
            {/* ═════ GST COMPUTATION SUMMARY ═════ */}
            {activeTab === "summary" && summaryData && (
              <View style={{ gap: 14 }}>
                {/* Output Tax Card */}
                <View style={[s.card, { borderTopColor: "#3B82F6", borderTopWidth: 3 }]}>
                  <View style={s.cardHeaderRow}>
                    <View style={[s.cardIcon, { backgroundColor: "#EFF6FF" }]}>
                      <ArrowUpRight size={16} color="#3B82F6" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.cardHeaderTitle}>Outward Supplies (Output Tax)</Text>
                      <Text style={s.cardHeaderSub}>Tax liability on sales invoices</Text>
                    </View>
                  </View>
                  <StatKV label="Taxable Sales Value" value={formatINR(summaryData.totalSalesTaxable)} />
                  <StatKV label="CGST Liability" value={formatINR(summaryData.totalSalesCgst)} />
                  <StatKV label="SGST Liability" value={formatINR(summaryData.totalSalesSgst)} />
                  <StatKV label="IGST Liability" value={formatINR(summaryData.totalSalesIgst)} />
                  <View style={s.totalRow}>
                    <Text style={s.totalLabel}>Total Output Tax</Text>
                    <Text style={[s.totalValue, { color: "#3B82F6" }]}>{formatINR(summaryData.totalSalesGst)}</Text>
                  </View>
                </View>

                {/* Input Tax Credit Card */}
                <View style={[s.card, { borderTopColor: "#10B981", borderTopWidth: 3 }]}>
                  <View style={s.cardHeaderRow}>
                    <View style={[s.cardIcon, { backgroundColor: "#ECFDF5" }]}>
                      <ArrowDownRight size={16} color="#10B981" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.cardHeaderTitle}>Inward Supplies (Input Tax Credit)</Text>
                      <Text style={s.cardHeaderSub}>ITC available from purchase orders</Text>
                    </View>
                  </View>
                  <StatKV label="Taxable Purchase Value" value={formatINR(summaryData.totalPurchaseTaxable)} />
                  <StatKV label="CGST Credit" value={formatINR(summaryData.totalPurchaseCgst)} />
                  <StatKV label="SGST Credit" value={formatINR(summaryData.totalPurchaseSgst)} />
                  <StatKV label="IGST Credit" value={formatINR(summaryData.totalPurchaseIgst)} />
                  <View style={s.totalRow}>
                    <Text style={s.totalLabel}>Total ITC Available</Text>
                    <Text style={[s.totalValue, { color: "#10B981" }]}>{formatINR(summaryData.totalPurchaseGst)}</Text>
                  </View>
                </View>

                {/* Net Liability Card */}
                <View style={[s.card, { backgroundColor: "#F8FAFC" }]}>
                  <View style={s.cardHeaderRow}>
                    <View style={[s.cardIcon, { backgroundColor: "#EFF6FF", borderWidth: 1, borderColor: "#BFDBFE" }]}>
                      <Landmark size={16} color="#2563EB" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.cardHeaderTitle, { fontSize: 14 }]}>Net GST Liability Payable</Text>
                      <Text style={s.cardHeaderSub}>Net = Max(Output − ITC, 0) per component</Text>
                    </View>
                  </View>
                  <StatKV label="CGST Payable" value={formatINR(summaryData.netCgstLiability)} />
                  <StatKV label="SGST Payable" value={formatINR(summaryData.netSgstLiability)} />
                  <StatKV label="IGST Payable" value={formatINR(summaryData.netIgstLiability)} />
                  <View style={[s.totalRow, { backgroundColor: "#EFF6FF", borderRadius: 8, padding: 12 }]}>
                    <Text style={[s.totalLabel, { fontSize: 14 }]}>Total Net Payable</Text>
                    <Text style={[s.totalValue, { fontSize: 18, color: "#2563EB" }]}>{formatINR(summaryData.netTotalLiability)}</Text>
                  </View>
                </View>
              </View>
            )}

            {/* ═════ GSTR-1 SALES REGISTER ═════ */}
            {activeTab === "gstr1" && gstr1Data && (
              <View style={{ gap: 16 }}>
                {/* Summary Stats */}
                <View style={s.statsGrid}>
                  <View style={[s.miniStat, { borderTopColor: "#3B82F6" }]}>
                    <Text style={s.miniStatLabel}>Invoices</Text>
                    <Text style={[s.miniStatValue, { color: "#2563EB" }]}>{gstr1Data.summary.total_invoices}</Text>
                  </View>
                  <View style={[s.miniStat, { borderTopColor: "#10B981" }]}>
                    <Text style={s.miniStatLabel}>Taxable</Text>
                    <Text style={[s.miniStatValue, { color: "#059669" }]}>₹{gstr1Data.summary.total_taxable_value.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</Text>
                  </View>
                  <View style={[s.miniStat, { borderTopColor: "#F59E0B" }]}>
                    <Text style={s.miniStatLabel}>Total GST</Text>
                    <Text style={[s.miniStatValue, { color: "#D97706" }]}>₹{(gstr1Data.summary.total_cgst + gstr1Data.summary.total_sgst + gstr1Data.summary.total_igst).toLocaleString("en-IN", { maximumFractionDigits: 0 })}</Text>
                  </View>
                </View>

                {/* B2B Invoices */}
                <SectionTitle title="B2B Invoices (Registered Persons)" icon={TrendingUp} />
                {(gstr1Data.b2b || []).length === 0 ? (
                  <Text style={s.emptyText}>No B2B outward supplies found.</Text>
                ) : (
                  (gstr1Data.b2b || []).map((r, i) => (
                    <View key={i} style={s.card}>
                      <View style={s.invoiceHeader}>
                        <Text style={s.invoiceNo}>{r.invoiceNumber}</Text>
                        <Text style={s.invoiceDate}>{new Date(r.invoiceDate).toLocaleDateString("en-IN")}</Text>
                      </View>
                      <Text style={s.customerName}>{r.customerName}</Text>
                      {r.customerGstin && <Text style={s.gstinChip}>{r.customerGstin}</Text>}
                      <View style={s.separator} />
                      <StatKV label="Place of Supply" value={r.placeOfSupply} />
                      <StatKV label="Taxable Value" value={`₹${r.taxableValue.toFixed(2)}`} />
                      <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                        <Text style={s.taxChip}>CGST ₹{r.cgst.toFixed(2)}</Text>
                        <Text style={s.taxChip}>SGST ₹{r.sgst.toFixed(2)}</Text>
                        <Text style={s.taxChip}>IGST ₹{r.igst.toFixed(2)}</Text>
                      </View>
                      <View style={s.totalRow}>
                        <Text style={s.totalLabel}>Total</Text>
                        <Text style={s.totalValue}>₹{r.totalAmount.toFixed(2)}</Text>
                      </View>
                    </View>
                  ))
                )}

                {/* B2C Invoices */}
                <SectionTitle title="B2C Invoices (Unregistered)" icon={ShoppingBag} />
                {(gstr1Data.b2c || []).length === 0 ? (
                  <Text style={s.emptyText}>No B2C outward supplies found.</Text>
                ) : (
                  (gstr1Data.b2c || []).map((r, i) => (
                    <View key={i} style={s.card}>
                      <View style={s.invoiceHeader}>
                        <Text style={s.invoiceNo}>{r.invoiceNumber}</Text>
                        <Text style={s.invoiceDate}>{new Date(r.invoiceDate).toLocaleDateString("en-IN")}</Text>
                      </View>
                      <Text style={s.customerName}>{r.customerName}</Text>
                      <View style={s.separator} />
                      <StatKV label="Place of Supply" value={r.placeOfSupply} />
                      <StatKV label="Taxable Value" value={`₹${r.taxableValue.toFixed(2)}`} />
                      <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                        <Text style={s.taxChip}>CGST ₹{r.cgst.toFixed(2)}</Text>
                        <Text style={s.taxChip}>SGST ₹{r.sgst.toFixed(2)}</Text>
                        <Text style={s.taxChip}>IGST ₹{r.igst.toFixed(2)}</Text>
                      </View>
                      <View style={s.totalRow}>
                        <Text style={s.totalLabel}>Total</Text>
                        <Text style={s.totalValue}>₹{r.totalAmount.toFixed(2)}</Text>
                      </View>
                    </View>
                  ))
                )}

                {/* State-wise Summary */}
                <SectionTitle title="State-wise Tax Summary" icon={MapPin} />
                {(gstr1Data.stateSummary || []).length === 0 ? (
                  <Text style={s.emptyText}>No state summary available.</Text>
                ) : (
                  (gstr1Data.stateSummary || []).map((r, i) => (
                    <View key={i} style={s.card}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                        <Text style={[s.cardHeaderTitle, { fontSize: 13 }]}>{r.state}</Text>
                        <View style={[s.supplyBadge, r.supplyType === "Intra-state" ? s.intraBadge : s.interBadge]}>
                          <Text style={[s.supplyBadgeText, r.supplyType === "Intra-state" ? { color: "#0369A1" } : { color: "#6B21A8" }]}>{r.supplyType}</Text>
                        </View>
                      </View>
                      <View style={s.separator} />
                      <StatKV label="Taxable Value" value={`₹${r.taxableValue.toFixed(2)}`} />
                      <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                        <Text style={s.taxChip}>CGST ₹{r.cgst.toFixed(2)}</Text>
                        <Text style={s.taxChip}>SGST ₹{r.sgst.toFixed(2)}</Text>
                        <Text style={s.taxChip}>IGST ₹{r.igst.toFixed(2)}</Text>
                      </View>
                      <View style={s.totalRow}>
                        <Text style={s.totalLabel}>Total</Text>
                        <Text style={s.totalValue}>₹{r.totalAmount.toFixed(2)}</Text>
                      </View>
                    </View>
                  ))
                )}

                {/* HSN Summary (Outward) */}
                <SectionTitle title="HSN/SAC Summary (Outward)" icon={Package} />
                {(gstr1Data.hsnSummary || []).length === 0 ? (
                  <Text style={s.emptyText}>No HSN outward summary.</Text>
                ) : (
                  (gstr1Data.hsnSummary || []).map((r, i) => (
                    <View key={i} style={s.card}>
                      <View style={s.invoiceHeader}>
                        <Text style={[s.invoiceNo, { fontFamily: undefined }]}>{r.hsnSacCode}</Text>
                        <Text style={{ fontSize: 11, color: "#64748B", fontWeight: "600" }}>{r.uom}</Text>
                      </View>
                      <Text style={{ fontSize: 12, color: "#475569", marginBottom: 4 }}>{r.description || "N/A"}</Text>
                      <View style={s.separator} />
                      <StatKV label="Quantity" value={String(r.totalQuantity)} />
                      <StatKV label="Taxable Value" value={`₹${r.taxableValue.toFixed(2)}`} />
                      <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                        <Text style={s.taxChip}>CGST ₹{r.cgst.toFixed(2)}</Text>
                        <Text style={s.taxChip}>SGST ₹{r.sgst.toFixed(2)}</Text>
                        <Text style={s.taxChip}>IGST ₹{r.igst.toFixed(2)}</Text>
                      </View>
                      <View style={s.totalRow}>
                        <Text style={s.totalLabel}>Total</Text>
                        <Text style={s.totalValue}>₹{r.totalAmount.toFixed(2)}</Text>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {/* ═════ GSTR-2 PURCHASE REGISTER ═════ */}
            {activeTab === "gstr2" && gstr2Data && (
              <View style={{ gap: 16 }}>
                {/* Summary Stats */}
                <View style={s.statsGrid}>
                  <View style={[s.miniStat, { borderTopColor: "#3B82F6" }]}>
                    <Text style={s.miniStatLabel}>Total POs</Text>
                    <Text style={[s.miniStatValue, { color: "#2563EB" }]}>{gstr2Data.summary.total_pos}</Text>
                  </View>
                  <View style={[s.miniStat, { borderTopColor: "#10B981" }]}>
                    <Text style={s.miniStatLabel}>Taxable</Text>
                    <Text style={[s.miniStatValue, { color: "#059669" }]}>₹{gstr2Data.summary.total_taxable_value.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</Text>
                  </View>
                  <View style={[s.miniStat, { borderTopColor: "#F59E0B" }]}>
                    <Text style={s.miniStatLabel}>Total GST</Text>
                    <Text style={[s.miniStatValue, { color: "#D97706" }]}>₹{(gstr2Data.summary.total_cgst + gstr2Data.summary.total_sgst + gstr2Data.summary.total_igst).toLocaleString("en-IN", { maximumFractionDigits: 0 })}</Text>
                  </View>
                </View>

                {/* PO Details */}
                <SectionTitle title="Inward Supplies Details" icon={ShoppingBag} />
                {gstr2Data.data.length === 0 ? (
                  <Text style={s.emptyText}>No inward supplies recorded.</Text>
                ) : (
                  gstr2Data.data.map((r, i) => (
                    <View key={i} style={s.card}>
                      <View style={s.invoiceHeader}>
                        <Text style={s.invoiceNo}>{r.poNumber}</Text>
                        <Text style={s.invoiceDate}>{new Date(r.poDate).toLocaleDateString("en-IN")}</Text>
                      </View>
                      <Text style={s.customerName}>{r.vendorName}</Text>
                      {r.vendorGstin && <Text style={s.gstinChip}>{r.vendorGstin}</Text>}
                      {!r.vendorGstin && <Text style={[s.gstinChip, { backgroundColor: "#FEF2F2", color: "#B91C1C" }]}>Unregistered</Text>}
                      <View style={s.separator} />
                      <StatKV label="State" value={r.state} />
                      <StatKV label="Taxable Value" value={`₹${r.taxableValue.toFixed(2)}`} />
                      <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                        <Text style={s.taxChip}>CGST ₹{r.cgst.toFixed(2)}</Text>
                        <Text style={s.taxChip}>SGST ₹{r.sgst.toFixed(2)}</Text>
                        <Text style={s.taxChip}>IGST ₹{r.igst.toFixed(2)}</Text>
                      </View>
                      <View style={s.totalRow}>
                        <Text style={s.totalLabel}>Total</Text>
                        <Text style={s.totalValue}>₹{r.totalAmount.toFixed(2)}</Text>
                      </View>
                    </View>
                  ))
                )}

                {/* Grouped Data */}
                <SectionTitle title="Vendor × HSN × Tax Type Grouping" icon={Layers} />
                {(gstr2Data.groupedData || []).length === 0 ? (
                  <Text style={s.emptyText}>No grouped inward supplies.</Text>
                ) : (
                  (gstr2Data.groupedData || []).map((r, i) => (
                    <View key={i} style={s.card}>
                      <Text style={s.customerName}>{r.vendorName}</Text>
                      {r.vendorGstin ? (
                        <Text style={s.gstinChip}>{r.vendorGstin}</Text>
                      ) : (
                        <Text style={[s.gstinChip, { backgroundColor: "#FEF2F2", color: "#B91C1C" }]}>Unregistered</Text>
                      )}
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 }}>
                        <Text style={{ fontSize: 12, fontWeight: "700", color: "#2563EB" }}>{r.hsnSacCode}</Text>
                        <View style={[s.supplyBadge, r.taxType === "CGST+SGST" ? s.intraBadge : s.interBadge]}>
                          <Text style={[s.supplyBadgeText, r.taxType === "CGST+SGST" ? { color: "#0369A1" } : { color: "#6B21A8" }]}>{r.taxType}</Text>
                        </View>
                      </View>
                      <View style={s.separator} />
                      <StatKV label="Taxable Value" value={`₹${r.taxableValue.toFixed(2)}`} />
                      <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                        <Text style={s.taxChip}>CGST ₹{r.cgst.toFixed(2)}</Text>
                        <Text style={s.taxChip}>SGST ₹{r.sgst.toFixed(2)}</Text>
                        <Text style={s.taxChip}>IGST ₹{r.igst.toFixed(2)}</Text>
                      </View>
                      <View style={s.totalRow}>
                        <Text style={s.totalLabel}>Total</Text>
                        <Text style={s.totalValue}>₹{r.totalAmount.toFixed(2)}</Text>
                      </View>
                    </View>
                  ))
                )}

                {/* HSN Summary (Inward) */}
                <SectionTitle title="HSN/SAC Summary (Inward)" icon={Package} />
                {(gstr2Data.hsnSummary || []).length === 0 ? (
                  <Text style={s.emptyText}>No HSN inward summary.</Text>
                ) : (
                  (gstr2Data.hsnSummary || []).map((r, i) => (
                    <View key={i} style={s.card}>
                      <View style={s.invoiceHeader}>
                        <Text style={[s.invoiceNo, { fontFamily: undefined }]}>{r.hsnSacCode}</Text>
                        <Text style={{ fontSize: 11, color: "#64748B", fontWeight: "600" }}>{r.uom}</Text>
                      </View>
                      <Text style={{ fontSize: 12, color: "#475569", marginBottom: 4 }}>{r.description || "N/A"}</Text>
                      <View style={s.separator} />
                      <StatKV label="Quantity" value={String(r.totalQuantity)} />
                      <StatKV label="Taxable Value" value={`₹${r.taxableValue.toFixed(2)}`} />
                      <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                        <Text style={s.taxChip}>CGST ₹{r.cgst.toFixed(2)}</Text>
                        <Text style={s.taxChip}>SGST ₹{r.sgst.toFixed(2)}</Text>
                        <Text style={s.taxChip}>IGST ₹{r.igst.toFixed(2)}</Text>
                      </View>
                      <View style={s.totalRow}>
                        <Text style={s.totalLabel}>Total</Text>
                        <Text style={s.totalValue}>₹{r.totalAmount.toFixed(2)}</Text>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {/* ═════ HSN SUMMARY ═════ */}
            {activeTab === "hsn" && hsnData && (
              <View style={{ gap: 14 }}>
                {/* Summary Stats */}
                <View style={s.statsGrid}>
                  <View style={[s.miniStat, { borderTopColor: "#6B21A8" }]}>
                    <Text style={s.miniStatLabel}>HSN Codes</Text>
                    <Text style={[s.miniStatValue, { color: "#6B21A8" }]}>{hsnData.summary.total_hsn_codes}</Text>
                  </View>
                  <View style={[s.miniStat, { borderTopColor: "#3B82F6" }]}>
                    <Text style={s.miniStatLabel}>Total Qty</Text>
                    <Text style={[s.miniStatValue, { color: "#2563EB" }]}>{hsnData.summary.total_quantity}</Text>
                  </View>
                  <View style={[s.miniStat, { borderTopColor: "#10B981" }]}>
                    <Text style={s.miniStatLabel}>Total GST</Text>
                    <Text style={[s.miniStatValue, { color: "#059669" }]}>₹{(hsnData.summary.total_cgst + hsnData.summary.total_sgst + hsnData.summary.total_igst).toLocaleString("en-IN", { maximumFractionDigits: 0 })}</Text>
                  </View>
                </View>

                <SectionTitle title="HSN/SAC Wise Tax Summary" icon={Hash} />
                {hsnData.data.length === 0 ? (
                  <Text style={s.emptyText}>No HSN product transactions found.</Text>
                ) : (
                  hsnData.data.map((r, i) => (
                    <View key={i} style={s.card}>
                      <View style={s.invoiceHeader}>
                        <Text style={[s.invoiceNo, { fontFamily: undefined }]}>{r.hsnSacCode}</Text>
                        <Text style={{ fontSize: 11, color: "#64748B", fontWeight: "600" }}>{r.uom}</Text>
                      </View>
                      <Text style={{ fontSize: 12, color: "#475569", marginBottom: 4 }}>{r.description || "N/A"}</Text>
                      <View style={s.separator} />
                      <StatKV label="Total Qty Sold" value={String(r.totalQuantity)} />
                      <StatKV label="Total Value" value={`₹${r.totalValue.toFixed(2)}`} />
                      <StatKV label="Taxable Value" value={`₹${r.taxableValue.toFixed(2)}`} />
                      <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                        <Text style={s.taxChip}>CGST ₹{r.cgst.toFixed(2)}</Text>
                        <Text style={s.taxChip}>SGST ₹{r.sgst.toFixed(2)}</Text>
                        <Text style={s.taxChip}>IGST ₹{r.igst.toFixed(2)}</Text>
                      </View>
                      <View style={s.totalRow}>
                        <Text style={s.totalLabel}>Total GST</Text>
                        <Text style={[s.totalValue, { color: "#2563EB" }]}>₹{(r.cgst + r.sgst + r.igst).toFixed(2)}</Text>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}
          </View>
        )}
      </ScrollView>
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
  tabContainer: {
    backgroundColor: "white",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  tabsScroll: { paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  tabBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 9999,
    backgroundColor: "#F1F5F9",
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  tabBtnActive: { backgroundColor: "#EFF6FF", borderColor: "#3B82F6" },
  tabBtnText: { fontSize: 12, fontWeight: "700", color: "#64748B" },
  tabBtnTextActive: { color: "#2563EB" },
  scrollContent: { padding: 12, gap: 12 },
  filterCard: {
    backgroundColor: "white",
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    padding: 14,
    gap: 12,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 2,
  },
  filterRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  filterLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#94A3B8",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  dateInput: {
    flex: 1,
    height: 40,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 13,
    color: "#0F172A",
    backgroundColor: "#F8FAFC",
  },
  exportRow: {
    flexDirection: "row",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingTop: 12,
  },
  btnSecondary: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 38,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    backgroundColor: "white",
    borderRadius: 8,
    gap: 6,
  },
  btnSecondaryText: { fontSize: 12, fontWeight: "600", color: "#475569" },
  btnPrimary: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 38,
    backgroundColor: "#2563EB",
    borderRadius: 8,
    gap: 6,
  },
  btnPrimaryText: { fontSize: 12, fontWeight: "600", color: "white" },
  loadingContainer: { padding: 48, alignItems: "center", justifyContent: "center", gap: 8 },
  loadingText: { fontSize: 13, color: "#64748B", fontWeight: "500" },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF2F2",
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: "#FCA5A5",
    gap: 8,
  },
  errorText: { color: "#B91C1C", fontSize: 13, fontWeight: "500", flex: 1 },
  card: {
    backgroundColor: "white",
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    padding: 14,
    gap: 8,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 3,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 4,
  },
  cardIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  cardHeaderTitle: { fontSize: 13, fontWeight: "700", color: "#0F172A" },
  cardHeaderSub: { fontSize: 11, color: "#64748B", marginTop: 1 },
  statKVRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  statKVLabel: { fontSize: 12, color: "#64748B", fontWeight: "500" },
  statKVValue: { fontSize: 12, color: "#334155", fontWeight: "600" },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingTop: 8,
    marginTop: 4,
  },
  totalLabel: { fontSize: 13, fontWeight: "700", color: "#0F172A" },
  totalValue: { fontSize: 14, fontWeight: "800", color: "#0F172A" },
  statsGrid: { flexDirection: "row", gap: 8 },
  miniStat: {
    flex: 1,
    backgroundColor: "white",
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    borderTopWidth: 3,
    padding: 10,
    alignItems: "center",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 2,
    elevation: 1,
  },
  miniStatLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "#94A3B8",
    textTransform: "uppercase",
    letterSpacing: 0.3,
    textAlign: "center",
  },
  miniStatValue: {
    fontSize: 14,
    fontWeight: "800",
    marginTop: 4,
    textAlign: "center",
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 8,
  },
  sectionIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 7,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitleText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#94A3B8",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  invoiceHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  invoiceNo: { fontSize: 13, fontWeight: "700", color: "#2563EB" },
  invoiceDate: { fontSize: 11, color: "#64748B", fontWeight: "500" },
  customerName: { fontSize: 13, fontWeight: "600", color: "#0F172A", marginTop: 2 },
  gstinChip: {
    fontSize: 11,
    fontWeight: "600",
    color: "#475569",
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: "flex-start",
    marginTop: 4,
  },
  separator: {
    height: 1,
    backgroundColor: "#F1F5F9",
    marginVertical: 4,
  },
  taxChip: {
    fontSize: 10,
    fontWeight: "600",
    color: "#64748B",
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  supplyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  intraBadge: { backgroundColor: "#E0F2FE" },
  interBadge: { backgroundColor: "#F3E8FF" },
  supplyBadgeText: { fontSize: 10, fontWeight: "700" },
  emptyText: {
    fontSize: 13,
    color: "#94A3B8",
    textAlign: "center",
    padding: 32,
    fontWeight: "500",
  },
});
