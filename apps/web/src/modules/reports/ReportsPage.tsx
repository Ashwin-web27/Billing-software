import { useEffect, useState } from "react";
import { FileText, Download, Calendar, BarChart2 } from "lucide-react";
import {
  getSalesReport,
  getPurchaseReport,
  getInventoryReport,
  getFinancialReport,
  downloadReportFile,
  type SalesReportResponse,
  type PurchaseReportResponse,
  type InventoryReportResponse,
  type FinancialReportResponse
} from "../auth/api";
import { useAuthStore } from "../auth/store";

type ReportType = "sales" | "purchases" | "inventory" | "financial";

export function ReportsPage() {
  const session = useAuthStore((state) => state.session);
  const [activeReport, setActiveReport] = useState<ReportType>("sales");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [groupBy, setGroupBy] = useState("day");

  // Report data states
  const [salesData, setSalesData] = useState<SalesReportResponse | null>(null);
  const [purchaseData, setPurchaseData] = useState<PurchaseReportResponse | null>(null);
  const [inventoryData, setInventoryData] = useState<InventoryReportResponse | null>(null);
  const [financialData, setFinancialData] = useState<FinancialReportResponse | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchReport = async () => {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const filters = {
        startDate: startDate ? new Date(startDate).toISOString() : undefined,
        endDate: endDate ? new Date(endDate).toISOString() : undefined,
        groupBy
      };

      if (activeReport === "sales") {
        const res = await getSalesReport(filters);
        setSalesData(res);
      } else if (activeReport === "purchases") {
        const res = await getPurchaseReport(filters);
        setPurchaseData(res);
      } else if (activeReport === "inventory") {
        const res = await getInventoryReport(filters);
        setInventoryData(res);
      } else if (activeReport === "financial") {
        const res = await getFinancialReport(filters);
        setFinancialData(res);
      }
    } catch (err) {
      setError("Failed to fetch report data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [activeReport, startDate, endDate, groupBy, session?.activeCompany.company_id]);

  const handleExport = async (format: "csv" | "pdf") => {
    try {
      const filters = {
        startDate: startDate ? new Date(startDate).toISOString() : undefined,
        endDate: endDate ? new Date(endDate).toISOString() : undefined,
        groupBy
      };
      const blob = await downloadReportFile(activeReport, format, filters);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${activeReport}_report_${new Date().toISOString().slice(0,10)}.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch (err) {
      alert("Failed to export file.");
    }
  };

  return (
    <div style={{ padding: "8px" }}>
      <div className="dash-hero" style={{ marginBottom: "24px" }}>
        <h1>Business Reports</h1>
        <p>Analyze sales performance, purchases, stock valuation, and receivables.</p>
      </div>

      {/* Navigation Tabs */}
      <div className="report-tabs">
        {(["sales", "purchases", "inventory", "financial"] as ReportType[]).map((type) => (
          <button
            key={type}
            onClick={() => setActiveReport(type)}
            className={`report-tab ${activeReport === type ? "active" : ""}`}
          >
            {type === "sales" && "Sales Report"}
            {type === "purchases" && "Purchase Report"}
            {type === "inventory" && "Inventory Valuation"}
            {type === "financial" && "Receivables Report"}
          </button>
        ))}
      </div>

      {/* Filter Options Panel */}
      <div className="filter-bar">
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Calendar size={18} style={{ color: "#64748B" }} />
          <span style={{ fontSize: "14px", fontWeight: 600, color: "#334155" }}>Filters:</span>
        </div>
        <input
          type="date"
          className="auth-input"
          style={{ width: "auto", margin: 0, padding: "8px 12px" }}
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
        <span style={{ color: "#94A3B8", fontWeight: 500 }}>to</span>
        <input
          type="date"
          className="auth-input"
          style={{ width: "auto", margin: 0, padding: "8px 12px" }}
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
        />

        {(activeReport === "sales" || activeReport === "purchases") && (
          <select
            className="auth-input"
            style={{ width: "auto", margin: 0, padding: "8px 12px" }}
            value={groupBy}
            onChange={(e) => setGroupBy(e.target.value)}
          >
            <option value="day">Group by Day</option>
            <option value="week">Group by Week</option>
            <option value="month">Group by Month</option>
            <option value="year">Group by Year</option>
          </select>
        )}

        <div style={{ marginLeft: "auto", display: "flex", gap: "8px" }}>
          <button onClick={() => handleExport("csv")} className="auth-btn secondary" style={{ padding: "8px 16px", display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "13px", width: "auto" }}>
            <Download size={14} /> Export CSV
          </button>
          <button onClick={() => handleExport("pdf")} className="auth-btn" style={{ padding: "8px 16px", display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "13px", width: "auto" }}>
            <FileText size={14} /> Export PDF
          </button>
        </div>
      </div>

      {loading && (
        <div style={{ textAlign: "center", padding: "48px" }}>
          <span className="btn-spinner" style={{ borderColor: "var(--primary)", width: "32px", height: "32px" }} />
          <p style={{ color: "#64748B", marginTop: "12px" }}>Fetching report data...</p>
        </div>
      )}

      {error && !loading && (
        <div className="dash-notice error" style={{ margin: "16px 0" }}>
          {error}
        </div>
      )}

      {/* Report Renderings */}
      {!loading && !error && (
        <div>
          {activeReport === "sales" && salesData && (
            <div>
              {/* Summary Cards */}
              <div className="db-grid" style={{ marginBottom: "24px" }}>
                <div className="stat-card blue">
                  <div className="stat-card-label">Total Invoiced Amount</div>
                  <div className="stat-card-value">₹{salesData.summary.total_amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</div>
                </div>
                <div className="stat-card green">
                  <div className="stat-card-label">Total Collected</div>
                  <div className="stat-card-value" style={{ color: "#10B981" }}>₹{salesData.summary.total_paid.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</div>
                </div>
                <div className="stat-card red">
                  <div className="stat-card-label">Total Outstanding</div>
                  <div className="stat-card-value" style={{ color: "#EF4444" }}>₹{salesData.summary.total_outstanding.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</div>
                </div>
              </div>

              {/* Data Table */}
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Period</th>
                      <th>Invoice Count</th>
                      <th>Subtotal</th>
                      <th>Discount</th>
                      <th>Tax (CGST+SGST+IGST)</th>
                      <th>Total Amount</th>
                      <th>Paid</th>
                      <th>Outstanding</th>
                    </tr>
                  </thead>
                  <tbody>
                    {salesData.data.map((r, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: 600 }}>{r.period}</td>
                        <td>{r.invoiceCount}</td>
                        <td>₹{r.subtotal.toFixed(2)}</td>
                        <td style={{ color: "var(--danger)" }}>-₹{r.discount.toFixed(2)}</td>
                        <td>₹{(r.cgst + r.sgst + r.igst).toFixed(2)}</td>
                        <td style={{ fontWeight: 600 }}>₹{r.totalAmount.toFixed(2)}</td>
                        <td style={{ color: "#10B981", fontWeight: 500 }}>₹{r.paidAmount.toFixed(2)}</td>
                        <td style={{ color: r.outstanding > 0 ? "#EF4444" : "#10B981", fontWeight: 600 }}>₹{r.outstanding.toFixed(2)}</td>
                      </tr>
                    ))}
                    {salesData.data.length === 0 && (
                      <tr>
                        <td colSpan={8} style={{ textAlign: "center", color: "#64748B", padding: "24px" }}>No sales data found for the selected period.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeReport === "purchases" && purchaseData && (
            <div>
              {/* Summary Cards */}
              <div className="db-grid" style={{ marginBottom: "24px" }}>
                <div className="stat-card blue">
                  <div className="stat-card-label">Total Purchase Orders</div>
                  <div className="stat-card-value">{purchaseData.summary.total_pos}</div>
                </div>
                <div className="stat-card red">
                  <div className="stat-card-label">Total Amount</div>
                  <div className="stat-card-value">₹{purchaseData.summary.total_amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</div>
                </div>
                <div className="stat-card green">
                  <div className="stat-card-label">Total Paid</div>
                  <div className="stat-card-value" style={{ color: "#10B981" }}>₹{purchaseData.summary.total_paid.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</div>
                </div>
              </div>

              {/* Data Table */}
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Period</th>
                      <th>PO Count</th>
                      <th>Total Amount</th>
                      <th>Paid Amount</th>
                      <th>Outstanding</th>
                    </tr>
                  </thead>
                  <tbody>
                    {purchaseData.data.map((r, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: 600 }}>{r.period}</td>
                        <td>{r.poCount}</td>
                        <td style={{ fontWeight: 600 }}>₹{r.totalAmount.toFixed(2)}</td>
                        <td style={{ color: "#10B981", fontWeight: 500 }}>₹{r.paidAmount.toFixed(2)}</td>
                        <td style={{ color: r.outstanding > 0 ? "#EF4444" : "#10B981", fontWeight: 600 }}>₹{r.outstanding.toFixed(2)}</td>
                      </tr>
                    ))}
                    {purchaseData.data.length === 0 && (
                      <tr>
                        <td colSpan={5} style={{ textAlign: "center", color: "#64748B", padding: "24px" }}>No purchases found for the selected period.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeReport === "inventory" && inventoryData && (
            <div>
              {/* Summary Cards */}
              <div className="db-grid" style={{ marginBottom: "24px" }}>
                <div className="stat-card gray">
                  <div className="stat-card-label">Unique Products Listed</div>
                  <div className="stat-card-value">{inventoryData.summary.total_products}</div>
                </div>
                <div className="stat-card blue">
                  <div className="stat-card-label">Total Stock Value</div>
                  <div className="stat-card-value" style={{ color: "#2563EB" }}>₹{inventoryData.summary.total_stock_value.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</div>
                </div>
                <div className="stat-card green">
                  <div className="stat-card-label">Stock Inward / Outward (Qty)</div>
                  <div className="stat-card-value">{inventoryData.summary.total_qty_in} In / {inventoryData.summary.total_qty_out} Out</div>
                </div>
              </div>

              {/* Data Table */}
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>SKU</th>
                      <th>Product Name</th>
                      <th>Opening Stock</th>
                      <th>Stock In</th>
                      <th>Stock Out</th>
                      <th>Current Stock</th>
                      <th>Valuation (Current Stock × Price)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventoryData.data.map((r, i) => (
                      <tr key={i}>
                        <td style={{ fontFamily: "monospace" }}>{r.sku}</td>
                        <td style={{ fontWeight: 500, color: "var(--text)" }}>{r.productName}</td>
                        <td>{r.openingStock}</td>
                        <td style={{ color: "#10B981", fontWeight: 500 }}>+{r.stockIn}</td>
                        <td style={{ color: "#EF4444", fontWeight: 500 }}>-{r.stockOut}</td>
                        <td style={{ fontWeight: 600 }}>{r.currentStock}</td>
                        <td style={{ fontWeight: 600, color: "var(--primary)" }}>₹{r.valuation.toFixed(2)}</td>
                      </tr>
                    ))}
                    {inventoryData.data.length === 0 && (
                      <tr>
                        <td colSpan={7} style={{ textAlign: "center", color: "#64748B", padding: "24px" }}>No products in catalog.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeReport === "financial" && financialData && (
            <div>
              {/* Summary Cards */}
              <div className="db-grid" style={{ marginBottom: "24px" }}>
                <div className="stat-card red">
                  <div className="stat-card-label">Total Receivables Outstanding</div>
                  <div className="stat-card-value" style={{ color: "#EF4444" }}>₹{financialData.summary.total_receivables.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</div>
                </div>
                <div className="stat-card blue">
                  <div className="stat-card-label">Total Billed</div>
                  <div className="stat-card-value">₹{financialData.summary.total_billing.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</div>
                </div>
                <div className="stat-card green">
                  <div className="stat-card-label">Total Collected</div>
                  <div className="stat-card-value" style={{ color: "#10B981" }}>₹{financialData.summary.total_collected.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</div>
                </div>
              </div>

              {/* Data Table */}
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Customer Name</th>
                      <th>Total Invoiced</th>
                      <th>Total Paid</th>
                      <th>Outstanding Balance</th>
                      <th>Overdue Invoices</th>
                    </tr>
                  </thead>
                  <tbody>
                    {financialData.data.map((r, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: 600, color: "var(--text)" }}>{r.customerName}</td>
                        <td>₹{r.totalInvoiced.toFixed(2)}</td>
                        <td style={{ color: "#10B981", fontWeight: 500 }}>₹{r.totalPaid.toFixed(2)}</td>
                        <td style={{ color: r.outstanding > 0 ? "#EF4444" : "#10B981", fontWeight: 600 }}>₹{r.outstanding.toFixed(2)}</td>
                        <td>
                          {r.overdueCount > 0 ? (
                            <span className="badge badge-overdue">
                              {r.overdueCount} Overdue
                            </span>
                          ) : (
                            <span style={{ color: "#64748B", fontSize: "13px" }}>None</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {financialData.data.length === 0 && (
                      <tr>
                        <td colSpan={5} style={{ textAlign: "center", color: "#64748B", padding: "24px" }}>No receivables found.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
