import { createFileRoute, Link } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";
import {
  LayoutDashboard, Package, MapPin, ClipboardList, FileBarChart,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/it-assets/")({
  head: () => ({ meta: [{ title: "IT Assets · Workspace" }] }),
  component: ITAssetsHub,
});

type ModuleCard = {
  title: string;
  description: string;
  url: string;
  icon: typeof LayoutDashboard;
  itRoles: string[];
};

const modules: ModuleCard[] = [
  { title: "Dashboard", description: "Asset counts, value & warranty alerts", url: "/it-assets/dashboard", icon: LayoutDashboard, itRoles: ["it_head", "it_manager", "it_employee"] },
  { title: "Asset Register", description: "Full inventory — add, edit & track", url: "/it-assets/register", icon: Package, itRoles: ["it_head", "it_manager", "it_employee"] },
  { title: "Asset Locations", description: "Where assets are & transfer history", url: "/it-assets/locations", icon: MapPin, itRoles: ["it_head", "it_manager", "it_employee"] },
  { title: "Asset Requests", description: "Request, approve & fulfill assets", url: "/it-assets/requests", icon: ClipboardList, itRoles: ["it_head", "it_manager", "it_employee"] },
  { title: "IT Reports", description: "Maintenance costs, age & warranty", url: "/it-assets/reports", icon: FileBarChart, itRoles: ["it_head", "it_manager", "it_employee"] },
];

function ITAssetsHub() {
  const { roles } = useAuth();
  const visible = modules.filter((m) => m.itRoles.some((r) => roles.includes(r as any)));

  return (
    <div className="p-6 lg:p-8 max-w-5xl">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-1">
          <div className="p-2 rounded-lg bg-blue-50">
            <Package className="h-6 w-6 text-blue-600" />
          </div>
          <h1 className="text-2xl font-semibold text-foreground">IT Assets</h1>
        </div>
        <p className="text-sm text-muted-foreground ml-14">
          Track, assign and manage all company IT assets.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {visible.map((mod) => (
          <Link key={mod.title} to={mod.url}
            className="group flex flex-col gap-3 p-5 rounded-xl border border-border bg-card hover:border-blue-300 hover:bg-blue-50/30 transition-all duration-150">
            <div className="p-2.5 rounded-lg bg-blue-50 w-fit group-hover:bg-blue-100 transition-colors">
              <mod.icon className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">{mod.title}</p>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{mod.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}