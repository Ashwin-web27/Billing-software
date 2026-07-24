import React from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import {
  Users,
  Truck,
  FileText,
  Receipt,
  Truck as EwayIcon,
  BarChart2,
  Percent,
  Package,
  Archive,
  Layers,
  Barcode,
  Settings,
  UserCheck,
  DollarSign,
  ChevronRight,
  LogOut,
} from "lucide-react-native";
import { useAuthStore } from "../../auth/store";
import { logout } from "../../auth/api";
import { Alert } from "react-native";

interface MoreModulesScreenProps {
  onOpenMenu?: () => void;
  onSelectTab: (tab: string) => void;
}

export function MoreModulesScreen({ onSelectTab }: MoreModulesScreenProps) {
  const session = useAuthStore((state) => state.session);
  const clearSession = useAuthStore((state) => state.clearSession);
  const permissions = session?.activeCompany?.permissions || [];
  const isAdmin = session?.activeCompany?.role === "admin";

  const handleSignOut = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          try {
            await logout();
          } finally {
            clearSession();
          }
        },
      },
    ]);
  };

  const checkPerm = (moduleKey: string) => {
    if (isAdmin) return true;
    if (permissions.includes(moduleKey)) return true;
    if (["khata", "quotations", "invoices", "eway_bill", "reports"].includes(moduleKey) && permissions.includes("customers")) return true;
    if (moduleKey === "gst_reports" && (permissions.includes("customers") || permissions.includes("settings"))) return true;
    if (["purchase_orders", "expenses"].includes(moduleKey) && permissions.includes("vendors")) return true;
    if (["production", "barcode", "inventory"].includes(moduleKey) && permissions.includes("products")) return true;
    if (moduleKey === "taxes" && permissions.includes("settings")) return true;
    return false;
  };

  const modules = [
    { key: "products", label: "Products / Items", desc: "Item catalog, prices & GST", icon: Package, color: "#2563EB", bg: "#EFF6FF" },
    { key: "customers", label: "Customers", desc: "Manage customer profiles & dues", icon: Users, color: "#2563EB", bg: "#EFF6FF" },
    { key: "vendors", label: "Vendors", desc: "Supplier profiles & balances", icon: Truck, color: "#7C3AED", bg: "#F3E8FF" },
    { key: "quotations", label: "Quotations", desc: "Create & convert estimates", icon: FileText, color: "#D97706", bg: "#FEF3C7" },
    { key: "purchase_orders", label: "Purchase Orders", desc: "PO management for vendors", icon: Receipt, color: "#059669", bg: "#D1FAE5" },
    { key: "expenses", label: "Expenses", desc: "Track operational expenses", icon: DollarSign, color: "#DC2626", bg: "#FEE2E2" },
    { key: "production", label: "Production", desc: "Manufacturing & batching", icon: Layers, color: "#4F46E5", bg: "#EEF2FF" },
    { key: "barcode", label: "Barcodes", desc: "Barcode scanning & generation", icon: Barcode, color: "#0891B2", bg: "#CFFAFE" },
    { key: "inventory", label: "Inventory Stock", desc: "Stock tracking & alerts", icon: Archive, color: "#059669", bg: "#ECFDF5" },
    { key: "eway_bill", label: "E-Way Bills", desc: "Transport & compliance bills", icon: EwayIcon, color: "#2563EB", bg: "#EFF6FF" },
    { key: "reports", label: "Reports", desc: "Sales, purchases & profit reports", icon: BarChart2, color: "#059669", bg: "#ECFDF5" },
    { key: "gst_reports", label: "GST Reports", desc: "GSTR-1, GSTR-3B filings", icon: Percent, color: "#7C3AED", bg: "#F3E8FF" },
    { key: "taxes", label: "Tax Config", desc: "GST tax rates & slabs", icon: Percent, color: "#D97706", bg: "#FEF3C7" },
    { key: "settings", label: "Settings", desc: "Company profile & invoices", icon: Settings, color: "#475569", bg: "#F1F5F9" },
  ];

  if (isAdmin) {
    modules.push({ key: "users", label: "User Access", desc: "Staff permission controls", icon: UserCheck, color: "#2563EB", bg: "#EFF6FF" });
  }

  const availableModules = modules.filter((m) => checkPerm(m.key));

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>All Features & Modules</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionHeader}>PERMITTED MODULES</Text>
        <View style={styles.grid}>
          {availableModules.map((item) => {
            const IconComp = item.icon;
            return (
              <TouchableOpacity
                key={item.key}
                style={styles.card}
                activeOpacity={0.7}
                onPress={() => onSelectTab(item.key)}
              >
                <View style={[styles.iconContainer, { backgroundColor: item.bg }]}>
                  <IconComp color={item.color} size={22} />
                </View>
                <View style={styles.cardTextContent}>
                  <Text style={styles.cardTitle}>{item.label}</Text>
                  <Text style={styles.cardDesc} numberOfLines={1}>{item.desc}</Text>
                </View>
                <ChevronRight color="#94A3B8" size={16} />
              </TouchableOpacity>
            );
          })}

          {/* Sign Out Action Button */}
          <TouchableOpacity
            style={[styles.card, { marginTop: 12, borderColor: "#FCA5A5" }]}
            activeOpacity={0.7}
            onPress={handleSignOut}
          >
            <View style={[styles.iconContainer, { backgroundColor: "#FEF2F2" }]}>
              <LogOut color="#EF4444" size={22} />
            </View>
            <View style={styles.cardTextContent}>
              <Text style={[styles.cardTitle, { color: "#EF4444" }]}>Sign Out</Text>
              <Text style={styles.cardDesc}>Log out from your current account</Text>
            </View>
            <ChevronRight color="#FCA5A5" size={16} />
          </TouchableOpacity>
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "white",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  menuBtn: {
    marginRight: 12,
    padding: 4,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  sectionHeader: {
    fontSize: 11,
    fontWeight: "700",
    color: "#94A3B8",
    letterSpacing: 0.8,
    marginBottom: 12,
  },
  grid: {
    gap: 10,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  iconContainer: {
    width: 42,
    height: 42,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  cardTextContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  cardDesc: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
});
