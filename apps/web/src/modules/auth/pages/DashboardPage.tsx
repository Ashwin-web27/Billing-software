import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  Building2,
  MapPin,
  FileText,
  AlertCircle,
  CheckCircle2,
  Plus,
  X,
} from "lucide-react";
import type { FormEvent } from "react";

import { createCompany, listCompanies, logout, switchCompany, toApiFailure } from "../api";
import { useAuthStore } from "../store";
import { DashboardLayout } from "../components/DashboardLayout";
import { AuthButton } from "../components/AuthButton";

// Import sub-pages
import { CustomersPage } from "../../customers/CustomersPage";
import { VendorsPage } from "../../vendors/VendorsPage";
import { ProductsPage } from "../../products/ProductsPage";
import { CompanyPage } from "../../company/CompanyPage";
import { TaxRatesPage } from "../../company/TaxRatesPage";
import { DashboardSummary } from "../../dashboard/DashboardSummary";
import { UsersPage } from "../../users/UsersPage";
import { InventoryPage } from "../../inventory/InventoryPage";
import { PurchaseOrdersPage } from "../../purchase_orders/PurchaseOrdersPage";
import { ProductionPage } from "../../production/ProductionPage";
import { QuotationsPage } from "../../quotations/QuotationsPage";
import { InvoicesPage } from "../../invoices/InvoicesPage";
import { KhataPage } from "../../khata/KhataPage";
import { ReportsPage } from "../../reports/ReportsPage";
import { GSTReportsPage } from "../../gst/GSTReportsPage";
import { EwayBillPage } from "../../eway_bill/EwayBillPage";
import { VendorLedgerPage } from "../../vendor_ledger/VendorLedgerPage";

function getRoleBadgeClass(role: string) {
  switch (role) {
    case "admin": return "dash-role-badge dash-role-admin";
    case "manager": return "dash-role-badge dash-role-manager";
    case "accountant": return "dash-role-badge dash-role-accountant";
    default: return "dash-role-badge dash-role-staff";
  }
}

export function DashboardPage() {
  const session = useAuthStore((state) => state.session);
  const setSession = useAuthStore((state) => state.setSession);
  const setActiveCompany = useAuthStore((state) => state.setActiveCompany);
  const clearSession = useAuthStore((state) => state.clearSession);
  const navigate = useNavigate();
  
  // Navigation active state
  const permissions = session?.activeCompany?.permissions || [];
  const isAdmin = session?.activeCompany?.role === "admin";

  const [activeTab, setActiveTab] = useState(() => {
    return (isAdmin || permissions.includes("dashboard")) ? "dashboard" : "switcher";
  });

  useEffect(() => {
    const handleSwitchTab = (e: Event) => {
      const customEvent = e as CustomEvent<{ tab: string; invoiceId?: string }>;
      if (customEvent.detail?.tab) {
        setActiveTab(customEvent.detail.tab);
        if (customEvent.detail.invoiceId) {
          sessionStorage.setItem("select_invoice_id", customEvent.detail.invoiceId);
        }
      }
    };
    window.addEventListener("switch-tab", handleSwitchTab);
    return () => window.removeEventListener("switch-tab", handleSwitchTab);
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
    }
    if (currentIsAdmin || currentPermissions.includes("vendors")) {
      available.push("vendors");
      available.push("vendor_ledger");
      available.push("purchase_orders");
    }

    if (currentIsAdmin || currentPermissions.includes("products")) {
      available.push("products");
      available.push("inventory");
      available.push("production");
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
  
  const [message, setMessage] = useState<string>();
  const [messageType, setMessageType] = useState<"success" | "error">("success");
  const [adding, setAdding] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [companyState, setCompanyState] = useState("");
  const [companyGstin, setCompanyGstin] = useState("");

  useEffect(() => {
    if (!session) return;
    listCompanies(session.accessToken)
      .then((companies) => {
        const activeCompany =
          companies.find(
            (company) =>
              company.company_id === session.activeCompany.company_id
          ) ?? companies[0];
        if (activeCompany)
          setSession({ ...session, companies, activeCompany });
      })
      .catch((error) => {
        setMessage(toApiFailure(error).message);
        setMessageType("error");
      });
  }, []);

  if (!session) return <Navigate to="/login" replace />;

  const selectCompany = async (companyId: string) => {
    if (companyId === session.activeCompany.company_id) return;
    setMessage(undefined);
    try {
      const result = await switchCompany(session.accessToken, companyId);
      setActiveCompany(result.accessToken, result.company);
      setMessage(`Switched to ${result.company.company_name}.`);
      setMessageType("success");
    } catch (error) {
      setMessage(toApiFailure(error).message);
      setMessageType("error");
    }
  };

  const addBusiness = async (event: FormEvent) => {
    event.preventDefault();
    setMessage(undefined);
    try {
      const company = await createCompany(session.accessToken, {
        company_name: companyName,
        company_state: companyState,
        company_gstin: companyGstin || undefined,
      });
      const companies = [...session.companies, company];
      setSession({ ...session, companies });
      setAdding(false);
      setCompanyName("");
      setCompanyState("");
      setCompanyGstin("");
      await selectCompany(company.company_id);
    } catch (error) {
      setMessage(toApiFailure(error).message);
      setMessageType("error");
    }
  };

  const signOut = async () => {
    try {
      await logout(session.accessToken);
    } finally {
      clearSession();
      navigate("/login", { replace: true });
    }
  };

  return (
    <DashboardLayout
      userName={session.user.name}
      userRole={session.activeCompany.role}
      onSignOut={signOut}
      activeTab={activeTab}
      setActiveTab={setActiveTab}
    >
      {activeTab === "dashboard" && <DashboardSummary />}
      {activeTab === "switcher" && (
        <>
          {/* Welcome Hero */}
          <div className="dash-hero">
            <h1>Welcome back, {session.user.name.split(" ")[0]} 👋</h1>
            <p>Signed in as {session.user.email}</p>
          </div>

          {/* Active Company Card */}
          <div className="dash-active-company">
            <div>
              <p className="dash-active-label">Active Business</p>
              <p className="dash-active-name">
                {session.activeCompany.company_name}
              </p>
              {session.activeCompany.gstin && (
                <p className="dash-active-gstin">
                  GSTIN: {session.activeCompany.gstin}
                </p>
              )}
            </div>
            <span className={getRoleBadgeClass(session.activeCompany.role)}>
              {session.activeCompany.role}
            </span>
          </div>

          {/* Company Switcher */}
          <section className="dash-section">
            <h2>Business Switcher</h2>
            <p className="section-subtitle">
              Your data is always scoped to the selected business.
            </p>

            <div className="company-list">
              {session.companies.map((company) => (
                <button
                  key={company.company_id}
                  className={`company-card ${
                    company.company_id === session.activeCompany.company_id
                      ? "selected"
                      : ""
                  }`}
                  onClick={() => selectCompany(company.company_id)}
                >
                  <div>
                    <div className="company-name">{company.company_name}</div>
                    <div className="company-role">{company.role}</div>
                  </div>
                  <span className={getRoleBadgeClass(company.role)}>
                    {company.role}
                  </span>
                </button>
              ))}
            </div>

            <div className="add-business-toggle" style={{ marginTop: 20 }}>
              <AuthButton
                type="button"
                variant="secondary"
                onClick={() => setAdding((v) => !v)}
              >
                {adding ? (
                  <>
                    <X size={16} /> Cancel
                  </>
                ) : (
                  <>
                    <Plus size={16} /> Add another business
                  </>
                )}
              </AuthButton>
            </div>

            {adding && (
              <form className="add-business-form" onSubmit={addBusiness}>
                <div className="form-grid">
                  <div className="form-group">
                    <label>Business name</label>
                    <div className="input-wrapper">
                      <span className="input-icon">
                        <Building2 size={18} />
                      </span>
                      <input
                        required
                        placeholder="Company name"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Business state</label>
                    <div className="input-wrapper">
                      <span className="input-icon">
                        <MapPin size={18} />
                      </span>
                      <input
                        required
                        placeholder="e.g. Maharashtra"
                        value={companyState}
                        onChange={(e) => setCompanyState(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label>GSTIN (optional)</label>
                    <div className="input-wrapper">
                      <span className="input-icon">
                        <FileText size={18} />
                      </span>
                      <input
                        maxLength={15}
                        placeholder="22AAAAA0000A1Z5"
                        value={companyGstin}
                        onChange={(e) => setCompanyGstin(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
                <div style={{ marginTop: 16 }}>
                  <AuthButton type="submit">Create and switch</AuthButton>
                </div>
              </form>
            )}

            {message && (
              <div className={`dash-notice ${messageType}`}>
                {messageType === "success" ? (
                  <CheckCircle2 />
                ) : (
                  <AlertCircle />
                )}
                {message}
              </div>
            )}
          </section>
        </>
      )}

      {activeTab === "customers" && <CustomersPage />}
      {activeTab === "khata" && <KhataPage />}
      {activeTab === "quotations" && <QuotationsPage />}
      {activeTab === "invoices" && <InvoicesPage />}
      {activeTab === "vendors" && <VendorsPage />}
      {activeTab === "vendor_ledger" && <VendorLedgerPage />}
      {activeTab === "purchase_orders" && <PurchaseOrdersPage />}

      {activeTab === "production" && <ProductionPage />}
      {activeTab === "products" && <ProductsPage />}
      {activeTab === "inventory" && <InventoryPage />}
      {activeTab === "reports" && <ReportsPage />}
      {activeTab === "gst" && <GSTReportsPage />}
      {activeTab === "eway_bill" && <EwayBillPage />}
      {activeTab === "settings" && <CompanyPage />}
      {activeTab === "taxes" && <TaxRatesPage />}
      {activeTab === "users" && <UsersPage />}
    </DashboardLayout>
  );
}
