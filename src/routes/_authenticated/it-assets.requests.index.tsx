import { useState, useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Plus, Search, Filter, Clock, CheckCircle, TrendingUp, Package, Eye, XCircle, ArrowRight } from "lucide-react";

export const Route = createFileRoute("/_authenticated/it-assets/requests/")({
  head: () => ({ meta: [{ title: "Asset Requests · HR Suite" }] }),
  component: AssetRequests,
});

const statusOptions = ["Pending", "Approved", "Rejected", "Fulfilled", "Closed"];
const priorityOptions = ["Low", "Medium", "High", "Urgent"];
const requestTypes = ["New Asset", "Replacement", "Repair", "Return"];

const statusColors: Record<string, string> = {
  Pending: "bg-yellow-100 text-yellow-800 border-yellow-200", Approved: "bg-green-100 text-green-800 border-green-200",
  Rejected: "bg-red-100 text-red-800 border-red-200", Fulfilled: "bg-blue-100 text-blue-800 border-blue-200",
  Closed: "bg-gray-100 text-gray-800 border-gray-200",
};
const priorityColors: Record<string, string> = {
  Low: "bg-gray-100 text-gray-600 border-gray-200", Medium: "bg-blue-50 text-blue-600 border-blue-200",
  High: "bg-orange-100 text-orange-600 border-orange-200", Urgent: "bg-red-100 text-red-600 border-red-200",
};

function AssetRequests() {
  const navigate = useNavigate();
  const { user, roles } = useAuth();
  const canApprove = roles.includes("it_head") || roles.includes("it_manager");
  const displayName = (user?.user_metadata?.full_name as string | undefined) ?? user?.email?.split("@")[0] ?? "";

  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"my-requests" | "all-requests">("my-requests");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [departments, setDepartments] = useState<string[]>([]);
  const [analytics, setAnalytics] = useState({ total: 0, pending: 0, fulfilledThisMonth: 0, avgFulfillmentDays: 0 });

  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    requested_by: "", department: "", request_type: "New Asset", asset_category: "",
    specific_model: "", reason: "", priority: "Medium", required_by: "", notes: "",
  });

  useEffect(() => {
    setFormData((prev) => ({ ...prev, requested_by: displayName }));
  }, [displayName]);

  useEffect(() => {
    if (!user) return;
    fetchData();
  }, [user, activeTab]);

  async function fetchData() {
    if (!user) return;
    try {
      let query = (supabase as any).from("asset_requests").select("*").order("created_at", { ascending: false });

      if (!canApprove || activeTab === "my-requests") {
        query = query.eq("filed_by", displayName);
      }

      const requestsRes = await query;
      const data = requestsRes.data || [];
      setRequests(data);

      const uniqueDepts = [...new Set(data.map((r: any) => r.department).filter(Boolean))] as string[];
      setDepartments(uniqueDepts);

      const now = new Date();
      const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);

      const total = data.length;
      const pending = data.filter((r: any) => r.status === "Pending").length;
      const fulfilledThisMonth = data.filter((r: any) => r.status === "Fulfilled" && r.fulfilled_date && new Date(r.fulfilled_date) >= thisMonthStart).length;

      const fulfilledWithDates = data.filter((r: any) => r.status === "Fulfilled" && r.fulfilled_date && r.created_at);
      const avgFulfillmentDays = fulfilledWithDates.length > 0
        ? fulfilledWithDates.reduce((sum: number, r: any) => {
            const created = new Date(r.created_at);
            const fulfilled = new Date(r.fulfilled_date);
            return sum + Math.ceil((fulfilled.getTime() - created.getTime()) / (1000 * 60 * 60 * 24));
          }, 0) / fulfilledWithDates.length
        : 0;

      setAnalytics({ total, pending, fulfilledThisMonth, avgFulfillmentDays: Math.round(avgFulfillmentDays * 10) / 10 });
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const { count } = await (supabase as any).from("asset_requests").select("*", { count: "exact", head: true });
      const request_id = `REQ-${String((count || 0) + 1).padStart(5, "0")}`;
      const { error } = await (supabase as any).from("asset_requests").insert([{
        request_id, ...formData, filed_by: displayName, status: "Pending",
        created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      }]);
      if (error) throw error;
      setShowModal(false);
      setFormData({ requested_by: displayName, department: "", request_type: "New Asset", asset_category: "", specific_model: "", reason: "", priority: "Medium", required_by: "", notes: "" });
      fetchData();
    } catch (error: any) {
      console.error("Error creating request:", error);
      alert("Failed to create request: " + (error?.message || "Unknown error"));
    }
  }

  const filteredRequests = requests.filter((req: any) => {
    const matchesSearch =
      req.request_id.toLowerCase().includes(search.toLowerCase()) ||
      req.requested_by.toLowerCase().includes(search.toLowerCase()) ||
      req.asset_category?.toLowerCase().includes(search.toLowerCase()) ||
      req.specific_model?.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = !statusFilter || req.status === statusFilter;
    const matchesPriority = !priorityFilter || req.priority === priorityFilter;
    const matchesDept = !departmentFilter || req.department === departmentFilter;
    return matchesSearch && matchesStatus && matchesPriority && matchesDept;
  });

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Asset Requests</h1>
          <p className="text-gray-500 mt-1">Manage asset requests and approvals</p>
        </div>
        <button onClick={() => setShowModal(true)} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
          <Plus className="w-4 h-4" /> New Request
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <div className="flex items-center gap-3"><div className="p-2 bg-blue-50 rounded-lg"><Package className="w-5 h-5 text-blue-600" /></div><div><p className="text-2xl font-bold text-gray-900">{analytics.total}</p><p className="text-sm text-gray-500">Total Requests</p></div></div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <div className="flex items-center gap-3"><div className="p-2 bg-yellow-50 rounded-lg"><Clock className="w-5 h-5 text-yellow-600" /></div><div><p className="text-2xl font-bold text-gray-900">{analytics.pending}</p><p className="text-sm text-gray-500">Pending</p></div></div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <div className="flex items-center gap-3"><div className="p-2 bg-green-50 rounded-lg"><CheckCircle className="w-5 h-5 text-green-600" /></div><div><p className="text-2xl font-bold text-gray-900">{analytics.fulfilledThisMonth}</p><p className="text-sm text-gray-500">Fulfilled This Month</p></div></div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <div className="flex items-center gap-3"><div className="p-2 bg-purple-50 rounded-lg"><TrendingUp className="w-5 h-5 text-purple-600" /></div><div><p className="text-2xl font-bold text-gray-900">{analytics.avgFulfillmentDays}</p><p className="text-sm text-gray-500">Avg. Fulfillment Days</p></div></div>
        </div>
      </div>

      {canApprove && (
        <div className="flex items-center gap-2 bg-gray-100 rounded-lg p-1 w-fit">
          <button onClick={() => setActiveTab("my-requests")} className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${activeTab === "my-requests" ? "bg-white text-gray-900 shadow-sm" : "text-gray-600"}`}>My Requests</button>
          <button onClick={() => setActiveTab("all-requests")} className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${activeTab === "all-requests" ? "bg-white text-gray-900 shadow-sm" : "text-gray-600"}`}>All Requests</button>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-64">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input type="text" placeholder="Search by ID, requester, category..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Filter className="w-4 h-4 text-gray-500" />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm">
              <option value="">All Status</option>{statusOptions.map((s) => (<option key={s} value={s}>{s}</option>))}
            </select>
            <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm">
              <option value="">All Priority</option>{priorityOptions.map((p) => (<option key={p} value={p}>{p}</option>))}
            </select>
            {canApprove && activeTab === "all-requests" && (
              <select value={departmentFilter} onChange={(e) => setDepartmentFilter(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm">
                <option value="">All Departments</option>{departments.map((d) => (<option key={d} value={d}>{d}</option>))}
              </select>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>{["Request ID", "Type", "Asset Needed", "Priority", "Status", "Date", "Actions"].map((h) => (<th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">{h}</th>))}</tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {loading ? (
              <tr><td colSpan={7} className="px-4 py-12 text-center"><div className="flex items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div></td></tr>
            ) : filteredRequests.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-12 text-center text-gray-500"><Clock className="w-12 h-12 text-gray-300 mx-auto mb-4" /><p className="font-medium text-gray-900">No requests found</p><p className="text-sm">Create a new request to get started.</p></td></tr>
            ) : (
              filteredRequests.map((req: any) => (
                <tr key={req.id} className="hover:bg-gray-50">
                  <td className="px-4 py-4"><span className="font-medium text-blue-600">{req.request_id}</span></td>
                  <td className="px-4 py-4 text-sm text-gray-600">{req.request_type}</td>
                  <td className="px-4 py-4"><p className="font-medium text-gray-900">{req.asset_category || "-"}</p>{req.specific_model && <p className="text-xs text-gray-500">{req.specific_model}</p>}</td>
                  <td className="px-4 py-4"><span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full border ${priorityColors[req.priority]}`}>{req.priority}</span></td>
                  <td className="px-4 py-4"><span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full border ${statusColors[req.status]}`}>{req.status}</span></td>
                  <td className="px-4 py-4 text-sm text-gray-600">{new Date(req.created_at).toLocaleDateString("en-IN")}</td>
                  <td className="px-4 py-4">
                    <button onClick={() => navigate({ to: "/it-assets/requests/$id", params: { id: req.id } })} className="flex items-center gap-1 px-3 py-1.5 text-sm bg-gray-50 text-gray-700 rounded-lg hover:bg-gray-100 transition-colors">
                      <Eye className="w-4 h-4" /> View
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b border-gray-200 sticky top-0 bg-white">
              <h2 className="text-lg font-semibold text-gray-900">New Asset Request</h2>
              <button onClick={() => setShowModal(false)} className="p-1 hover:bg-gray-100 rounded-lg"><XCircle className="w-5 h-5 text-gray-500" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Requested By <span className="text-red-500">*</span></label>
                  <input type="text" required value={formData.requested_by} onChange={(e) => setFormData({ ...formData, requested_by: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Who is this asset for?" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
                  <input type="text" value={formData.department} onChange={(e) => setFormData({ ...formData, department: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Your department" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Request Type</label>
                  <select value={formData.request_type} onChange={(e) => setFormData({ ...formData, request_type: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {requestTypes.map((t) => (<option key={t} value={t}>{t}</option>))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Priority</label>
                  <select value={formData.priority} onChange={(e) => setFormData({ ...formData, priority: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {priorityOptions.map((p) => (<option key={p} value={p}>{p}</option>))}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Asset Category</label>
                  <input type="text" value={formData.asset_category} onChange={(e) => setFormData({ ...formData, asset_category: e.target.value })} placeholder="e.g., Laptop, Monitor, Keyboard" className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Specific Model (Optional)</label>
                  <input type="text" value={formData.specific_model} onChange={(e) => setFormData({ ...formData, specific_model: e.target.value })} placeholder="e.g., Dell XPS 15, MacBook Pro 14" className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Required By</label>
                  <input type="date" value={formData.required_by} onChange={(e) => setFormData({ ...formData, required_by: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Reason <span className="text-red-500">*</span></label>
                  <textarea required value={formData.reason} onChange={(e) => setFormData({ ...formData, reason: e.target.value })} rows={3} placeholder="Explain why you need this asset..." className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
                </div>
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Notes (Optional)</label>
                  <textarea value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} rows={2} placeholder="Any additional notes..." className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">Cancel</button>
                <button type="submit" className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"><ArrowRight className="w-4 h-4" /> Submit Request</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}