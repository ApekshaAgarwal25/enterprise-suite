import { useState, useEffect, useRef } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { QRCodeSVG } from "qrcode.react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import {
  ArrowLeft, Edit2, Package, Tag, User, Calendar, DollarSign, Shield, Clipboard,
  Wrench, FileText, History, QrCode, MapPin, Monitor, HardDrive, Truck, XCircle,
  Plus, Download, Upload, Trash2,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/it-assets/assets/$id")({
  head: () => ({ meta: [{ title: "Asset Details · HR Suite" }] }),
  component: AssetProfile,
});

type AssetStatus = "Available" | "Assigned" | "Under Repair" | "In Transit" | "Retired" | "Lost" | "Disposed";
const statusOptions: AssetStatus[] = ["Available", "Assigned", "Under Repair", "In Transit", "Retired", "Lost", "Disposed"];
const maintenanceStatuses = ["Under Repair", "Repaired", "Unrepairable"];

const statusColors: Record<string, string> = {
  Available: "bg-green-100 text-green-800", Assigned: "bg-blue-100 text-blue-800",
  "Under Repair": "bg-yellow-100 text-yellow-800", "In Transit": "bg-purple-100 text-purple-800",
  Retired: "bg-gray-100 text-gray-800", Lost: "bg-red-100 text-red-800", Disposed: "bg-gray-100 text-gray-600",
};
const conditionColors: Record<string, string> = { Good: "bg-green-100 text-green-800", Fair: "bg-yellow-100 text-yellow-800", Poor: "bg-red-100 text-red-800" };
const maintenanceColors: Record<string, string> = { "Under Repair": "bg-yellow-100 text-yellow-800", Repaired: "bg-green-100 text-green-800", Unrepairable: "bg-red-100 text-red-800" };

function isWarrantyExpiringSoon(warrantyExpiry?: string | null): boolean {
  if (!warrantyExpiry) return false;
  const expiry = new Date(warrantyExpiry);
  const now = new Date();
  const thirtyDaysFromNow = new Date();
  thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
  return expiry >= now && expiry <= thirtyDaysFromNow;
}

function DetailItem({ icon: Icon, label, value, mono, highlight }: { icon: any; label: string; value?: string | null; mono?: boolean; highlight?: boolean }) {
  return (
    <div className="flex items-start gap-3">
      <div className={`p-2 rounded-lg ${highlight ? "bg-yellow-50" : "bg-gray-50"}`}>
        <Icon className={`w-4 h-4 ${highlight ? "text-yellow-600" : "text-gray-500"}`} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-gray-500">{label}</p>
        <p className={`text-sm text-gray-900 ${mono ? "font-mono" : ""}`}>{value || <span className="text-gray-400">—</span>}</p>
      </div>
    </div>
  );
}

function AssetProfile() {
  const { id } = Route.useParams();
  const qrRef = useRef<HTMLDivElement>(null);
  const { roles } = useAuth();
  const canEdit = roles.includes("admin") || roles.includes("it_head") || roles.includes("it_manager");
  const [deletingInvoice, setDeletingInvoice] = useState(false);
  const [asset, setAsset] = useState<any>(null);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [maintenanceLogs, setMaintenanceLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"details" | "assignments" | "maintenance" | "documents">("details");
  const [showMaintenanceModal, setShowMaintenanceModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [categories, setCategories] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);

  const [maintenanceForm, setMaintenanceForm] = useState({
    issue_description: "", vendor_name: "", expected_return: "", repair_cost: "", status: "Under Repair", notes: "",
  });

  const [editForm, setEditForm] = useState({
    name: "", category_id: "", brand: "", model: "", serial_number: "", purchase_date: "",
    purchase_price: "", vendor_name: "", warranty_expiry: "", status: "Available" as AssetStatus,
    condition: "Good" as "Good" | "Fair" | "Poor", location_id: "", assigned_to: "", notes: "",
  });

  useEffect(() => {
    if (id) fetchData();
  }, [id]);

  async function fetchData() {
    try {
      const [assetRes, assignmentsRes, maintenanceRes, categoriesRes, locationsRes] = await Promise.all([
        (supabase as any).from("assets").select("*, category:asset_categories(*), location:locations(*)").eq("id", id).single(),
        (supabase as any).from("asset_assignments").select("*").eq("asset_id", id).order("assigned_date", { ascending: false }),
        (supabase as any).from("maintenance_logs").select("*").eq("asset_id", id).order("reported_date", { ascending: false }),
        (supabase as any).from("asset_categories").select("*").order("name"),
        (supabase as any).from("locations").select("*").order("name"),
      ]);

      setAsset(assetRes.data);
      setAssignments(assignmentsRes.data || []);
      setMaintenanceLogs(maintenanceRes.data || []);
      setCategories(categoriesRes.data || []);
      setLocations(locationsRes.data || []);

      if (assetRes.data) {
        setEditForm({
          name: assetRes.data.name, category_id: assetRes.data.category_id || "", brand: assetRes.data.brand || "",
          model: assetRes.data.model || "", serial_number: assetRes.data.serial_number || "",
          purchase_date: assetRes.data.purchase_date || "", purchase_price: assetRes.data.purchase_price?.toString() || "",
          vendor_name: assetRes.data.vendor_name || "", warranty_expiry: assetRes.data.warranty_expiry || "",
          status: assetRes.data.status, condition: assetRes.data.condition, location_id: assetRes.data.location_id || "",
          assigned_to: assetRes.data.assigned_to || "", notes: assetRes.data.notes || "",
        });
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  }

  function downloadQR() {
    const svg = qrRef.current?.querySelector("svg");
    if (!svg || !asset) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    img.onload = () => {
      const size = 512;
      const pad = 32;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, pad, pad, size - pad * 2, size - pad * 2);
      const link = document.createElement("a");
      link.download = `${asset.asset_id}_qrcode.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    };
    img.src = "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svgData)));
  }

  async function handleDeleteInvoice() {
    if (!asset?.invoice_url) return;
    if (!confirm("Delete this invoice? This cannot be undone.")) return;
    setDeletingInvoice(true);
    try {
      const marker = "/asset-documents/";
      const idx = asset.invoice_url.indexOf(marker);
      const filePath = idx >= 0 ? decodeURIComponent(asset.invoice_url.slice(idx + marker.length)) : null;

      const { data, error } = await (supabase as any)
        .from("assets")
        .update({ invoice_url: null, updated_at: new Date().toISOString() })
        .eq("id", asset.id)
        .select("id");
      if (error) throw error;
      if (!data || data.length === 0) {
        alert("You don't have permission to delete this invoice.");
        return;
      }
      setAsset({ ...asset, invoice_url: null });

      if (filePath) {
        const { error: removeError } = await supabase.storage.from("asset-documents").remove([filePath]);
        if (removeError) console.error("Invoice cleared, but the file could not be removed:", removeError);
      }
    } catch (err: any) {
      alert("Could not delete invoice: " + (err?.message || "Unknown error"));
    } finally {
      setDeletingInvoice(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !asset) return;
    if (file.size > 10 * 1024 * 1024) {
      alert("File must be under 10MB");
      return;
    }
    const filePath = `${asset.id}/${Date.now()}-${file.name}`;
    const { error: uploadError } = await supabase.storage.from("asset-documents").upload(filePath, file);
    if (uploadError) {
      alert("Upload failed: " + uploadError.message);
      return;
    }
    const { data: urlData } = supabase.storage.from("asset-documents").getPublicUrl(filePath);
    const { error: updateError } = await (supabase as any).from("assets").update({ invoice_url: urlData.publicUrl }).eq("id", asset.id);
    if (updateError) {
      alert("Saved file but failed to update asset record: " + updateError.message);
      return;
    }
    setAsset({ ...asset, invoice_url: urlData.publicUrl });
  }

  async function handleAddMaintenance(e: React.FormEvent) {
    e.preventDefault();
    try {
      await (supabase as any).from("maintenance_logs").insert([{
        asset_id: id, issue_description: maintenanceForm.issue_description, vendor_name: maintenanceForm.vendor_name || null,
        expected_return: maintenanceForm.expected_return || null,
        repair_cost: maintenanceForm.repair_cost ? parseFloat(maintenanceForm.repair_cost) : null,
        status: maintenanceForm.status, notes: maintenanceForm.notes || null, reported_date: new Date().toISOString(),
      }]);
      setShowMaintenanceModal(false);
      setMaintenanceForm({ issue_description: "", vendor_name: "", expected_return: "", repair_cost: "", status: "Under Repair", notes: "" });
      fetchData();
    } catch (error) {
      console.error("Error adding maintenance log:", error);
    }
  }

  async function handleEditAsset(e: React.FormEvent) {
    e.preventDefault();
    try {
      await (supabase as any).from("assets").update({
        name: editForm.name, category_id: editForm.category_id || null, brand: editForm.brand || null,
        model: editForm.model || null, serial_number: editForm.serial_number || null,
        purchase_date: editForm.purchase_date || null, purchase_price: editForm.purchase_price ? parseFloat(editForm.purchase_price) : null,
        vendor_name: editForm.vendor_name || null, warranty_expiry: editForm.warranty_expiry || null,
        status: editForm.status, condition: editForm.condition, location_id: editForm.location_id || null,
        assigned_to: editForm.assigned_to || null, notes: editForm.notes || null, updated_at: new Date().toISOString(),
      }).eq("id", id);
      setShowEditModal(false);
      fetchData();
    } catch (error) {
      console.error("Error updating asset:", error);
    }
  }

  if (loading) {
    return <div className="p-6 flex items-center justify-center min-h-[400px]"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>;
  }

  if (!asset) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <Package className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h2 className="text-lg font-medium text-gray-900 mb-2">Asset Not Found</h2>
          <p className="text-gray-500 mb-4">The asset you're looking for doesn't exist.</p>
          <Link to="/it-assets/register" className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700">
            <ArrowLeft className="w-4 h-4" /> Back to Asset List
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-2 text-sm text-gray-500">
        <Link to="/it-assets/register" className="flex items-center gap-1 hover:text-blue-600 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Asset Register
        </Link>
        <span>/</span>
        <span className="text-gray-900">{asset.asset_id}</span>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-blue-50 rounded-xl"><Package className="w-8 h-8 text-blue-600" /></div>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold text-gray-900">{asset.name}</h1>
              <span className={`px-3 py-1 text-sm font-medium rounded-full ${statusColors[asset.status]}`}>{asset.status}</span>
              <span className={`px-3 py-1 text-sm font-medium rounded-full ${conditionColors[asset.condition]}`}>{asset.condition}</span>
            </div>
            <p className="text-gray-500 mt-1">{asset.asset_id} | {asset.category?.name || "Uncategorized"}</p>
            {asset.brand && asset.model && <p className="text-sm text-gray-600 mt-1">{asset.brand} {asset.model}</p>}
          </div>
        </div>
        <button onClick={() => setShowEditModal(true)} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
          <Edit2 className="w-4 h-4" /> Edit Asset
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200">
            <div className="flex border-b border-gray-200 overflow-x-auto">
              {[
                { id: "details", label: "Details", icon: Clipboard },
                { id: "assignments", label: "Assignment History", icon: History },
                { id: "maintenance", label: "Maintenance", icon: Wrench },
                { id: "documents", label: "Documents", icon: FileText },
              ].map((tab) => (
                <button key={tab.id} onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors ${activeTab === tab.id ? "text-blue-600 border-b-2 border-blue-600 bg-blue-50/50" : "text-gray-600 hover:text-gray-900"}`}>
                  <tab.icon className="w-4 h-4" /> {tab.label}
                </button>
              ))}
            </div>

            <div className="p-6">
              {activeTab === "details" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <DetailItem icon={Tag} label="Asset ID" value={asset.asset_id} />
                  <DetailItem icon={Package} label="Category" value={asset.category?.name} />
                  <DetailItem icon={Monitor} label="Brand" value={asset.brand} />
                  <DetailItem icon={HardDrive} label="Model" value={asset.model} />
                  <DetailItem icon={HardDrive} label="Serial Number" value={asset.serial_number} mono />
                  <DetailItem icon={MapPin} label="Location" value={asset.location?.name} />
                  <DetailItem icon={User} label="Assigned To" value={asset.assigned_to} />
                  <DetailItem icon={DollarSign} label="Purchase Price" value={asset.purchase_price ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(asset.purchase_price) : undefined} />
                  <DetailItem icon={Calendar} label="Purchase Date" value={asset.purchase_date ? new Date(asset.purchase_date).toLocaleDateString("en-IN") : undefined} />
                  <DetailItem icon={Truck} label="Vendor" value={asset.vendor_name} />
                  <DetailItem icon={Shield} label="Warranty Expiry" value={asset.warranty_expiry ? new Date(asset.warranty_expiry).toLocaleDateString("en-IN") : undefined} highlight={isWarrantyExpiringSoon(asset.warranty_expiry)} />
                  <DetailItem icon={Clipboard} label="Condition" value={asset.condition} />
                  <div className="md:col-span-2"><DetailItem icon={FileText} label="Notes" value={asset.notes} /></div>
                </div>
              )}

              {activeTab === "assignments" && (
                <div className="space-y-4">
                  {assignments.length === 0 ? (
                    <div className="text-center py-8 text-gray-500"><History className="w-10 h-10 mx-auto mb-2 text-gray-300" /><p>No assignment history found</p></div>
                  ) : (
                    <div className="relative">
                      <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-200" />
                      <div className="space-y-4">
                        {assignments.map((assignment: any) => (
                          <div key={assignment.id} className="relative pl-10">
                            <div className={`absolute left-2.5 w-3 h-3 rounded-full ${assignment.returned_date ? "bg-gray-400" : "bg-blue-600"}`} />
                            <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                              <div className="flex items-start justify-between">
                                <div>
                                  <p className="font-medium text-gray-900">{assignment.assigned_to}</p>
                                  <p className="text-sm text-gray-500 mt-1">Assigned: {new Date(assignment.assigned_date).toLocaleDateString("en-IN")}</p>
                                  {assignment.returned_date && <p className="text-sm text-gray-500">Returned: {new Date(assignment.returned_date).toLocaleDateString("en-IN")}</p>}
                                </div>
                                <span className={`px-2 py-1 text-xs font-medium rounded-full ${assignment.returned_date ? "bg-gray-100 text-gray-600" : "bg-blue-100 text-blue-800"}`}>{assignment.returned_date ? "Returned" : "Active"}</span>
                              </div>
                              {assignment.notes && <p className="text-sm text-gray-600 mt-2 bg-white p-2 rounded">{assignment.notes}</p>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === "maintenance" && (
                <div className="space-y-4">
                  <div className="flex justify-end">
                    <button onClick={() => setShowMaintenanceModal(true)} className="flex items-center gap-2 px-4 py-2 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 transition-colors">
                      <Plus className="w-4 h-4" /> Log Maintenance
                    </button>
                  </div>
                  {maintenanceLogs.length === 0 ? (
                    <div className="text-center py-8 text-gray-500"><Wrench className="w-10 h-10 mx-auto mb-2 text-gray-300" /><p>No maintenance history found</p></div>
                  ) : (
                    <div className="space-y-3">
                      {maintenanceLogs.map((log: any) => (
                        <div key={log.id} className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                          <div className="flex items-start justify-between flex-wrap gap-4">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${maintenanceColors[log.status]}`}>{log.status}</span>
                                {log.repair_cost && <span className="text-sm text-gray-600">Cost: ₹{log.repair_cost.toLocaleString("en-IN")}</span>}
                              </div>
                              <p className="font-medium text-gray-900 mt-2">{log.issue_description}</p>
                              <div className="flex items-center gap-4 mt-2 text-sm text-gray-500 flex-wrap">
                                <span>Vendor: {log.vendor_name || "N/A"}</span>
                                <span>Reported: {new Date(log.reported_date).toLocaleDateString("en-IN")}</span>
                                {log.actual_return && <span>Returned: {new Date(log.actual_return).toLocaleDateString("en-IN")}</span>}
                              </div>
                              {log.notes && <p className="text-sm text-gray-600 mt-2">{log.notes}</p>}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === "documents" && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-sm font-medium text-gray-900 mb-3">Invoice</h3>
                    {asset.invoice_url ? (
                      <div className="flex items-center gap-2">
                        <a href={asset.invoice_url} target="_blank" rel="noopener noreferrer" className="flex-1 flex items-center gap-3 p-4 bg-blue-50 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors">
                          <FileText className="w-5 h-5 text-blue-600" /><span className="text-blue-700 font-medium">View Invoice</span><Download className="w-4 h-4 text-blue-600 ml-auto" />
                        </a>
                        {canEdit && (
                          <button
                            onClick={handleDeleteInvoice}
                            disabled={deletingInvoice}
                            title="Delete invoice"
                            className="p-4 text-red-600 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="text-sm text-gray-500 p-4 bg-gray-50 rounded-lg border border-gray-200">No invoice uploaded</div>
                    )}
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-gray-900 mb-3">Upload Document</h3>
                    <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
                      <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                      <p className="text-sm text-gray-600">Drag and drop files here, or click to browse</p>
                      <p className="text-xs text-gray-400 mt-1">PDF, JPG, PNG up to 10MB</p>
                      <input type="file" id="document-upload" accept=".pdf,.jpg,.jpeg,.png" onChange={handleFileUpload} className="hidden" />
                      <label htmlFor="document-upload" className="mt-4 inline-block px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm cursor-pointer">Choose File</label>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-1">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 sticky top-6">
            <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2"><QrCode className="w-5 h-5" /> QR Code</h3>
            <div className="flex flex-col items-center">
              <div ref={qrRef} className="p-4 bg-white border border-gray-200 rounded-lg shadow-inner">
                <QRCodeSVG value={`${window.location.origin}/scan/${asset.id}`} size={180} level="H" includeMargin={false} />
              </div>
              <p className="text-sm text-gray-500 mt-3">Scan for asset ID: {asset.asset_id}</p>
              <button
                onClick={downloadQR}
                className="mt-4 flex items-center gap-2 px-4 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <Download className="w-4 h-4" /> Download QR Code
              </button>
            </div>
            <div className="mt-6 pt-6 border-t border-gray-200 space-y-3">
              <div className="flex justify-between text-sm"><span className="text-gray-500">Assignments</span><span className="font-medium text-gray-900">{assignments.length}</span></div>
              <div className="flex justify-between text-sm"><span className="text-gray-500">Repairs</span><span className="font-medium text-gray-900">{maintenanceLogs.length}</span></div>
              <div className="flex justify-between text-sm"><span className="text-gray-500">Created</span><span className="font-medium text-gray-900">{new Date(asset.created_at).toLocaleDateString("en-IN")}</span></div>
            </div>
          </div>
        </div>
      </div>

      {showMaintenanceModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Log Maintenance</h2>
              <button onClick={() => setShowMaintenanceModal(false)} className="p-1 hover:bg-gray-100 rounded-lg transition-colors"><XCircle className="w-5 h-5 text-gray-500" /></button>
            </div>
            <form onSubmit={handleAddMaintenance} className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Issue Description <span className="text-red-500">*</span></label>
                <textarea required value={maintenanceForm.issue_description} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, issue_description: e.target.value })} rows={3} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Vendor Name</label>
                  <input type="text" value={maintenanceForm.vendor_name} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, vendor_name: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                  <select value={maintenanceForm.status} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, status: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {maintenanceStatuses.map((status) => (<option key={status} value={status}>{status}</option>))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Expected Return</label>
                  <input type="date" value={maintenanceForm.expected_return} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, expected_return: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Repair Cost</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">₹</span>
                    <input type="number" step="0.01" value={maintenanceForm.repair_cost} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, repair_cost: e.target.value })} className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <textarea value={maintenanceForm.notes} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, notes: e.target.value })} rows={2} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <button type="button" onClick={() => setShowMaintenanceModal(false)} className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">Cancel</button>
                <button type="submit" className="flex items-center gap-2 px-4 py-2 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 transition-colors"><Wrench className="w-4 h-4" /> Log Maintenance</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEditModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b border-gray-200 sticky top-0 bg-white">
              <h2 className="text-lg font-semibold text-gray-900">Edit Asset</h2>
              <button onClick={() => setShowEditModal(false)} className="p-1 hover:bg-gray-100 rounded-lg transition-colors"><XCircle className="w-5 h-5 text-gray-500" /></button>
            </div>
            <form onSubmit={handleEditAsset} className="p-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Name <span className="text-red-500">*</span></label>
                  <input type="text" required value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                  <select value={editForm.category_id} onChange={(e) => setEditForm({ ...editForm, category_id: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    <option value="">Select Category</option>
                    {categories.map((cat: any) => (<option key={cat.id} value={cat.id}>{cat.name}</option>))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                  <select value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value as AssetStatus })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {statusOptions.map((status) => (<option key={status} value={status}>{status}</option>))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Brand</label>
                  <input type="text" value={editForm.brand} onChange={(e) => setEditForm({ ...editForm, brand: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Model</label>
                  <input type="text" value={editForm.model} onChange={(e) => setEditForm({ ...editForm, model: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Serial Number</label>
                  <input type="text" value={editForm.serial_number} onChange={(e) => setEditForm({ ...editForm, serial_number: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Condition</label>
                  <select value={editForm.condition} onChange={(e) => setEditForm({ ...editForm, condition: e.target.value as "Good" | "Fair" | "Poor" })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    <option value="Good">Good</option><option value="Fair">Fair</option><option value="Poor">Poor</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Purchase Date</label>
                  <input type="date" value={editForm.purchase_date} onChange={(e) => setEditForm({ ...editForm, purchase_date: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Purchase Price</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">₹</span>
                    <input type="number" step="0.01" value={editForm.purchase_price} onChange={(e) => setEditForm({ ...editForm, purchase_price: e.target.value })} className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Vendor Name</label>
                  <input type="text" value={editForm.vendor_name} onChange={(e) => setEditForm({ ...editForm, vendor_name: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Warranty Expiry</label>
                  <input type="date" value={editForm.warranty_expiry} onChange={(e) => setEditForm({ ...editForm, warranty_expiry: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                  <select value={editForm.location_id} onChange={(e) => setEditForm({ ...editForm, location_id: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    <option value="">Select Location</option>
                    {locations.map((loc: any) => (<option key={loc.id} value={loc.id}>{loc.name}</option>))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Assigned To</label>
                  <input type="text" value={editForm.assigned_to} onChange={(e) => setEditForm({ ...editForm, assigned_to: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <textarea value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} rows={3} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">Update Asset</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}