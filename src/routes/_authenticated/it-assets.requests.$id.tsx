import { useState, useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { ArrowLeft, CheckCircle, XCircle, Clock, Package, User, Calendar, AlertCircle, Loader2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/it-assets/requests/$id")({
  head: () => ({ meta: [{ title: "Request Details · HR Suite" }] }),
  component: RequestDetail,
});

const statusPipeline = [
  { status: "Pending", label: "Pending" }, { status: "Approved", label: "Approved" },
  { status: "Fulfilled", label: "Fulfilled" }, { status: "Closed", label: "Closed" },
];

const statusColors: Record<string, { bg: string; text: string; border: string }> = {
  Pending: { bg: "bg-yellow-100", text: "text-yellow-800", border: "border-yellow-200" },
  Approved: { bg: "bg-green-100", text: "text-green-800", border: "border-green-200" },
  Rejected: { bg: "bg-red-100", text: "text-red-800", border: "border-red-200" },
  Fulfilled: { bg: "bg-blue-100", text: "text-blue-800", border: "border-blue-200" },
  Closed: { bg: "bg-gray-100", text: "text-gray-800", border: "border-gray-200" },
};
const priorityColors: Record<string, string> = {
  Low: "bg-gray-100 text-gray-600 border-gray-200", Medium: "bg-blue-50 text-blue-600 border-blue-200",
  High: "bg-orange-100 text-orange-600 border-orange-200", Urgent: "bg-red-100 text-red-600 border-red-200",
};

function RequestDetail() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const { user, roles } = useAuth();
  const canApprove = roles.includes("it_head") || roles.includes("it_manager");
  const canEditAssets = roles.includes("it_head") || roles.includes("it_manager");
  const displayName = (user?.user_metadata?.full_name as string | undefined) ?? user?.email?.split("@")[0] ?? "Unknown";

  const [request, setRequest] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [availableAssets, setAvailableAssets] = useState<any[]>([]);
  const [selectedAsset, setSelectedAsset] = useState("");
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (id) fetchRequest();
  }, [id]);

  async function fetchRequest() {
    try {
      const { data, error } = await (supabase as any).from("asset_requests").select("*").eq("id", id).single();
      if (error) throw error;
      setRequest(data);

      if (data?.status === "Approved") {
        const { data: assets } = await (supabase as any).from("assets").select("*, category:asset_categories(*)").eq("status", "Available");
        const filtered = (assets || []).filter((a: any) => a.category?.name?.toLowerCase().includes((data.asset_category || "").toLowerCase()));
        setAvailableAssets(filtered);
      }
    } catch (error) {
      console.error("Error fetching request:", error);
      navigate({ to: "/it-assets/requests" });
    } finally {
      setLoading(false);
    }
  }

  async function handleApprove() {
    if (!request) return;
    setProcessing(true);
    try {
      await (supabase as any).from("asset_requests").update({
        status: "Approved", approved_by: displayName, approved_date: new Date().toISOString(), updated_at: new Date().toISOString(),
      }).eq("id", request.id);

      const { data: assets } = await (supabase as any).from("assets").select("*, category:asset_categories(*)").eq("status", "Available");
      const filtered = (assets || []).filter((a: any) => a.category?.name?.toLowerCase().includes((request.asset_category || "").toLowerCase()));
      setAvailableAssets(filtered);
      fetchRequest();
    } catch (error) {
      console.error("Error approving request:", error);
    } finally {
      setProcessing(false);
    }
  }

  async function handleReject(reason?: string) {
    if (!request) return;
    setProcessing(true);
    try {
      await (supabase as any).from("asset_requests").update({ status: "Rejected", notes: reason || request.notes, updated_at: new Date().toISOString() }).eq("id", request.id);
      fetchRequest();
    } catch (error) {
      console.error("Error rejecting request:", error);
    } finally {
      setProcessing(false);
    }
  }

  async function handleAssignAsset(e: React.FormEvent) {
    e.preventDefault();
    if (!request || !selectedAsset) return;
    setProcessing(true);
    try {
      await (supabase as any).from("asset_requests").update({
        assigned_asset_id: selectedAsset, status: "Fulfilled", fulfilled_date: new Date().toISOString(), updated_at: new Date().toISOString(),
      }).eq("id", request.id);

      await (supabase as any).from("assets").update({
        status: "Assigned", assigned_to: request.requested_by, assigned_date: new Date().toISOString(), updated_at: new Date().toISOString(),
      }).eq("id", selectedAsset);

      await (supabase as any).from("asset_assignments").insert({
        asset_id: selectedAsset, assigned_to: request.requested_by, assigned_date: new Date().toISOString(), notes: `Assigned via request ${request.request_id}`,
      });

      setShowAssignModal(false);
      fetchRequest();
    } catch (error) {
      console.error("Error assigning asset:", error);
    } finally {
      setProcessing(false);
    }
  }

  async function handleCloseRequest() {
    if (!request) return;
    setProcessing(true);
    try {
      await (supabase as any).from("asset_requests").update({ status: "Closed", updated_at: new Date().toISOString() }).eq("id", request.id);
      fetchRequest();
    } catch (error) {
      console.error("Error closing request:", error);
    } finally {
      setProcessing(false);
    }
  }

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>;
  }

  if (!request) {
    return (
      <div className="p-6 text-center">
        <p className="text-gray-500">Request not found</p>
        <button onClick={() => navigate({ to: "/it-assets/requests" })} className="mt-4 text-blue-600 hover:underline">Back to Requests</button>
      </div>
    );
  }

  const currentStatusIndex = statusPipeline.findIndex((s) => s.status === request.status);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate({ to: "/it-assets/requests" })} className="p-2 hover:bg-gray-100 rounded-lg transition-colors"><ArrowLeft className="w-5 h-5 text-gray-600" /></button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{request.request_id}</h1>
            <p className="text-gray-500">{request.request_type} request by {request.requested_by}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`px-3 py-1 text-sm font-medium rounded-full border ${statusColors[request.status].bg} ${statusColors[request.status].text} ${statusColors[request.status].border}`}>{request.status}</span>
          <span className={`px-3 py-1 text-sm font-medium rounded-full border ${priorityColors[request.priority]}`}>{request.priority} Priority</span>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h2 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-4">Request Status Pipeline</h2>
        <div className="flex items-center justify-between">
          {statusPipeline.map((step, index) => {
            const isCompleted = index <= currentStatusIndex;
            const isCurrent = index === currentStatusIndex;
            const timestamp = index === 0 ? request.created_at : index === 1 && request.approved_date ? request.approved_date : index === 2 && request.fulfilled_date ? request.fulfilled_date : null;
            return (
              <div key={step.status} className="flex-1 flex items-center">
                <div className="flex flex-col items-center">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isCompleted ? "bg-green-100 text-green-600" : "bg-gray-100 text-gray-400"} ${isCurrent ? "ring-4 ring-green-100" : ""}`}>
                    {isCompleted ? <CheckCircle className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                  </div>
                  <p className={`mt-2 text-sm font-medium ${isCompleted ? "text-gray-900" : "text-gray-500"}`}>{step.label}</p>
                  {timestamp && <p className="text-xs text-gray-500 mt-1">{new Date(timestamp).toLocaleDateString("en-IN")}</p>}
                </div>
                {index < statusPipeline.length - 1 && <div className={`flex-1 h-1 mx-2 rounded ${index < currentStatusIndex ? "bg-green-300" : "bg-gray-200"}`} />}
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Request Details</h2>
            <div className="space-y-4">
              <div className="flex items-start gap-3"><Package className="w-5 h-5 text-gray-400 mt-0.5" /><div><p className="text-sm text-gray-500">Asset Needed</p><p className="font-medium text-gray-900">{request.asset_category || "Not specified"}</p>{request.specific_model && <p className="text-sm text-gray-600">Model: {request.specific_model}</p>}</div></div>
              <div className="flex items-start gap-3"><User className="w-5 h-5 text-gray-400 mt-0.5" /><div><p className="text-sm text-gray-500">Requested By</p><p className="font-medium text-gray-900">{request.requested_by}</p>{request.department && <p className="text-sm text-gray-600">Department: {request.department}</p>}</div></div>
              <div className="flex items-start gap-3"><Calendar className="w-5 h-5 text-gray-400 mt-0.5" /><div><p className="text-sm text-gray-500">Required By</p><p className="font-medium text-gray-900">{request.required_by ? new Date(request.required_by).toLocaleDateString("en-IN") : "No deadline specified"}</p></div></div>
              <div className="flex items-start gap-3"><AlertCircle className="w-5 h-5 text-gray-400 mt-0.5" /><div><p className="text-sm text-gray-500">Reason</p><p className="font-medium text-gray-900">{request.reason || "No reason provided"}</p></div></div>
            </div>
          </div>

          {request.notes && <div className="bg-yellow-50 rounded-xl border border-yellow-200 p-4"><p className="text-sm font-medium text-yellow-800">Notes</p><p className="text-sm text-yellow-700 mt-1">{request.notes}</p></div>}
          {request.assigned_asset_id && <div className="bg-green-50 rounded-xl border border-green-200 p-4"><p className="text-sm font-medium text-green-800">Assigned Asset</p><p className="text-sm text-green-700 mt-1">Asset ID: {request.assigned_asset_id}</p></div>}
        </div>

        <div className="lg:col-span-1">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 sticky top-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Actions</h2>

            {request.status === "Pending" && canApprove && (
              <div className="space-y-3">
                <button onClick={handleApprove} disabled={processing} className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50">
                  {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-5 h-5" />} Approve Request
                </button>
                <button onClick={() => { const reason = prompt("Enter rejection reason:"); if (reason) handleReject(reason); }} disabled={processing} className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-red-50 text-red-700 rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50">
                  <XCircle className="w-5 h-5" /> Reject Request
                </button>
              </div>
            )}

            {request.status === "Pending" && !canApprove && <div className="text-center py-4 text-gray-500"><p className="text-sm">Awaiting approval</p><p className="text-xs mt-1">Only IT Head/Manager can approve requests</p></div>}

            {request.status === "Approved" && canEditAssets && (
              <div className="space-y-3">
                <button onClick={() => setShowAssignModal(true)} className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
                  <Package className="w-5 h-5" /> Assign Asset
                </button>
                <p className="text-xs text-gray-500 text-center">Select an available asset from inventory to fulfill this request</p>
              </div>
            )}

            {request.status === "Approved" && !canEditAssets && <div className="text-center py-4 text-gray-500"><p className="text-sm">Approved - awaiting fulfillment</p><p className="text-xs mt-1">Only IT Head/Manager can assign assets</p></div>}

            {request.status === "Fulfilled" && (
              <div className="space-y-3">
                <button onClick={handleCloseRequest} disabled={processing} className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50">
                  {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-5 h-5" />} Close Request
                </button>
              </div>
            )}

            {(request.status === "Rejected" || request.status === "Closed") && <div className="text-center py-4 text-gray-500"><p>No actions available</p><p className="text-sm mt-1">This request is {request.status.toLowerCase()}</p></div>}
          </div>
        </div>
      </div>

      {showAssignModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Assign Asset</h2>
              <button onClick={() => setShowAssignModal(false)} className="p-1 hover:bg-gray-100 rounded-lg"><XCircle className="w-5 h-5 text-gray-500" /></button>
            </div>
            <form onSubmit={handleAssignAsset} className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Select Available Asset <span className="text-red-500">*</span></label>
                {availableAssets.length === 0 ? (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <p className="text-sm text-yellow-800">No available assets found matching "{request.asset_category}".</p>
                    <p className="text-xs text-yellow-600 mt-1">Try adding assets to inventory first.</p>
                  </div>
                ) : (
                  <select required value={selectedAsset} onChange={(e) => setSelectedAsset(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    <option value="">Select an asset</option>
                    {availableAssets.map((asset: any) => (<option key={asset.id} value={asset.id}>{asset.name} ({asset.asset_id}) - {asset.brand || "No brand"}</option>))}
                  </select>
                )}
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button type="button" onClick={() => setShowAssignModal(false)} className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">Cancel</button>
                <button type="submit" disabled={!selectedAsset || processing} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50">
                  {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <><CheckCircle className="w-4 h-4" /> Assign & Fulfill</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}