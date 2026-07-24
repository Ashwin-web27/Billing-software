import React, { useEffect, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import {
  Menu,
  FileText,
  ClipboardList,
  Banknote,
  Search,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  DollarSign,
  ChevronRight,
  ChevronDown,
  Package,
  Building2,
} from "lucide-react-native";
import { getDashboardSummary, listInvoices, type DashboardSummary, type Invoice } from "../../auth/api";
import { useAuthStore } from "../../auth/store";

interface DashboardScreenProps {
  onOpenMenu?: () => void;
  onNavigateToCreateInvoice?: () => void;
  onNavigateToCreateQuotation?: () => void;
  onNavigateToRecordPayment?: () => void;
  onNavigateToCheckStock?: () => void;
  onNavigateToInvoices?: () => void;
  onNavigateToCompanySwitcher?: () => void;
}

export function DashboardScreen({
  onOpenMenu,
  onNavigateToCreateInvoice,
  onNavigateToCreateQuotation,
  onNavigateToRecordPayment,
  onNavigateToCheckStock,
  onNavigateToInvoices,
  onNavigateToCompanySwitcher,
}: DashboardScreenProps) {
  const session = useAuthStore((state) => state.session);
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [recentInvoices, setRecentInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSummary = async () => {
    setLoading(true);
    setError(null);
    try {
      const summary = await getDashboardSummary();
      setData(summary);
      try {
        const invRes = await listInvoices(1, 5);
        setRecentInvoices(invRes.data);
      } catch {
        // Fallback gracefully if invoices fail
      }
    } catch (err: any) {
      setError("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, [session?.activeCompany?.company_id]);

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Loading Dashboard...</Text>
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={styles.centerContainer}>
        <AlertTriangle color="#EF4444" size={48} />
        <Text style={styles.errorText}>{error || "Error loading dashboard"}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={fetchSummary}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const userFirstName = session?.user?.name ? session.user.name.split(" ")[0] : "User";
  const userInitials = session?.user?.name
    ? session.user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "US";

  // Calculate today's metrics
  const todayInvoicesCount = recentInvoices.length;
  const todayBilledValue = recentInvoices.reduce((acc, inv) => acc + (inv.totalAmount || 0), 0);

  return (
    <View style={styles.container}>
      {/* Top Bar Header */}
      <View style={styles.header}>
        <Text style={styles.greetingText}>Hi, {userFirstName}</Text>

        <TouchableOpacity
          style={styles.companyBadge}
          activeOpacity={0.7}
          onPress={onNavigateToCompanySwitcher}
        >
          <Building2 color="#2563EB" size={14} style={{ marginRight: 5 }} />
          <Text style={styles.companyBadgeText} numberOfLines={1}>
            {session?.activeCompany?.company_name || "Company"}
          </Text>
          <ChevronDown color="#2563EB" size={14} style={{ marginLeft: 3 }} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Warning / Low Stock Banner */}
        {data.low_stock_count > 0 && (
          <TouchableOpacity
            style={styles.alertBanner}
            activeOpacity={0.8}
            onPress={onNavigateToCheckStock}
          >
            <AlertTriangle color="#D97706" size={18} style={{ marginRight: 8 }} />
            <Text style={styles.alertBannerText}>
              <Text style={{ fontWeight: "700" }}>{data.low_stock_count} products low on stock</Text> — View
            </Text>
          </TouchableOpacity>
        )}

        {/* QUICK ACTIONS SECTION */}
        <Text style={styles.sectionTitle}>QUICK ACTIONS</Text>
        <View style={styles.quickGrid}>
          {/* Tile 1: New Invoice */}
          <TouchableOpacity
            style={styles.quickCard}
            activeOpacity={0.85}
            onPress={onNavigateToCreateInvoice}
          >
            <FileText color="#2563EB" size={20} style={{ marginBottom: 6 }} />
            <Text style={styles.quickText}>New Invoice</Text>
          </TouchableOpacity>

          {/* Tile 2: New Quotation */}
          <TouchableOpacity
            style={styles.quickCard}
            activeOpacity={0.85}
            onPress={onNavigateToCreateQuotation}
          >
            <ClipboardList color="#D97706" size={20} style={{ marginBottom: 6 }} />
            <Text style={styles.quickText}>New Quotation</Text>
          </TouchableOpacity>

          {/* Tile 3: Record Payment */}
          <TouchableOpacity
            style={styles.quickCard}
            activeOpacity={0.85}
            onPress={onNavigateToRecordPayment}
          >
            <Banknote color="#059669" size={20} style={{ marginBottom: 6 }} />
            <Text style={styles.quickText}>Record Payment</Text>
          </TouchableOpacity>

          {/* Tile 4: Check Stock */}
          <TouchableOpacity
            style={styles.quickCard}
            activeOpacity={0.85}
            onPress={onNavigateToCheckStock}
          >
            <Search color="#2563EB" size={20} style={{ marginBottom: 6 }} />
            <Text style={styles.quickText}>Check Stock</Text>
          </TouchableOpacity>
        </View>

        {/* TODAY SUMMARY */}
        <Text style={styles.sectionTitle}>TODAY</Text>
        <View style={styles.todayGrid}>
          <View style={styles.todayCard}>
            <Text style={styles.todayLabel}>Invoices billed</Text>
            <Text style={styles.todayVal}>{todayInvoicesCount || data.recent_transactions.filter(t => t.type === 'sale').length}</Text>
          </View>

          <View style={styles.todayCard}>
            <Text style={styles.todayLabel}>Value billed</Text>
            <Text style={[styles.todayVal, styles.todayValGreen]}>
              ₹{(todayBilledValue || data.total_revenue).toLocaleString("en-IN")}
            </Text>
          </View>
        </View>

        {/* MY RECENT INVOICES */}
        <View style={styles.recentHeaderRow}>
          <Text style={styles.sectionTitle}>MY RECENT INVOICES</Text>
          <TouchableOpacity onPress={onNavigateToInvoices}>
            <Text style={styles.viewAllBtnText}>View All</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.recentCardContainer}>
          {recentInvoices.length === 0 ? (
            <View style={{ paddingVertical: 20, alignItems: "center" }}>
              <Text style={{ color: "#94A3B8", fontSize: 13 }}>No recent invoices billed yet.</Text>
            </View>
          ) : (
            recentInvoices.map((inv, idx) => {
              const isPaid = inv.status.toLowerCase() === "paid";
              const isPartial = inv.status.toLowerCase() === "partially_paid";
              const statusLabel = isPaid ? "PAID" : isPartial ? "PARTIAL" : "UNPAID";
              const statusBg = isPaid ? "#ECFDF5" : isPartial ? "#FFF7ED" : "#FEF2F2";
              const statusColor = isPaid ? "#10B981" : isPartial ? "#EA580C" : "#EF4444";

              return (
                <View
                  key={inv.id}
                  style={[
                    styles.invoiceRow,
                    idx < recentInvoices.length - 1 && styles.invoiceRowBorder,
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.custName} numberOfLines={1}>
                      {inv.customerName || "Customer"}
                    </Text>
                    <Text style={styles.invDate}>
                      {new Date(inv.invoiceDate).toLocaleDateString("en-IN", { month: "short", day: "numeric" })}
                    </Text>
                  </View>

                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={styles.invAmount}>
                      ₹{(inv.totalAmount || 0).toLocaleString("en-IN")}
                    </Text>
                    <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
                      <Text style={[styles.statusBadgeText, { color: statusColor }]}>
                        {statusLabel}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#F8FAFC",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#64748B",
    fontWeight: "500",
  },
  errorText: {
    marginTop: 12,
    fontSize: 14,
    color: "#EF4444",
    fontWeight: "500",
    textAlign: "center",
  },
  retryBtn: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: "#2563EB",
    borderRadius: 8,
  },
  retryText: {
    color: "white",
    fontWeight: "600",
    fontSize: 14,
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
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  menuBtn: {
    marginRight: 12,
    padding: 4,
  },
  greetingText: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
  },
  companyBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EFF6FF",
    borderColor: "#DBEAFE",
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    maxWidth: 160,
  },
  companyBadgeText: {
    color: "#2563EB",
    fontWeight: "700",
    fontSize: 12,
  },
  avatarBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: "white",
    fontWeight: "700",
    fontSize: 14,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  alertBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF3C7",
    borderColor: "#FDE68A",
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    marginBottom: 18,
  },
  alertBannerText: {
    color: "#92400E",
    fontSize: 13,
    flex: 1,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: "#94A3B8",
    letterSpacing: 0.8,
    marginBottom: 10,
    textTransform: "uppercase",
  },
  quickGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 20,
  },
  quickCard: {
    width: "48%",
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  quickCardPrimary: {
    backgroundColor: "#2563EB",
    borderColor: "#2563EB",
  },
  primaryIconBg: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "white",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  quickText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1E293B",
  },
  quickTextPrimary: {
    fontSize: 13,
    fontWeight: "700",
    color: "white",
  },
  todayGrid: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 20,
  },
  todayCard: {
    flex: 1,
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
  },
  todayLabel: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "600",
    marginBottom: 4,
  },
  todayVal: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
  },
  todayValGreen: {
    color: "#059669",
  },
  recentHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  viewAllBtnText: {
    fontSize: 12,
    color: "#2563EB",
    fontWeight: "600",
  },
  recentCardContainer: {
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  invoiceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
  },
  invoiceRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  custName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  invDate: {
    fontSize: 12,
    color: "#94A3B8",
    marginTop: 2,
  },
  invAmount: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0F172A",
  },
  statusBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 4,
  },
  statusBadgeText: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
});
