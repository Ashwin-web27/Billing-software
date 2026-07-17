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
  TrendingUp,
  TrendingDown,
  DollarSign,
  AlertTriangle,
  Users,
  Truck,
  Package,
} from "lucide-react-native";
import { getDashboardSummary, type DashboardSummary } from "../../auth/api";
import { useAuthStore } from "../../auth/store";

interface DashboardScreenProps {
  onOpenMenu: () => void;
}

export function DashboardScreen({ onOpenMenu }: DashboardScreenProps) {
  const session = useAuthStore((state) => state.session);
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSummary = async () => {
    setLoading(true);
    setError(null);
    try {
      const summary = await getDashboardSummary();
      setData(summary);
    } catch (err: any) {
      setError("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, [session?.activeCompany.company_id]);

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Loading Dashboard Summary...</Text>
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

  const maxGraphValue = Math.max(...data.sales_graph_data.map((d) => d.value), 1);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.menuBtn} onPress={onOpenMenu}>
          <Menu color="#0F172A" size={24} />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Ledgerly</Text>
          <Text style={styles.headerSub}>{session?.activeCompany.company_name}</Text>
        </View>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {session?.user.name ? session.user.name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) : "US"}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* KPI Grid */}
        <View style={styles.grid}>
          <View style={styles.card}>
            <View style={[styles.iconContainer, styles.iconGreen]}>
              <TrendingUp color="#10B981" size={20} />
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardLabel}>Revenue</Text>
              <Text style={styles.cardVal}>₹{data.total_revenue.toLocaleString("en-IN")}</Text>
            </View>
          </View>

          <View style={styles.card}>
            <View style={[styles.iconContainer, styles.iconRed]}>
              <TrendingDown color="#EF4444" size={20} />
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardLabel}>Expenses</Text>
              <Text style={styles.cardVal}>₹{data.total_expenses.toLocaleString("en-IN")}</Text>
            </View>
          </View>

          <View style={styles.card}>
            <View style={[styles.iconContainer, styles.iconBlue]}>
              <DollarSign color="#2563EB" size={20} />
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardLabel}>Net Profit</Text>
              <Text style={[styles.cardVal, { color: data.net_profit >= 0 ? "#10B981" : "#EF4444" }]}>
                ₹{data.net_profit.toLocaleString("en-IN")}
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <View style={[styles.iconContainer, styles.iconYellow]}>
              <AlertTriangle color="#F59E0B" size={20} />
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardLabel}>Low Stock</Text>
              <Text style={styles.cardVal}>{data.low_stock_count}</Text>
            </View>
          </View>
        </View>

        {/* Sales Graph Representation */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Weekly Sales Summary</Text>
          <View style={styles.chartContainer}>
            {data.sales_graph_data.length === 0 ? (
              <Text style={{ textAlign: "center", color: "#64748B", fontSize: 13, paddingVertical: 20 }}>
                No sales data recorded yet.
              </Text>
            ) : (
              data.sales_graph_data.map((point, index) => {
                const widthPercentage = Math.round((point.value / maxGraphValue) * 100);
                return (
                  <View key={index} style={styles.chartRow}>
                    <Text style={styles.chartLabel}>{point.label}</Text>
                    <View style={styles.chartBarWrapper}>
                      <View style={[styles.chartBar, { width: `${widthPercentage}%` }]} />
                    </View>
                    <Text style={styles.chartVal}>₹{point.value.toLocaleString("en-IN")}</Text>
                  </View>
                );
              })
            )}
          </View>
        </View>

        {/* Recent Transactions */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Recent Transactions</Text>
          <View style={styles.txList}>
            {data.recent_transactions.length === 0 ? (
              <Text style={{ textAlign: "center", color: "#64748B", fontSize: 13, paddingVertical: 20 }}>
                No recent transactions recorded yet.
              </Text>
            ) : (
              data.recent_transactions.map((tx) => (
                <View key={tx.id} style={styles.txItem}>
                  <View style={styles.txLeft}>
                    <Text style={styles.txName}>{tx.name}</Text>
                    <Text style={styles.txDate}>{tx.date}</Text>
                  </View>
                  <View style={styles.txRight}>
                    <Text style={styles.txAmount}>
                      {tx.type === "sale" ? "+" : "-"}₹{tx.amount.toLocaleString("en-IN")}
                    </Text>
                    <View style={styles.badgeRow}>
                      <View style={[styles.badge, tx.type === "sale" ? styles.badgeGreen : styles.badgeRed]}>
                        <Text style={[styles.badgeText, tx.type === "sale" ? styles.badgeTextGreen : styles.badgeTextRed]}>
                          {tx.type}
                        </Text>
                      </View>
                      <View style={styles.statusBadge}>
                        <Text style={[styles.statusText, tx.status === "paid" ? styles.statusPaid : styles.statusPending]}>
                          {tx.status}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>
        </View>

        {/* Master Data Grid */}
        <Text style={styles.blockTitle}>Master Data Statistics</Text>
        <View style={styles.grid}>
          <View style={styles.cardFlat}>
            <Users color="#2563EB" size={24} />
            <Text style={styles.flatCount}>{data.total_customers}</Text>
            <Text style={styles.flatLabel}>Customers</Text>
          </View>
          <View style={styles.cardFlat}>
            <Truck color="#10B981" size={24} />
            <Text style={styles.flatCount}>{data.total_vendors}</Text>
            <Text style={styles.flatLabel}>Vendors</Text>
          </View>
          <View style={[styles.cardFlat, { width: "100%", marginTop: 8 }]}>
            <Package color="#EF4444" size={24} />
            <Text style={styles.flatCount}>{data.total_products}</Text>
            <Text style={styles.flatLabel}>Products In Catalog</Text>
          </View>
        </View>
        <View style={{ height: 40 }} />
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
    backgroundColor: "#F8FAFC",
    padding: 24,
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
    fontWeight: "600",
    textAlign: "center",
  },
  retryBtn: {
    marginTop: 16,
    paddingVertical: 8,
    paddingHorizontal: 20,
    backgroundColor: "#2563EB",
    borderRadius: 6,
  },
  retryText: {
    color: "white",
    fontWeight: "600",
    fontSize: 14,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "white",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  menuBtn: {
    padding: 8,
    marginLeft: -8,
  },
  headerTitleContainer: {
    flex: 1,
    marginLeft: 12,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.3,
  },
  headerSub: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "500",
    marginTop: 1,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    borderColor: "#DBEAFE",
    borderWidth: 1.5,
  },
  avatarText: {
    color: "#2563EB",
    fontSize: 12,
    fontWeight: "700",
  },
  scrollContent: {
    padding: 16,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  card: {
    width: "48.5%",
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 8,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  iconGreen: { backgroundColor: "#ECFDF5" },
  iconRed: { backgroundColor: "#FEF2F2" },
  iconBlue: { backgroundColor: "#EFF6FF" },
  iconYellow: { backgroundColor: "#FFFBEB" },
  cardInfo: {
    marginLeft: 10,
    flex: 1,
  },
  cardLabel: {
    fontSize: 10,
    color: "#64748B",
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  cardVal: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F172A",
    marginTop: 2,
  },
  sectionCard: {
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 16,
  },
  chartContainer: {
    gap: 12,
  },
  chartRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  chartLabel: {
    width: 32,
    fontSize: 12,
    color: "#64748B",
    fontWeight: "600",
  },
  chartBarWrapper: {
    flex: 1,
    height: 12,
    backgroundColor: "#F1F5F9",
    borderRadius: 6,
    marginHorizontal: 10,
    overflow: "hidden",
  },
  chartBar: {
    height: "100%",
    backgroundColor: "#2563EB",
    borderRadius: 6,
  },
  chartVal: {
    width: 65,
    fontSize: 12,
    fontWeight: "700",
    color: "#0F172A",
    textAlign: "right",
  },
  txList: {
    gap: 10,
  },
  txItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    padding: 10,
    borderRadius: 6,
    borderColor: "#F1F5F9",
    borderWidth: 1,
  },
  txLeft: {
    flex: 1,
  },
  txName: {
    fontSize: 12,
    fontWeight: "600",
    color: "#0F172A",
  },
  txDate: {
    fontSize: 10,
    color: "#94A3B8",
    marginTop: 2,
  },
  txRight: {
    alignItems: "flex-end",
    gap: 4,
  },
  txAmount: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0F172A",
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  badge: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeGreen: { backgroundColor: "#D1FAE5" },
  badgeRed: { backgroundColor: "#FEE2E2" },
  badgeText: {
    fontSize: 8,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  badgeTextGreen: { color: "#065F46" },
  badgeTextRed: { color: "#991B1B" },
  statusBadge: {},
  statusText: {
    fontSize: 8,
    fontWeight: "600",
    textTransform: "capitalize",
  },
  statusPaid: { color: "#059669" },
  statusPending: { color: "#D97706" },
  blockTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#475569",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: 8,
    marginBottom: 12,
  },
  cardFlat: {
    width: "48.5%",
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 8,
    padding: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  flatCount: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
    marginTop: 6,
  },
  flatLabel: {
    fontSize: 10,
    color: "#64748B",
    fontWeight: "600",
    marginTop: 2,
  },
});
