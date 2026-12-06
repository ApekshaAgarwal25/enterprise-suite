import { useState, useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, Search, Edit2, Trash2, X, Filter, Download, Eye } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/it-assets/register")({
  head: () => ({ meta: [{ title: "Asset Register · HR Suite" }] }),
  component: AssetRegister,
});

type AssetStatus = "Available" | "Assigned" | "Under Repair" | "In Transit" | "Retired" | "Lost" | "Disposed";

const statusOptions: AssetStatus[] = ["Available", "Assigned", "Under Repair", "In Transit", "Retired", "Lost", "Disposed"];
const conditionOptions = ["Good", "Fair", "Poor"];

const statusColors: Record<string, string> = {
  Available: "bg-green-100 text-green-800",
  Assigned: "bg-blue-100 text-blue-800",
  "Under Repair": "bg-yellow-100 text-yellow-800",
  "In Transit": "bg-purple-100 text-purple-800",
  Retired: "bg-gray-100 text-gray-800",
  Lost: "bg-red-100 text-red-800",
  Disposed: "bg-gray-100 text-gray-600",
};

const conditionColors: Record<string, string> = {
  Good: "bg-green-50 text-green-700",
  Fair: "bg-yellow-50 text-yellow-700",
  Poor: "bg-red-50 text-red-700",
};

function AssetRegister() {
  const { roles } = useAuth();
  const canEditAssets = roles.includes("it_head") || roles.includes("it_manager");
  const isITEmployee = roles.includes("it_employee") && !canEditAssets;

  const [assets, setAssets] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingAsset, setEditingAsset] = useState<any>(null);
  const [formData, setFormData] = useState({
    asset_id: "",
    name: "",
    category_id: "",
    brand: "",
    model: "",
    serial_number: "",
    purchase_date: "",
    purchase_price: "",
    vendor_name: "",
    warranty_expiry: "",
    status: "Available" as AssetStatus,
    condition: "Good" as "Good" | "Fair" | "Poor",
    location_id: "",
    assigned_to: "",
    notes: "",
  });

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    try {
      const [assetsRes, categoriesRes, locationsRes] = await Promise.all([
        (supabase as any).from("assets").select("*, category:asset_categories(*), location:locations(*)"),
        (supabase as any).from("asset_categories").select("*").order("name"),
        (supabase as any).from("locations").select("*").order("name"),
      ]);
      setAssets(assetsRes.data || []);
      setCategories(categoriesRes.data || []);
      setLocations(locationsRes.data || []);
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  }

  function generateAssetId() {
    const maxId = assets.reduce((max: number, asset: any) => {
      const match = asset.asset_id.match(/AST(\d+)/);
      if (match) {
        const num = parseInt(match[1], 10);
        return num > max ? num : max;
      }
      return max;
    }, 0);
    return `AST${String(maxId + 1).padStart(3, "0")}`;
  }

  function openAddModal() {
    setEditingAsset(null);
    setFormData({
      asset_id: generateAssetId(),
      name: "",
      category_id: "",
      brand: "",
      model: "",
      serial_number: "",
      purchase_date: "",
      purchase_price: "",
      vendor_name: "",
      warranty_expiry: "",
      status: "Available",
      condition: "Good",
      location_id: "",
      assigned_to: "",
      notes: "",
    });
    setShowModal(true);
  }

  function openEditModal(asset: any) {
    setEditingAsset(asset);
    setFormData({
      asset_id: asset.asset_id,
      name: asset.name,
      category_id: asset.category_id || "",
      brand: asset.brand || "",
      model: asset.model || "",
      serial_number: asset.serial_number || "",
      purchase_date: asset.purchase_date || "",
      purchase_price: asset.purchase_price?.toString() || "",
      vendor_name: asset.vendor_name || "",
      warranty_expiry: asset.warranty_expiry || "",
      status: asset.status,
      condition: asset.condition,
      location_id: asset.location_id || "",
      assigned_to: asset.assigned_to || "",
      notes: asset.notes || "",
    });
    setShowModal(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const assetData = {
        asset_id: formData.asset_id,
        name: formData.name,
        category_id: formData.category_id || null,
        brand: formData.brand || null,
        model: formData.model || null,
        serial_number: formData.serial_number || null,
        purchase_date: formData.purchase_date || null,
        purchase_price: formData.purchase_price ? parseFloat(formData.purchase_price) : null,
        vendor_name: formData.vendor_name || null,
        warranty_expiry: formData.warranty_expiry || null,
        status: formData.status,
        condition: formData.condition,
        location_id: formData.location_id || null,
        assigned_to: formData.assigned_to || null,
        notes: formData.notes || null,
        updated_at: new Date().toISOString(),
      };

      if (editingAsset) {
        await (supabase as any).from("assets").update(assetData).eq("id", editingAsset.id);
      } else {
        await (supabase as any).from("assets").insert([{ ...assetData, created_at: new Date().toISOString() }]);
      }

      setShowModal(false);
      fetchData();
    } catch (error) {
      console.error("Error saving asset:", error);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this asset?")) return;
    try {
      await (supabase as any).from("assets").delete().eq("id", id);
      fetchData();
    } catch (error) {
      console.error("Error deleting asset:", error);
    }
  }

  function exportToCSV() {
    if (filteredAssets.length === 0) return;
    const headers = ["Asset ID", "Name", "Category", "Brand", "Model", "Serial Number", "Status", "Condition", "Assigned To", "Location", "Purchase Date", "Purchase Price", "Vendor Name", "Warranty Expiry", "Notes"];
    const rows = filteredAssets.map((asset: any) => [
      asset.asset_id, asset.name, asset.category?.name || "", asset.brand || "", asset.model || "",
      asset.serial_number || "", asset.status, asset.condition, asset.assigned_to || "", asset.location?.name || "",
      asset.purchase_date || "", asset.purchase_price?.toString() || "", asset.vendor_name || "",
      asset.warranty_expiry || "", asset.notes?.replace(/"/g, '""') || "",
    ]);
    const csvContent = [headers.join(","), ...rows.map((row: any[]) => row.map((cell) => (cell?.includes(",") || cell?.includes('"') ? `"${cell}"` : cell)).join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `assets_${new Date().toISOString().split("T")[0]}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  const filteredAssets = assets.filter((asset: any) => {
    const matchesSearch =
      asset.name.toLowerCase().includes(search.toLowerCase()) ||
      asset.asset_id.toLowerCase().includes(search.toLowerCase()) ||
      asset.brand?.toLowerCase().includes(search.toLowerCase()) ||
      asset.serial_number?.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = !statusFilter || asset.status === statusFilter;
    const matchesCategory = !categoryFilter || asset.category_id === categoryFilter;
    const matchesLocation = !locationFilter || asset.location_id === locationFilter;
    return matchesSearch && matchesStatus && matchesCategory && matchesLocation;
  });

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Asset Register</h1>
          <p className="text-gray-500 mt-1">{filteredAssets.length} of {assets.length} assets</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={exportToCSV} disabled={filteredAssets.length === 0} className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          {canEditAssets && (
            <button onClick={openAddModal} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
              <Plus className="w-4 h-4" />
              Add New Asset
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-64">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input type="text" placeholder="Search by name, asset ID, brand, or serial number..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Filter className="w-4 h-4 text-gray-500" />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm">
              <option value="">All Status</option>
              {statusOptions.map((status) => (<option key={status} value={status}>{status}</option>))}
            </select>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm">
              <option value="">All Categories</option>
              {categories.map((cat: any) => (<option key={cat.id} value={cat.id}>{cat.name}</option>))}
            </select>
            <select value={locationFilter} onChange={(e) => setLocationFilter(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm">
              <option value="">All Locations</option>
              {locations.map((loc: any) => (<option key={loc.id} value={loc.id}>{loc.name}</option>))}
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto" /></div>
        ) : filteredAssets.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            {assets.length === 0 ? "No assets found. Add your first asset to get started." : "No assets match your search criteria."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  {["Asset ID", "Name", "Category", "Brand", "Model", "Serial Number", "Status", "Assigned To", "Location", "Condition"].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider whitespace-nowrap">{h}</th>
                  ))}
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredAssets.map((asset: any) => (
                  <tr key={asset.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm font-medium text-blue-600 whitespace-nowrap">
                      <Link to="/it-assets/assets/$id" params={{ id: asset.id }} className="hover:underline">{asset.asset_id}</Link>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900">
                      <Link to="/it-assets/assets/$id" params={{ id: asset.id }} className="hover:text-blue-600">{asset.name}</Link>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{asset.category?.name || "-"}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{asset.brand || "-"}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{asset.model || "-"}</td>
                    <td className="px-4 py-3 text-sm text-gray-600 font-mono">{asset.serial_number || "-"}</td>
                    <td className="px-4 py-3"><span className={`px-2 py-1 text-xs font-medium rounded-full ${statusColors[asset.status]}`}>{asset.status}</span></td>
                    <td className="px-4 py-3 text-sm text-gray-600">{asset.assigned_to || "-"}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{asset.location?.name || "-"}</td>
                    <td className="px-4 py-3"><span className={`px-2 py-1 text-xs font-medium rounded-full ${conditionColors[asset.condition]}`}>{asset.condition}</span></td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link to="/it-assets/assets/$id" params={{ id: asset.id }} className="p-1.5 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="View Details">
                          <Eye className="w-4 h-4" />
                        </Link>
                        {canEditAssets && (
                          <>
                            <button onClick={() => openEditModal(asset)} className="p-1.5 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="Edit"><Edit2 className="w-4 h-4" /></button>
                            <button onClick={() => handleDelete(asset.id)} className="p-1.5 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="Delete"><Trash2 className="w-4 h-4" /></button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b border-gray-200 sticky top-0 bg-white">
              <h2 className="text-lg font-semibold text-gray-900">{editingAsset ? "Edit Asset" : "Add New Asset"}</h2>
              <button onClick={() => setShowModal(false)} className="p-1 hover:bg-gray-100 rounded-lg transition-colors"><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Asset ID <span className="text-red-500">*</span></label>
                  <input type="text" required value={formData.asset_id} onChange={(e) => setFormData({ ...formData, asset_id: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Name <span className="text-red-500">*</span></label>
                  <input type="text" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                  <select value={formData.category_id} onChange={(e) => setFormData({ ...formData, category_id: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    <option value="">Select Category</option>
                    {categories.map((cat: any) => (<option key={cat.id} value={cat.id}>{cat.name}</option>))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                  <select value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value as AssetStatus })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {statusOptions.map((status) => (<option key={status} value={status}>{status}</option>))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Brand</label>
                  <input type="text" value={formData.brand} onChange={(e) => setFormData({ ...formData, brand: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Model</label>
                  <input type="text" value={formData.model} onChange={(e) => setFormData({ ...formData, model: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Serial Number</label>
                  <input type="text" value={formData.serial_number} onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Condition</label>
                  <select value={formData.condition} onChange={(e) => setFormData({ ...formData, condition: e.target.value as "Good" | "Fair" | "Poor" })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {conditionOptions.map((cond) => (<option key={cond} value={cond}>{cond}</option>))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Purchase Date</label>
                  <input type="date" value={formData.purchase_date} onChange={(e) => setFormData({ ...formData, purchase_date: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                {!isITEmployee && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Purchase Price</label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">₹</span>
                      <input type="number" step="0.01" value={formData.purchase_price} onChange={(e) => setFormData({ ...formData, purchase_price: e.target.value })} className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Vendor Name</label>
                  <input type="text" value={formData.vendor_name} onChange={(e) => setFormData({ ...formData, vendor_name: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Warranty Expiry</label>
                  <input type="date" value={formData.warranty_expiry} onChange={(e) => setFormData({ ...formData, warranty_expiry: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                  <select value={formData.location_id} onChange={(e) => setFormData({ ...formData, location_id: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    <option value="">Select Location</option>
                    {locations.map((loc: any) => (<option key={loc.id} value={loc.id}>{loc.name}</option>))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Assigned To</label>
                  <input type="text" value={formData.assigned_to} onChange={(e) => setFormData({ ...formData, assigned_to: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <textarea value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} rows={3} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" placeholder="Additional notes about this asset..." />
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">{editingAsset ? "Update Asset" : "Add Asset"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}