import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Tag, Package, Monitor, HardDrive, MapPin, Shield, Clipboard, Activity } from "lucide-react";

export const Route = createFileRoute("/scan/$id")({
  head: () => ({ meta: [{ title: "Asset Details" }] }),
  component: PublicAssetScan,
});

function PublicAssetScan() {
  const { id } = Route.useParams();
  const [asset, setAsset] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (id) fetchAsset();
  }, [id]);

  async function fetchAsset() {
    const { data, error } = await (supabase as any).rpc("get_public_asset", { _id: id });
    if (error || !data || data.length === 0) {
      setNotFound(true);
    } else {
      setAsset(data[0]);
    }
    setLoading(false);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (notFound || !asset) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <p className="text-gray-500">Asset not found.</p>
      </div>
    );
  }

  const fields = [
    { icon: Tag, label: "Asset ID", value: asset.asset_code },
    { icon: Package, label: "Category", value: asset.category_name || "—" },
    { icon: Monitor, label: "Brand", value: asset.brand || "—" },
    { icon: HardDrive, label: "Model", value: asset.model || "—" },
    { icon: HardDrive, label: "Serial Number", value: asset.serial_number || "—" },
    { icon: MapPin, label: "Location", value: asset.location_name || "—" },
    { icon: Activity, label: "Status", value: asset.status || "—" },
    { icon: Clipboard, label: "Condition", value: asset.condition || "—" },
    { icon: Shield, label: "Warranty Expiry", value: asset.warranty_expiry || "—" },
  ];

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 max-w-md w-full">
        <h2 className="text-lg font-semibold text-gray-900 mb-1">{asset.asset_name}</h2>
        <p className="text-sm text-gray-500 mb-6">Asset Details</p>
        <div className="space-y-4">
          {fields.map((f, i) => (
            <div key={i} className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
                <f.icon className="w-4 h-4 text-gray-500" />
              </div>
              <div>
                <p className="text-xs text-gray-500">{f.label}</p>
                <p className="text-sm font-medium text-gray-900">{f.value}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}