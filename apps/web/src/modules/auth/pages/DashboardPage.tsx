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

import { createCompany, listCompanies, logout, switchCompany, reactivateCompany, deactivateCompany, getDeletionPreview, deleteCompany, toApiFailure, type DeletionPreview } from "../api";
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

  // States and actions for Switcher Page Lifecycle Management
  const [deactivating, setDeactivating] = useState(false);
  const [reactivating, setReactivating] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [preview, setPreview] = useState<DeletionPreview | null>(null);
  const [confirmName, setConfirmName] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deletingCompany, setDeletingCompany] = useState<{ id: string; name: string } | null>(null);

  const handleDeactivate = async (id: string, name: string) => {
    if (!session) return;
    if (!confirm(`Are you sure you want to deactivate ${name}? Normal members will lose access immediately.`)) return;
    setDeactivating(true);
    setMessage(undefined);
    try {
      const updated = await deactivateCompany(session.accessToken, id);
      const updatedCompanies = session.companies.map(c => 
        c.company_id === updated.company_id ? { ...c, is_active: false } : c
      );
      
      if (id === session.activeCompany.company_id) {
        const nextActive = updatedCompanies.find(c => c.is_active);
        if (nextActive) {
          const switchResult = await switchCompany(session.accessToken, nextActive.company_id);
          setSession({
            accessToken: switchResult.accessToken,
            refreshToken: switchResult.refreshToken || session.refreshToken,
            user: session.user,
            companies: updatedCompanies,
            activeCompany: switchResult.company,
          });
        } else {
          clearSession();
          window.location.href = "/login";
          return;
        }
      } else {
        setSession({
          accessToken: session.accessToken,
          refreshToken: session.refreshToken,
          user: session.user,
          companies: updatedCompanies,
          activeCompany: session.activeCompany,
        });
      }
      window.location.reload();
    } catch (err: any) {
      setMessage(err.response?.data?.detail?.message || "Failed to deactivate business");
      setMessageType("error");
    } finally {
      setDeactivating(false);
    }
  };

  const handleReactivate = async (id: string, name: string) => {
    if (!session) return;
    if (!confirm(`Are you sure you want to reactivate ${name}?`)) return;
    setReactivating(true);
    setMessage(undefined);
    try {
      const updated = await reactivateCompany(session.accessToken, id);
      const updatedCompanies = session.companies.map(c => 
        c.company_id === updated.company_id ? { ...c, is_active: true } : c
      );
      
      const activeCompany = id === session.activeCompany.company_id 
        ? { ...session.activeCompany, is_active: true } 
        : session.activeCompany;

      setSession({
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
        user: session.user,
        companies: updatedCompanies,
        activeCompany,
      });
      window.location.reload();
    } catch (err: any) {
      setMessage(err.response?.data?.detail?.message || "Failed to reactivate business");
      setMessageType("error");
    } finally {
      setReactivating(false);
    }
  };

  const handleOpenDeleteModal = async (id: string, name: string) => {
    if (!session) return;
    setLoadingPreview(true);
    setMessage(undefined);
    try {
      const previewData = await getDeletionPreview(session.accessToken, id);
      setPreview(previewData);
      setDeletingCompany({ id, name });
      setConfirmName("");
      setDeleteModalOpen(true);
    } catch (err: any) {
      setMessage(err.response?.data?.detail?.message || "Failed to load deletion preview data");
      setMessageType("error");
    } finally {
      setLoadingPreview(false);
    }
  };

  const handlePermanentDelete = async () => {
    if (!session || !deletingCompany || !preview) return;
    if (confirmName !== deletingCompany.name) {
      alert("Please type the exact business name to confirm deletion.");
      return;
    }
    setDeleting(true);
    try {
      await deleteCompany(session.accessToken, deletingCompany.id);
      setDeleteModalOpen(false);
      
      const updatedCompanies = session.companies.filter(c => c.company_id !== deletingCompany.id);
      
      if (deletingCompany.id === session.activeCompany.company_id) {
        const nextActive = updatedCompanies.find(c => c.is_active);
        if (nextActive) {
          const switchResult = await switchCompany(session.accessToken, nextActive.company_id);
          setSession({
            accessToken: switchResult.accessToken,
            refreshToken: switchResult.refreshToken || session.refreshToken,
            user: session.user,
            companies: updatedCompanies,
            activeCompany: switchResult.company,
          });
        } else {
          clearSession();
          window.location.href = "/login";
          return;
        }
      } else {
        setSession({
          accessToken: session.accessToken,
          refreshToken: session.refreshToken,
          user: session.user,
          companies: updatedCompanies,
          activeCompany: session.activeCompany,
        });
      }
      window.location.reload();
    } catch (err: any) {
      alert(err.response?.data?.detail?.message || "Failed to delete business permanently");
    } finally {
      setDeleting(false);
    }
  };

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
                <div
                  key={company.company_id}
                  className={`company-card ${
                    company.company_id === session.activeCompany.company_id
                      ? "selected"
                      : ""
                  }`}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    width: "100%",
                    textAlign: "left",
                    padding: "16px",
                    border: "1px solid var(--border)",
                    borderRadius: "8px",
                    background: "white",
                  }}
                >
                  <div
                    style={{
                      cursor: company.is_active ? "pointer" : "default",
                      flexGrow: 1,
                      opacity: company.is_active ? 1 : 0.6,
                    }}
                    onClick={() => {
                      if (company.is_active) {
                        selectCompany(company.company_id);
                      }
                    }}
                  >
                    <div className="company-name" style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
                      {company.company_name}
                      {!company.is_active && (
                        <span style={{ fontSize: "0.75rem", background: "#fee2e2", color: "#991b1b", padding: "2px 6px", borderRadius: 4, fontWeight: 600 }}>
                          🔒 INACTIVE
                        </span>
                      )}
                    </div>
                    <div className="company-role" style={{ color: "var(--muted)", fontSize: "0.85rem", marginTop: 4 }}>
                      Role: {company.role}
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    {company.role === "admin" ? (
                      <div style={{ display: "flex", gap: 8 }}>
                        {company.is_active ? (
                          <>
                            <button
                              type="button"
                              style={{
                                background: "#991b1b",
                                color: "white",
                                border: "none",
                                padding: "6px 12px",
                                borderRadius: "4px",
                                cursor: "pointer",
                                fontWeight: "500",
                                fontSize: "0.85rem",
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeactivate(company.company_id, company.company_name);
                              }}
                              disabled={deactivating}
                            >
                              Deactivate
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              style={{
                                background: "var(--primary)",
                                color: "white",
                                border: "none",
                                padding: "6px 12px",
                                borderRadius: "4px",
                                cursor: "pointer",
                                fontWeight: "500",
                                fontSize: "0.85rem",
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleReactivate(company.company_id, company.company_name);
                              }}
                              disabled={reactivating}
                            >
                              Reactivate
                            </button>
                            <button
                              type="button"
                              style={{
                                background: "#991b1b",
                                color: "white",
                                border: "none",
                                padding: "6px 12px",
                                borderRadius: "4px",
                                cursor: "pointer",
                                fontWeight: "500",
                                fontSize: "0.85rem",
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenDeleteModal(company.company_id, company.company_name);
                              }}
                              disabled={loadingPreview}
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    ) : (
                      <span className={getRoleBadgeClass(company.role)}>
                        {company.role}
                      </span>
                    )}
                  </div>
                </div>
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

      {deleteModalOpen && preview && deletingCompany && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: "rgba(0, 0, 0, 0.5)",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          zIndex: 1000,
        }}>
          <div style={{
            background: "white",
            padding: 32,
            borderRadius: 8,
            maxWidth: 500,
            width: "90%",
            boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06)",
          }}>
            <h2 style={{ fontSize: "1.2rem", fontWeight: 700, color: "#991b1b", margin: "0 0 16px" }}>
              Confirm Permanent Deletion
            </h2>

            <div style={{ fontSize: "0.9rem", color: "var(--text)", marginBottom: 20 }}>
              <p style={{ fontWeight: 600, margin: "0 0 8px" }}>This business contains:</p>
              <ul style={{ listStyleType: "none", paddingLeft: 0, margin: "0 0 16px", display: "flex", flexDirection: "column", gap: 6 }}>
                <li style={{ display: "flex", alignItems: "center", gap: 6 }}>✓ {preview.products.toLocaleString()} Products</li>
                <li style={{ display: "flex", alignItems: "center", gap: 6 }}>✓ {preview.customers.toLocaleString()} Customers</li>
                <li style={{ display: "flex", alignItems: "center", gap: 6 }}>✓ {preview.vendors.toLocaleString()} Vendors</li>
                <li style={{ display: "flex", alignItems: "center", gap: 6 }}>✓ {preview.invoices.toLocaleString()} Invoices</li>
                <li style={{ display: "flex", alignItems: "center", gap: 6 }}>✓ {preview.purchaseOrders.toLocaleString()} Purchase Orders</li>
                <li style={{ display: "flex", alignItems: "center", gap: 6 }}>✓ {preview.payments.toLocaleString()} Payments</li>
                <li style={{ display: "flex", alignItems: "center", gap: 6 }}>✓ {preview.ledgerEntries.toLocaleString()} Ledger Entries</li>
              </ul>
              
              <p style={{ marginTop: 16, color: "#991b1b", fontWeight: 600, lineHeight: 1.4 }}>
                Deleting this business will permanently remove ALL associated records. This action cannot be undone.
              </p>
            </div>

            <div style={{ marginBottom: 24 }}>
              <label style={{ fontSize: "0.85rem", fontWeight: 600, display: "block", marginBottom: 8, color: "var(--text)" }}>
                To continue, type: <strong style={{ color: "black" }}>{deletingCompany.name}</strong>
              </label>
              <input
                type="text"
                style={{
                  width: "100%",
                  padding: "8px 12px",
                  borderRadius: 4,
                  border: "1px solid var(--border)",
                  fontSize: "0.9rem",
                  boxSizing: "border-box",
                }}
                placeholder="Type business name here"
                value={confirmName}
                onChange={(e) => setConfirmName(e.target.value)}
              />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 12 }}>
              <button
                type="button"
                style={{
                  background: "#e5e7eb",
                  color: "#374151",
                  border: "none",
                  padding: "8px 16px",
                  borderRadius: 4,
                  cursor: "pointer",
                  fontWeight: 600,
                  fontSize: "0.85rem",
                }}
                onClick={() => setDeleteModalOpen(false)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                style={{
                  background: confirmName === deletingCompany.name ? "#991b1b" : "#fca5a5",
                  color: "white",
                  border: "none",
                  padding: "8px 16px",
                  borderRadius: 4,
                  cursor: confirmName === deletingCompany.name ? "pointer" : "not-allowed",
                  fontWeight: 600,
                  fontSize: "0.85rem",
                }}
                onClick={handlePermanentDelete}
                disabled={deleting || confirmName !== deletingCompany.name}
              >
                {deleting ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
