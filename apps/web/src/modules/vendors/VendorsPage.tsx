import { useEffect, useState, useTransition } from "react";
import { Plus, Search, Edit2, Trash2, X, AlertCircle, Eye, BookOpen } from "lucide-react";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

import {
  listVendors,
  createVendor,
  updateVendor,
  deleteVendor,
  type Vendor,
} from "../auth/api";
import { AuthButton } from "../auth/components/AuthButton";

const vendorSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  gstin: z.string().length(15, "GSTIN must be exactly 15 characters").optional().or(z.literal("")),
  state: z.string().min(2, "State is required"),
  contact: z.string().optional().or(z.literal("")),
  address: z.string().optional().or(z.literal("")),
  bankDetails: z.string().optional().or(z.literal("")),
});

type VendorFormValues = z.infer<typeof vendorSchema>;

export function VendorsPage() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Modal States
  const [modalOpen, setModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);

  // View States
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewingVendor, setViewingVendor] = useState<Vendor | null>(null);

  const openViewModal = (v: Vendor) => {
    setViewingVendor(v);
    setViewModalOpen(true);
  };

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<VendorFormValues>({
    resolver: zodResolver(vendorSchema),
  });

  const fetchVendors = async () => {
    setLoading(true);
    setError(undefined);
    try {
      const res = await listVendors(page, 10, search || undefined);
      setVendors(res.data);
      setTotal(res.meta.total);
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to load vendors");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVendors();
  }, [page, search]);

  const openAddModal = () => {
    setEditingVendor(null);
    reset({
      name: "",
      gstin: "",
      state: "",
      contact: "",
      address: "",
      bankDetails: "",
    });
    setModalOpen(true);
  };

  const openEditModal = (vendor: Vendor) => {
    setEditingVendor(vendor);
    reset({
      name: vendor.name,
      gstin: vendor.gstin || "",
      state: vendor.state,
      contact: vendor.contact || "",
      address: vendor.address || "",
      bankDetails: vendor.bankDetails || "",
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: VendorFormValues) => {
    try {
      const payload = {
        name: values.name,
        gstin: values.gstin || null,
        state: values.state,
        contact: values.contact || null,
        address: values.address || null,
        bankDetails: values.bankDetails || null,
      };

      if (editingVendor) {
        await updateVendor(editingVendor.id, payload);
      } else {
        await createVendor(payload);
      }
      setModalOpen(false);
      fetchVendors();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to save vendor");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this vendor?")) return;
    try {
      await deleteVendor(id);
      fetchVendors();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to delete vendor");
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Vendors</h1>
        <AuthButton type="button" onClick={openAddModal} style={{ width: "auto" }}>
          <Plus size={16} /> Add Vendor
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
              <th>Address</th>
              <th>GSTIN</th>
              <th>State</th>
              <th>Bank Details</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading || isPending ? (
              <tr>
                <td colSpan={7} style={{ textAlign: "center", padding: 24 }}>
                  <span className="btn-spinner" style={{ borderColor: "var(--primary)" }} /> Loading...
                </td>
              </tr>
            ) : vendors.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: "center", padding: 24 }}>
                  No vendors found. Click "Add Vendor" to onboard your first supplier.
                </td>
              </tr>
            ) : (
              vendors.map((v) => (
                <tr key={v.id}>
                  <td style={{ fontWeight: 600, color: "var(--text)" }}>{v.name}</td>
                  <td>{v.contact || <span style={{ color: "var(--muted)" }}>None</span>}</td>
                  <td>{v.address || <span style={{ color: "var(--muted)" }}>None</span>}</td>
                  <td>{v.gstin || <span style={{ color: "var(--muted)" }}>None / Unregistered</span>}</td>
                  <td>{v.state}</td>
                  <td>{v.bankDetails || <span style={{ color: "var(--muted)" }}>None</span>}</td>
                  <td>
                    <div className="action-buttons">
                      <button
                        className="btn-action"
                        onClick={() => window.dispatchEvent(new CustomEvent("switch-tab", { detail: { tab: "vendor_ledger" } }))}
                        aria-label="View Ledger"
                        title="View Vendor Ledger"
                      >
                        <BookOpen size={14} style={{ color: "var(--primary)" }} />
                      </button>
                      <button className="btn-action" onClick={() => openViewModal(v)} aria-label="View">
                        <Eye size={14} />
                      </button>
                      <button className="btn-action" onClick={() => openEditModal(v)} aria-label="Edit">
                        <Edit2 size={14} />
                      </button>
                      <button className="btn-action delete" onClick={() => handleDelete(v.id)} aria-label="Delete">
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
        <span>Showing {vendors.length} of {total} vendors</span>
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
              <h3>{editingVendor ? "Edit Vendor" : "Add Vendor"}</h3>
              <button className="modal-close" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit(onSubmit)}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Vendor Name</label>
                  <div className="input-wrapper">
                    <input {...register("name")} placeholder="Vendor or company name" />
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
                  <label>Address (Optional)</label>
                  <div className="input-wrapper">
                    <input {...register("address")} placeholder="Vendor address details" />
                  </div>
                  {errors.address && <p className="form-error-text">{errors.address.message}</p>}
                </div>

                <div className="form-group">
                  <label>Bank Details (Optional)</label>
                  <div className="input-wrapper">
                    <input {...register("bankDetails")} placeholder="IFSC, Account Number, Bank Name" />
                  </div>
                  {errors.bankDetails && <p className="form-error-text">{errors.bankDetails.message}</p>}
                </div>
              </div>
              <div className="modal-footer">
                <AuthButton type="button" variant="secondary" onClick={() => setModalOpen(false)} style={{ width: "auto" }}>
                  Cancel
                </AuthButton>
                <AuthButton type="submit" loading={isSubmitting} style={{ width: "auto" }}>
                  {editingVendor ? "Save Changes" : "Create"}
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
              <h3>Vendor Details</h3>
              <button className="modal-close" onClick={() => setViewModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Vendor Name</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingVendor?.name}</div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>GSTIN</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingVendor?.gstin || "None / Unregistered"}</div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>State</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingVendor?.state}</div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Contact Info</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingVendor?.contact || "None"}</div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Address</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingVendor?.address || "None"}</div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Bank Details</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingVendor?.bankDetails || "None"}</div>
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
