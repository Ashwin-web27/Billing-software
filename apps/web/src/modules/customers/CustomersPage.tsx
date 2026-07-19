import { useEffect, useState, useTransition } from "react";
import { Plus, Search, Edit2, Trash2, X, AlertCircle, Eye } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

import {
  listCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  type Customer,
} from "../auth/api";
import { AuthButton } from "../auth/components/AuthButton";
import { ShareModal } from "../auth/components/ShareModal";
import { CustomerLedgerModal } from "./components/CustomerLedgerModal";

const customerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  gstin: z.string().length(15, "GSTIN must be exactly 15 characters").optional().or(z.literal("")),
  state: z.string().min(2, "State is required"),
  contact: z.string().optional().or(z.literal("")),
  billingAddress: z.string().min(2, "Billing address is required"),
  shippingAddress: z.string().optional().or(z.literal("")),
  creditTerms: z.string().optional().or(z.literal("")),
  creditLimit: z.coerce.number().min(0, "Credit limit must be 0 or positive"),
  openingBalance: z.coerce.number(),
});

type CustomerFormValues = z.infer<typeof customerSchema>;

export function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Modal States
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  // View States
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewingCustomer, setViewingCustomer] = useState<Customer | null>(null);

  // Share Modal States
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareChannel, setShareChannel] = useState<"email" | "whatsapp">("email");
  const [shareRecipient, setShareRecipient] = useState("");
  const [shareDocType, setShareDocType] = useState("customer_statement");

  // Ledger Modal State
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);

  const handleOpenShare = (channel: "email" | "whatsapp", docType: string) => {
    if (!viewingCustomer) return;
    setShareChannel(channel);
    setShareDocType(docType);

    const contactInfo = viewingCustomer.contact || "";
    const isEmail = contactInfo.includes("@");

    if (channel === "email") {
      setShareRecipient(isEmail ? contactInfo : "");
    } else {
      setShareRecipient(!isEmail ? contactInfo : "");
    }
    setShareModalOpen(true);
  };

  const openViewModal = (c: Customer) => {
    setViewingCustomer(c);
    setViewModalOpen(true);
  };

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(customerSchema),
  });

  const fetchCustomers = async () => {
    setLoading(true);
    setError(undefined);
    try {
      const res = await listCustomers(page, 10, search || undefined);
      setCustomers(res.data);
      setTotal(res.meta.total);
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to load customers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, [page, search]);

  const openAddModal = () => {
    setEditingCustomer(null);
    reset({
      name: "",
      gstin: "",
      state: "",
      contact: "",
      billingAddress: "",
      shippingAddress: "",
      creditTerms: "Due on Receipt",
      creditLimit: 0,
      openingBalance: 0,
    });
    setModalOpen(true);
  };

  const openEditModal = (customer: Customer) => {
    setEditingCustomer(customer);
    reset({
      name: customer.name,
      gstin: customer.gstin || "",
      state: customer.state,
      contact: customer.contact || "",
      billingAddress: customer.billingAddress,
      shippingAddress: customer.shippingAddress || "",
      creditTerms: customer.creditTerms || "Due on Receipt",
      creditLimit: customer.creditLimit,
      openingBalance: customer.openingBalance,
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: CustomerFormValues) => {
    try {
      const payload = {
        name: values.name,
        gstin: values.gstin || null,
        state: values.state,
        contact: values.contact || null,
        billingAddress: values.billingAddress,
        shippingAddress: values.shippingAddress || null,
        creditTerms: values.creditTerms || "Due on Receipt",
        creditLimit: values.creditLimit,
        openingBalance: values.openingBalance,
      };

      if (editingCustomer) {
        await updateCustomer(editingCustomer.id, payload);
      } else {
        await createCustomer(payload);
      }
      setModalOpen(false);
      fetchCustomers();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to save customer");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this customer?")) return;
    try {
      await deleteCustomer(id);
      fetchCustomers();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to delete customer");
    }
  };

  return (
    <div>
      <div className="page-header" style={{ marginBottom: "24px" }}>
        <div>
          <h1 className="page-title">Customers</h1>
          <p style={{ color: "var(--muted)", margin: "4px 0 0", fontSize: "0.9rem" }}>
            Onboard and manage business partners, track outstanding balances, and share account statements.
          </p>
        </div>
        <AuthButton type="button" onClick={openAddModal} style={{ width: "auto" }}>
          <Plus size={16} /> Add Customer
        </AuthButton>
      </div>

      <div className="search-row">
        <div className="search-wrapper">
          <span className="search-icon">
            <Search />
          </span>
          <input
            type="text"
            placeholder="Search by name, GSTIN, or state..."
            value={search}
            onChange={(e) => startTransition(() => setSearch(e.target.value))}
          />
        </div>
      </div>

      {error && (
        <div className="form-error-banner" style={{ marginBottom: 20 }}>
          <AlertCircle />
          <span>{error}</span>
        </div>
      )}

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Contact</th>
              <th>GSTIN</th>
              <th>State</th>
              <th>Billing Address</th>
              <th>Shipping Address</th>
              <th>Credit Terms</th>
              <th>Credit Limit</th>
              <th>Outstanding</th>
              <th style={{ textAlign: "right" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading || isPending ? (
              <tr>
                <td colSpan={10} style={{ textAlign: "center", padding: 24 }}>
                  <span className="btn-spinner" style={{ borderColor: "var(--primary)" }} /> Loading...
                </td>
              </tr>
            ) : customers.length === 0 ? (
              <tr>
                <td colSpan={10} style={{ textAlign: "center", padding: 24 }}>
                  No customers found. Click "Add Customer" to onboard your first business partner.
                </td>
              </tr>
            ) : (
              customers.map((c) => (
                <tr key={c.id}>
                  <td style={{ fontWeight: 600, color: "var(--text)" }}>{c.name}</td>
                  <td>{c.contact || <span style={{ color: "var(--muted)" }}>None</span>}</td>
                  <td>
                    {c.gstin ? (
                      <span className="badge badge-active">{c.gstin}</span>
                    ) : (
                      <span className="badge badge-b2c">B2C</span>
                    )}
                  </td>
                  <td>
                    <span className="badge badge-state">{c.state}</span>
                  </td>
                  <td>{c.billingAddress}</td>
                  <td>{c.shippingAddress || <span style={{ color: "var(--muted)" }}>None</span>}</td>
                  <td>{c.creditTerms || <span style={{ color: "var(--muted)" }}>Due on Receipt</span>}</td>
                  <td>{c.creditLimit > 0 ? `₹${c.creditLimit.toLocaleString()}` : "No Limit"}</td>
                  <td style={{ fontWeight: 600, color: c.openingBalance > 0 ? "var(--danger)" : "var(--success)" }}>
                    ₹{c.openingBalance.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </td>
                  <td>
                    <div className="action-buttons" style={{ justifyContent: "flex-end" }}>
                      <button className="btn-action" onClick={() => openViewModal(c)} aria-label="View">
                        <Eye size={14} style={{ color: "var(--primary)" }} />
                      </button>
                      <button className="btn-action" onClick={() => openEditModal(c)} aria-label="Edit">
                        <Edit2 size={14} />
                      </button>
                      <button className="btn-action delete" onClick={() => handleDelete(c.id)} aria-label="Delete">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="pagination-row">
        <span>Showing {customers.length} of {total} customers</span>
        <div className="pagination-controls">
          <button
            className="pagination-btn"
            disabled={page === 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </button>
          <button
            className="pagination-btn"
            disabled={page * 10 >= total}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      </div>

      {modalOpen && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div className="modal-header">
              <h3>{editingCustomer ? "Edit Customer" : "Add Customer"}</h3>
              <button className="modal-close" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit(onSubmit)}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Customer Name</label>
                  <div className="input-wrapper">
                    <input {...register("name")} placeholder="Business or Individual name" />
                  </div>
                  {errors.name && <p className="form-error-text">{errors.name.message}</p>}
                </div>

                <div className="form-group">
                  <label>GSTIN (Optional)</label>
                  <div className="input-wrapper">
                    <input {...register("gstin")} placeholder="22AAAAA0000A1Z5" maxLength={15} />
                  </div>
                  {errors.gstin && <p className="form-error-text">{errors.gstin.message}</p>}
                </div>

                <div className="form-group">
                  <label>State</label>
                  <div className="input-wrapper">
                    <input {...register("state")} placeholder="e.g. Maharashtra" />
                  </div>
                  {errors.state && <p className="form-error-text">{errors.state.message}</p>}
                </div>

                <div className="form-group">
                  <label>Contact Info (Optional)</label>
                  <div className="input-wrapper">
                    <input {...register("contact")} placeholder="Phone number or email" />
                  </div>
                  {errors.contact && <p className="form-error-text">{errors.contact.message}</p>}
                </div>

                <div className="form-group">
                  <label>Billing Address</label>
                  <div className="input-wrapper">
                    <input {...register("billingAddress")} placeholder="Full registered billing address" />
                  </div>
                  {errors.billingAddress && <p className="form-error-text">{errors.billingAddress.message}</p>}
                </div>

                <div className="form-group">
                  <label>Shipping Address (Optional)</label>
                  <div className="input-wrapper">
                    <input {...register("shippingAddress")} placeholder="Leave blank if same as billing" />
                  </div>
                  {errors.shippingAddress && <p className="form-error-text">{errors.shippingAddress.message}</p>}
                </div>

                <div className="form-group">
                  <label>Credit Terms (Optional)</label>
                  <div className="input-wrapper">
                    <input {...register("creditTerms")} placeholder="e.g. Net 30, Due on Receipt" />
                  </div>
                  {errors.creditTerms && <p className="form-error-text">{errors.creditTerms.message}</p>}
                </div>

                <div className="form-group">
                  <label>Credit Limit (₹)</label>
                  <div className="input-wrapper">
                    <input type="number" {...register("creditLimit")} placeholder="0 for no limit" />
                  </div>
                  {errors.creditLimit && <p className="form-error-text">{errors.creditLimit.message}</p>}
                </div>

                <div className="form-group">
                  <label>Opening Balance (₹)</label>
                  <div className="input-wrapper">
                    <input type="number" {...register("openingBalance")} placeholder="Amount owed at onboarding" />
                  </div>
                  {errors.openingBalance && <p className="form-error-text">{errors.openingBalance.message}</p>}
                </div>
              </div>
              <div className="modal-footer">
                <AuthButton type="button" variant="secondary" onClick={() => setModalOpen(false)} style={{ width: "auto" }}>
                  Cancel
                </AuthButton>
                <AuthButton type="submit" loading={isSubmitting} style={{ width: "auto" }}>
                  {editingCustomer ? "Save Changes" : "Create"}
                </AuthButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: "600px" }}>
            <div className="modal-header">
              <h3>Customer Details</h3>
              <button className="modal-close" onClick={() => setViewModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", borderBottom: "1px solid var(--border)", paddingBottom: "16px" }}>
                <div>
                  <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Customer Name</label>
                  <div style={{ fontSize: "1.05rem", fontWeight: "700", color: "var(--text)", marginTop: "4px" }}>{viewingCustomer?.name}</div>
                </div>
                <div>
                  <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>GSTIN</label>
                  <div style={{ marginTop: "4px" }}>
                    {viewingCustomer?.gstin ? (
                      <span className="badge badge-active">{viewingCustomer.gstin}</span>
                    ) : (
                      <span className="badge badge-b2c">B2C</span>
                    )}
                  </div>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", borderBottom: "1px solid var(--border)", paddingBottom: "16px" }}>
                <div>
                  <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>State</label>
                  <div style={{ marginTop: "4px" }}><span className="badge badge-state">{viewingCustomer?.state}</span></div>
                </div>
                <div>
                  <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Contact Info</label>
                  <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingCustomer?.contact || <span style={{ color: "var(--muted)" }}>None</span>}</div>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", borderBottom: "1px solid var(--border)", paddingBottom: "16px" }}>
                <div>
                  <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Billing Address</label>
                  <div style={{ fontSize: "0.9rem", color: "var(--text-secondary)", marginTop: "4px", lineHeight: "1.4" }}>{viewingCustomer?.billingAddress}</div>
                </div>
                <div>
                  <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Shipping Address</label>
                  <div style={{ fontSize: "0.9rem", color: "var(--text-secondary)", marginTop: "4px", lineHeight: "1.4" }}>{viewingCustomer?.shippingAddress || <span style={{ color: "var(--muted)" }}>Same as billing</span>}</div>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px", borderBottom: "1px solid var(--border)", paddingBottom: "16px" }}>
                <div>
                  <label style={{ fontSize: "0.7rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Credit Terms</label>
                  <div style={{ fontSize: "0.9rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingCustomer?.creditTerms || "Due on Receipt"}</div>
                </div>
                <div>
                  <label style={{ fontSize: "0.7rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Credit Limit</label>
                  <div style={{ fontSize: "0.9rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>
                    {viewingCustomer && viewingCustomer.creditLimit > 0 ? `₹${viewingCustomer.creditLimit.toLocaleString()}` : "No Limit"}
                  </div>
                </div>
                <div>
                  <label style={{ fontSize: "0.7rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Outstanding Balance</label>
                  <div style={{ fontSize: "0.95rem", fontWeight: "700", color: viewingCustomer && viewingCustomer.openingBalance > 0 ? "var(--danger)" : "var(--success)", marginTop: "4px" }}>
                    ₹{viewingCustomer?.openingBalance.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>

              <div style={{ paddingTop: "8px" }}>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Share / Dispatch Documents</label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginTop: "10px" }}>
                  <AuthButton type="button" variant="secondary" onClick={() => handleOpenShare("email", "customer_statement")} style={{ fontSize: "0.8rem", height: "34px" }}>
                    Email Statement
                  </AuthButton>
                  <AuthButton type="button" variant="secondary" onClick={() => handleOpenShare("whatsapp", "customer_statement")} style={{ fontSize: "0.8rem", height: "34px" }}>
                    WhatsApp Statement
                  </AuthButton>
                  <AuthButton type="button" variant="secondary" onClick={() => handleOpenShare("email", "khata_statement")} style={{ fontSize: "0.8rem", height: "34px" }}>
                    Email Khata Ledger
                  </AuthButton>
                  <AuthButton type="button" variant="secondary" onClick={() => handleOpenShare("whatsapp", "khata_statement")} style={{ fontSize: "0.8rem", height: "34px" }}>
                    WhatsApp Khata Ledger
                  </AuthButton>
                  <AuthButton type="button" variant="secondary" onClick={() => handleOpenShare("email", "credit_note")} style={{ fontSize: "0.8rem", height: "34px" }}>
                    Email Credit Note
                  </AuthButton>
                  <AuthButton type="button" variant="secondary" onClick={() => handleOpenShare("whatsapp", "credit_note")} style={{ fontSize: "0.8rem", height: "34px" }}>
                    WhatsApp Credit Note
                  </AuthButton>
                  <AuthButton type="button" variant="secondary" onClick={() => handleOpenShare("email", "debit_note")} style={{ fontSize: "0.8rem", height: "34px" }}>
                    Email Debit Note
                  </AuthButton>
                  <AuthButton type="button" variant="secondary" onClick={() => handleOpenShare("whatsapp", "debit_note")} style={{ fontSize: "0.8rem", height: "34px" }}>
                    WhatsApp Debit Note
                  </AuthButton>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <AuthButton type="button" variant="secondary" onClick={() => setViewModalOpen(false)} style={{ width: "auto" }}>
                Close
              </AuthButton>
            </div>
          </div>
        </div>
      )}

      {shareModalOpen && viewingCustomer && (
        <ShareModal
          isOpen={shareModalOpen}
          onClose={() => setShareModalOpen(false)}
          channel={shareChannel}
          defaultRecipient={shareRecipient}
          documentType={shareDocType}
          documentId={viewingCustomer.id}
        />
      )}
    </div>
  );
}
