import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  Users,
  CalendarCheck2,
  Briefcase,
  Wallet,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
import { AnnouncementsFeed } from "@/components/announcements-feed";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard · HR Suite" },
      { name: "description", content: "Overview of your organization's people operations." },
    ],
  }),
  component: Dashboard,
});

type Stats = {
  totalEmployees: number;
  presentToday: number;
  openPositions: number;
  payrollDue: number;
  departments: { name: string; count: number }[];
  attendance: { status: string; count: number }[];
};

async function fetchStats(): Promise<Stats> {
  const today = new Date().toISOString().slice(0, 10);
  const periodMonth = new Date();
  periodMonth.setDate(1);
  const periodStr = periodMonth.toISOString().slice(0, 10);

  const [empRes, attRes, jobsRes, payRes, deptRes] = await Promise.all([
    supabase.from("employees").select("id, department_id, employment_status"),
    supabase.from("attendance").select("status").eq("date", today),
    supabase.from("job_postings").select("openings, status").eq("status", "open"),
    supabase.from("payslips").select("net_pay, status").eq("period_month", periodStr),
    supabase.from("departments").select("id, name"),
  ]);

  const employees = empRes.data ?? [];
  const att = attRes.data ?? [];
  const jobs = jobsRes.data ?? [];
  const depts = deptRes.data ?? [];

  const deptMap = new Map(depts.map((d) => [d.id, d.name]));
  const deptCounts = new Map<string, number>();
  for (const e of employees) {
    const name = e.department_id ? deptMap.get(e.department_id) ?? "Unassigned" : "Unassigned";
    deptCounts.set(name, (deptCounts.get(name) ?? 0) + 1);
  }

  const attCounts = new Map<string, number>();
  for (const a of att) attCounts.set(a.status, (attCounts.get(a.status) ?? 0) + 1);

  const presentToday = (attCounts.get("present") ?? 0) + (attCounts.get("late") ?? 0) + (attCounts.get("half_day") ?? 0);
  const openPositions = jobs.reduce((s, j) => s + (j.openings ?? 0), 0);

  return {
    totalEmployees: employees.filter((e) => e.employment_status === "active").length,
    presentToday,
    openPositions,
    payrollDue: (payRes.data ?? []).filter((p: any) => p.status === "unpaid").reduce((sum: number, p: any) => sum + Number(p.net_pay), 0),
    departments: Array.from(deptCounts.entries()).map(([name, count]) => ({ name, count })),
    attendance: Array.from(attCounts.entries()).map(([status, count]) => ({ status, count })),
  };
}

const STATUS_COLORS: Record<string, string> = {
  present: "var(--color-chart-2)",
  late: "var(--color-chart-4)",
  absent: "var(--color-destructive)",
  leave: "var(--color-chart-5)",
  half_day: "var(--color-chart-3)",
};

const statusLabel = (s: string) =>
  ({ present: "Present", late: "Late", absent: "Absent", leave: "On leave", half_day: "Half day" }[s] ?? s);

function Dashboard() {
  const { user, roles } = useAuth();
  const name = (user?.user_metadata?.full_name as string | undefined) ?? user?.email?.split("@")[0] ?? "there";

  const { data, isLoading } = useQuery({ queryKey: ["dashboard-stats"], queryFn: fetchStats });

  const kpis = [
    { label: "Total employees", value: data?.totalEmployees ?? 0, hint: "Active staff", icon: Users, tone: "text-chart-1" },
    { label: "Present today", value: data?.presentToday ?? 0, hint: "Check-ins recorded", icon: CalendarCheck2, tone: "text-chart-2" },
    { label: "Open positions", value: data?.openPositions ?? 0, hint: "Across departments", icon: Briefcase, tone: "text-chart-3" },
    {
      label: "Payroll due this month",
      value: data ? `₹${data.payrollDue.toLocaleString("en-IN")}` : "—",
      hint: "Pending run",
      icon: Wallet,
      tone: "text-chart-5",
    },
  ];

  const deptConfig: ChartConfig = { count: { label: "Headcount", color: "var(--color-chart-1)" } };
  const attConfig: ChartConfig = Object.fromEntries(
    (data?.attendance ?? []).map((a) => [a.status, { label: statusLabel(a.status), color: STATUS_COLORS[a.status] ?? "var(--color-chart-1)" }]),
  );

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold tracking-tight text-foreground truncate">
            Welcome back, {name}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Here's what's happening across your organization today.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {roles.map((r) => (
            <Badge key={r} variant="secondary" className="capitalize">
              {r}
            </Badge>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label} className="border-border/60">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardDescription className="text-xs font-medium uppercase tracking-wider">
                {k.label}
              </CardDescription>
              <k.icon className={`h-4 w-4 ${k.tone}`} />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-foreground">
                {isLoading ? <Skeleton className="h-8 w-20" /> : k.value}
              </div>
              <p className="text-xs text-muted-foreground mt-1">{k.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3 border-border/60">
          <CardHeader>
            <CardTitle className="text-base">Headcount by department</CardTitle>
            <CardDescription>Active employees per department</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[280px] w-full" />
            ) : (
              <ChartContainer config={deptConfig} className="h-[280px] w-full">
                <BarChart data={data?.departments ?? []} margin={{ top: 10, right: 10, bottom: 0, left: -20 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="count" fill="var(--color-count)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2 border-border/60">
          <CardHeader>
            <CardTitle className="text-base">Today's attendance</CardTitle>
            <CardDescription>Status breakdown for {new Date().toLocaleDateString()}</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[280px] w-full" />
            ) : (data?.attendance?.length ?? 0) === 0 ? (
              <div className="h-[280px] flex items-center justify-center text-sm text-muted-foreground">
                No attendance recorded yet today.
              </div>
            ) : (
              <ChartContainer config={attConfig} className="h-[280px] w-full">
                <PieChart>
                  <ChartTooltip content={<ChartTooltipContent nameKey="status" />} />
                  <Pie
                    data={data?.attendance ?? []}
                    dataKey="count"
                    nameKey="status"
                    innerRadius={55}
                    outerRadius={90}
                    strokeWidth={2}
                  >
                    {(data?.attendance ?? []).map((entry) => (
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

      <AnnouncementsFeed
        limit={5}
        title="Latest announcements"
        description="Updates from Admin & HR"
      />
    </div>
  );
}
