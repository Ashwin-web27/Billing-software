import { useEffect, useState } from "react";
import { Truck, Search, Plus, Printer, X, ShieldAlert, CheckCircle2, AlertCircle } from "lucide-react";
import {
  listEwayBills,
  createEwayBill,
  cancelEwayBill,
  updateEwayBillVehicle,
  type EwayBill
} from "../auth/api";
import { useAuthStore } from "../auth/store";

export function EwayBillPage() {
  const session = useAuthStore((state) => state.session);
  const [list, setList] = useState<EwayBill[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modals / forms state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [invoiceId, setInvoiceId] = useState("");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [transporterName, setTransporterName] = useState("");
  const [transporterId, setTransporterId] = useState("");
  const [distanceKm, setDistanceKm] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Cancellation and Update states
  const [selectedEway, setSelectedEway] = useState<EwayBill | null>(null);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [showUpdateVehicleModal, setShowUpdateVehicleModal] = useState(false);
  const [newVehicleNumber, setNewVehicleNumber] = useState("");

  const fetchList = () => {
    if (!session) return;
    setLoading(true);
    setError(null);
    listEwayBills(page, limit, statusFilter || undefined, search || undefined)
      .then((res) => {
        setList(res.data);
        setTotal(res.meta.total);
      })
      .catch(() => setError("Failed to fetch E-Way Bills."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchList();
  }, [page, statusFilter, session?.activeCompany.company_id]);

  // Search debounce
  useEffect(() => {
    const delay = setTimeout(() => {
      setPage(1);
      fetchList();
    }, 400);
    return () => clearTimeout(delay);
  }, [search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      await createEwayBill({
        invoiceId,
        vehicleNumber,
        transporterName: transporterName || undefined,
        transporterId: transporterId || undefined,
        distanceKm: parseFloat(distanceKm)
      });
      setShowCreateModal(false);
      // Reset inputs
      setInvoiceId("");
      setVehicleNumber("");
      setTransporterName("");
      setTransporterId("");
      setDistanceKm("");
      fetchList();
    } catch (err: any) {
      setCreateError(err.response?.data?.detail?.message || "Failed to create E-Way Bill.");
    } finally {
      setCreating(false);
    }
  };

  const handleCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEway) return;
    try {
      await cancelEwayBill(selectedEway.id, cancelReason);
      setShowCancelModal(false);
      setCancelReason("");
      fetchList();
    } catch (err: any) {
      alert(err.response?.data?.detail?.message || "Failed to cancel E-Way Bill.");
    }
  };

  const handleUpdateVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEway) return;
    try {
      await updateEwayBillVehicle(selectedEway.id, newVehicleNumber);
      setShowUpdateVehicleModal(false);
      setNewVehicleNumber("");
      fetchList();
    } catch (err: any) {
      alert(err.response?.data?.detail?.message || "Failed to update vehicle.");
    }
  };

  return (
    <div style={{ padding: "8px" }}>
      <div className="dash-hero" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
        <div>
          <h1>E-Way Bills</h1>
          <p>Generate, manage, and cancel transport E-Way bills for high-value outward supplies.</p>
        </div>
        <button onClick={() => setShowCreateModal(true)} className="auth-btn" style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "42px", width: "auto" }}>
          <Plus size={18} /> Generate E-Way Bill
        </button>
      </div>

      {/* Filter and search bar */}
      <div className="filter-bar">
        <div className="input-wrapper" style={{ margin: 0, flex: 1, minWidth: "240px" }}>
          <span className="input-icon">
            <Search size={18} />
          </span>
          <input
            type="text"
            placeholder="Search by Bill Number, Vehicle, or Transporter..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="auth-input"
          style={{ width: "200px", margin: 0, padding: "10px 14px" }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="generated">Generated</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {loading && (
        <div style={{ textAlign: "center", padding: "48px" }}>
          <span className="btn-spinner" style={{ borderColor: "var(--primary)", width: "32px", height: "32px" }} />
          <p style={{ color: "#64748B", marginTop: "12px" }}>Fetching E-Way bills...</p>
        </div>
      )}

      {error && !loading && (
        <div className="dash-notice error" style={{ margin: "16px 0" }}>
          {error}
        </div>
      )}

      {!loading && !error && (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>E-Way Bill Number</th>
                <th>Invoice Number</th>
                <th>Customer</th>
                <th>Vehicle Number</th>
                <th>Distance</th>
                <th>Generated At</th>
                <th>Valid Until</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((bill) => (
                <tr key={bill.id}>
                  <td style={{ fontWeight: 600, color: "#1E293B" }}>{bill.ewayBillNumber || "Processing"}</td>
                  <td>{bill.invoiceNumber || "N/A"}</td>
                  <td>{bill.customerName || "N/A"}</td>
                  <td>
                    <span className="vehicle-plate">{bill.vehicleNumber}</span>
                  </td>
                  <td style={{ fontWeight: 500, color: "var(--primary)" }}>{bill.distanceKm} km</td>
                  <td>{new Date(bill.generatedAt).toLocaleString("en-IN")}</td>
                  <td>{new Date(bill.validUntil).toLocaleString("en-IN")}</td>
                  <td>
                    {bill.status === "generated" ? (
                      <span className="badge badge-active">Active</span>
                    ) : (
                      <span className="badge badge-cancelled">Cancelled</span>
                    )}
                  </td>
                  <td>
                    {bill.status === "generated" && (
                      <div className="action-buttons" style={{ justifyContent: "flex-end" }}>
                        <button
                          className="btn-action"
                          onClick={() => { setSelectedEway(bill); setNewVehicleNumber(bill.vehicleNumber); setShowUpdateVehicleModal(true); }}
                          title="Update Vehicle"
                          style={{ fontSize: "12px", padding: "4px 8px" }}
                        >
                          Update Vehicle
                        </button>
                        <button
                          className="btn-action delete"
                          onClick={() => { setSelectedEway(bill); setShowCancelModal(true); }}
                          title="Cancel"
                          style={{ fontSize: "12px", padding: "4px 8px" }}
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {list.length === 0 && (
                <tr>
                  <td colSpan={9} style={{ textAlign: "center", color: "#64748B", padding: "24px" }}>
                    No E-Way bills generated yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* CREATE MODAL */}
      {showCreateModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: "500px" }}>
            <div className="modal-header">
              <h3 style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Truck size={20} style={{ color: "#2563EB" }} /> Generate E-Way Bill
              </h3>
              <button className="modal-close" onClick={() => setShowCreateModal(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreate}>
              <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {createError && (
                  <div className="dash-notice error" style={{ margin: "0 0 12px", fontSize: "13px" }}>
                    <ShieldAlert size={16} /> {createError}
                  </div>
                )}

                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#475569", marginBottom: "4px" }}>Invoice ID *</label>
                  <div className="input-wrapper" style={{ margin: 0 }}>
                    <input
                      required
                      placeholder="Paste Invoice UUID (e.g. 019f75...)"
                      value={invoiceId}
                      onChange={(e) => setInvoiceId(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#475569", marginBottom: "4px" }}>Vehicle Number *</label>
                    <div className="input-wrapper" style={{ margin: 0 }}>
                      <input
                        required
                        placeholder="e.g. MH-12-XX-1234"
                        value={vehicleNumber}
                        onChange={(e) => setVehicleNumber(e.target.value)}
                        style={{ textTransform: "uppercase" }}
                      />
                    </div>
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#475569", marginBottom: "4px" }}>Distance (in KM) *</label>
                    <div className="input-wrapper" style={{ margin: 0 }}>
                      <input
                        required
                        type="number"
                        placeholder="e.g. 150"
                        value={distanceKm}
                        onChange={(e) => setDistanceKm(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#475569", marginBottom: "4px" }}>Transporter Name (Optional)</label>
                  <div className="input-wrapper" style={{ margin: 0 }}>
                    <input
                      placeholder="e.g. Blue Dart Logistics"
                      value={transporterName}
                      onChange={(e) => setTransporterName(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#475569", marginBottom: "4px" }}>Transporter ID (Optional)</label>
                  <div className="input-wrapper" style={{ margin: 0 }}>
                    <input
                      placeholder="e.g. GSTIN/PAN of Transporter"
                      value={transporterId}
                      onChange={(e) => setTransporterId(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" onClick={() => setShowCreateModal(false)} className="auth-btn secondary" style={{ width: "auto" }}>
                  Cancel
                </button>
                <button type="submit" disabled={creating} className="auth-btn" style={{ width: "auto" }}>
                  {creating ? "Generating..." : "Generate Bill"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CANCEL MODAL */}
      {showCancelModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: "400px" }}>
            <div className="modal-header">
              <h3>Cancel E-Way Bill</h3>
              <button className="modal-close" onClick={() => setShowCancelModal(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCancel}>
              <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#475569", marginBottom: "4px" }}>Reason for Cancellation *</label>
                  <div className="input-wrapper" style={{ margin: 0 }}>
                    <input
                      required
                      placeholder="e.g. Order Cancelled, Incorrect Vehicle Details"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" onClick={() => setShowCancelModal(false)} className="auth-btn secondary" style={{ width: "auto" }}>
                  Go Back
                </button>
                <button type="submit" className="auth-btn" style={{ width: "auto", background: "var(--danger)" }}>
                  Confirm Cancellation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UPDATE VEHICLE MODAL */}
      {showUpdateVehicleModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: "400px" }}>
            <div className="modal-header">
              <h3>Update Vehicle Number</h3>
              <button className="modal-close" onClick={() => setShowUpdateVehicleModal(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpdateVehicle}>
              <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#475569", marginBottom: "4px" }}>New Vehicle Number *</label>
                  <div className="input-wrapper" style={{ margin: 0 }}>
                    <input
                      required
                      placeholder="e.g. MH-12-YY-9999"
                      value={newVehicleNumber}
                      onChange={(e) => setNewVehicleNumber(e.target.value)}
                      style={{ textTransform: "uppercase" }}
                    />
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" onClick={() => setShowUpdateVehicleModal(false)} className="auth-btn secondary" style={{ width: "auto" }}>
                  Cancel
                </button>
                <button type="submit" className="auth-btn" style={{ width: "auto" }}>
                  Update Vehicle
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
