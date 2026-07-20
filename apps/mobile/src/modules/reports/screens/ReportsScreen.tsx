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
} from "react-native";
import { FileText, Download, Calendar, Menu, ArrowRight, AlertCircle } from "lucide-react-native";
import {
  getSalesReport,
  getPurchaseReport,
  getInventoryReport,
  getFinancialReport,
  downloadReportFile,
  getGstSummary,
  downloadGstFile,
  type SalesReportResponse,
  type PurchaseReportResponse,
  type InventoryReportResponse,
  type FinancialReportResponse,
  type GSTSummaryResponse
} from "../../auth/api";

type ReportType = "sales" | "purchases" | "inventory" | "financial" | "gst";

export function ReportsScreen({ onOpenMenu }: { onOpenMenu?: () => void }) {
  const [activeReport, setActiveReport] = useState<ReportType>("sales");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [groupBy, setGroupBy] = useState<"day" | "week" | "month" | "year">("day");

  // Report data states
  const [salesData, setSalesData] = useState<SalesReportResponse | null>(null);
  const [purchaseData, setPurchaseData] = useState<PurchaseReportResponse | null>(null);
  const [inventoryData, setInventoryData] = useState<InventoryReportResponse | null>(null);
  const [financialData, setFinancialData] = useState<FinancialReportResponse | null>(null);
  const [gstData, setGstData] = useState<GSTSummaryResponse | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchReport = async () => {
    setLoading(true);
    setError(null);
    try {
      const filters = {
        startDate: startDate ? new Date(startDate).toISOString() : undefined,
        endDate: endDate ? new Date(endDate).toISOString() : undefined,
        groupBy
      };

      if (activeReport === "sales") {
        const res = await getSalesReport(filters);
        setSalesData(res);
      } else if (activeReport === "purchases") {
        const res = await getPurchaseReport(filters);
        setPurchaseData(res);
      } else if (activeReport === "inventory") {
        const res = await getInventoryReport(filters);
        setInventoryData(res);
      } else if (activeReport === "financial") {
        const res = await getFinancialReport(filters);
        setFinancialData(res);
      } else if (activeReport === "gst") {
        const res = await getGstSummary(filters);
        setGstData(res);
      }
    } catch (err) {
      setError("Failed to fetch report data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [activeReport, startDate, endDate, groupBy]);

  const handleExport = async (format: "csv" | "pdf") => {
    if (activeReport === "gst") return; // GST uses its own download buttons
    try {
      const filters = {
        startDate: startDate ? new Date(startDate).toISOString() : undefined,
        endDate: endDate ? new Date(endDate).toISOString() : undefined,
        groupBy
      };
      await downloadReportFile(activeReport, format, filters);
      Alert.alert("Success", `${activeReport.toUpperCase()} report exported successfully in ${format.toUpperCase()} format.`);
    } catch (err) {
      Alert.alert("Error", "Failed to export report.");
    }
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
          <Text style={styles.title}>Reports</Text>
        </View>
      </View>

      {/* Segmented Reports Tabs */}
      <View style={styles.tabContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsScrollContent}>
          {(["sales", "purchases", "inventory", "financial", "gst"] as ReportType[]).map((type) => (
            <TouchableOpacity
              key={type}
              style={[styles.tabButton, activeReport === type && styles.tabButtonActive]}
              onPress={() => setActiveReport(type)}
            >
              <Text style={[styles.tabButtonText, activeReport === type && styles.tabButtonTextActive]}>
                {type === "sales" && "Sales"}
                {type === "purchases" && "Purchases"}
                {type === "inventory" && "Inventory"}
                {type === "financial" && "Receivables"}
                {type === "gst" && "GST Compliance"}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Date Filter & Export Options Card */}
        <View style={styles.filterCard}>
          <View style={styles.filterLabelRow}>
            <Calendar size={16} color="#64748B" />
            <Text style={styles.filterLabelTitle}>Filter Date Range (YYYY-MM-DD)</Text>
          </View>
          
          <View style={styles.dateInputsRow}>
            <TextInput
              style={styles.dateInput}
              placeholder="Start Date"
              placeholderTextColor="#94A3B8"
              value={startDate}
              onChangeText={setStartDate}
            />
            <ArrowRight size={14} color="#94A3B8" />
            <TextInput
              style={styles.dateInput}
              placeholder="End Date"
              placeholderTextColor="#94A3B8"
              value={endDate}
              onChangeText={setEndDate}
            />
          </View>

          {(activeReport === "sales" || activeReport === "purchases") && (
            <View style={styles.groupByWrapper}>
              <Text style={styles.groupLabel}>Group By</Text>
              <View style={styles.groupBadges}>
                {(["day", "week", "month", "year"] as const).map((group) => (
                  <TouchableOpacity
                    key={group}
                    style={[styles.groupBadge, groupBy === group && styles.groupBadgeActive]}
                    onPress={() => setGroupBy(group)}
                  >
                    <Text style={[styles.groupBadgeText, groupBy === group && styles.groupBadgeTextActive]}>
                      {group.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Export buttons */}
          {activeReport !== "gst" && (
            <View style={styles.exportButtonsRow}>
              <TouchableOpacity style={styles.exportButtonSecondary} onPress={() => handleExport("csv")}>
                <Download size={14} color="#475569" />
                <Text style={styles.exportButtonSecondaryText}>Export CSV</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.exportButtonPrimary} onPress={() => handleExport("pdf")}>
                <FileText size={14} color="white" />
                <Text style={styles.exportButtonPrimaryText}>Export PDF</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {loading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#2563EB" />
            <Text style={styles.loadingText}>Fetching report data...</Text>
          </View>
        )}

        {error && !loading && (
          <View style={styles.errorBanner}>
            <AlertCircle color="#EF4444" size={16} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Dashboard Panels */}
        {!loading && !error && (
          <View style={{ gap: 14 }}>
            {/* Sales Dashboard */}
            {activeReport === "sales" && salesData && (
              <View style={{ gap: 14 }}>
                <View style={styles.statsGrid}>
                  <View style={[styles.statsCard, { borderTopColor: "#3B82F6" }]}>
                    <Text style={styles.statsCardLabel}>Total Sales</Text>
                    <Text style={[styles.statsCardValue, { color: "#2563EB" }]}>
                      ₹{salesData.summary.total_amount.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                    </Text>
                  </View>
                  <View style={[styles.statsCard, { borderTopColor: "#10B981" }]}>
                    <Text style={styles.statsCardLabel}>Collected</Text>
                    <Text style={[styles.statsCardValue, { color: "#059669" }]}>
                      ₹{salesData.summary.total_paid.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                    </Text>
                  </View>
                  <View style={[styles.statsCard, { borderTopColor: "#EF4444" }]}>
                    <Text style={styles.statsCardLabel}>Outstanding</Text>
                    <Text style={[styles.statsCardValue, { color: "#DC2626" }]}>
                      ₹{salesData.summary.total_outstanding.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                    </Text>
                  </View>
                </View>

                <Text style={styles.sectionHeaderTitle}>Report Details</Text>
                {salesData.data.map((r, idx) => (
                  <View key={idx} style={styles.dataCard}>
                    <View style={styles.dataCardHeader}>
                      <Text style={styles.dataCardTitle}>{r.period}</Text>
                      <View style={styles.badgeContainer}>
                        <Text style={styles.badgeText}>{r.invoiceCount} Invoice{r.invoiceCount !== 1 ? "s" : ""}</Text>
                      </View>
                    </View>
                    <View style={styles.dataCardBody}>
                      <View style={styles.dataCardRow}>
                        <Text style={styles.dataLabel}>Subtotal</Text>
                        <Text style={styles.dataVal}>₹{r.subtotal.toFixed(2)}</Text>
                      </View>
                      <View style={styles.dataCardRow}>
                        <Text style={styles.dataLabel}>Discount</Text>
                        <Text style={[styles.dataVal, { color: "#EF4444" }]}>-₹{r.discount.toFixed(2)}</Text>
                      </View>
                      <View style={styles.dataCardRow}>
                        <Text style={styles.dataLabel}>GST Tax</Text>
                        <Text style={styles.dataVal}>₹{(r.cgst + r.sgst + r.igst).toFixed(2)}</Text>
                      </View>
                      <View style={[styles.dataCardRow, styles.totalsDivider]}>
                        <Text style={[styles.dataLabel, { fontWeight: "700", color: "#0F172A" }]}>Total Net</Text>
                        <Text style={[styles.dataVal, { fontWeight: "700", color: "#0F172A" }]}>₹{r.totalAmount.toFixed(2)}</Text>
                      </View>
                      <View style={styles.dataCardRow}>
                        <Text style={styles.dataLabel}>Paid / Unpaid</Text>
                        <Text style={styles.dataVal}>
                          <Text style={{ color: "#10B981", fontWeight: "700" }}>₹{r.paidAmount.toFixed(2)}</Text>
                          {" / "}
                          <Text style={{ color: r.outstanding > 0 ? "#EF4444" : "#64748B", fontWeight: "700" }}>₹{r.outstanding.toFixed(2)}</Text>
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
                {salesData.data.length === 0 && (
                  <Text style={styles.emptyResultsText}>No sales data found for the selected period.</Text>
                )}
              </View>
            )}

            {/* Purchase Dashboard */}
            {activeReport === "purchases" && purchaseData && (
              <View style={{ gap: 14 }}>
                <View style={styles.statsGrid}>
                  <View style={[styles.statsCard, { borderTopColor: "#3B82F6" }]}>
                    <Text style={styles.statsCardLabel}>Total POs</Text>
                    <Text style={[styles.statsCardValue, { color: "#2563EB" }]}>{purchaseData.summary.total_pos}</Text>
                  </View>
                  <View style={[styles.statsCard, { borderTopColor: "#EF4444" }]}>
                    <Text style={styles.statsCardLabel}>Total Expense</Text>
                    <Text style={[styles.statsCardValue, { color: "#DC2626" }]}>
                      ₹{purchaseData.summary.total_amount.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                    </Text>
                  </View>
                  <View style={[styles.statsCard, { borderTopColor: "#10B981" }]}>
                    <Text style={styles.statsCardLabel}>Total Paid</Text>
                    <Text style={[styles.statsCardValue, { color: "#059669" }]}>
                      ₹{purchaseData.summary.total_paid.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                    </Text>
                  </View>
                </View>

                <Text style={styles.sectionHeaderTitle}>Report Details</Text>
                {purchaseData.data.map((r, idx) => (
                  <View key={idx} style={styles.dataCard}>
                    <View style={styles.dataCardHeader}>
                      <Text style={styles.dataCardTitle}>{r.period}</Text>
                      <View style={styles.badgeContainer}>
                        <Text style={styles.badgeText}>{r.poCount} PO{r.poCount !== 1 ? "s" : ""}</Text>
                      </View>
                    </View>
                    <View style={styles.dataCardBody}>
                      <View style={styles.dataCardRow}>
                        <Text style={[styles.dataLabel, { fontWeight: "700", color: "#0F172A" }]}>Total PO Cost</Text>
                        <Text style={[styles.dataVal, { fontWeight: "700", color: "#0F172A" }]}>₹{r.totalAmount.toFixed(2)}</Text>
                      </View>
                      <View style={[styles.dataCardRow, styles.totalsDivider]}>
                        <Text style={styles.dataLabel}>Paid / Outstanding</Text>
                        <Text style={styles.dataVal}>
                          <Text style={{ color: "#10B981", fontWeight: "700" }}>₹{r.paidAmount.toFixed(2)}</Text>
                          {" / "}
                          <Text style={{ color: r.outstanding > 0 ? "#EF4444" : "#64748B", fontWeight: "700" }}>₹{r.outstanding.toFixed(2)}</Text>
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
                {purchaseData.data.length === 0 && (
                  <Text style={styles.emptyResultsText}>No purchase data found for the selected period.</Text>
                )}
              </View>
            )}

            {/* Inventory Dashboard */}
            {activeReport === "inventory" && inventoryData && (
              <View style={{ gap: 14 }}>
                <View style={styles.statsGrid}>
                  <View style={[styles.statsCard, { borderTopColor: "#64748B" }]}>
                    <Text style={styles.statsCardLabel}>Catalog Items</Text>
                    <Text style={[styles.statsCardValue, { color: "#334155" }]}>{inventoryData.summary.total_products}</Text>
                  </View>
                  <View style={[styles.statsCard, { borderTopColor: "#2563EB" }]}>
                    <Text style={styles.statsCardLabel}>Stock Value</Text>
                    <Text style={[styles.statsCardValue, { color: "#2563EB" }]}>
                      ₹{inventoryData.summary.total_stock_value.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                    </Text>
                  </View>
                  <View style={[styles.statsCard, { borderTopColor: "#10B981" }]}>
                    <Text style={styles.statsCardLabel}>Inward / Outward</Text>
                    <Text style={[styles.statsCardValue, { color: "#059669", fontSize: 13, marginTop: 6 }]}>
                      {inventoryData.summary.total_qty_in} In / {inventoryData.summary.total_qty_out} Out
                    </Text>
                  </View>
                </View>

                <Text style={styles.sectionHeaderTitle}>Product Stock Breakdown</Text>
                {inventoryData.data.map((r, idx) => (
                  <View key={idx} style={styles.dataCard}>
                    <View style={styles.dataCardHeader}>
                      <Text style={styles.dataCardTitle} numberOfLines={1}>{r.productName}</Text>
                      <View style={[styles.badgeContainer, { backgroundColor: "#F1F5F9" }]}>
                        <Text style={[styles.badgeText, { color: "#475569" }]}>{r.sku}</Text>
                      </View>
                    </View>
                    <View style={styles.dataCardBody}>
                      <View style={styles.dataCardRow}>
                        <Text style={styles.dataLabel}>Opening Stock</Text>
                        <Text style={styles.dataVal}>{r.openingStock}</Text>
                      </View>
                      <View style={styles.dataCardRow}>
                        <Text style={styles.dataLabel}>Inward / Outward</Text>
                        <Text style={styles.dataVal}>
                          <Text style={{ color: "#10B981", fontWeight: "600" }}>+{r.stockIn}</Text>
                          {" / "}
                          <Text style={{ color: "#EF4444", fontWeight: "600" }}>-{r.stockOut}</Text>
                        </Text>
                      </View>
                      <View style={[styles.dataCardRow, styles.totalsDivider]}>
                        <Text style={[styles.dataLabel, { fontWeight: "700", color: "#0F172A" }]}>Current Stock</Text>
                        <Text style={[styles.dataVal, { fontWeight: "700", color: "#0F172A" }]}>{r.currentStock}</Text>
                      </View>
                      <View style={styles.dataCardRow}>
                        <Text style={[styles.dataLabel, { fontWeight: "600", color: "#2563EB" }]}>Valuation</Text>
                        <Text style={[styles.dataVal, { fontWeight: "700", color: "#2563EB" }]}>₹{r.valuation.toFixed(2)}</Text>
                      </View>
                    </View>
                  </View>
                ))}
                {inventoryData.data.length === 0 && (
                  <Text style={styles.emptyResultsText}>No products found in catalog.</Text>
                )}
              </View>
            )}

            {/* Financial Receivables Dashboard */}
            {activeReport === "financial" && financialData && (
              <View style={{ gap: 14 }}>
                <View style={styles.statsGrid}>
                  <View style={[styles.statsCard, { borderTopColor: "#EF4444" }]}>
                    <Text style={styles.statsCardLabel}>Receivables</Text>
                    <Text style={[styles.statsCardValue, { color: "#DC2626" }]}>
                      ₹{financialData.summary.total_receivables.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                    </Text>
                  </View>
                  <View style={[styles.statsCard, { borderTopColor: "#3B82F6" }]}>
                    <Text style={styles.statsCardLabel}>Total Billed</Text>
                    <Text style={[styles.statsCardValue, { color: "#2563EB" }]}>
                      ₹{financialData.summary.total_billing.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                    </Text>
                  </View>
                  <View style={[styles.statsCard, { borderTopColor: "#10B981" }]}>
                    <Text style={styles.statsCardLabel}>Collected</Text>
                    <Text style={[styles.statsCardValue, { color: "#059669" }]}>
                      ₹{financialData.summary.total_collected.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                    </Text>
                  </View>
                </View>

                <Text style={styles.sectionHeaderTitle}>Balances by Customer</Text>
                {financialData.data.map((r, idx) => (
                  <View key={idx} style={styles.dataCard}>
                    <View style={styles.dataCardHeader}>
                      <Text style={styles.dataCardTitle} numberOfLines={1}>{r.customerName}</Text>
                      {r.overdueCount > 0 && (
                        <View style={styles.overdueBadge}>
                          <Text style={styles.overdueBadgeText}>{r.overdueCount} Overdue</Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.dataCardBody}>
                      <View style={styles.dataCardRow}>
                        <Text style={styles.dataLabel}>Invoiced Amt</Text>
                        <Text style={styles.dataVal}>₹{r.totalInvoiced.toFixed(2)}</Text>
                      </View>
                      <View style={styles.dataCardRow}>
                        <Text style={styles.dataLabel}>Collected Amt</Text>
                        <Text style={[styles.dataVal, { color: "#10B981" }]}>₹{r.totalPaid.toFixed(2)}</Text>
                      </View>
                      <View style={[styles.dataCardRow, styles.totalsDivider]}>
                        <Text style={[styles.dataLabel, { fontWeight: "700", color: "#0F172A" }]}>Outstanding Balance</Text>
                        <Text style={[styles.dataVal, { color: r.outstanding > 0 ? "#EF4444" : "#10B981", fontWeight: "700" }]}>
                          ₹{r.outstanding.toFixed(2)}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
                {financialData.data.length === 0 && (
                  <Text style={styles.emptyResultsText}>No customer balances found.</Text>
                )}
              </View>
            )}

            {/* GST Dashboard Panel */}
            {activeReport === "gst" && gstData && (
              <View style={{ gap: 14 }}>
                {/* Stats Grid */}
                <View style={styles.statsGrid}>
                  <View style={[styles.statsCard, { borderTopColor: "#EF4444" }]}>
                    <Text style={styles.statsCardLabel}>Net GST Liability</Text>
                    <Text style={[styles.statsCardValue, { color: "#DC2626", fontSize: 18 }]}>
                      ₹{gstData.netTotalLiability.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                    </Text>
                  </View>
                  <View style={[styles.statsCard, { borderTopColor: "#3B82F6" }]}>
                    <Text style={styles.statsCardLabel}>Outward GST</Text>
                    <Text style={[styles.statsCardValue, { color: "#2563EB", fontSize: 18 }]}>
                      ₹{gstData.totalSalesGst.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                    </Text>
                  </View>
                  <View style={[styles.statsCard, { borderTopColor: "#10B981" }]}>
                    <Text style={styles.statsCardLabel}>Inward GST (ITC)</Text>
                    <Text style={[styles.statsCardValue, { color: "#059669", fontSize: 18 }]}>
                      ₹{gstData.totalPurchaseGst.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                    </Text>
                  </View>
                </View>

                {/* Liability Breakdown */}
                <View style={styles.dataCard}>
                  <View style={styles.dataCardHeader}>
                    <Text style={styles.dataCardTitle}>Net GST Liability Breakdown</Text>
                  </View>
                  <View style={styles.dataCardBody}>
                    <View style={styles.dataCardRow}>
                      <Text style={styles.dataLabel}>Net CGST Liability</Text>
                      <Text style={styles.dataVal}>₹{gstData.netCgstLiability.toFixed(2)}</Text>
                    </View>
                    <View style={styles.dataCardRow}>
                      <Text style={styles.dataLabel}>Net SGST Liability</Text>
                      <Text style={styles.dataVal}>₹{gstData.netSgstLiability.toFixed(2)}</Text>
                    </View>
                    <View style={styles.dataCardRow}>
                      <Text style={styles.dataLabel}>Net IGST Liability</Text>
                      <Text style={styles.dataVal}>₹{gstData.netIgstLiability.toFixed(2)}</Text>
                    </View>
                  </View>
                </View>

                {/* Return Downloads */}
                <Text style={styles.sectionHeaderTitle}>Download GST Returns & Summary Reports</Text>
                
                {/* GSTR-1 Card */}
                <View style={styles.dataCard}>
                  <View style={[styles.dataCardHeader, { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }]}>
                    <Text style={[styles.dataCardTitle, { color: "#1E3A8A" }]}>GSTR-1 Outward Supplies</Text>
                    <Text style={{ fontSize: 11, color: "#64748B" }}>Sales Register</Text>
                  </View>
                  <View style={styles.dataCardBody}>
                    <Text style={{ fontSize: 12, color: "#64748B", marginBottom: 10 }}>
                      Contains section-wise details of sales invoices (B2B, B2C, HSN grouping, State-wise summary).
                    </Text>
                    <View style={{ flexDirection: "row", gap: 10 }}>
                      <TouchableOpacity
                        style={[styles.exportButtonSecondary, { flex: 1 }]}
                        onPress={async () => {
                          try {
                            const blob = await downloadGstFile("gstr1", "csv", { startDate, endDate });
                            Alert.alert("Success", "GSTR-1 CSV report downloaded successfully.");
                          } catch {
                            Alert.alert("Error", "Failed to download GSTR-1 CSV.");
                          }
                        }}
                      >
                        <Download size={14} color="#475569" />
                        <Text style={styles.exportButtonSecondaryText}>CSV Format</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.exportButtonPrimary, { flex: 1, backgroundColor: "#1E3A8A" }]}
                        onPress={async () => {
                          try {
                            const blob = await downloadGstFile("gstr1", "pdf", { startDate, endDate });
                            Alert.alert("Success", "GSTR-1 PDF report downloaded successfully.");
                          } catch {
                            Alert.alert("Error", "Failed to download GSTR-1 PDF.");
                          }
                        }}
                      >
                        <FileText size={14} color="white" />
                        <Text style={styles.exportButtonPrimaryText}>PDF Format</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>

                {/* GSTR-2 Card */}
                <View style={styles.dataCard}>
                  <View style={[styles.dataCardHeader, { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }]}>
                    <Text style={[styles.dataCardTitle, { color: "#0F766E" }]}>GSTR-2 Inward Supplies</Text>
                    <Text style={{ fontSize: 11, color: "#64748B" }}>Purchases Register</Text>
                  </View>
                  <View style={styles.dataCardBody}>
                    <Text style={{ fontSize: 12, color: "#64748B", marginBottom: 10 }}>
                      Contains details of inward purchase orders, vendor ITC mapping, and HSN purchase summary.
                    </Text>
                    <View style={{ flexDirection: "row", gap: 10 }}>
                      <TouchableOpacity
                        style={[styles.exportButtonSecondary, { flex: 1 }]}
                        onPress={async () => {
                          try {
                            const blob = await downloadGstFile("gstr2", "csv", { startDate, endDate });
                            Alert.alert("Success", "GSTR-2 CSV report downloaded successfully.");
                          } catch {
                            Alert.alert("Error", "Failed to download GSTR-2 CSV.");
                          }
                        }}
                      >
                        <Download size={14} color="#475569" />
                        <Text style={styles.exportButtonSecondaryText}>CSV Format</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.exportButtonPrimary, { flex: 1, backgroundColor: "#0F766E" }]}
                        onPress={async () => {
                          try {
                            const blob = await downloadGstFile("gstr2", "pdf", { startDate, endDate });
                            Alert.alert("Success", "GSTR-2 PDF report downloaded successfully.");
                          } catch {
                            Alert.alert("Error", "Failed to download GSTR-2 PDF.");
                          }
                        }}
                      >
                        <FileText size={14} color="white" />
                        <Text style={styles.exportButtonPrimaryText}>PDF Format</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>

                {/* HSN Summary Card */}
                <View style={styles.dataCard}>
                  <View style={[styles.dataCardHeader, { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }]}>
                    <Text style={[styles.dataCardTitle, { color: "#6B21A8" }]}>HSN/SAC Outward Summary</Text>
                    <Text style={{ fontSize: 11, color: "#64748B" }}>HSN Summary</Text>
                  </View>
                  <View style={styles.dataCardBody}>
                    <Text style={{ fontSize: 12, color: "#64748B", marginBottom: 10 }}>
                      Summarized outbound supplies grouped by HSN/SAC codes, quantities, and tax values.
                    </Text>
                    <View style={{ flexDirection: "row", gap: 10 }}>
                      <TouchableOpacity
                        style={[styles.exportButtonSecondary, { flex: 1 }]}
                        onPress={async () => {
                          try {
                            const blob = await downloadGstFile("hsn", "csv", { startDate, endDate });
                            Alert.alert("Success", "HSN CSV report downloaded successfully.");
                          } catch {
                            Alert.alert("Error", "Failed to download HSN CSV.");
                          }
                        }}
                      >
                        <Download size={14} color="#475569" />
                        <Text style={styles.exportButtonSecondaryText}>CSV Format</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.exportButtonPrimary, { flex: 1, backgroundColor: "#6B21A8" }]}
                        onPress={async () => {
                          try {
                            const blob = await downloadGstFile("hsn", "pdf", { startDate, endDate });
                            Alert.alert("Success", "HSN PDF report downloaded successfully.");
                          } catch {
                            Alert.alert("Error", "Failed to download HSN PDF.");
                          }
                        }}
                      >
                        <FileText size={14} color="white" />
                        <Text style={styles.exportButtonPrimaryText}>PDF Format</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>

              </View>
            )}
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
  tabContainer: {
    backgroundColor: "white",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  tabsScrollContent: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  tabButton: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 9999,
    backgroundColor: "#F1F5F9",
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  tabButtonActive: {
    backgroundColor: "#EFF6FF",
    borderColor: "#3B82F6",
  },
  tabButtonText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#64748B",
  },
  tabButtonTextActive: {
    color: "#2563EB",
  },
  scrollContent: {
    padding: 12,
    gap: 12,
  },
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
  filterLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  filterLabelTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: "#94A3B8",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  dateInputsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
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
  groupByWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingTop: 10,
  },
  groupLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },
  groupBadges: {
    flexDirection: "row",
    gap: 6,
  },
  groupBadge: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "transparent",
  },
  groupBadgeActive: {
    backgroundColor: "#EFF6FF",
    borderColor: "#3B82F6",
  },
  groupBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#64748B",
  },
  groupBadgeTextActive: {
    color: "#2563EB",
  },
  exportButtonsRow: {
    flexDirection: "row",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingTop: 12,
  },
  exportButtonSecondary: {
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
  exportButtonSecondaryText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
  },
  exportButtonPrimary: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 38,
    backgroundColor: "#2563EB",
    borderRadius: 8,
    gap: 6,
  },
  exportButtonPrimaryText: {
    fontSize: 12,
    fontWeight: "600",
    color: "white",
  },
  loadingContainer: {
    padding: 48,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
    color: "#64748B",
    fontWeight: "500",
  },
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
  errorText: {
    color: "#B91C1C",
    fontSize: 13,
    fontWeight: "500",
    flex: 1,
  },
  statsGrid: {
    flexDirection: "row",
    gap: 8,
  },
  statsCard: {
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
  statsCardLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "#94A3B8",
    textTransform: "uppercase",
    letterSpacing: 0.3,
    textAlign: "center",
  },
  statsCardValue: {
    fontSize: 14,
    fontWeight: "800",
    marginTop: 4,
    textAlign: "center",
  },
  sectionHeaderTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#94A3B8",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: 8,
  },
  dataCard: {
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
  dataCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    paddingBottom: 8,
  },
  dataCardTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F172A",
    flex: 1,
  },
  badgeContainer: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: "#EFF6FF",
    marginLeft: 12,
  },
  badgeText: {
    color: "#2563EB",
    fontSize: 10,
    fontWeight: "700",
  },
  dataCardBody: {
    gap: 5,
  },
  dataCardRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dataLabel: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "500",
  },
  dataVal: {
    fontSize: 12,
    color: "#334155",
    fontWeight: "600",
  },
  totalsDivider: {
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingTop: 5,
    marginTop: 2,
  },
  overdueBadge: {
    backgroundColor: "#FEE2E2",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 12,
  },
  overdueBadgeText: {
    color: "#B91C1C",
    fontSize: 10,
    fontWeight: "700",
  },
  emptyResultsText: {
    fontSize: 13,
    color: "#94A3B8",
    textAlign: "center",
    padding: 32,
    fontWeight: "500",
  },
});
