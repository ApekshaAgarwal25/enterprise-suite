import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Download, Package, Wrench, Clock, AlertTriangle, BarChart3, Calendar, Filter } from "lucide-react";

export const Route = createFileRoute("/_authenticated/it-assets/reports")({
  head: () => ({ meta: [{ title: "IT Asset Reports · HR Suite" }] }),
  component: ITAssetReports,
});

type ReportType = "inventory" | "maintenance" | "age" | "warranty" | "fulfillment";

function ITAssetReports() {
  const { roles } = useAuth();
  const canSeeFinancials = roles.includes("it_head") || roles.includes("it_manager");
  const isITEmployee = roles.includes("it_employee") && !canSeeFinancials;

  const [activeReport, setActiveReport] = useState<ReportType>("inventory");
  const [loading, setLoading] = useState(false);

  const [dateRange, setDateRange] = useState({
    startDate: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    endDate: new Date().toISOString().split("T")[0],
  });

  const [inventoryData, setInventoryData] = useState<any[]>([]);
  const [maintenanceCosts, setMaintenanceCosts] = useState<any[]>([]);
  const [monthlyCosts, setMonthlyCosts] = useState<any[]>([]);
  const [ageReportData, setAgeReportData] = useState<any[]>([]);
  const [warrantyData, setWarrantyData] = useState<any[]>([]);
  const [warrantyFilter, setWarrantyFilter] = useState<30 | 60 | 90>(30);
  const [fulfillmentData, setFulfillmentData] = useState<any[]>([]);

  useEffect(() => {
    fetchReportData();
  }, [activeReport, dateRange, warrantyFilter]);

  async function fetchReportData() {
    setLoading(true);
    try {
      switch (activeReport) {
        case "inventory": await fetchInventoryReport(); break;
        case "maintenance": await fetchMaintenanceReport(); break;
        case "age": await fetchAgeReport(); break;
        case "warranty": await fetchWarrantyReport(); break;
        case "fulfillment": await fetchFulfillmentReport(); break;
      }
    } finally {
      setLoading(false);
    }
  }

  async function fetchInventoryReport() {
    const { data } = await (supabase as any).from("assets").select("*, category:asset_categories(name), location:locations(name)").order("created_at", { ascending: false });
    setInventoryData(data || []);
  }

  async function fetchMaintenanceReport() {
    const { data: logs } = await (supabase as any).from("maintenance_logs").select("*, assets(name)").gte("reported_date", dateRange.startDate).lte("reported_date", dateRange.endDate);

    const assetCosts: Record<string, any> = {};
    const monthlyTotals: Record<string, number> = {};

    (logs || []).forEach((log: any) => {
      const assetId = log.asset_id || "unknown";
      const assetName = log.assets?.name || "Unknown Asset";
      const cost = log.repair_cost || 0;
      const month = log.reported_date?.substring(0, 7) || "Unknown";

      if (!assetCosts[assetId]) assetCosts[assetId] = { asset_id: assetId, asset_name: assetName, total_cost: 0, repair_count: 0 };
      assetCosts[assetId].total_cost += cost;
      assetCosts[assetId].repair_count += 1;

      if (!monthlyTotals[month]) monthlyTotals[month] = 0;
      monthlyTotals[month] += cost;
    });

    setMaintenanceCosts(Object.values(assetCosts).sort((a: any, b: any) => b.total_cost - a.total_cost));
    setMonthlyCosts(Object.entries(monthlyTotals).map(([month, total_cost]) => ({ month, total_cost })).sort((a, b) => a.month.localeCompare(b.month)));
  }

  async function fetchAgeReport() {
    const threeYearsAgo = new Date();
    threeYearsAgo.setFullYear(threeYearsAgo.getFullYear() - 3);
    const { data } = await (supabase as any).from("assets").select("*, category:asset_categories(name), location:locations(name)").lt("purchase_date", threeYearsAgo.toISOString().split("T")[0]).order("purchase_date", { ascending: true });
    setAgeReportData(data || []);
  }

  async function fetchWarrantyReport() {
    const today = new Date();
    const futureDate = new Date();
    futureDate.setDate(today.getDate() + warrantyFilter);
    const { data } = await (supabase as any).from("assets").select("*, category:asset_categories(name), location:locations(name)").gte("warranty_expiry", today.toISOString().split("T")[0]).lte("warranty_expiry", futureDate.toISOString().split("T")[0]).order("warranty_expiry", { ascending: true });
    setWarrantyData(data || []);
  }

  async function fetchFulfillmentReport() {
    const { data } = await (supabase as any).from("asset_requests").select("*").not("fulfilled_date", "is", null).gte("created_at", dateRange.startDate).lte("created_at", dateRange.endDate + "T23:59:59");

    const monthlyData: Record<string, { total_days: number; count: number }> = {};

    (data || []).forEach((req: any) => {
      if (req.fulfilled_date && req.created_at) {
        const createdDateOnly = new Date(req.created_at.split("T")[0]);
        const fulfilled = new Date(req.fulfilled_date);
        const days = Math.max(0, Math.round((fulfilled.getTime() - createdDateOnly.getTime()) / (1000 * 60 * 60 * 24)));
        const month = req.created_at.substring(0, 7);
        if (!monthlyData[month]) monthlyData[month] = { total_days: 0, count: 0 };
        monthlyData[month].total_days += days;
        monthlyData[month].count += 1;
      }
    });

    setFulfillmentData(Object.entries(monthlyData).map(([month, d]) => ({ month, avg_days: d.count > 0 ? Math.round(d.total_days / d.count) : 0, request_count: d.count })).sort((a, b) => a.month.localeCompare(b.month)));
  }

  function exportToCSV(data: any[], filename: string) {
    if (data.length === 0) return;
    const headers = Object.keys(data[0]);
    const csvContent = [headers.join(","), ...data.map((row) => headers.map((header) => {
      let value = row[header];
      if (typeof value === "string" && value.includes(",")) value = `"${value}"`;
      return value ?? "";
    }).join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${filename}_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
  }

  function getAssetAge(purchaseDate: string): number {
    const purchase = new Date(purchaseDate);
    const today = new Date();
    return Math.floor((today.getTime() - purchase.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
  }

  function getDaysUntilExpiry(warrantyExpiry: string): number {
    const expiry = new Date(warrantyExpiry);
    const today = new Date();
    return Math.ceil((expiry.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
  }

  const reportTabs = [
    { id: "inventory" as ReportType, label: "Asset Inventory", icon: Package },
    ...(isITEmployee ? [] : [{ id: "maintenance" as ReportType, label: "Maintenance Costs", icon: Wrench }]),
    { id: "age" as ReportType, label: "Asset Age", icon: Clock },
    { id: "warranty" as ReportType, label: "Warranty Expiry", icon: AlertTriangle },
    { id: "fulfillment" as ReportType, label: "Request Fulfillment", icon: BarChart3 },
  ];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-gray-900">IT Asset Reports</h1><p className="text-gray-500 mt-1">Generate and export asset reports</p></div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="flex border-b border-gray-200 overflow-x-auto">
          {reportTabs.map((tab) => (
            <button key={tab.id} onClick={() => setActiveReport(tab.id)} className={`flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors ${activeReport === tab.id ? "text-blue-600 border-b-2 border-blue-600 bg-blue-50/50" : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"}`}>
              <tab.icon className="w-4 h-4" /> {tab.label}
            </button>
          ))}
        </div>

        <div className="p-4 border-b border-gray-200 bg-gray-50">
          <div className="flex flex-wrap items-center gap-4">
            {activeReport !== "age" && (
              <>
                <div className="flex items-center gap-2"><Calendar className="w-4 h-4 text-gray-500" /><span className="text-sm text-gray-600">Date Range:</span></div>
                <input type="date" value={dateRange.startDate} onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })} className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                <span className="text-gray-400">to</span>
                <input type="date" value={dateRange.endDate} onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })} className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </>
            )}
            {activeReport === "warranty" && (
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-gray-500" />
                <select value={warrantyFilter} onChange={(e) => setWarrantyFilter(Number(e.target.value) as 30 | 60 | 90)} className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                  <option value={30}>Next 30 days</option><option value={60}>Next 60 days</option><option value={90}>Next 90 days</option>
                </select>
              </div>
            )}
          </div>
        </div>

        <div className="p-6">
          {loading ? (
            <div className="flex items-center justify-center h-48"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>
          ) : (
            <>
              {activeReport === "inventory" && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <p className="text-sm text-gray-600">Total Assets: <span className="font-semibold">{inventoryData.length}</span></p>
                    {!isITEmployee && (
                      <button onClick={() => exportToCSV(inventoryData.map((a) => ({ asset_id: a.asset_id, name: a.name, brand: a.brand || "", model: a.model || "", serial_number: a.serial_number || "", status: a.status, condition: a.condition, category: a.category?.name || "", location: a.location?.name || "", assigned_to: a.assigned_to || "", purchase_date: a.purchase_date || "", purchase_price: a.purchase_price || "" })), "asset_inventory")} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm">
                        <Download className="w-4 h-4" /> Export CSV
                      </button>
                    )}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50"><tr>{["Asset ID", "Name", "Brand/Model", "Category", "Status", "Location", "Assigned To"].map((h) => (<th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>))}</tr></thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {inventoryData.map((asset) => (
                          <tr key={asset.id} className="hover:bg-gray-50">
                            <td className="px-4 py-3 text-sm font-medium text-blue-600">{asset.asset_id}</td>
                            <td className="px-4 py-3 text-sm text-gray-900">{asset.name}</td>
                            <td className="px-4 py-3 text-sm text-gray-500">{asset.brand} {asset.model}</td>
                            <td className="px-4 py-3 text-sm text-gray-500">{asset.category?.name || "-"}</td>
                            <td className="px-4 py-3"><span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${asset.status === "Available" ? "bg-green-100 text-green-700" : asset.status === "Assigned" ? "bg-blue-100 text-blue-700" : asset.status === "Under Repair" ? "bg-yellow-100 text-yellow-700" : "bg-gray-100 text-gray-700"}`}>{asset.status}</span></td>
                            <td className="px-4 py-3 text-sm text-gray-500">{asset.location?.name || "-"}</td>
                            <td className="px-4 py-3 text-sm text-gray-500">{asset.assigned_to || "-"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeReport === "maintenance" && (
                <div className="space-y-6">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-semibold text-gray-900">Maintenance Costs by Month</h3>
                    <button onClick={() => exportToCSV(monthlyCosts.map((m) => ({ month: m.month, total_cost: m.total_cost })), "maintenance_monthly_costs")} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm">
                      <Download className="w-4 h-4" /> Export CSV
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {monthlyCosts.map((item) => (
                      <div key={item.month} className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                        <p className="text-sm text-gray-500">{item.month}</p>
                        <p className="text-2xl font-bold text-gray-900">₹{item.total_cost.toLocaleString("en-IN")}</p>
                        <p className="text-xs text-gray-400 mt-1">Total repair costs</p>
                      </div>
                    ))}
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Costs by Asset</h3>
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50"><tr><th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Asset</th><th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Repair Count</th><th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Total Cost</th></tr></thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {maintenanceCosts.map((item) => (
                            <tr key={item.asset_id} className="hover:bg-gray-50">
                              <td className="px-4 py-3 text-sm font-medium text-gray-900">{item.asset_name}</td>
                              <td className="px-4 py-3 text-sm text-gray-500">{item.repair_count}</td>
                              <td className="px-4 py-3 text-sm font-medium text-gray-900">₹{item.total_cost.toLocaleString("en-IN")}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {activeReport === "age" && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <p className="text-sm text-gray-600">Assets older than 3 years: <span className="font-semibold">{ageReportData.length}</span></p>
                    {!isITEmployee && (
                      <button onClick={() => exportToCSV(ageReportData.map((a) => ({ asset_id: a.asset_id, name: a.name, brand: a.brand || "", model: a.model || "", purchase_date: a.purchase_date || "", age_years: getAssetAge(a.purchase_date || ""), status: a.status, condition: a.condition, category: a.category?.name || "" })), "asset_age_report")} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm">
                        <Download className="w-4 h-4" /> Export CSV
                      </button>
                    )}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50"><tr>{["Asset ID", "Name", "Purchase Date", "Age (Years)", "Status", "Condition"].map((h) => (<th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>))}</tr></thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {ageReportData.map((asset) => (
                          <tr key={asset.id} className="hover:bg-gray-50 bg-red-50/30">
                            <td className="px-4 py-3 text-sm font-medium text-blue-600">{asset.asset_id}</td>
                            <td className="px-4 py-3 text-sm text-gray-900">{asset.name}</td>
                            <td className="px-4 py-3 text-sm text-gray-500">{asset.purchase_date || "-"}</td>
                            <td className="px-4 py-3"><span className="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-red-100 text-red-700">{getAssetAge(asset.purchase_date || "")} years</span></td>
                            <td className="px-4 py-3 text-sm text-gray-500">{asset.status}</td>
                            <td className="px-4 py-3 text-sm text-gray-500">{asset.condition}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeReport === "warranty" && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <p className="text-sm text-gray-600">Assets expiring in next {warrantyFilter} days: <span className="font-semibold">{warrantyData.length}</span></p>
                    {!isITEmployee && (
                      <button onClick={() => exportToCSV(warrantyData.map((a) => ({ asset_id: a.asset_id, name: a.name, brand: a.brand || "", model: a.model || "", warranty_expiry: a.warranty_expiry || "", days_until_expiry: getDaysUntilExpiry(a.warranty_expiry || ""), status: a.status, category: a.category?.name || "" })), "warranty_expiry_report")} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm">
                        <Download className="w-4 h-4" /> Export CSV
                      </button>
                    )}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50"><tr>{["Asset ID", "Name", "Brand/Model", "Warranty Expiry", "Days Left", "Status"].map((h) => (<th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>))}</tr></thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {warrantyData.map((asset) => {
                          const daysLeft = getDaysUntilExpiry(asset.warranty_expiry || "");
                          return (
                            <tr key={asset.id} className="hover:bg-gray-50 bg-yellow-50/30">
                              <td className="px-4 py-3 text-sm font-medium text-blue-600">{asset.asset_id}</td>
                              <td className="px-4 py-3 text-sm text-gray-900">{asset.name}</td>
                              <td className="px-4 py-3 text-sm text-gray-500">{asset.brand} {asset.model}</td>
                              <td className="px-4 py-3 text-sm text-gray-500">{asset.warranty_expiry || "-"}</td>
                              <td className="px-4 py-3"><span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${daysLeft <= 7 ? "bg-red-100 text-red-700" : daysLeft <= 30 ? "bg-yellow-100 text-yellow-700" : "bg-orange-100 text-orange-700"}`}>{daysLeft} days</span></td>
                              <td className="px-4 py-3 text-sm text-gray-500">{asset.status}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeReport === "fulfillment" && (
                <div className="space-y-6">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-semibold text-gray-900">Average Request Fulfillment Time</h3>
                    {!isITEmployee && (
                      <button onClick={() => exportToCSV(fulfillmentData.map((f) => ({ month: f.month, avg_fulfillment_days: f.avg_days, request_count: f.request_count })), "request_fulfillment_report")} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm">
                        <Download className="w-4 h-4" /> Export CSV
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    {fulfillmentData.length > 0 && (
                      <>
                        <div className="bg-gray-50 rounded-lg p-4 border border-gray-200"><p className="text-sm text-gray-500">Overall Average</p><p className="text-2xl font-bold text-gray-900">{Math.round(fulfillmentData.reduce((sum, d) => sum + d.avg_days, 0) / fulfillmentData.length)} days</p></div>
                        <div className="bg-gray-50 rounded-lg p-4 border border-gray-200"><p className="text-sm text-gray-500">Total Requests</p><p className="text-2xl font-bold text-gray-900">{fulfillmentData.reduce((sum, d) => sum + d.request_count, 0)}</p></div>
                        <div className="bg-gray-50 rounded-lg p-4 border border-gray-200"><p className="text-sm text-gray-500">Best Month</p><p className="text-2xl font-bold text-green-600">{Math.min(...fulfillmentData.map((d) => d.avg_days))} days</p></div>
                        <div className="bg-gray-50 rounded-lg p-4 border border-gray-200"><p className="text-sm text-gray-500">Worst Month</p><p className="text-2xl font-bold text-red-600">{Math.max(...fulfillmentData.map((d) => d.avg_days))} days</p></div>
                      </>
                    )}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50"><tr><th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Month</th><th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Avg Fulfillment Days</th><th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Requests Fulfilled</th></tr></thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {fulfillmentData.map((item) => (
                          <tr key={item.month} className="hover:bg-gray-50">
                            <td className="px-4 py-3 text-sm font-medium text-gray-900">{item.month}</td>
                            <td className="px-4 py-3"><span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${item.avg_days <= 3 ? "bg-green-100 text-green-700" : item.avg_days <= 7 ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700"}`}>{item.avg_days} days</span></td>
                            <td className="px-4 py-3 text-sm text-gray-500">{item.request_count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}