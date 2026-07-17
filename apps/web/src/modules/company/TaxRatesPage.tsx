import { useEffect, useState } from "react";
import { AlertCircle, Plus, Edit2, X } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

import {
  listTaxRates,
  createTaxRate,
  updateTaxRate,
  type TaxRate,
} from "../auth/api";
import { AuthButton } from "../auth/components/AuthButton";

const taxRateSchema = z.object({
  name: z.string().min(1, "Name is required"),
  rate: z.coerce.number().min(0).max(100),
});

type TaxRateFormValues = z.infer<typeof taxRateSchema>;

export function TaxRatesPage() {
  const [taxRates, setTaxRates] = useState<TaxRate[]>([]);
  const [taxError, setTaxError] = useState<string>();
  const [loading, setLoading] = useState(true);

  // Modals for Tax Rates
  const [taxModalOpen, setTaxModalOpen] = useState(false);
  const [editingTaxRate, setEditingTaxRate] = useState<TaxRate | null>(null);

  const {
    register: registerTax,
    handleSubmit: handleTaxSubmit,
    reset: resetTax,
    formState: { errors: taxErrors, isSubmitting: taxSubmitting },
  } = useForm({
    resolver: zodResolver(taxRateSchema),
  });

  const loadData = async () => {
    setLoading(true);
    setTaxError(undefined);
    try {
      const ratesData = await listTaxRates();
      setTaxRates(ratesData);
    } catch (err: any) {
      setTaxError("Failed to load tax rates");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const onTaxSubmit = async (values: TaxRateFormValues) => {
    setTaxError(undefined);
    try {
      if (editingTaxRate) {
        await updateTaxRate(editingTaxRate.id, {
          name: values.name,
          rate: values.rate,
          is_active: editingTaxRate.isActive,
        });
      } else {
        await createTaxRate({
          name: values.name,
          rate: values.rate,
        });
      }
      setTaxModalOpen(false);
      resetTax();
      const rates = await listTaxRates();
      setTaxRates(rates);
    } catch (err: any) {
      setTaxError(err.response?.data?.detail?.message || "Failed to save tax rate");
    }
  };

  const handleToggleTaxRate = async (rate: TaxRate) => {
    try {
      await updateTaxRate(rate.id, {
        name: rate.name,
        rate: rate.rate,
        is_active: !rate.isActive,
      });
      const rates = await listTaxRates();
      setTaxRates(rates);
    } catch (err: any) {
      alert("Failed to toggle tax rate status");
    }
  };

  const openAddTaxModal = () => {
    setEditingTaxRate(null);
    resetTax({ name: "", rate: 0 });
    setTaxModalOpen(true);
  };

  const openEditTaxModal = (rate: TaxRate) => {
    setEditingTaxRate(rate);
    resetTax({ name: rate.name, rate: rate.rate });
    setTaxModalOpen(true);
  };

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: 48 }}>
        <span className="btn-spinner" style={{ borderColor: "var(--primary)" }} /> Loading tax rates...
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Tax Configuration</h1>
      </div>

      <div style={{ maxWidth: 800 }}>
        <div className="add-business-form" style={{ background: "white", padding: 24, margin: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 700, margin: 0 }}>GST Tax Rates Config</h2>
            <AuthButton type="button" onClick={openAddTaxModal} style={{ width: "auto", padding: "6px 12px", fontSize: "0.8rem" }}>
              <Plus size={14} /> Add Slab
            </AuthButton>
          </div>

          <p style={{ fontSize: "0.85rem", color: "var(--muted)", margin: "0 0 16px" }}>
            Configure GST rates slabs below. These slabs will be available in products configuration.
          </p>

          <div className="table-container" style={{ margin: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Label</th>
                  <th>Rate %</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {taxRates.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: "center", padding: 16 }}>
                      No GST rates configured.
                    </td>
                  </tr>
                ) : (
                  taxRates.map((rate) => (
                    <tr key={rate.id} style={{ opacity: rate.isActive ? 1 : 0.6 }}>
                      <td style={{ fontWeight: 600, color: "var(--text)" }}>{rate.name}</td>
                      <td style={{ fontWeight: 600, color: "var(--text)" }}>{rate.rate}%</td>
                      <td>
                        <button
                          type="button"
                          onClick={() => handleToggleTaxRate(rate)}
                          style={{
                            border: "none",
                            borderRadius: "4px",
                            padding: "4px 8px",
                            fontSize: "0.75rem",
                            fontWeight: 600,
                            cursor: "pointer",
                            background: rate.isActive ? "var(--success-bg)" : "var(--border)",
                            color: rate.isActive ? "#065F46" : "var(--muted)",
                          }}
                        >
                          {rate.isActive ? "Active" : "Disabled"}
                        </button>
                      </td>
                      <td>
                        <div className="action-buttons">
                          <button className="btn-action" onClick={() => openEditTaxModal(rate)} aria-label="Edit">
                            <Edit2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {taxModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div className="modal-header">
              <h3>{editingTaxRate ? "Edit Tax Slab" : "Add Custom Tax Slab"}</h3>
              <button className="modal-close" onClick={() => setTaxModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleTaxSubmit(onTaxSubmit)}>
              <div className="modal-body">
                {taxError && (
                  <div className="form-error-banner" style={{ marginBottom: 16 }}>
                    <AlertCircle />
                    <span>{taxError}</span>
                  </div>
                )}

                <div className="form-group">
                  <label>Tax Rate Label / Name</label>
                  <div className="input-wrapper">
                    <input {...registerTax("name")} placeholder="e.g. GST 18%, Exempt" />
                  </div>
                  {taxErrors.name && <p className="form-error-text">{taxErrors.name.message}</p>}
                </div>

                <div className="form-group">
                  <label>Tax Percentage (%)</label>
                  <div className="input-wrapper">
                    <input type="number" {...registerTax("rate")} placeholder="e.g. 18.00" step="0.01" />
                  </div>
                  {taxErrors.rate && <p className="form-error-text">{taxErrors.rate.message}</p>}
                </div>
              </div>
              <div className="modal-footer">
                <AuthButton type="button" variant="secondary" onClick={() => setTaxModalOpen(false)} style={{ width: "auto" }}>
                  Cancel
                </AuthButton>
                <AuthButton type="submit" loading={taxSubmitting} style={{ width: "auto" }}>
                  {editingTaxRate ? "Save Changes" : "Create Slab"}
                </AuthButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
