import { useEffect, useState } from "react";
import { Plus, Search, Trash2, Edit2, ArrowRight, AlertCircle, X } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

import {
  listProductionBatches,
  createProductionBatch,
  listProducts,
  type ProductionBatch,
  type Product,
} from "../auth/api";
import { AuthButton } from "../auth/components/AuthButton";

const productionSchema = z.object({
  finishedProductId: z.string().uuid("Select a finished good"),
  quantityProduced: z.coerce.number().gt(0, "Quantity produced must be greater than zero"),
  notes: z.string().max(500).optional().nullable(),
  inputs: z.array(
    z.object({
      productId: z.string().uuid("Select a raw material"),
      quantityConsumed: z.coerce.number().gt(0, "Quantity consumed must be greater than zero"),
    })
  ).min(1, "Add at least one raw material input"),
});

type ProductionFormValues = z.infer<typeof productionSchema>;

type InputRow = {
  productId: string;
  quantityConsumed: number;
};

export function ProductionPage() {
  const [batches, setBatches] = useState<ProductionBatch[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ProductionFormValues>({
    resolver: zodResolver(productionSchema) as any,
    defaultValues: {
      finishedProductId: "",
      quantityProduced: 1,
      notes: "",
      inputs: [{ productId: "", quantityConsumed: 0 }],
    },
  });

  const watchInputs = watch("inputs");

  const fetchBatches = async () => {
    setLoading(true);
    setError(undefined);
    try {
      const res = await listProductionBatches();
      setBatches(res);
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to load production batches.");
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    try {
      const res = await listProducts(1, 100, search || undefined);
      setProducts(res.data);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchBatches();
    fetchProducts();
  }, []);

  const addInput = () => {
    const current = watchInputs ?? [];
    setValue("inputs", [...current, { productId: "", quantityConsumed: 0 }]);
  };

  const removeInput = (index: number) => {
    const current = watchInputs ?? [];
    setValue("inputs", current.filter((_, idx) => idx !== index));
  };

  const onSubmit = async (values: ProductionFormValues) => {
    setError(undefined);
    try {
      await createProductionBatch(values);
      setModalOpen(false);
      fetchBatches();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to record production batch.");
    }
  };

  const finishedGoods = products.filter((product) => product.productType === "finished_good");
  const rawMaterials = products.filter((product) => product.productType === "raw_material");

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Production / Manufacturing</h1>
        <AuthButton type="button" onClick={() => setModalOpen(true)} style={{ width: "auto" }}>
          <Plus size={16} /> Record Production
        </AuthButton>
      </div>

      {error && (
        <div className="dash-notice error" style={{ marginBottom: 20 }}>
          <AlertCircle />
          {error}
        </div>
      )}

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Batch ID</th>
              <th>Finished Product</th>
              <th>Quantity</th>
              <th>Inputs</th>
              <th>Created At</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} style={{ textAlign: "center", padding: 24 }}>
                  Loading production batches...
                </td>
              </tr>
            ) : batches.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: "center", padding: 24 }}>
                  No production batches recorded yet.
                </td>
              </tr>
            ) : (
              batches.map((batch) => (
                <tr key={batch.id}>
                  <td>{batch.id}</td>
                  <td>{batch.finishedProductName}</td>
                  <td>{batch.quantityProduced}</td>
                  <td>
                    {batch.inputs.map((input) => (
                      <div key={input.productId}>
                        {input.productName}: {input.quantityConsumed}
                      </div>
                    ))}
                  </td>
                  <td>{new Date(batch.createdAt).toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div className="modal-header">
              <h3>Record Production Batch</h3>
              <button className="modal-close" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit(onSubmit)}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Finished Product</label>
                  <div className="input-wrapper">
                    <select {...register("finishedProductId")}>
                      <option value="">Select finished good</option>
                      {finishedGoods.map((product) => (
                        <option key={product.id} value={product.id}>{product.name}</option>
                      ))}
                    </select>
                  </div>
                  {errors.finishedProductId && <p className="form-error-text">{errors.finishedProductId.message}</p>}
                </div>

                <div className="form-group">
                  <label>Quantity Produced</label>
                  <div className="input-wrapper">
                    <input type="number" {...register("quantityProduced")} min={1} />
                  </div>
                  {errors.quantityProduced && <p className="form-error-text">{errors.quantityProduced.message}</p>}
                </div>

                <div className="form-group">
                  <label>Raw Material Inputs</label>
                  {watchInputs?.map((input, index) => (
                    <div key={index} className="form-grid" style={{ gap: 12, marginBottom: 12 }}>
                      <div>
                        <select {...register(`inputs.${index}.productId` as const)} style={{ width: "100%" }}>
                          <option value="">Select raw material</option>
                          {rawMaterials.map((product) => (
                            <option key={product.id} value={product.id}>{product.name}</option>
                          ))}
                        </select>
                        {errors.inputs?.[index]?.productId && <p className="form-error-text">{errors.inputs?.[index]?.productId?.message}</p>}
                      </div>
                      <div>
                        <input
                          type="number"
                          {...register(`inputs.${index}.quantityConsumed` as const)}
                          placeholder="Quantity"
                          min={1}
                          style={{ width: "100%" }}
                        />
                        {errors.inputs?.[index]?.quantityConsumed && <p className="form-error-text">{errors.inputs?.[index]?.quantityConsumed?.message}</p>}
                      </div>
                      <div style={{ display: "flex", alignItems: "flex-end" }}>
                        <button type="button" className="btn-action delete" onClick={() => removeInput(index)}>
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                  <AuthButton type="button" variant="secondary" onClick={addInput} style={{ width: "100%" }}>
                    <Plus size={16} /> Add Raw Material
                  </AuthButton>
                </div>

                <div className="form-group">
                  <label>Notes (optional)</label>
                  <div className="input-wrapper">
                    <textarea {...register("notes")} rows={3} />
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <AuthButton type="button" variant="secondary" onClick={() => setModalOpen(false)} style={{ width: "auto" }}>
                  Cancel
                </AuthButton>
                <AuthButton type="submit" loading={isSubmitting} style={{ width: "auto" }}>
                  Record Production
                </AuthButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
