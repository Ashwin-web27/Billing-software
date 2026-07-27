import React, { useEffect, useState } from "react";
import { StatusBar } from "expo-status-bar";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Home,
  Package,
  FileText,
  BookOpen,
  MoreHorizontal,
} from "lucide-react-native";

import { useAuthStore } from "./src/modules/auth/store";
import { LoginScreen } from "./src/modules/auth/screens/LoginScreen";
import { RegisterScreen } from "./src/modules/auth/screens/RegisterScreen";
import { ForgotPasswordScreen } from "./src/modules/auth/screens/ForgotPasswordScreen";
import { CompanySwitcherScreen } from "./src/modules/auth/screens/CompanySwitcherScreen";
import { CustomersScreen } from "./src/modules/customers/screens/CustomersScreen";
import { KhataScreen } from "./src/modules/khata/screens/KhataScreen";
import { VendorsScreen } from "./src/modules/vendors/screens/VendorsScreen";
import { ProductsScreen } from "./src/modules/products/screens/ProductsScreen";
import { ProductionScreen } from "./src/modules/production/screens/ProductionScreen";
import { SettingsScreen } from "./src/modules/company/screens/SettingsScreen";
import { TaxConfigScreen } from "./src/modules/company/screens/TaxConfigScreen";
import { DashboardScreen } from "./src/modules/dashboard/screens/DashboardScreen";
import { UsersScreen } from "./src/modules/users/screens/UsersScreen";
import { InventoryScreen } from "./src/modules/inventory/screens/InventoryScreen";
import { PurchaseOrdersScreen } from "./src/modules/purchase_orders/screens/PurchaseOrdersScreen";
import { QuotationsScreen } from "./src/modules/quotations/screens/QuotationsScreen";
import { InvoicesScreen } from "./src/modules/invoices/screens/InvoicesScreen";
import { EwayBillScreen } from "./src/modules/eway_bill/screens/EwayBillScreen";
import { BarcodeScreen } from "./src/modules/barcode/screens/BarcodeScreen";
import { ReportsScreen } from "./src/modules/reports/screens/ReportsScreen";
import { GSTReportsScreen } from "./src/modules/gst/screens/GSTReportsScreen";
import { ExpensesScreen } from "./src/modules/expenses/screens/ExpensesScreen";
import { MoreModulesScreen } from "./src/modules/more/screens/MoreModulesScreen";

export function hasModulePermission(moduleKey: string, permissions: string[], isAdmin: boolean): boolean {
  if (isAdmin) return true;
  if (permissions.includes(moduleKey)) return true;
  if (["khata", "quotations", "invoices", "eway_bill", "reports"].includes(moduleKey) && permissions.includes("customers")) return true;
  if (moduleKey === "gst_reports" && (permissions.includes("customers") || permissions.includes("settings"))) return true;
  if (["purchase_orders", "expenses"].includes(moduleKey) && permissions.includes("vendors")) return true;
  if (["production", "barcode", "inventory"].includes(moduleKey) && permissions.includes("products")) return true;
  if (moduleKey === "taxes" && permissions.includes("settings")) return true;
  return false;
}

function MainApp() {
  const insets = useSafeAreaInsets();
  const { session, loading, loadStoredSession } = useAuthStore();
  const [authScreen, setAuthScreen] = useState<"login" | "register" | "forgot_password">("login");
  
  const permissions = session?.activeCompany?.permissions || [];
  const isAdmin = session?.activeCompany?.role === "admin";

  const [activeTab, setActiveTab] = useState<
    "dashboard" | "switcher" | "customers" | "khata" | "quotations" | "invoices" | "vendors" | "purchase_orders" | "expenses" | "products" | "production" | "inventory" | "settings" | "taxes" | "users" | "eway_bill" | "barcode" | "reports" | "gst_reports" | "more"
  >(() => {
    return (isAdmin || permissions.includes("dashboard")) ? "dashboard" : "switcher";
  });

  const [directCreateInvoice, setDirectCreateInvoice] = useState(false);
  const [directCreateQuotation, setDirectCreateQuotation] = useState(false);
  const [navInvoiceId, setNavInvoiceId] = useState<string | undefined>(undefined);

  useEffect(() => {
    loadStoredSession();
  }, []);

  // Dynamically update active tab if current tab is no longer permitted after company switch
  useEffect(() => {
    if (!session) return;
    const currentPermissions = session.activeCompany.permissions || [];
    const currentIsAdmin = session.activeCompany.role === "admin";
    
    const available = ["switcher"];
    const check = (key: string) => hasModulePermission(key, currentPermissions, currentIsAdmin);
    if (check("dashboard")) available.push("dashboard");
    if (check("customers")) available.push("customers");
    if (check("khata")) available.push("khata");
    if (check("quotations")) available.push("quotations");
    if (check("invoices")) available.push("invoices");
    if (check("eway_bill")) available.push("eway_bill");
    if (check("reports")) available.push("reports");
    if (check("gst_reports")) available.push("gst_reports");
    if (check("vendors")) available.push("vendors");
    if (check("purchase_orders")) available.push("purchase_orders");
    if (check("expenses")) available.push("expenses");
    if (check("products")) available.push("products");
    if (check("production")) available.push("production");
    if (check("barcode")) available.push("barcode");
    if (check("inventory")) available.push("inventory");
    if (check("taxes")) available.push("taxes");
    if (check("settings")) available.push("settings");
    if (currentIsAdmin) available.push("users");

    if (!available.includes(activeTab)) {
      setActiveTab(check("dashboard") ? "dashboard" : "switcher");
    }
  }, [session?.activeCompany?.company_id]);

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Initializing Ledgerly...</Text>
      </View>
    );
  }

  // ── Authentication Flow ────────────────────────────────────────────
  if (!session) {
    const mockNavigation = {
      navigate: (screenName: string, params?: any) => {
        if (screenName === "Register") {
          setAuthScreen("register");
        } else if (screenName === "Login") {
          setAuthScreen("login");
        } else if (screenName === "ForgotPassword") {
          setAuthScreen("forgot_password");
        }
      },
    };

    return (
      <View style={[styles.authContainer, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <StatusBar style="dark" />
        {authScreen === "login" ? (
          <LoginScreen navigation={mockNavigation} />
        ) : authScreen === "register" ? (
          <RegisterScreen navigation={mockNavigation} />
        ) : (
          <ForgotPasswordScreen navigation={mockNavigation} />
        )}
      </View>
    );
  }

  // Calculate bottom inset for bottom navigation bar
  const bottomInset = Math.max(insets.bottom, 8);

  // ── Authenticated Flow (Dashboard & Modern Bottom Tab Navigation) ──────────────
  return (
    <View style={[styles.appContainer, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />
      <View style={styles.mainContent}>
        {activeTab === "dashboard" && hasModulePermission("dashboard", permissions, isAdmin) && (
          <DashboardScreen
            onNavigateToCreateInvoice={() => {
              setDirectCreateInvoice(true);
              setActiveTab("invoices");
            }}
            onNavigateToCreateQuotation={() => {
              setDirectCreateQuotation(true);
              setActiveTab("quotations");
            }}
            onNavigateToRecordPayment={() => setActiveTab("khata")}
            onNavigateToCheckStock={() => setActiveTab("inventory")}
            onNavigateToInvoices={() => setActiveTab("invoices")}
            onNavigateToCompanySwitcher={() => setActiveTab("switcher")}
          />
        )}
        {activeTab === "switcher" && (
          <CompanySwitcherScreen
            onSwitchComplete={() => setActiveTab("dashboard")}
          />
        )}
        {activeTab === "customers" && hasModulePermission("customers", permissions, isAdmin) && (
          <CustomersScreen />
        )}
        {activeTab === "khata" && hasModulePermission("khata", permissions, isAdmin) && (
          <KhataScreen />
        )}
        {activeTab === "quotations" && hasModulePermission("quotations", permissions, isAdmin) && (
          <QuotationsScreen
            initialCreateOpen={directCreateQuotation}
            onClearInitialCreateOpen={() => setDirectCreateQuotation(false)}
            onNavigateToInvoice={(invoiceId) => {
              setNavInvoiceId(invoiceId);
              setActiveTab("invoices");
            }}
          />
        )}
        {activeTab === "invoices" && hasModulePermission("invoices", permissions, isAdmin) && (
          <InvoicesScreen
            initialInvoiceId={navInvoiceId}
            onClearInitialInvoiceId={() => setNavInvoiceId(undefined)}
            initialCreateOpen={directCreateInvoice}
            onClearInitialCreateOpen={() => setDirectCreateInvoice(false)}
          />
        )}
        {activeTab === "eway_bill" && hasModulePermission("eway_bill", permissions, isAdmin) && (
          <EwayBillScreen />
        )}
        {activeTab === "reports" && hasModulePermission("reports", permissions, isAdmin) && (
          <ReportsScreen />
        )}
        {activeTab === "gst_reports" && hasModulePermission("gst_reports", permissions, isAdmin) && (
          <GSTReportsScreen />
        )}
        {activeTab === "vendors" && hasModulePermission("vendors", permissions, isAdmin) && (
          <VendorsScreen />
        )}
        {activeTab === "purchase_orders" && hasModulePermission("purchase_orders", permissions, isAdmin) && (
          <PurchaseOrdersScreen />
        )}
        {activeTab === "expenses" && hasModulePermission("expenses", permissions, isAdmin) && (
          <ExpensesScreen />
        )}

        {activeTab === "products" && hasModulePermission("products", permissions, isAdmin) && (
          <ProductsScreen />
        )}
        {activeTab === "production" && hasModulePermission("production", permissions, isAdmin) && (
          <ProductionScreen />
        )}
        {activeTab === "barcode" && hasModulePermission("barcode", permissions, isAdmin) && (
          <BarcodeScreen />
        )}
        {activeTab === "inventory" && hasModulePermission("inventory", permissions, isAdmin) && (
          <InventoryScreen />
        )}
        {activeTab === "settings" && hasModulePermission("settings", permissions, isAdmin) && (
          <SettingsScreen />
        )}
        {activeTab === "taxes" && hasModulePermission("taxes", permissions, isAdmin) && (
          <TaxConfigScreen />
        )}
        {activeTab === "users" && isAdmin && (
          <UsersScreen />
        )}
        {activeTab === "more" && (
          <MoreModulesScreen
            onSelectTab={(tab) => {
              if (tab === "invoices") setDirectCreateInvoice(false);
              setActiveTab(tab as any);
            }}
          />
        )}
      </View>

      {/* Bottom Tab Bar */}
      <View style={[styles.tabBar, { paddingBottom: bottomInset, height: 52 + bottomInset }]}>
        {(isAdmin || permissions.includes("dashboard")) && (
          <TouchableOpacity
            style={[styles.tabItem, activeTab === "dashboard" && styles.tabItemActive]}
            onPress={() => setActiveTab("dashboard")}
          >
            <Home color={activeTab === "dashboard" ? "#2563EB" : "#64748B"} size={20} />
            <Text style={[styles.tabLabel, activeTab === "dashboard" && styles.tabLabelActive]}>Home</Text>
          </TouchableOpacity>
        )}

        {hasModulePermission("invoices", permissions, isAdmin) && (
          <TouchableOpacity
            style={[styles.tabItem, activeTab === "invoices" && styles.tabItemActive]}
            onPress={() => {
              setDirectCreateInvoice(false);
              setNavInvoiceId(undefined);
              setActiveTab("invoices");
            }}
          >
            <FileText color={activeTab === "invoices" ? "#2563EB" : "#64748B"} size={20} />
            <Text style={[styles.tabLabel, activeTab === "invoices" && styles.tabLabelActive]}>Billing</Text>
          </TouchableOpacity>
        )}

        {hasModulePermission("khata", permissions, isAdmin) && (
          <TouchableOpacity
            style={[styles.tabItem, activeTab === "khata" && styles.tabItemActive]}
            onPress={() => setActiveTab("khata")}
          >
            <BookOpen color={activeTab === "khata" ? "#2563EB" : "#64748B"} size={20} />
            <Text style={[styles.tabLabel, activeTab === "khata" && styles.tabLabelActive]}>Khata</Text>
          </TouchableOpacity>
        )}

        {(hasModulePermission("products", permissions, isAdmin) || hasModulePermission("inventory", permissions, isAdmin)) && (
          <TouchableOpacity
            style={[styles.tabItem, activeTab === "inventory" && styles.tabItemActive]}
            onPress={() => setActiveTab("inventory")}
          >
            <Package color={activeTab === "inventory" ? "#2563EB" : "#64748B"} size={20} />
            <Text style={[styles.tabLabel, activeTab === "inventory" && styles.tabLabelActive]}>Inventory</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.tabItem, activeTab === "more" && styles.tabItemActive]}
          onPress={() => setActiveTab("more")}
        >
          <MoreHorizontal color={activeTab === "more" ? "#2563EB" : "#64748B"} size={20} />
          <Text style={[styles.tabLabel, activeTab === "more" && styles.tabLabelActive]}>More</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MainApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#64748B",
    fontWeight: "500",
  },
  authContainer: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  appContainer: {
    flex: 1,
    backgroundColor: "white",
  },
  mainContent: {
    flex: 1,
  },
  tabBar: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    backgroundColor: "white",
    alignItems: "center",
    justifyContent: "space-around",
    paddingTop: 4,
  },
  tabItem: {
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
    paddingTop: 2,
  },
  tabItemActive: {},
  tabLabel: {
    fontSize: 10,
    color: "#64748B",
    marginTop: 4,
    fontWeight: "500",
  },
  tabLabelActive: {
    color: "#2563EB",
    fontWeight: "700",
  },
});
