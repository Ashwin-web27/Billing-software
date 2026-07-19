import type { ReactNode } from "react";
import { BookOpen, LogOut, Building2, Users, Truck, Package, Settings, Home, UserCog, Percent, Archive, FileText, Factory } from "lucide-react";
import { useAuthStore } from "../store";

interface DashboardLayoutProps {
  userName: string;
  userRole: string;
  onSignOut: () => void;
  activeTab?: string;
  setActiveTab?: (tab: string) => void;
  children: ReactNode;
}

export function DashboardLayout({
  userName,
  userRole,
  onSignOut,
  activeTab,
  setActiveTab,
  children,
}: DashboardLayoutProps) {
  const initials = userName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const session = useAuthStore((state) => state.session);
  const permissions = session?.activeCompany?.permissions || [];
  const isAdmin = session?.activeCompany?.role === "admin";

  const allTabs = [
    { id: "dashboard", label: "Dashboard", icon: <Home />, requiredPermission: "dashboard" },
    { id: "switcher", label: "Businesses", icon: <Building2 />, requiredPermission: null },
    { id: "customers", label: "Customers", icon: <Users />, requiredPermission: "customers" },
    { id: "khata", label: "Khata Ledger", icon: <BookOpen />, requiredPermission: "customers" },
    { id: "quotations", label: "Quotations", icon: <FileText />, requiredPermission: "customers" },
    { id: "invoices", label: "Invoices", icon: <FileText />, requiredPermission: "customers" },
    { id: "eway_bill", label: "E-Way Bills", icon: <Truck />, requiredPermission: "customers" },
    { id: "vendors", label: "Vendors", icon: <Truck />, requiredPermission: "vendors" },
    { id: "purchase_orders", label: "Purchase Orders", icon: <FileText />, requiredPermission: "vendors" },
    { id: "production", label: "Production", icon: <Factory />, requiredPermission: "products" },
    { id: "products", label: "Products", icon: <Package />, requiredPermission: "products" },
    { id: "barcode", label: "Barcodes", icon: <Package />, requiredPermission: "products" },
    { id: "inventory", label: "Inventory", icon: <Archive />, requiredPermission: "products" },
    { id: "reports", label: "Reports", icon: <FileText />, requiredPermission: "customers" },
    { id: "gst", label: "GST Reports", icon: <Percent />, requiredPermission: "settings" },
    { id: "settings", label: "Settings", icon: <Settings />, requiredPermission: "settings" },
    { id: "taxes", label: "Tax Config", icon: <Percent />, requiredPermission: "settings" },
    { id: "users", label: "Users", icon: <UserCog />, requiredPermission: "users" },
  ];

  const tabs = allTabs.filter((tab) => {
    if (tab.id === "switcher") return true;
    if (tab.id === "users") return isAdmin;
    if (isAdmin) return true;
    return permissions.includes(tab.requiredPermission!);
  });

  return (
    <div className="dashboard-shell">
      <nav className="dash-nav">
        <div className="dash-nav-brand">
          <div className="dash-nav-brand-icon">
            <BookOpen strokeWidth={2.5} />
          </div>
          <span className="dash-nav-brand-text">Ledgerly</span>
        </div>

        <div className="dash-nav-right">
          <div className="dash-user-info">
            <div className="dash-avatar">{initials}</div>
            <div>
              <div className="dash-user-name">{userName}</div>
              <div className="dash-user-role">{userRole}</div>
            </div>
          </div>
          <button className="dash-signout" onClick={onSignOut}>
            <LogOut />
            Sign out
          </button>
        </div>
      </nav>

      <div className="dash-body">
        {activeTab && setActiveTab && (
          <aside className="dash-sidebar">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                className={`sidebar-item ${activeTab === tab.id ? "active" : ""}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </aside>
        )}
        <main className="dash-main">{children}</main>
      </div>
    </div>
  );
}

