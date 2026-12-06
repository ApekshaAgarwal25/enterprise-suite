import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts";
import { Package, CheckCircle2, UserCheck, Wrench, IndianRupee, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Clock, ArrowRight, Package2, MapPin, ClipboardList } from "lucide-react";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/it-assets/dashboard")({
  head: () => ({
    meta: [{ title: "IT Assets Dashboard · HR Suite" }],
  }),
  component: ITAssetsDashboard,
});

type Stats = {
  totalAssets: number;
  availableAssets: number;
  assignedAssets: number;
  underRepair: number;
  totalValue: number;
  expiringWarranties: number;
  categories: { category: string; count: number }[];
  statuses: { status: string; count: number }[];
};

const STATUS_COLORS: Record<string, string> = {
  Available: "var(--color-chart-2)",
  Assigned: "var(--color-chart-1)",
  "Under Repair": "var(--color-chart-4)",
  "In Transit": "var(--color-chart-3)",
  Retired: "var(--color-muted-foreground)",
  Lost: "var(--color-destructive)",
  Disposed: "var(--color-muted-foreground)",
};

async function fetchITAssetsStats(): Promise<Stats> {
  const now = new Date();
  const nextMonth = new Date();
  nextMonth.setMonth(nextMonth.getMonth() + 1);

  const [assetsRes, categoriesRes] = await Promise.all([
    (supabase as any).from("assets").select("status, purchase_price, warranty_expiry, category_id"),
    (supabase as any).from("asset_categories").select("id, name"),
  ]);

  const assets: any[] = assetsRes.data ?? [];
  const categories: any[] = categoriesRes.data ?? [];

  const categoryCounts = categories.map((cat: any) => ({
    category: cat.name,
    count: assets.filter((a: any) => a.category_id === cat.id).length,
  }));

  const statusCounts: Record<string, number> = {};
  assets.forEach((a: any) => {
    statusCounts[a.status] = (statusCounts[a.status] ?? 0) + 1;
  });

  return {
    totalAssets: assets.length,
    availableAssets: assets.filter((a: any) => a.status === "Available").length,
    assignedAssets: assets.filter((a: any) => a.status === "Assigned").length,
    underRepair: assets.filter((a: any) => a.status === "Under Repair").length,
    totalValue: assets.reduce((sum: number, a: any) => sum + (Number(a.purchase_price) || 0), 0),
    expiringWarranties: assets.filter((a: any) => {
      if (!a.warranty_expiry) return false;
      const expiry = new Date(a.warranty_expiry);
      return expiry >= now && expiry <= nextMonth;
    }).length,
    categories: categoryCounts,
    statuses: Object.entries(statusCounts).map(([status, count]) => ({ status, count })),
  };
}

function ITAssetsDashboard() {
  const { roles } = useAuth();
  const canSeeValue = roles.includes("it_head") || roles.includes("it_manager");

  const { data, isLoading } = useQuery({
    queryKey: ["it-assets-dashboard-stats"],
    queryFn: fetchITAssetsStats,
  });

  const { data: activityData, isLoading: activityLoading } = useQuery({
    queryKey: ["it-assets-recent-activity"],
    queryFn: async () => {
      const [assignmentsRes, movementsRes, maintenanceRes, requestsRes, assetsRes] = await Promise.all([
        (supabase as any).from("asset_assignments").select("*").order("created_at", { ascending: false }).limit(5),
        (supabase as any).from("asset_movements").select("*").order("created_at", { ascending: false }).limit(5),
        (supabase as any).from("maintenance_logs").select("*").order("created_at", { ascending: false }).limit(5),
        (supabase as any).from("asset_requests").select("*").order("created_at", { ascending: false }).limit(5),
        (supabase as any).from("assets").select("id, name, asset_id"),
      ]);

      const assetMap = new Map((assetsRes.data || []).map((a: any) => [a.id, a]));
      const all: any[] = [];

      (assignmentsRes.data || []).forEach((a: any) => {
        const asset = assetMap.get(a.asset_id) as any;
        all.push({ id: a.id, type: "assignment", icon: "assignment", label: a.returned_date ? "Returned" : "Assigned", detail: a.returned_date ? `Returned by ${a.assigned_to}` : `Assigned to ${a.assigned_to}`, asset: asset?.name || "Unknown", assetId: asset?.asset_id || "N/A", timestamp: a.created_at });
      });
      (movementsRes.data || []).forEach((m: any) => {
        const asset = assetMap.get(m.asset_id) as any;
        all.push({ id: m.id, type: "movement", icon: "movement", label: "Moved", detail: m.reason || "Location changed", asset: asset?.name || "Unknown", assetId: asset?.asset_id || "N/A", timestamp: m.created_at });
      });
      (maintenanceRes.data || []).forEach((m: any) => {
        const asset = assetMap.get(m.asset_id) as any;
        all.push({ id: m.id, type: "maintenance", icon: "maintenance", label: m.status === "Repaired" ? "Repaired" : "Under Repair", detail: m.issue_description, asset: asset?.name || "Unknown", assetId: asset?.asset_id || "N/A", timestamp: m.created_at });
      });
      (requestsRes.data || []).forEach((r: any) => {
        all.push({ id: r.id, type: "request", icon: "request", label: `Request ${r.status}`, detail: `Requested by ${r.requested_by}`, asset: r.asset_category || "New Asset", assetId: r.request_id, timestamp: r.created_at });
      });

      return all.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 15);
    },
  });

  const activityColors: Record<string, string> = {
    assignment: "bg-blue-100 text-blue-700",
    movement: "bg-purple-100 text-purple-700",
    maintenance: "bg-yellow-100 text-yellow-700",
    request: "bg-green-100 text-green-700",
  };

  const activityIcons: Record<string, any> = {
    assignment: Package2,
    movement: MapPin,
    maintenance: Wrench,
    request: ClipboardList,
  };

  const kpis = [
    { label: "Total Assets", value: data?.totalAssets ?? 0, icon: Package, tone: "text-chart-1" },
    { label: "Available", value: data?.availableAssets ?? 0, icon: CheckCircle2, tone: "text-chart-2" },
    { label: "Assigned", value: data?.assignedAssets ?? 0, icon: UserCheck, tone: "text-chart-3" },
    { label: "Under Repair", value: data?.underRepair ?? 0, icon: Wrench, tone: "text-chart-4" },
    ...(canSeeValue
      ? [{ label: "Total Value", value: data ? `₹${data.totalValue.toLocaleString("en-IN")}` : "—", icon: IndianRupee, tone: "text-chart-5" }]
      : []),
    { label: "Expiring Warranties", value: data?.expiringWarranties ?? 0, icon: AlertTriangle, tone: "text-destructive" },
  ];

  const categoryConfig: ChartConfig = { count: { label: "Assets", color: "var(--color-chart-1)" } };
  const statusConfig: ChartConfig = Object.fromEntries(
    (data?.statuses ?? []).map((s) => [s.status, { label: s.status, color: STATUS_COLORS[s.status] ?? "var(--color-chart-1)" }]),
  );

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl">
    
      <div>
      <div></div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">IT Assets Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1">Overview of your IT asset inventory.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {kpis.map((k) => (
          <Card key={k.label} className="border-border/60">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardDescription className="text-xs font-medium uppercase tracking-wider">{k.label}</CardDescription>
              <k.icon className={`h-4 w-4 ${k.tone}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {isLoading ? <Skeleton className="h-7 w-16" /> : k.value}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="text-base">Assets by Category</CardTitle>
            <CardDescription>Inventory breakdown</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[260px] w-full" />
            ) : (
              <ChartContainer config={categoryConfig} className="h-[260px] w-full">
                <BarChart data={data?.categories ?? []} margin={{ top: 10, right: 10, bottom: 0, left: -20 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="category" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="count" fill="var(--color-count)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="text-base">Assets by Status</CardTitle>
            <CardDescription>Current state of all assets</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[260px] w-full" />
            ) : (data?.statuses?.length ?? 0) === 0 ? (
              <div className="h-[260px] flex items-center justify-center text-sm text-muted-foreground">
                No asset data available.
              </div>
            ) : (
              <ChartContainer config={statusConfig} className="h-[260px] w-full">
                <PieChart>
                  <ChartTooltip content={<ChartTooltipContent nameKey="status" />} />
                  <Pie data={data?.statuses ?? []} dataKey="count" nameKey="status" innerRadius={55} outerRadius={90} strokeWidth={2}>
                    {(data?.statuses ?? []).map((entry) => (
                      <Cell key={entry.status} fill={STATUS_COLORS[entry.status] ?? "var(--color-chart-1)"} />
                    ))}
                  </Pie>
                  <ChartLegend content={<ChartLegendContent nameKey="status" />} />
                </PieChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
      </div>
      <Card className="border-border/60">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="h-4 w-4" /> Recent Activity
          </CardTitle>
          <CardDescription>Latest changes across all IT assets</CardDescription>
        </CardHeader>
        <CardContent>
          {activityLoading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (<Skeleton key={i} className="h-14 w-full" />))}
            </div>
          ) : !activityData?.length ? (
            <p className="text-sm text-muted-foreground text-center py-8">No recent activity found.</p>
          ) : (
            <div className="space-y-2">
              {activityData.map((activity: any) => {
                const Icon = activityIcons[activity.icon] ?? Package2;
                return (
                  <div key={activity.id + activity.type} className="flex items-start gap-3 p-3 rounded-lg hover:bg-accent/30 transition-colors">
                    <div className={`p-1.5 rounded-lg mt-0.5 ${activityColors[activity.icon] ?? "bg-gray-100 text-gray-700"}`}>
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-foreground">{activity.asset}</span>
                        <span className="text-xs text-muted-foreground">·</span>
                        <span className="text-xs text-muted-foreground font-mono">{activity.assetId}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${activityColors[activity.icon] ?? "bg-gray-100 text-gray-600"}`}>{activity.label}</span>
                        <span className="text-xs text-muted-foreground truncate">{activity.detail}</span>
                      </div>
                    </div>
                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(activity.timestamp).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    </span>
                  </div>
                );
              })}
            </div>
          )} 
        </CardContent>
      </Card>
    </div>
  );
}