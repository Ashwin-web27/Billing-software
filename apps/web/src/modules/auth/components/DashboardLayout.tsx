import type { ReactNode } from "react";
import { BookOpen, LogOut, Building2, Users, Truck, Package, Settings, Home, UserCog, Percent, Archive, FileText, Factory, BarChart3, IndianRupee } from "lucide-react";
import { useAuthStore } from "../store";

interface TabItem {
  id: string;
  label: string;
  icon: ReactNode;
  requiredPermission: string | null;
}

interface SidebarSection {
  label: string | null; // null = ungrouped (top-level items like Dashboard)
  items: TabItem[];
}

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


  const sidebarSections: SidebarSection[] = [
    {
      label: null,
      items: [
        { id: "dashboard", label: "Dashboard", icon: <Home size={18} />, requiredPermission: "dashboard" },
        { id: "switcher", label: "Businesses", icon: <Building2 size={18} />, requiredPermission: null },
      ],
    },
    {
      label: "SALES",
      items: [
        { id: "quotations", label: "Quotations", icon: <FileText size={18} />, requiredPermission: "customers" },
        { id: "invoices", label: "Invoices", icon: <FileText size={18} />, requiredPermission: "customers" },
        { id: "eway_bill", label: "E-Way Bills", icon: <Truck size={18} />, requiredPermission: "customers" },
      ],
    },
    {
      label: "MONEY",
      items: [
        { id: "khata", label: "Khata Ledger", icon: <IndianRupee size={18} />, requiredPermission: "customers" },
        { id: "customers", label: "Customers", icon: <Users size={18} />, requiredPermission: "customers" },
      ],
    },
    {
      label: "PURCHASES",
      items: [
        { id: "vendor_ledger", label: "Vendor Ledger", icon: <IndianRupee size={18} />, requiredPermission: "vendors" },
        { id: "vendors", label: "Vendors", icon: <Truck size={18} />, requiredPermission: "vendors" },
        { id: "purchase_orders", label: "Purchase Orders", icon: <FileText size={18} />, requiredPermission: "vendors" },
      ],
    },

    {
      label: "INVENTORY",
      items: [
        { id: "products", label: "Products / Items", icon: <Package size={18} />, requiredPermission: "products" },
        { id: "production", label: "Production / Manufacturing", icon: <Factory size={18} />, requiredPermission: "products" },
        { id: "inventory", label: "Inventory / Stock", icon: <Archive size={18} />, requiredPermission: "products" },
      ],
    },
    {
      label: "REPORTS",
      items: [
        { id: "reports", label: "Reports", icon: <BarChart3 size={18} />, requiredPermission: "customers" },
        { id: "gst", label: "GST Reports", icon: <Percent size={18} />, requiredPermission: "settings" },
      ],
    },
    {
      label: "ADMIN",
      items: [
        { id: "settings", label: "Settings", icon: <Settings size={18} />, requiredPermission: "settings" },
        { id: "taxes", label: "Tax Config", icon: <Percent size={18} />, requiredPermission: "settings" },
        { id: "users", label: "Users", icon: <UserCog size={18} />, requiredPermission: "users" },
      ],
    },
  ];

  // Filter each section's items by permission
  const filteredSections = sidebarSections
    .map((section) => ({
      ...section,
      items: section.items.filter((tab) => {
        if (tab.id === "switcher") return true;
        if (tab.id === "users") return isAdmin;
        if (isAdmin) return true;
        return permissions.includes(tab.requiredPermission!);
      }),
    }))
    .filter((section) => section.items.length > 0);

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
            {filteredSections.map((section, idx) => (
              <div key={section.label ?? `top-${idx}`} className="sidebar-section">
                {section.label && (
                  <div className="sidebar-section-label">{section.label}</div>
                )}
                {section.items.map((tab) => (
                  <button
                    key={tab.id}
                    className={`sidebar-item ${activeTab === tab.id ? "active" : ""}`}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    <span className="sidebar-item-icon">{tab.icon}</span>
                    <span className="sidebar-item-label">{tab.label}</span>
                  </button>
                ))}
              </div>
            ))}
          </aside>
        )}
        <main className="dash-main">{children}</main>
      </div>
    </div>
  );
}


