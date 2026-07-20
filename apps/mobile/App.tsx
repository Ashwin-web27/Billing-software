import React, { useEffect, useState } from "react";
import { StatusBar } from "expo-status-bar";
import {
  StyleSheet,
  Text,
  View,
  SafeAreaView,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import {
  Home,
  Building2,
  Users,
  Truck,
  Package,
  Settings,
  X,
  LogOut,
  ChevronRight,
  UserCheck,
  Percent,
  Archive,
  FileText,
  BookOpen,
  Barcode,
  BarChart2,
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

export default function App() {
  const { session, loading, loadStoredSession, clearSession } = useAuthStore();
  const [authScreen, setAuthScreen] = useState<"login" | "register" | "forgot_password">("login");
  
  const permissions = session?.activeCompany?.permissions || [];
  const isAdmin = session?.activeCompany?.role === "admin";

  const [activeTab, setActiveTab] = useState<
    "dashboard" | "switcher" | "customers" | "khata" | "quotations" | "invoices" | "vendors" | "purchase_orders" | "products" | "inventory" | "settings" | "taxes" | "users" | "eway_bill" | "barcode" | "reports"
  >(() => {
    return (isAdmin || permissions.includes("dashboard")) ? "dashboard" : "switcher";
  });
  
  const [menuOpen, setMenuOpen] = useState(false);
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
    if (currentIsAdmin || currentPermissions.includes("dashboard")) available.push("dashboard");
    if (currentIsAdmin || currentPermissions.includes("customers")) {
      available.push("customers");
      available.push("khata");
      available.push("quotations");
      available.push("invoices");
      available.push("eway_bill");
      available.push("reports");
    }
    if (currentIsAdmin || currentPermissions.includes("vendors")) {
      available.push("vendors");
      available.push("purchase_orders");
    }
    if (currentIsAdmin || currentPermissions.includes("products")) {
      available.push("products");
      available.push("inventory");
      available.push("barcode");
    }
    if (currentIsAdmin || currentPermissions.includes("settings")) {
      available.push("settings");
      available.push("taxes");
    }
    if (currentIsAdmin) available.push("users");

    if (!available.includes(activeTab)) {
      setActiveTab((currentIsAdmin || currentPermissions.includes("dashboard")) ? "dashboard" : "switcher");
    }
  }, [session?.activeCompany?.company_id]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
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
      <SafeAreaView style={styles.authContainer}>
        <StatusBar style="dark" />
        {authScreen === "login" ? (
          <LoginScreen navigation={mockNavigation} />
        ) : authScreen === "register" ? (
          <RegisterScreen navigation={mockNavigation} />
        ) : (
          <ForgotPasswordScreen navigation={mockNavigation} />
        )}
      </SafeAreaView>
    );
  }

  // ── Authenticated Flow (Dashboard Tabs & Sidebar Menu) ──────────────
  return (
    <SafeAreaView style={styles.appContainer}>
      <StatusBar style="dark" />
      <View style={styles.mainContent}>
        {activeTab === "dashboard" && (isAdmin || permissions.includes("dashboard")) && (
          <DashboardScreen onOpenMenu={() => setMenuOpen(true)} />
        )}
        {activeTab === "switcher" && <CompanySwitcherScreen />}
        {activeTab === "customers" && (isAdmin || permissions.includes("customers")) && (
          <CustomersScreen onOpenMenu={() => setMenuOpen(true)} />
        )}
        {activeTab === "khata" && (isAdmin || permissions.includes("customers")) && (
          <KhataScreen onOpenMenu={() => setMenuOpen(true)} />
        )}
        {activeTab === "quotations" && (isAdmin || permissions.includes("customers")) && (
          <QuotationsScreen
            onOpenMenu={() => setMenuOpen(true)}
            onNavigateToInvoice={(invoiceId) => {
              setNavInvoiceId(invoiceId);
              setActiveTab("invoices");
            }}
          />
        )}
        {activeTab === "invoices" && (isAdmin || permissions.includes("customers")) && (
          <InvoicesScreen
            onOpenMenu={() => setMenuOpen(true)}
            initialInvoiceId={navInvoiceId}
            onClearInitialInvoiceId={() => setNavInvoiceId(undefined)}
          />
        )}
        {activeTab === "eway_bill" && (isAdmin || permissions.includes("customers")) && (
          <EwayBillScreen onOpenMenu={() => setMenuOpen(true)} />
        )}
        {activeTab === "reports" && (isAdmin || permissions.includes("customers")) && (
          <ReportsScreen onOpenMenu={() => setMenuOpen(true)} />
        )}
        {activeTab === "vendors" && (isAdmin || permissions.includes("vendors")) && (
          <VendorsScreen onOpenMenu={() => setMenuOpen(true)} />
        )}
        {activeTab === "purchase_orders" && (isAdmin || permissions.includes("vendors")) && (
          <PurchaseOrdersScreen onOpenMenu={() => setMenuOpen(true)} />
        )}
        {activeTab === "products" && (isAdmin || permissions.includes("products")) && (
          <ProductsScreen onOpenMenu={() => setMenuOpen(true)} />
        )}
        {activeTab === "barcode" && (isAdmin || permissions.includes("products")) && (
          <BarcodeScreen onOpenMenu={() => setMenuOpen(true)} />
        )}
        {activeTab === "inventory" && (isAdmin || permissions.includes("products")) && (
          <InventoryScreen onOpenMenu={() => setMenuOpen(true)} />
        )}
        {activeTab === "settings" && (isAdmin || permissions.includes("settings")) && (
          <SettingsScreen onOpenMenu={() => setMenuOpen(true)} />
        )}
        {activeTab === "taxes" && (isAdmin || permissions.includes("settings")) && (
          <TaxConfigScreen onOpenMenu={() => setMenuOpen(true)} />
        )}
        {activeTab === "users" && isAdmin && (
          <UsersScreen onOpenMenu={() => setMenuOpen(true)} />
        )}
      </View>

      {/* Bottom Tab Bar */}
      <View style={styles.tabBar}>
        {(isAdmin || permissions.includes("dashboard")) && (
          <TouchableOpacity
            style={[styles.tabItem, activeTab === "dashboard" && styles.tabItemActive]}
            onPress={() => setActiveTab("dashboard")}
          >
            <Home color={activeTab === "dashboard" ? "#2563EB" : "#64748B"} size={20} />
            <Text style={[styles.tabLabel, activeTab === "dashboard" && styles.tabLabelActive]}>Home</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.tabItem, activeTab === "switcher" && styles.tabItemActive]}
          onPress={() => setActiveTab("switcher")}
        >
          <Building2 color={activeTab === "switcher" ? "#2563EB" : "#64748B"} size={20} />
          <Text style={[styles.tabLabel, activeTab === "switcher" && styles.tabLabelActive]}>Businesses</Text>
        </TouchableOpacity>

        {(isAdmin || permissions.includes("settings")) && (
          <TouchableOpacity
            style={[styles.tabItem, activeTab === "settings" && styles.tabItemActive]}
            onPress={() => setActiveTab("settings")}
          >
            <Settings color={activeTab === "settings" ? "#2563EB" : "#64748B"} size={20} />
            <Text style={[styles.tabLabel, activeTab === "settings" && styles.tabLabelActive]}>Settings</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Left Drawer / Sidebar Menu */}
      {menuOpen && (
        <View style={styles.drawerOverlay}>
          {/* Backdrop */}
          <TouchableOpacity
            style={styles.drawerBackdrop}
            activeOpacity={1}
            onPress={() => setMenuOpen(false)}
          />

          {/* Drawer container */}
          <View style={styles.drawerContainer}>
            {/* Header */}
            <View style={styles.drawerHeader}>
              <Text style={styles.drawerLogo}>Ledgerly</Text>
              <TouchableOpacity onPress={() => setMenuOpen(false)}>
                <X color="#64748B" size={22} />
              </TouchableOpacity>
            </View>

            {/* Profile Info Card */}
            <View style={styles.drawerProfile}>
              <View style={styles.drawerAvatar}>
                <Text style={styles.drawerAvatarText}>
                  {session?.user.name
                    ? session.user.name
                        .split(" ")
                        .map((n) => n[0])
                        .join("")
                        .toUpperCase()
                        .slice(0, 2)
                    : "US"}
                </Text>
              </View>
              <View style={styles.drawerProfileInfo}>
                <Text style={styles.drawerUserName} numberOfLines={1}>
                  {session?.user.name}
                </Text>
                <Text style={styles.drawerCompanyRole} numberOfLines={1}>
                  {session?.activeCompany?.company_name} ({session?.activeCompany?.role})
                </Text>
              </View>
            </View>

            {/* Navigation links */}
            <ScrollView style={styles.drawerScroll} showsVerticalScrollIndicator={false}>
              <Text style={styles.drawerGroupTitle}>Menu</Text>

              {(isAdmin || permissions.includes("dashboard")) && (
                <TouchableOpacity
                  style={[styles.drawerItem, activeTab === "dashboard" && styles.drawerItemActive]}
                  onPress={() => {
                    setActiveTab("dashboard");
                    setMenuOpen(false);
                  }}
                >
                  <Home color={activeTab === "dashboard" ? "#2563EB" : "#64748B"} size={18} />
                  <Text
                    style={[styles.drawerItemText, activeTab === "dashboard" && styles.drawerItemTextActive]}
                  >
                    Home
                  </Text>
                  <ChevronRight color="#CBD5E1" size={14} style={{ marginLeft: "auto" }} />
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[styles.drawerItem, activeTab === "switcher" && styles.drawerItemActive]}
                onPress={() => {
                  setActiveTab("switcher");
                  setMenuOpen(false);
                }}
              >
                <Building2 color={activeTab === "switcher" ? "#2563EB" : "#64748B"} size={18} />
                <Text
                  style={[styles.drawerItemText, activeTab === "switcher" && styles.drawerItemTextActive]}
                >
                  Businesses
                </Text>
                <ChevronRight color="#CBD5E1" size={14} style={{ marginLeft: "auto" }} />
              </TouchableOpacity>

              {(isAdmin || permissions.includes("customers") || permissions.includes("vendors") || permissions.includes("products")) && (
                <>
                  <Text style={styles.drawerGroupTitle}>Features</Text>

                  {(isAdmin || permissions.includes("customers")) && (
                    <>
                      <TouchableOpacity
                        style={[styles.drawerItem, activeTab === "customers" && styles.drawerItemActive]}
                        onPress={() => {
                          setActiveTab("customers");
                          setMenuOpen(false);
                        }}
                      >
                        <Users color={activeTab === "customers" ? "#2563EB" : "#64748B"} size={18} />
                        <Text
                          style={[styles.drawerItemText, activeTab === "customers" && styles.drawerItemTextActive]}
                        >
                          Customers
                        </Text>
                        <ChevronRight color="#CBD5E1" size={14} style={{ marginLeft: "auto" }} />
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.drawerItem, activeTab === "khata" && styles.drawerItemActive]}
                        onPress={() => {
                          setActiveTab("khata");
                          setMenuOpen(false);
                        }}
                      >
                        <BookOpen color={activeTab === "khata" ? "#2563EB" : "#64748B"} size={18} />
                        <Text
                          style={[styles.drawerItemText, activeTab === "khata" && styles.drawerItemTextActive]}
                        >
                          Khata Ledger
                        </Text>
                        <ChevronRight color="#CBD5E1" size={14} style={{ marginLeft: "auto" }} />
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.drawerItem, activeTab === "quotations" && styles.drawerItemActive]}
                        onPress={() => {
                          setActiveTab("quotations");
                          setMenuOpen(false);
                        }}
                      >
                        <FileText color={activeTab === "quotations" ? "#2563EB" : "#64748B"} size={18} />
                        <Text
                          style={[styles.drawerItemText, activeTab === "quotations" && styles.drawerItemTextActive]}
                        >
                          Quotations
                        </Text>
                        <ChevronRight color="#CBD5E1" size={14} style={{ marginLeft: "auto" }} />
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.drawerItem, activeTab === "invoices" && styles.drawerItemActive]}
                        onPress={() => {
                          setActiveTab("invoices");
                          setMenuOpen(false);
                        }}
                      >
                        <FileText color={activeTab === "invoices" ? "#2563EB" : "#64748B"} size={18} />
                        <Text
                          style={[styles.drawerItemText, activeTab === "invoices" && styles.drawerItemTextActive]}
                        >
                          Invoices
                        </Text>
                        <ChevronRight color="#CBD5E1" size={14} style={{ marginLeft: "auto" }} />
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.drawerItem, activeTab === "eway_bill" && styles.drawerItemActive]}
                        onPress={() => {
                          setActiveTab("eway_bill");
                          setMenuOpen(false);
                        }}
                      >
                        <Truck color={activeTab === "eway_bill" ? "#2563EB" : "#64748B"} size={18} />
                        <Text
                          style={[styles.drawerItemText, activeTab === "eway_bill" && styles.drawerItemTextActive]}
                        >
                          E-Way Bills
                        </Text>
                        <ChevronRight color="#CBD5E1" size={14} style={{ marginLeft: "auto" }} />
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.drawerItem, activeTab === "reports" && styles.drawerItemActive]}
                        onPress={() => {
                          setActiveTab("reports");
                          setMenuOpen(false);
                        }}
                      >
                        <BarChart2 color={activeTab === "reports" ? "#2563EB" : "#64748B"} size={18} />
                        <Text
                          style={[styles.drawerItemText, activeTab === "reports" && styles.drawerItemTextActive]}
                        >
                          Reports
                        </Text>
                        <ChevronRight color="#CBD5E1" size={14} style={{ marginLeft: "auto" }} />
                      </TouchableOpacity>
                    </>
                  )}

                  {(isAdmin || permissions.includes("vendors")) && (
                    <TouchableOpacity
                      style={[styles.drawerItem, activeTab === "vendors" && styles.drawerItemActive]}
                      onPress={() => {
                        setActiveTab("vendors");
                        setMenuOpen(false);
                      }}
                    >
                      <Truck color={activeTab === "vendors" ? "#2563EB" : "#64748B"} size={18} />
                      <Text
                        style={[styles.drawerItemText, activeTab === "vendors" && styles.drawerItemTextActive]}
                      >
                        Vendors
                      </Text>
                      <ChevronRight color="#CBD5E1" size={14} style={{ marginLeft: "auto" }} />
                    </TouchableOpacity>
                  )}

                  {(isAdmin || permissions.includes("vendors")) && (
                    <TouchableOpacity
                      style={[styles.drawerItem, activeTab === "purchase_orders" && styles.drawerItemActive]}
                      onPress={() => {
                        setActiveTab("purchase_orders");
                        setMenuOpen(false);
                      }}
                    >
                      <FileText color={activeTab === "purchase_orders" ? "#2563EB" : "#64748B"} size={18} />
                      <Text
                        style={[styles.drawerItemText, activeTab === "purchase_orders" && styles.drawerItemTextActive]}
                      >
                        Purchase Orders
                      </Text>
                      <ChevronRight color="#CBD5E1" size={14} style={{ marginLeft: "auto" }} />
                    </TouchableOpacity>
                  )}

                  {(isAdmin || permissions.includes("products")) && (
                    <>
                      <TouchableOpacity
                        style={[styles.drawerItem, activeTab === "products" && styles.drawerItemActive]}
                        onPress={() => {
                          setActiveTab("products");
                          setMenuOpen(false);
                        }}
                      >
                        <Package color={activeTab === "products" ? "#2563EB" : "#64748B"} size={18} />
                        <Text
                          style={[styles.drawerItemText, activeTab === "products" && styles.drawerItemTextActive]}
                        >
                          Products
                        </Text>
                        <ChevronRight color="#CBD5E1" size={14} style={{ marginLeft: "auto" }} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.drawerItem, activeTab === "barcode" && styles.drawerItemActive]}
                        onPress={() => {
                          setActiveTab("barcode");
                          setMenuOpen(false);
                        }}
                      >
                        <Barcode color={activeTab === "barcode" ? "#2563EB" : "#64748B"} size={18} />
                        <Text
                          style={[styles.drawerItemText, activeTab === "barcode" && styles.drawerItemTextActive]}
                        >
                          Barcodes
                        </Text>
                        <ChevronRight color="#CBD5E1" size={14} style={{ marginLeft: "auto" }} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.drawerItem, activeTab === "inventory" && styles.drawerItemActive]}
                        onPress={() => {
                          setActiveTab("inventory");
                          setMenuOpen(false);
                        }}
                      >
                        <Archive color={activeTab === "inventory" ? "#2563EB" : "#64748B"} size={18} />
                        <Text
                          style={[styles.drawerItemText, activeTab === "inventory" && styles.drawerItemTextActive]}
                        >
                          Inventory
                        </Text>
                        <ChevronRight color="#CBD5E1" size={14} style={{ marginLeft: "auto" }} />
                      </TouchableOpacity>
                    </>
                  )}
                </>
              )}

              {(isAdmin || permissions.includes("settings") || isAdmin) && (
                <>
                  <Text style={styles.drawerGroupTitle}>Other</Text>

                  {(isAdmin || permissions.includes("settings")) && (
                    <>
                      <TouchableOpacity
                        style={[styles.drawerItem, activeTab === "taxes" && styles.drawerItemActive]}
                        onPress={() => {
                          setActiveTab("taxes");
                          setMenuOpen(false);
                        }}
                      >
                        <Percent color={activeTab === "taxes" ? "#2563EB" : "#64748B"} size={18} />
                        <Text
                          style={[styles.drawerItemText, activeTab === "taxes" && styles.drawerItemTextActive]}
                        >
                          Tax Config
                        </Text>
                        <ChevronRight color="#CBD5E1" size={14} style={{ marginLeft: "auto" }} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.drawerItem, activeTab === "settings" && styles.drawerItemActive]}
                        onPress={() => {
                          setActiveTab("settings");
                          setMenuOpen(false);
                        }}
                      >
                        <Settings color={activeTab === "settings" ? "#2563EB" : "#64748B"} size={18} />
                        <Text
                          style={[styles.drawerItemText, activeTab === "settings" && styles.drawerItemTextActive]}
                        >
                          Settings
                        </Text>
                        <ChevronRight color="#CBD5E1" size={14} style={{ marginLeft: "auto" }} />
                      </TouchableOpacity>
                    </>
                  )}

                  {isAdmin && (
                    <TouchableOpacity
                      style={[styles.drawerItem, activeTab === "users" && styles.drawerItemActive]}
                      onPress={() => {
                        setActiveTab("users");
                        setMenuOpen(false);
                      }}
                    >
                      <UserCheck color={activeTab === "users" ? "#2563EB" : "#64748B"} size={18} />
                      <Text
                        style={[styles.drawerItemText, activeTab === "users" && styles.drawerItemTextActive]}
                      >
                        Users
                      </Text>
                      <ChevronRight color="#CBD5E1" size={14} style={{ marginLeft: "auto" }} />
                    </TouchableOpacity>
                  )}
                </>
              )}
            </ScrollView>

            {/* Logout button */}
            <TouchableOpacity
              style={styles.drawerLogout}
              onPress={() => {
                setMenuOpen(false);
                clearSession();
              }}
            >
              <LogOut color="#EF4444" size={18} />
              <Text style={styles.drawerLogoutText}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </SafeAreaView>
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
    height: 60,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    backgroundColor: "white",
    alignItems: "center",
    justifyContent: "space-around",
    paddingBottom: 8,
  },
  tabItem: {
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
    paddingTop: 6,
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
  // ── Sidebar Drawer Styles ──────────────────────────────────────────
  drawerOverlay: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    zIndex: 999,
  },
  drawerBackdrop: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(15, 23, 42, 0.4)",
  },
  drawerContainer: {
    width: "78%",
    height: "100%",
    backgroundColor: "white",
    shadowColor: "#000",
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 16,
    paddingTop: 45,
    paddingBottom: 24,
    paddingHorizontal: 16,
    display: "flex",
    flexDirection: "column",
  },
  drawerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  drawerLogo: {
    fontSize: 18,
    fontWeight: "900",
    color: "#2563EB",
    letterSpacing: -0.4,
  },
  drawerProfile: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
  },
  drawerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    borderColor: "#DBEAFE",
    borderWidth: 1,
  },
  drawerAvatarText: {
    color: "#2563EB",
    fontWeight: "700",
    fontSize: 12,
  },
  drawerProfileInfo: {
    marginLeft: 10,
    flex: 1,
  },
  drawerUserName: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F172A",
  },
  drawerCompanyRole: {
    fontSize: 9,
    color: "#64748B",
    marginTop: 2,
    fontWeight: "500",
  },
  drawerScroll: {
    flex: 1,
  },
  drawerGroupTitle: {
    fontSize: 9,
    fontWeight: "800",
    color: "#94A3B8",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginTop: 14,
    marginBottom: 6,
    paddingLeft: 4,
  },
  drawerItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 6,
    marginBottom: 2,
  },
  drawerItemActive: {
    backgroundColor: "#EFF6FF",
  },
  drawerItemText: {
    marginLeft: 12,
    fontSize: 13,
    fontWeight: "600",
    color: "#475569",
  },
  drawerItemTextActive: {
    color: "#2563EB",
    fontWeight: "700",
  },
  drawerLogout: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    marginTop: 10,
    gap: 12,
  },
  drawerLogoutText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#EF4444",
  },
});
