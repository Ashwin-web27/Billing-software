import { useEffect, useState } from "react";
import { Percent, Download, FileText, Calendar, Landmark } from "lucide-react";
import {
  getGstr1Report,
  getGstr2Report,
  getHsnSummary,
  getGstSummary,
  downloadGstFile,
  type GSTR1Response,
  type GSTR2Response,
  type HSNSummaryResponse,
  type GSTSummaryResponse
} from "../auth/api";
import { useAuthStore } from "../auth/store";

type GSTReportType = "gstr1" | "gstr2" | "hsn" | "summary";

export function GSTReportsPage() {
  const session = useAuthStore((state) => state.session);
  const [activeTab, setActiveTab] = useState<GSTReportType>("summary");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Report data states
  const [gstr1Data, setGstr1Data] = useState<GSTR1Response | null>(null);
  const [gstr2Data, setGstr2Data] = useState<GSTR2Response | null>(null);
  const [hsnData, setHsnData] = useState<HSNSummaryResponse | null>(null);
  const [summaryData, setSummaryData] = useState<GSTSummaryResponse | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchGstData = async () => {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const filters = {
        startDate: startDate ? new Date(startDate).toISOString() : undefined,
        endDate: endDate ? new Date(endDate).toISOString() : undefined
      };

      if (activeTab === "summary") {
        const res = await getGstSummary(filters);
        setSummaryData(res);
      } else if (activeTab === "gstr1") {
        const res = await getGstr1Report(filters);
        setGstr1Data(res);
      } else if (activeTab === "gstr2") {
        const res = await getGstr2Report(filters);
        setGstr2Data(res);
      } else if (activeTab === "hsn") {
        const res = await getHsnSummary(filters);
        setHsnData(res);
      }
    } catch (err) {
      setError("Failed to fetch GST report data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGstData();
  }, [activeTab, startDate, endDate, session?.activeCompany.company_id]);

  const handleExport = async (format: "csv" | "pdf") => {
    if (activeTab === "summary") return;
    try {
      const filters = {
        startDate: startDate ? new Date(startDate).toISOString() : undefined,
        endDate: endDate ? new Date(endDate).toISOString() : undefined
      };
      const blob = await downloadGstFile(activeTab, format, filters);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${activeTab}_report_${new Date().toISOString().slice(0, 10)}.${format}`;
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
        <h1>GST Returns & Filing</h1>
        <p>File returns, analyze output liabilities, and calculate Input Tax Credit (ITC).</p>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: "8px", borderBottom: "1px solid #E2E8F0", marginBottom: "24px", paddingBottom: "2px" }}>
        {(["summary", "gstr1", "gstr2", "hsn"] as GSTReportType[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              padding: "10px 16px",
              border: "none",
              background: "none",
              fontSize: "14px",
              fontWeight: activeTab === tab ? 600 : 500,
              color: activeTab === tab ? "#2563EB" : "#64748B",
              borderBottom: activeTab === tab ? "2px solid #2563EB" : "none",
              cursor: "pointer",
              transition: "all 0.2s"
            }}
          >
            {tab === "summary" && "GST Computation & Liability"}
            {tab === "gstr1" && "GSTR-1 (Sales Register)"}
            {tab === "gstr2" && "GSTR-2 (Purchase Register)"}
            {tab === "hsn" && "HSN Summary"}
          </button>
        ))}
      </div>

      {/* Filters Card */}
      <div className="db-card" style={{ display: "flex", flexWrap: "wrap", gap: "16px", alignItems: "center", marginBottom: "24px", padding: "16px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Calendar size={18} style={{ color: "#64748B" }} />
          <span style={{ fontSize: "14px", fontWeight: 500, color: "#334155" }}>Period:</span>
        </div>
        <input
          type="date"
          className="auth-input"
          style={{ width: "auto", margin: 0, padding: "8px 12px" }}
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
        <span style={{ color: "#94A3B8" }}>to</span>
        <input
          type="date"
          className="auth-input"
          style={{ width: "auto", margin: 0, padding: "8px 12px" }}
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
        />

        {activeTab !== "summary" && (
          <div style={{ marginLeft: "auto", display: "flex", gap: "8px" }}>
            <button onClick={() => handleExport("csv")} className="auth-btn secondary" style={{ padding: "8px 16px", display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "13px" }}>
              <Download size={14} /> Export CSV
            </button>
            <button onClick={() => handleExport("pdf")} className="auth-btn" style={{ padding: "8px 16px", display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "13px" }}>
              <FileText size={14} /> Export PDF
            </button>
          </div>
        )}
      </div>

      {loading && (
        <div style={{ textAlign: "center", padding: "48px" }}>
          <div style={{ border: "3px solid #f3f3f3", borderTop: "3px solid #2563EB", borderRadius: "50%", width: "32px", height: "32px", animation: "spin 1s linear infinite", margin: "0 auto 12px" }}></div>
          <p style={{ color: "#64748B" }}>Recalculating tax computations...</p>
        </div>
      )}

      {error && !loading && (
        <div className="dash-notice error" style={{ margin: "16px 0" }}>
          {error}
        </div>
      )}

      {!loading && !error && (
        <div>
          {/* Summary Dashboard */}
          {activeTab === "summary" && summaryData && (
            <div>
              {/* Computation Grid */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "24px", marginBottom: "24px" }}>
                {/* Sales Output Liability */}
                <div className="db-card" style={{ borderLeft: "4px solid #3B82F6" }}>
                  <h3 style={{ color: "#3B82F6", fontSize: "15px", fontWeight: 600, marginBottom: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
                    Outward Supplies (Output Tax Liability)
                  </h3>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                    <span style={{ color: "#64748B", fontSize: "14px" }}>Taxable Sales:</span>
                    <span style={{ fontWeight: 600 }}>₹{summaryData.totalSalesTaxable.toFixed(2)}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                    <span style={{ color: "#64748B", fontSize: "14px" }}>CGST Liability:</span>
                    <span style={{ fontWeight: 500 }}>₹{summaryData.totalSalesCgst.toFixed(2)}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                    <span style={{ color: "#64748B", fontSize: "14px" }}>SGST Liability:</span>
                    <span style={{ fontWeight: 500 }}>₹{summaryData.totalSalesSgst.toFixed(2)}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                    <span style={{ color: "#64748B", fontSize: "14px" }}>IGST Liability:</span>
                    <span style={{ fontWeight: 500 }}>₹{summaryData.totalSalesIgst.toFixed(2)}</span>
                  </div>
                  <div style={{ borderTop: "1px dashed #E2E8F0", marginTop: "12px", paddingTop: "8px", display: "flex", justifyContent: "space-between", fontWeight: 600 }}>
                    <span>Total Output Tax:</span>
                    <span style={{ color: "#3B82F6" }}>₹{summaryData.totalSalesGst.toFixed(2)}</span>
                  </div>
                </div>

                {/* Purchase Input Tax Credit */}
                <div className="db-card" style={{ borderLeft: "4px solid #10B981" }}>
                  <h3 style={{ color: "#10B981", fontSize: "15px", fontWeight: 600, marginBottom: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
                    Inward Supplies (Input Tax Credit Available)
                  </h3>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                    <span style={{ color: "#64748B", fontSize: "14px" }}>Taxable Purchases:</span>
                    <span style={{ fontWeight: 600 }}>₹{summaryData.totalPurchaseTaxable.toFixed(2)}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                    <span style={{ color: "#64748B", fontSize: "14px" }}>CGST Credit:</span>
                    <span style={{ fontWeight: 500 }}>₹{summaryData.totalPurchaseCgst.toFixed(2)}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                    <span style={{ color: "#64748B", fontSize: "14px" }}>SGST Credit:</span>
                    <span style={{ fontWeight: 500 }}>₹{summaryData.totalPurchaseSgst.toFixed(2)}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                    <span style={{ color: "#64748B", fontSize: "14px" }}>IGST Credit:</span>
                    <span style={{ fontWeight: 500 }}>₹{summaryData.totalPurchaseIgst.toFixed(2)}</span>
                  </div>
                  <div style={{ borderTop: "1px dashed #E2E8F0", marginTop: "12px", paddingTop: "8px", display: "flex", justifyContent: "space-between", fontWeight: 600 }}>
                    <span>Total ITC:</span>
                    <span style={{ color: "#10B981" }}>₹{summaryData.totalPurchaseGst.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Net Tax Liability Card */}
              <div className="db-card" style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", padding: "20px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "16px" }}>
                  <div style={{ padding: "8px", background: "#EFF6FF", color: "#2563EB", borderRadius: "8px" }}>
                    <Landmark size={20} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: "16px", fontWeight: 600, color: "#1E293B" }}>Net GST Liability Payable</h3>
                    <p style={{ fontSize: "13px", color: "#64748B" }}>Net payable = Max(Output Tax - Input Tax Credit, 0)</p>
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px", borderTop: "1px solid #E2E8F0", paddingTop: "16px" }}>
                  <div>
                    <div style={{ color: "#64748B", fontSize: "13px" }}>CGST Payable</div>
                    <div style={{ fontSize: "18px", fontWeight: 600, color: "#334155" }}>₹{summaryData.netCgstLiability.toFixed(2)}</div>
                  </div>
                  <div>
                    <div style={{ color: "#64748B", fontSize: "13px" }}>SGST Payable</div>
                    <div style={{ fontSize: "18px", fontWeight: 600, color: "#334155" }}>₹{summaryData.netSgstLiability.toFixed(2)}</div>
                  </div>
                  <div>
                    <div style={{ color: "#64748B", fontSize: "13px" }}>IGST Payable</div>
                    <div style={{ fontSize: "18px", fontWeight: 600, color: "#334155" }}>₹{summaryData.netIgstLiability.toFixed(2)}</div>
                  </div>
                  <div style={{ borderLeft: "1px solid #CBD5E1", paddingLeft: "16px" }}>
                    <div style={{ color: "#1E293B", fontSize: "13px", fontWeight: 600 }}>Total Net Payable</div>
                    <div style={{ fontSize: "20px", fontWeight: 700, color: "#2563EB" }}>₹{summaryData.netTotalLiability.toFixed(2)}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* GSTR-1 Table */}
          {activeTab === "gstr1" && gstr1Data && (
            <div className="table-container">
              <table className="customers-table">
                <thead>
                  <tr>
                    <th>Invoice No</th>
                    <th>Invoice Date</th>
                    <th>Customer Name</th>
                    <th>GSTIN</th>
                    <th>Supply Place</th>
                    <th>Taxable Value</th>
                    <th>CGST (9%)</th>
                    <th>SGST (9%)</th>
                    <th>IGST (18%)</th>
                    <th>Total Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {gstr1Data.data.map((r, i) => (
                    <tr key={i}>
                      <td style={{ fontWeight: 500 }}>{r.invoiceNumber}</td>
                      <td>{new Date(r.invoiceDate).toLocaleDateString("en-IN")}</td>
                      <td>{r.customerName}</td>
                      <td><span style={{ fontFamily: "monospace" }}>{r.customerGstin || "Unregistered"}</span></td>
                      <td>{r.placeOfSupply}</td>
                      <td>₹{r.taxableValue.toFixed(2)}</td>
                      <td>₹{r.cgst.toFixed(2)}</td>
                      <td>₹{r.sgst.toFixed(2)}</td>
                      <td>₹{r.igst.toFixed(2)}</td>
                      <td style={{ fontWeight: 600 }}>₹{r.totalAmount.toFixed(2)}</td>
                    </tr>
                  ))}
                  {gstr1Data.data.length === 0 && (
                    <tr>
                      <td colSpan={10} style={{ textAlign: "center", color: "#64748B", padding: "24px" }}>No outward supplies recorded.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* GSTR-2 Table */}
          {activeTab === "gstr2" && gstr2Data && (
            <div className="table-container">
              <table className="customers-table">
                <thead>
                  <tr>
                    <th>PO Number</th>
                    <th>PO Date</th>
                    <th>Vendor Name</th>
                    <th>Vendor GSTIN</th>
                    <th>State</th>
                    <th>Taxable Value</th>
                    <th>CGST</th>
                    <th>SGST</th>
                    <th>IGST</th>
                    <th>Total PO Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {gstr2Data.data.map((r, i) => (
                    <tr key={i}>
                      <td style={{ fontWeight: 500 }}>{r.poNumber}</td>
                      <td>{new Date(r.poDate).toLocaleDateString("en-IN")}</td>
                      <td>{r.vendorName}</td>
                      <td><span style={{ fontFamily: "monospace" }}>{r.vendorGstin || "Unregistered"}</span></td>
                      <td>{r.state}</td>
                      <td>₹{r.taxableValue.toFixed(2)}</td>
                      <td>₹{r.cgst.toFixed(2)}</td>
                      <td>₹{r.sgst.toFixed(2)}</td>
                      <td>₹{r.igst.toFixed(2)}</td>
                      <td style={{ fontWeight: 600 }}>₹{r.totalAmount.toFixed(2)}</td>
                    </tr>
                  ))}
                  {gstr2Data.data.length === 0 && (
                    <tr>
                      <td colSpan={10} style={{ textAlign: "center", color: "#64748B", padding: "24px" }}>No inward supplies recorded.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* HSN Summary Table */}
          {activeTab === "hsn" && hsnData && (
            <div className="table-container">
              <table className="customers-table">
                <thead>
                  <tr>
                    <th>HSN/SAC</th>
                    <th>Description</th>
                    <th>UOM</th>
                    <th>Total Qty Sold</th>
                    <th>Total Value</th>
                    <th>Taxable Value</th>
                    <th>CGST</th>
                    <th>SGST</th>
                    <th>IGST</th>
                    <th>Total GST Collected</th>
                  </tr>
                </thead>
                <tbody>
                  {hsnData.data.map((r, i) => (
                    <tr key={i}>
                      <td style={{ fontWeight: 600, fontFamily: "monospace" }}>{r.hsnSacCode}</td>
                      <td>{r.description || "N/A"}</td>
                      <td>{r.uom}</td>
                      <td>{r.totalQuantity}</td>
                      <td>₹{r.totalValue.toFixed(2)}</td>
                      <td>₹{r.taxableValue.toFixed(2)}</td>
                      <td>₹{r.cgst.toFixed(2)}</td>
                      <td>₹{r.sgst.toFixed(2)}</td>
                      <td>₹{r.igst.toFixed(2)}</td>
                      <td style={{ fontWeight: 600, color: "#2563EB" }}>₹{(r.cgst + r.sgst + r.igst).toFixed(2)}</td>
                    </tr>
                  ))}
                  {hsnData.data.length === 0 && (
                    <tr>
                      <td colSpan={10} style={{ textAlign: "center", color: "#64748B", padding: "24px" }}>No inventory product transactions found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
