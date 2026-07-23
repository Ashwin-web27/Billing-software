import { useEffect, useState, useTransition } from "react";
import { Plus, Search, Edit2, Trash2, X, AlertCircle, Barcode, Download, Eye } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

import {
  listProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  getBarcodeUrl,
  generateBarcodePdf,
  listTaxRates,
  type Product,
  type TaxRate,
} from "../auth/api";
import { AuthButton } from "../auth/components/AuthButton";

const productSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  sku: z.string().min(1, "SKU is required"),
  hsnSacCode: z.string().min(2, "HSN/SAC Code is required"),
  gstRate: z.coerce.number().min(0, "GST rate must be 0 or positive"),
  costPrice: z.coerce.number().min(0).optional().nullable(),
  sellingPrice: z.coerce.number().min(0, "Selling price is required"),
  barcode: z.string().optional().or(z.literal("")),
  reorderLevel: z.coerce.number().min(0),
  unitOfMeasure: z.string().min(1, "Unit of measure is required"),
  openingStock: z.coerce.number().min(0),
  productType: z.enum(["raw_material", "finished_good", "trading_good", "service"]),
});

type ProductFormValues = z.infer<typeof productSchema>;

export function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [taxRates, setTaxRates] = useState<TaxRate[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Modal States
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // View States
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);

  const openViewModal = (p: Product) => {
    setViewingProduct(p);
    setViewModalOpen(true);
  };

  // Barcode View States
  const [barcodeViewProduct, setBarcodeViewProduct] = useState<Product | null>(null);
  const [barcodeQty, setBarcodeQty] = useState<number | "">(10);
  const [downloadingBarcode, setDownloadingBarcode] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(productSchema),
  });

  const fetchProducts = async () => {
    setLoading(true);
    setError(undefined);
    try {
      const res = await listProducts(page, 10, search || undefined);
      setProducts(res.data);
      setTotal(res.meta.total);
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to load products");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [page, search]);

  useEffect(() => {
    listTaxRates().then(setTaxRates).catch(() => { });
  }, []);

  const openAddModal = () => {
    setEditingProduct(null);
    const firstActiveRate = taxRates.find(r => r.isActive)?.rate ?? 18;
    reset({
      name: "",
      sku: "",
      hsnSacCode: "",
      gstRate: firstActiveRate,
      costPrice: null,
      sellingPrice: 0,
      barcode: "",
      reorderLevel: 0,
      unitOfMeasure: "pcs",
      openingStock: 0,
      productType: "trading_good",
    });
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    reset({
      name: product.name,
      sku: product.sku,
      hsnSacCode: product.hsnSacCode,
      gstRate: product.gstRate,
      costPrice: product.costPrice,
      sellingPrice: product.sellingPrice,
      barcode: product.barcode || "",
      reorderLevel: product.reorderLevel,
      unitOfMeasure: product.unitOfMeasure,
      openingStock: product.openingStock,
      productType: product.productType,
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: ProductFormValues) => {
    try {
      const payload = {
        name: values.name,
        sku: values.sku,
        hsnSacCode: values.hsnSacCode,
        gstRate: values.gstRate,
        costPrice: values.costPrice || null,
        sellingPrice: values.sellingPrice,
        barcode: values.barcode || null,
        reorderLevel: values.reorderLevel,
        unitOfMeasure: values.unitOfMeasure,
        openingStock: values.openingStock,
        productType: values.productType,
      };

      if (editingProduct) {
        await updateProduct(editingProduct.id, payload);
      } else {
        await createProduct(payload);
      }
      setModalOpen(false);
      fetchProducts();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to save product");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this product?")) return;
    try {
      await deleteProduct(id);
      fetchProducts();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to delete product");
    }
  };

  const handleDownloadBarcodePdf = async (id: string) => {
    setDownloadingBarcode(true);
    try {
      const qtyValue = typeof barcodeQty === "number" ? Math.max(1, barcodeQty) : 1;
      const blob = await generateBarcodePdf({
        items: [{ productId: id, quantity: qtyValue }],
        columns: 3
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `barcode_${barcodeViewProduct?.sku || id}_${new Date().getTime()}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch (err) {
      alert("Failed to generate and download barcode PDF.");
    } finally {
      setDownloadingBarcode(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Products / Items</h1>
        <AuthButton type="button" onClick={openAddModal} style={{ width: "auto" }}>
          <Plus size={16} /> Add Product
        </AuthButton>
      </div>

      <div className="search-row">
        <div className="search-wrapper">
          <span className="search-icon">
            <Search />
          </span>
          <input
            type="text"
            placeholder="Search by SKU, name, or barcode..."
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
              <th>SKU</th>
              <th>Name</th>
              <th>HSN/SAC</th>
              <th>GST Rate</th>
              <th>Cost Price</th>
              <th>Selling Price</th>
              <th>Type</th>
              <th>Unit</th>
              <th>Opening Stock</th>
              <th>Barcode</th>
              <th>Reorder</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading || isPending ? (
              <tr>
                <td colSpan={12} style={{ textAlign: "center", padding: 24 }}>
                  <span className="btn-spinner" style={{ borderColor: "var(--primary)" }} /> Loading...
                </td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan={12} style={{ textAlign: "center", padding: 24 }}>
                  No products found. Add your catalog items to begin invoicing and inventory tracking.
                </td>
              </tr>
            ) : (
              products.map((p) => (
                <tr key={p.id}>
                  <td style={{ fontWeight: 700, color: "var(--text)" }}>{p.sku}</td>
                  <td style={{ fontWeight: 600, color: "var(--text)" }}>{p.name}</td>
                  <td>{p.hsnSacCode}</td>
                  <td>{p.gstRate}%</td>
                  <td>{p.costPrice ? `₹${p.costPrice.toLocaleString()}` : <span style={{ color: "var(--muted)" }}>N/A</span>}</td>
                  <td style={{ fontWeight: 600, color: "var(--text)" }}>₹{p.sellingPrice.toLocaleString()}</td>
                  <td>{p.productType.replace(/_/g, " ")}</td>
                  <td>{p.unitOfMeasure}</td>
                  <td>{p.openingStock}</td>
                  <td>
                    {p.barcode ? (
                      <button
                        className="btn-action"
                        style={{ display: "flex", gap: 4, alignItems: "center", color: "var(--primary)", borderColor: "var(--primary-light)" }}
                        onClick={() => setBarcodeViewProduct(p)}
                      >
                        <Barcode size={14} /> View
                      </button>
                    ) : (
                      <span style={{ color: "var(--muted)" }}>None</span>
                    )}
                  </td>
                  <td>{p.reorderLevel}</td>
                  <td>
                    <div className="action-buttons">
                      <button className="btn-action" onClick={() => openViewModal(p)} aria-label="View">
                        <Eye size={14} />
                      </button>
                      <button className="btn-action" onClick={() => openEditModal(p)} aria-label="Edit">
                        <Edit2 size={14} />
                      </button>
                      <button className="btn-action delete" onClick={() => handleDelete(p.id)} aria-label="Delete">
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
        <span>Showing {products.length} of {total} products</span>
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
              <h3>{editingProduct ? "Edit Product" : "Add Product"}</h3>
              <button className="modal-close" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit(onSubmit)}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Product Name</label>
                  <div className="input-wrapper">
                    <input {...register("name")} placeholder="Product name or service label" />
                  </div>
                  {errors.name && <p className="form-error-text">{errors.name.message}</p>}
                </div>

                <div className="form-group">
                  <label>SKU (Stock Keeping Unit)</label>
                  <div className="input-wrapper">
                    <input {...register("sku")} placeholder="Unique SKU code" />
                  </div>
                  {errors.sku && <p className="form-error-text">{errors.sku.message}</p>}
                </div>

                <div className="form-group">
                  <label>HSN/SAC Code</label>
                  <div className="input-wrapper">
                    <input {...register("hsnSacCode")} placeholder="GST HSN/SAC invoice code" />
                  </div>
                  {errors.hsnSacCode && <p className="form-error-text">{errors.hsnSacCode.message}</p>}
                </div>

                <div className="form-group">
                  <label>GST Rate (%)</label>
                  <div className="input-wrapper">
                    <select {...register("gstRate")} style={{ width: "100%", padding: 10, background: "none", border: "none" }}>
                      {taxRates.filter(r => r.isActive).map(r => (
                        <option key={r.id} value={r.rate}>{r.name} ({r.rate}%)</option>
                      ))}
                    </select>
                  </div>
                  {errors.gstRate && <p className="form-error-text">{errors.gstRate.message}</p>}
                </div>

                <div className="form-group">
                  <label>Cost Price (Optional) (₹)</label>
                  <div className="input-wrapper">
                    <input type="number" {...register("costPrice")} placeholder="Price you purchase this for" />
                  </div>
                  {errors.costPrice && <p className="form-error-text">{errors.costPrice.message}</p>}
                </div>

                <div className="form-group">
                  <label>Selling Price (₹)</label>
                  <div className="input-wrapper">
                    <input type="number" {...register("sellingPrice")} placeholder="Price you sell this for" />
                  </div>
                  {errors.sellingPrice && <p className="form-error-text">{errors.sellingPrice.message}</p>}
                </div>

                <div className="form-group">
                  <label>Barcode (Optional)</label>
                  <div className="input-wrapper">
                    <input {...register("barcode")} placeholder="Leave blank to auto-generate" />
                  </div>
                  {errors.barcode && <p className="form-error-text">{errors.barcode.message}</p>}
                </div>

                <div className="form-group">
                  <label>Unit of Measure</label>
                  <div className="input-wrapper">
                    <input {...register("unitOfMeasure")} placeholder="e.g. pcs, kg, box" />
                  </div>
                  {errors.unitOfMeasure && <p className="form-error-text">{errors.unitOfMeasure.message}</p>}
                </div>

                <div className="form-group">
                  <label>Product Type</label>
                  <div className="input-wrapper">
                    <select {...register("productType")}>
                      <option value="trading_good">Trading Good</option>
                      <option value="raw_material">Raw Material</option>
                      <option value="finished_good">Finished Good</option>
                      <option value="service">Service</option>
                    </select>
                  </div>
                  {errors.productType && <p className="form-error-text">{errors.productType.message}</p>}
                </div>

                <div className="form-group">
                  <label>Opening Stock</label>
                  <div className="input-wrapper">
                    <input type="number" {...register("openingStock")} placeholder="Initial stock quantity" />
                  </div>
                  {errors.openingStock && <p className="form-error-text">{errors.openingStock.message}</p>}
                </div>

                <div className="form-group">
                  <label>Reorder Level</label>
                  <div className="input-wrapper">
                    <input type="number" {...register("reorderLevel")} placeholder="Alert threshold. 0 = disabled" />
                  </div>
                  {errors.reorderLevel && <p className="form-error-text">{errors.reorderLevel.message}</p>}
                </div>
              </div>
              <div className="modal-footer">
                <AuthButton type="button" variant="secondary" onClick={() => setModalOpen(false)} style={{ width: "auto" }}>
                  Cancel
                </AuthButton>
                <AuthButton type="submit" loading={isSubmitting} style={{ width: "auto" }}>
                  {editingProduct ? "Save Changes" : "Create"}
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
              <h3>Product Details</h3>
              <button className="modal-close" onClick={() => setViewModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Product Name</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingProduct?.name}</div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>SKU</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingProduct?.sku}</div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>HSN/SAC Code</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingProduct?.hsnSacCode}</div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>GST Rate (%)</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingProduct?.gstRate}%</div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Cost Price</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>
                  {viewingProduct?.costPrice ? `₹${viewingProduct.costPrice.toLocaleString()}` : "None / Unspecified"}
                </div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Selling Price</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>₹{viewingProduct?.sellingPrice.toLocaleString()}</div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Barcode</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingProduct?.barcode || "None"}</div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Unit of Measure</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingProduct?.unitOfMeasure}</div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Opening Stock</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingProduct?.openingStock}</div>
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Reorder Level</label>
                <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text)", marginTop: "4px" }}>{viewingProduct?.reorderLevel}</div>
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

      {barcodeViewProduct && (
        <div className="modal-backdrop" onClick={() => setBarcodeViewProduct(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Product Barcode: {barcodeViewProduct.sku}</h3>
              <button className="modal-close" onClick={() => setBarcodeViewProduct(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body barcode-box">
              <img
                src={getBarcodeUrl(barcodeViewProduct.id)}
                alt={`Barcode for ${barcodeViewProduct.name}`}
                className="barcode-image"
              />
              <p style={{ fontWeight: 600, color: "var(--text)", margin: 0 }}>{barcodeViewProduct.barcode}</p>
              <p style={{ fontSize: "0.85rem", color: "var(--muted)", margin: 0 }}>{barcodeViewProduct.name}</p>

              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", width: "100%", maxWidth: "200px", marginTop: 8 }}>
                <label style={{ fontSize: "0.85rem", color: "var(--muted)", fontWeight: "500" }}>Number of Labels</label>
                <div className="input-wrapper" style={{ width: "100%" }}>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={barcodeQty}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "") {
                        setBarcodeQty("");
                      } else {
                        const parsed = parseInt(val, 10);
                        setBarcodeQty(isNaN(parsed) ? 1 : parsed);
                      }
                    }}
                    onBlur={() => {
                      if (barcodeQty === "" || barcodeQty < 1) {
                        setBarcodeQty(1);
                      }
                    }}
                    style={{ textAlign: "center", width: "100%" }}
                  />
                </div>
              </div>

              <div style={{ marginTop: 12 }}>
                <AuthButton
                  type="button"
                  onClick={() => handleDownloadBarcodePdf(barcodeViewProduct.id)}
                  loading={downloadingBarcode}
                  style={{ width: "auto", display: "flex", gap: "8px", alignItems: "center" }}
                >
                  <Download size={16} /> Download PDF
                </AuthButton>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
