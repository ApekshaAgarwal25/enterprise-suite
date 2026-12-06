import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import {
  MapPin, Package, ChevronRight, Building, Layers, Plus, X, ArrowRight,
  History, ClipboardCheck, Download, CheckCircle, XCircle, Filter, Search,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/it-assets/locations")({
  head: () => ({ meta: [{ title: "Asset Locations · HR Suite" }] }),
  component: AssetLocations,
});

const locationTypes = ["Building", "Floor", "Department", "Room", "Desk"];

function AssetLocations() {
  const { roles } = useAuth();
  const canEditAssets = roles.includes("it_head") || roles.includes("it_manager");
  const isITEmployee = roles.includes("it_employee") && !canEditAssets;

  const [locations, setLocations] = useState<any[]>([]);
  const [allLocations, setAllLocations] = useState<any[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"tree" | "grid">("grid");
  const [activeTab, setActiveTab] = useState<"assets" | "movements">("assets");

  const [showAddLocationModal, setShowAddLocationModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showAuditModal, setShowAuditModal] = useState(false);

  const [locationForm, setLocationForm] = useState({ name: "", type: "Department", parent_id: "" });
  const [transferForm, setTransferForm] = useState({
    asset_id: "", to_location_id: "", moved_by: "", movement_date: new Date().toISOString().split("T")[0], reason: "",
  });

  const [movementHistory, setMovementHistory] = useState<any[]>([]);
  const [movementDateFrom, setMovementDateFrom] = useState("");
  const [movementDateTo, setMovementDateTo] = useState("");
  const [movementLocationFilter, setMovementLocationFilter] = useState("");
  const [movementSearch, setMovementSearch] = useState("");

  const [auditResults, setAuditResults] = useState<Record<string, boolean>>({});

  useEffect(() => {
    fetchData();
    fetchMovementHistory();
  }, []);

  async function fetchData() {
    try {
      const [locationsRes, assetsRes] = await Promise.all([
        (supabase as any).from("locations").select("*"),
        (supabase as any).from("assets").select("*, category:asset_categories(name)"),
      ]);

      setAllLocations(locationsRes.data || []);

      const locationMap = new Map<string, any>();
      const rootLocations: any[] = [];

      locationsRes.data?.forEach((loc: any) => {
        locationMap.set(loc.id, { ...loc, assets: [], asset_count: 0, children: [] });
      });

      assetsRes.data?.forEach((asset: any) => {
        if (asset.location_id && locationMap.has(asset.location_id)) {
          const loc = locationMap.get(asset.location_id)!;
          loc.assets = loc.assets || [];
          loc.assets.push(asset);
          loc.asset_count = (loc.asset_count || 0) + 1;
        }
      });

      locationMap.forEach((loc) => {
        if (loc.parent_id && locationMap.has(loc.parent_id)) {
          const parent = locationMap.get(loc.parent_id)!;
          parent.children = parent.children || [];
          parent.children.push(loc);
        } else {
          rootLocations.push(loc);
        }
      });

      setLocations(rootLocations);

      if (selectedLocation) {
        const updated = locationMap.get(selectedLocation.id);
        if (updated) setSelectedLocation(updated);
      }
    } catch (error) {
      console.error("Error fetching location data:", error);
    } finally {
      setLoading(false);
    }
  }

  async function fetchMovementHistory() {
    try {
      const { data, error } = await (supabase as any)
        .from("asset_movements")
        .select(`*, asset:assets(id, name, asset_id), fromLocation:locations!asset_movements_from_location_id_fkey(id, name), toLocation:locations!asset_movements_to_location_id_fkey(id, name)`)
        .order("movement_date", { ascending: false });
      if (error) throw error;
      setMovementHistory(data || []);
    } catch (error) {
      console.error("Error fetching movement history:", error);
    }
  }

  async function handleAddLocation(e: React.FormEvent) {
    e.preventDefault();
    try {
      await (supabase as any).from("locations").insert([{ name: locationForm.name, type: locationForm.type, parent_id: locationForm.parent_id || null }]);
      setShowAddLocationModal(false);
      setLocationForm({ name: "", type: "Department", parent_id: "" });
      fetchData();
    } catch (error) {
      console.error("Error adding location:", error);
    }
  }

  async function handleTransferAsset(e: React.FormEvent) {
    e.preventDefault();
    try {
      await (supabase as any).from("asset_movements").insert([{
        asset_id: transferForm.asset_id, from_location_id: selectedLocation?.id || null,
        to_location_id: transferForm.to_location_id, moved_by: transferForm.moved_by || null,
        movement_date: transferForm.movement_date, reason: transferForm.reason || null,
      }]);
      await (supabase as any).from("assets").update({ location_id: transferForm.to_location_id, updated_at: new Date().toISOString() }).eq("id", transferForm.asset_id);
      setShowTransferModal(false);
      setTransferForm({ asset_id: "", to_location_id: "", moved_by: "", movement_date: new Date().toISOString().split("T")[0], reason: "" });
      fetchData();
      fetchMovementHistory();
    } catch (error) {
      console.error("Error transferring asset:", error);
    }
  }

  function exportAuditReport() {
    if (!selectedLocation?.assets) return;
    const headers = ["Asset ID", "Asset Name", "Category", "Status", "Found"];
    const rows = selectedLocation.assets.map((asset: any) => [
      asset.asset_id, asset.name, asset.category?.name || "Uncategorized", asset.status,
      auditResults[asset.id] ? "Found" : "Not Found",
    ]);
    const csvContent = [headers.join(","), ...rows.map((row: any[]) => row.map((cell) => (cell?.includes(",") ? `"${cell}"` : cell)).join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `audit_${selectedLocation.name.replace(/\s+/g, "_")}_${new Date().toISOString().split("T")[0]}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function getLocationIcon(type: string) {
    switch (type) {
      case "Building": return <Building className="w-5 h-5" />;
      case "Floor": return <Layers className="w-5 h-5" />;
      default: return <MapPin className="w-5 h-5" />;
    }
  }

  const totalAssets = locations.reduce((sum: number, loc: any) => sum + (loc.asset_count || 0), 0);

  const filteredMovements = movementHistory.filter((m: any) => {
    const matchesSearch =
      !movementSearch ||
      m.asset?.name?.toLowerCase().includes(movementSearch.toLowerCase()) ||
      m.asset?.asset_id?.toLowerCase().includes(movementSearch.toLowerCase()) ||
      m.fromLocation?.name?.toLowerCase().includes(movementSearch.toLowerCase()) ||
      m.toLocation?.name?.toLowerCase().includes(movementSearch.toLowerCase());
    const matchesDateFrom = !movementDateFrom || m.movement_date >= movementDateFrom;
    const matchesDateTo = !movementDateTo || m.movement_date <= movementDateTo;
    const matchesLocation = !movementLocationFilter || m.from_location_id === movementLocationFilter || m.to_location_id === movementLocationFilter;
    return matchesSearch && matchesDateFrom && matchesDateTo && matchesLocation;
  });

  function LocationCard({ location, onClick }: { location: any; onClick: () => void }) {
    return (
      <div onClick={onClick} className={`bg-white rounded-xl shadow-sm border p-4 cursor-pointer hover:shadow-md transition-all ${selectedLocation?.id === location.id ? "border-blue-500 ring-2 ring-blue-100" : "border-gray-200 hover:border-blue-300"}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">{getLocationIcon(location.type)}</div>
            <div>
              <h3 className="font-medium text-gray-900">{location.name}</h3>
              <p className="text-sm text-gray-500">{location.type}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 px-2 py-1 bg-gray-100 rounded-lg">
              <Package className="w-4 h-4 text-gray-500" />
              <span className="text-sm font-medium text-gray-700">{location.asset_count || 0}</span>
            </div>
            <ChevronRight className="w-5 h-5 text-gray-400" />
          </div>
        </div>
        {location.children && location.children.length > 0 && (
          <div className="mt-3 pt-3 border-t border-gray-100">
            <p className="text-xs text-gray-500">Contains: {location.children.map((c: any) => c.name).join(", ")}</p>
          </div>
        )}
      </div>
    );
  }

  function LocationTreeView({ items, level = 0 }: { items: any[]; level?: number }) {
    return (
      <div className="space-y-1">
        {items.map((location) => (
          <div key={location.id}>
            <div onClick={() => setSelectedLocation(location)} className={`flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors ${selectedLocation?.id === location.id ? "bg-blue-100 text-blue-800" : "hover:bg-blue-50"}`} style={{ paddingLeft: `${level * 16 + 12}px` }}>
              {getLocationIcon(location.type)}
              <span className="flex-1 text-gray-700">{location.name}</span>
              <span className="text-sm text-gray-500">{location.asset_count || 0}</span>
            </div>
            {location.children && location.children.length > 0 && <LocationTreeView items={location.children} level={level + 1} />}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Assets by Location</h1>
          <p className="text-gray-500 mt-1">{totalAssets} assets across {allLocations.length} locations</p>
        </div>
        <div className="flex items-center gap-3">
          {!isITEmployee && (
            <div className="flex items-center gap-2 bg-gray-100 rounded-lg p-1">
              <button onClick={() => setActiveTab("assets")} className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${activeTab === "assets" ? "bg-white text-gray-900 shadow-sm" : "text-gray-600"}`}>Locations</button>
              <button onClick={() => setActiveTab("movements")} className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${activeTab === "movements" ? "bg-white text-gray-900 shadow-sm" : "text-gray-600"}`}><History className="w-4 h-4" />Movements</button>
            </div>
          )}
          {canEditAssets && (
            <button onClick={() => setShowAddLocationModal(true)} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
              <Plus className="w-4 h-4" /> Add Location
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>
      ) : activeTab === "movements" ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-4 border-b border-gray-200 space-y-4">
            <div className="flex flex-wrap gap-4">
              <div className="flex-1 min-w-64">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input type="text" placeholder="Search by asset, location..." value={movementSearch} onChange={(e) => setMovementSearch(e.target.value)} className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-gray-500" />
                <input type="date" value={movementDateFrom} onChange={(e) => setMovementDateFrom(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                <span className="text-gray-500">to</span>
                <input type="date" value={movementDateTo} onChange={(e) => setMovementDateTo(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                <select value={movementLocationFilter} onChange={(e) => setMovementLocationFilter(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm">
                  <option value="">All Locations</option>
                  {allLocations.map((loc: any) => (<option key={loc.id} value={loc.id}>{loc.name}</option>))}
                </select>
              </div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  {["Asset", "From", "To", "Moved By", "Date", "Reason"].map((h) => (<th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">{h}</th>))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredMovements.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-500">No movement records found</td></tr>
                ) : (
                  filteredMovements.map((movement: any) => (
                    <tr key={movement.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm font-medium text-gray-900">{movement.asset?.name || "Unknown"}<span className="block text-xs text-gray-500">{movement.asset?.asset_id}</span></td>
                      <td className="px-4 py-3 text-sm text-gray-600">{movement.fromLocation?.name || "-"}</td>
                      <td className="px-4 py-3 text-sm text-gray-600">{movement.toLocation?.name || "-"}</td>
                      <td className="px-4 py-3 text-sm text-gray-600">{movement.moved_by || "-"}</td>
                      <td className="px-4 py-3 text-sm text-gray-600">{new Date(movement.movement_date).toLocaleDateString("en-IN")}</td>
                      <td className="px-4 py-3 text-sm text-gray-600">{movement.reason || "-"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : locations.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
          <MapPin className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No locations found</h3>
          <p className="text-gray-500 mb-4">{canEditAssets ? "Add your first location to organize assets." : "No locations have been configured yet."}</p>
          {canEditAssets && (
            <button onClick={() => setShowAddLocationModal(true)} className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"><Plus className="w-4 h-4" /> Add Location</button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="p-4 border-b border-gray-200 flex items-center justify-between">
                <h3 className="font-semibold text-gray-900">Locations</h3>
                <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-0.5">
                  <button onClick={() => setViewMode("grid")} className={`px-2 py-1 rounded text-xs font-medium transition-colors ${viewMode === "grid" ? "bg-white text-gray-900 shadow-sm" : "text-gray-600"}`}>Grid</button>
                  <button onClick={() => setViewMode("tree")} className={`px-2 py-1 rounded text-xs font-medium transition-colors ${viewMode === "tree" ? "bg-white text-gray-900 shadow-sm" : "text-gray-600"}`}>Tree</button>
                </div>
              </div>
              <div className="p-2 max-h-[500px] overflow-y-auto">
                {viewMode === "tree" ? <LocationTreeView items={locations} /> : (
                  <div className="space-y-2">{locations.map((loc) => (<LocationCard key={loc.id} location={loc} onClick={() => setSelectedLocation(loc)} />))}</div>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-2">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="p-4 border-b border-gray-200 flex items-center justify-between">
                <h3 className="font-semibold text-gray-900">{selectedLocation ? `Assets in ${selectedLocation.name}` : "Select a location"}</h3>
                {selectedLocation && (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-500">{selectedLocation.asset_count || 0} assets</span>
                    {!isITEmployee && (
                      <>
                        <button onClick={() => setShowTransferModal(true)} disabled={!selectedLocation.assets?.length} className="flex items-center gap-1 px-3 py-1.5 text-sm bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"><ArrowRight className="w-4 h-4" />Transfer</button>
                        <button onClick={() => { setAuditResults({}); setShowAuditModal(true); }} disabled={!selectedLocation.assets?.length} className="flex items-center gap-1 px-3 py-1.5 text-sm bg-green-50 text-green-700 rounded-lg hover:bg-green-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"><ClipboardCheck className="w-4 h-4" />Audit</button>
                      </>
                    )}
                  </div>
                )}
              </div>
              <div className="divide-y divide-gray-200 max-h-[500px] overflow-y-auto">
                {!selectedLocation ? (
                  <div className="p-8 text-center text-gray-500">Select a location to view assets</div>
                ) : selectedLocation.assets?.length === 0 ? (
                  <div className="p-8 text-center text-gray-500">No assets in this location</div>
                ) : (
                  selectedLocation.assets?.map((asset: any) => (
                    <div key={asset.id} className="p-4 hover:bg-gray-50">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium text-gray-900">{asset.name}</p>
                          <p className="text-sm text-gray-500">{asset.asset_id} | {asset.category?.name || "Uncategorized"}</p>
                        </div>
                        <div className="text-right">
                          <span className="inline-block px-2 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800">{asset.status}</span>
                          {asset.assigned_to && <p className="text-xs text-gray-500 mt-1">Assigned to: {asset.assigned_to}</p>}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showAddLocationModal && canEditAssets && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Add Location</h2>
              <button onClick={() => setShowAddLocationModal(false)} className="p-1 hover:bg-gray-100 rounded-lg"><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <form onSubmit={handleAddLocation} className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Name <span className="text-red-500">*</span></label>
                <input type="text" required value={locationForm.name} onChange={(e) => setLocationForm({ ...locationForm, name: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="e.g., Building A, Floor 2, Room 101" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                <select value={locationForm.type} onChange={(e) => setLocationForm({ ...locationForm, type: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                  {locationTypes.map((type) => (<option key={type} value={type}>{type}</option>))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Parent Location</label>
                <select value={locationForm.parent_id} onChange={(e) => setLocationForm({ ...locationForm, parent_id: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="">None (Top Level)</option>
                  {allLocations.map((loc: any) => (<option key={loc.id} value={loc.id}>{loc.name}</option>))}
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <button type="button" onClick={() => setShowAddLocationModal(false)} className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">Add Location</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showTransferModal && selectedLocation && !isITEmployee && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Transfer Asset</h2>
              <button onClick={() => setShowTransferModal(false)} className="p-1 hover:bg-gray-100 rounded-lg"><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <form onSubmit={handleTransferAsset} className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Asset <span className="text-red-500">*</span></label>
                <select required value={transferForm.asset_id} onChange={(e) => setTransferForm({ ...transferForm, asset_id: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="">Select Asset</option>
                  {selectedLocation.assets?.map((asset: any) => (<option key={asset.id} value={asset.id}>{asset.name} ({asset.asset_id})</option>))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">To Location <span className="text-red-500">*</span></label>
                <select required value={transferForm.to_location_id} onChange={(e) => setTransferForm({ ...transferForm, to_location_id: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="">Select Destination</option>
                  {allLocations.filter((loc: any) => loc.id !== selectedLocation.id).map((loc: any) => (<option key={loc.id} value={loc.id}>{loc.name}</option>))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Moved By</label>
                <input type="text" value={transferForm.moved_by} onChange={(e) => setTransferForm({ ...transferForm, moved_by: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Person responsible" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Movement Date</label>
                <input type="date" value={transferForm.movement_date} onChange={(e) => setTransferForm({ ...transferForm, movement_date: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
                <textarea value={transferForm.reason} onChange={(e) => setTransferForm({ ...transferForm, reason: e.target.value })} rows={2} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" placeholder="Reason for transfer" />
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <button type="button" onClick={() => setShowTransferModal(false)} className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">Cancel</button>
                <button type="submit" className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"><ArrowRight className="w-4 h-4" /> Transfer Asset</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAuditModal && selectedLocation && selectedLocation.assets && !isITEmployee && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b border-gray-200 sticky top-0 bg-white">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Location Audit</h2>
                <p className="text-sm text-gray-500">{selectedLocation.name}</p>
              </div>
              <button onClick={() => setShowAuditModal(false)} className="p-1 hover:bg-gray-100 rounded-lg"><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <div className="p-4 space-y-4">
              <p className="text-sm text-gray-600">Mark each asset as Found or Not Found to complete the audit.</p>
              <div className="space-y-2">
                {selectedLocation.assets.map((asset: any) => (
                  <div key={asset.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200">
                    <div>
                      <p className="font-medium text-gray-900">{asset.name}</p>
                      <p className="text-sm text-gray-500">{asset.asset_id}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => setAuditResults({ ...auditResults, [asset.id]: true })} className={`flex items-center gap-1 px-3 py-1.5 rounded-lg transition-colors ${auditResults[asset.id] === true ? "bg-green-100 text-green-700 border border-green-300" : "bg-gray-100 text-gray-600 hover:bg-green-50 hover:text-green-600"}`}><CheckCircle className="w-4 h-4" />Found</button>
                      <button onClick={() => setAuditResults({ ...auditResults, [asset.id]: false })} className={`flex items-center gap-1 px-3 py-1.5 rounded-lg transition-colors ${auditResults[asset.id] === false ? "bg-red-100 text-red-700 border border-red-300" : "bg-gray-100 text-gray-600 hover:bg-red-50 hover:text-red-600"}`}><XCircle className="w-4 h-4" />Not Found</button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between p-4 bg-gray-100 rounded-lg">
                <div className="flex items-center gap-6">
                  <div className="flex items-center gap-2"><CheckCircle className="w-5 h-5 text-green-600" /><span className="font-medium text-green-700">{Object.values(auditResults).filter((v) => v).length} Found</span></div>
                  <div className="flex items-center gap-2"><XCircle className="w-5 h-5 text-red-600" /><span className="font-medium text-red-700">{Object.values(auditResults).filter((v) => v === false).length} Not Found</span></div>
                  <div className="text-sm text-gray-500">{selectedLocation.assets.length - Object.keys(auditResults).length} Unchecked</div>
                </div>
                <button onClick={exportAuditReport} disabled={Object.keys(auditResults).length === 0} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"><Download className="w-4 h-4" /> Download Report</button>
              </div>
              <div className="flex justify-end pt-4 border-t border-gray-200">
                <button onClick={() => setShowAuditModal(false)} className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">Close</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}