import { useEffect, useState } from "react";
import { 
  TrendingUp, 
  TrendingDown, 
  Users, 
  Truck, 
  Package, 
  AlertTriangle, 
  DollarSign
} from "lucide-react";
import { getDashboardSummary, type DashboardSummary } from "../auth/api";
import { useAuthStore } from "../auth/store";

export function DashboardSummary() {
  const session = useAuthStore((state) => state.session);
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    setLoading(true);
    setError(null);
    getDashboardSummary()
      .then((res) => {
        setData(res);
        setLoading(false);
      })
      .catch((err) => {
        setError("Failed to load dashboard data.");
        setLoading(false);
      });
  }, [session?.activeCompany.company_id]);

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "300px", flexDirection: "column", gap: "12px" }}>
        <div style={{ border: "4px solid #f3f3f3", borderTop: "4px solid #2563EB", borderRadius: "50%", width: "40px", height: "40px", animation: "spin 1s linear infinite" }}></div>
        <p style={{ color: "#64748B", fontWeight: 500 }}>Loading Dashboard Summary...</p>
        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div style={{ padding: "24px", background: "#FEF2F2", border: "1px solid #FCA5A5", borderRadius: "8px", color: "#B91C1C", fontWeight: 500 }}>
        {error || "An unexpected error occurred."}
      </div>
    );
  }

  // Calculate max graph value to scale bars properly
  const maxGraphValue = Math.max(...data.sales_graph_data.map((d) => d.value), 1);

  return (
    <div>
      {/* Welcome Hero */}
      <div className="dash-hero" style={{ marginBottom: "24px" }}>
        <h1>Dashboard summary</h1>
        <p style={{ marginTop: "4px" }}>Real-time overview of {session?.activeCompany.company_name}</p>
      </div>

      {/* KPI Stats Grid */}
      <div className="db-grid">
        <div className="db-card">
          <div className="db-card-icon green">
            <TrendingUp />
          </div>
          <div>
            <div className="db-card-label">Total Revenue</div>
            <div className="db-card-value">₹{data.total_revenue.toLocaleString("en-IN")}</div>
          </div>
        </div>

        <div className="db-card">
          <div className="db-card-icon red">
            <TrendingDown />
          </div>
          <div>
            <div className="db-card-label">Total Expenses</div>
            <div className="db-card-value">₹{data.total_expenses.toLocaleString("en-IN")}</div>
          </div>
        </div>

        <div className="db-card">
          <div className="db-card-icon blue">
            <DollarSign />
          </div>
          <div>
            <div className="db-card-label">Net Profit</div>
            <div className="db-card-value" style={{ color: data.net_profit >= 0 ? "#10B981" : "#EF4444" }}>
              ₹{data.net_profit.toLocaleString("en-IN")}
            </div>
          </div>
        </div>

        <div className="db-card">
          <div className="db-card-icon yellow">
            <AlertTriangle />
          </div>
          <div>
            <div className="db-card-label">Low Stock items</div>
            <div className="db-card-value">{data.low_stock_count}</div>
          </div>
        </div>
      </div>

      {/* Charts and Lists Grid */}
      <div className="db-sections-grid">
        {/* Sales Graph Representation */}
        <div className="db-chart-card">
          <h3>Weekly Sales (Last 7 Days)</h3>
          <div className="db-bar-chart">
            {data.sales_graph_data.length === 0 ? (
              <div style={{ padding: "40px 0", color: "#64748B", fontSize: "0.875rem", textAlign: "center" }}>
                No sales data recorded yet.
              </div>
            ) : (
              data.sales_graph_data.map((point, index) => {
                const percentage = (point.value / maxGraphValue) * 100;
                return (
                  <div key={index} className="db-bar-item">
                    <div className="db-bar-label">{point.label}</div>
                    <div className="db-bar-container">
                      <div className="db-bar-fill" style={{ width: `${percentage}%` }}></div>
                    </div>
                    <div className="db-bar-value">₹{point.value.toLocaleString("en-IN")}</div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Recent Transactions List */}
        <div className="db-list-card">
          <h3>Recent Transactions</h3>
          <div className="db-tx-list">
            {data.recent_transactions.length === 0 ? (
              <div style={{ padding: "40px 0", color: "#64748B", fontSize: "0.875rem", textAlign: "center" }}>
                No recent transactions recorded yet.
              </div>
            ) : (
              data.recent_transactions.map((tx) => (
                <div key={tx.id} className="db-tx-item">
                  <div className="db-tx-left">
                    <span className="db-tx-name">{tx.name}</span>
                    <span className="db-tx-date">{tx.date}</span>
                  </div>
                  <div className="db-tx-right">
                    <span className="db-tx-amount">
                      {tx.type === "sale" ? "+" : "-"}₹{tx.amount.toLocaleString("en-IN")}
                    </span>
                    <span className={`db-tx-badge ${tx.type}`}>
                      {tx.type} • <span className={`db-tx-badge ${tx.status}`}>{tx.status}</span>
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Database Objects Statistics */}
      <h3 style={{ margin: "32px 0 16px", fontSize: "1.05rem", fontWeight: 700, color: "var(--text)" }}>Master Data Overview</h3>
      <div className="db-grid" style={{ marginBottom: "40px" }}>
        <div className="db-card" style={{ cursor: "default" }}>
          <div className="db-card-icon blue">
            <Users />
          </div>
          <div>
            <div className="db-card-label">Total Customers</div>
            <div className="db-card-value" style={{ fontSize: "1.25rem" }}>{data.total_customers}</div>
          </div>
        </div>

        <div className="db-card" style={{ cursor: "default" }}>
          <div className="db-card-icon green">
            <Truck />
          </div>
          <div>
            <div className="db-card-label">Total Vendors</div>
            <div className="db-card-value" style={{ fontSize: "1.25rem" }}>{data.total_vendors}</div>
          </div>
        </div>

        <div className="db-card" style={{ cursor: "default" }}>
          <div className="db-card-icon red">
            <Package />
          </div>
          <div>
            <div className="db-card-label">Total Products</div>
            <div className="db-card-value" style={{ fontSize: "1.25rem" }}>{data.total_products}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
