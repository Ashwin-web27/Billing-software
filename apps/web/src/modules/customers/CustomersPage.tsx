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
      <div className="page-header">
        <h1 className="page-title">Customers</h1>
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
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading || isPending ? (
              <tr>
                <td colSpan={11} style={{ textAlign: "center", padding: 24 }}>
                  <span className="btn-spinner" style={{ borderColor: "var(--primary)" }} /> Loading...
                </td>
              </tr>
            ) : customers.length === 0 ? (
              <tr>
                <td colSpan={11} style={{ textAlign: "center", padding: 24 }}>
                  No customers found. Click "Add Customer" to onboard your first business partner.
                </td>
              </tr>
            ) : (
              customers.map((c) => (
                <tr key={c.id}>
                  <td style={{ fontWeight: 600, color: "var(--text)" }}>{c.name}</td>
                  <td>{c.contact || <span style={{ color: "var(--muted)" }}>None</span>}</td>
                  <td>{c.gstin || <span style={{ color: "var(--muted)" }}>B2C / None</span>}</td>
                  <td>{c.state}</td>
                  <td>{c.billingAddress}</td>
                  <td>{c.shippingAddress || <span style={{ color: "var(--muted)" }}>None</span>}</td>
                  <td>{c.creditTerms || <span style={{ color: "var(--muted)" }}>Due on Receipt</span>}</td>
                  <td>{c.creditLimit > 0 ? `₹${c.creditLimit.toLocaleString()}` : "No Limit"}</td>
                  <td style={{ color: c.openingBalance > 0 ? "var(--danger)" : "inherit" }}>
                    ₹{c.openingBalance.toLocaleString()}
                  </td>
                  <td>
                    <div className="action-buttons">
                      <button className="btn-action" onClick={() => openViewModal(c)} aria-label="View">
                        <Eye size={14} />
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
          <div className="modal-content">
            <div className="modal-header">
              <h3>Customer Details</h3>
              <button className="modal-close" onClick={() => setViewModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Customer Name</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingCustomer?.name}</div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>GSTIN</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingCustomer?.gstin || "B2C / None"}</div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>State</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingCustomer?.state}</div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Contact Info</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingCustomer?.contact || "None"}</div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Billing Address</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingCustomer?.billingAddress}</div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Shipping Address</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingCustomer?.shippingAddress || "None / Same as billing"}</div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Credit Terms</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingCustomer?.creditTerms || "Due on Receipt"}</div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Credit Limit</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>
                  {viewingCustomer && viewingCustomer.creditLimit > 0 ? `₹${viewingCustomer.creditLimit.toLocaleString()}` : "No Limit"}
                </div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Opening / Outstanding Balance</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>₹{viewingCustomer?.openingBalance.toLocaleString()}</div>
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
    </div>
  );
}
