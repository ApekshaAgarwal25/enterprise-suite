import { RoleGuard } from "@/components/role-guard";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { supabase } from "@/integrations/supabase/client";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatCurrency, monthLabel } from "@/lib/payroll";

export const Route = createFileRoute("/_authenticated/payroll/summary")({
    component: () => (<RoleGuard allow={["admin","hr"]}><PayrollSummary /></RoleGuard>),
});

const chartConfig = {
  net: { label: "Net payout", color: "hsl(var(--chart-1))" },
  deductions: { label: "Deductions", color: "hsl(var(--chart-2))" },
} satisfies ChartConfig;

function PayrollSummary() {
  const { data, isLoading } = useQuery({
    queryKey: ["payroll", "summary"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payslips")
        .select("period_month, gross, deductions, net_pay")
        .order("period_month", { ascending: true });
      if (error) throw error;
      const byMonth = new Map<
        string,
        { period: string; gross: number; deductions: number; net: number; count: number }
      >();
      (data ?? []).forEach((r) => {
        const k = r.period_month;
        const e = byMonth.get(k) ?? {
          period: k,
          gross: 0,
          deductions: 0,
          net: 0,
          count: 0,
        };
        e.gross += Number(r.gross);
        e.deductions += Number(r.deductions);
        e.net += Number(r.net_pay);
        e.count += 1;
        byMonth.set(k, e);
      });
      return Array.from(byMonth.values()).map((e) => ({
        ...e,
        label: monthLabel(e.period),
      }));
    },
  });

  const total = (data ?? []).reduce(
    (acc, r) => {
      acc.gross += r.gross;
      acc.deductions += r.deductions;
      acc.net += r.net;
      return acc;
    },
    { gross: 0, deductions: 0, net: 0 },
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Card label="Total gross paid" value={formatCurrency(total.gross)} />
        <Card label="Total deductions" value={formatCurrency(total.deductions)} />
        <Card label="Total net payout" value={formatCurrency(total.net)} highlight />
      </div>

      <div className="rounded-lg border bg-card p-6">
        <div className="mb-4">
          <div className="text-sm font-semibold">Monthly payroll cost</div>
          <div className="text-xs text-muted-foreground">
            Net payout and deductions by month
          </div>
        </div>
        {isLoading ? (
          <div className="text-muted-foreground text-sm">Loading…</div>
        ) : data && data.length > 0 ? (
          <ChartContainer config={chartConfig} className="h-[320px] w-full">
            <BarChart data={data}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="net" fill="var(--color-net)" radius={4} stackId="a" />
              <Bar
                dataKey="deductions"
                fill="var(--color-deductions)"
                radius={4}
                stackId="a"
              />
            </BarChart>
          </ChartContainer>
        ) : (
          <div className="text-sm text-muted-foreground py-12 text-center">
            No payroll data yet. Generate payslips from Monthly Payroll to see trends.
          </div>
        )}
      </div>
    </div>
  );
}

function Card({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`mt-1 text-2xl font-bold ${highlight ? "text-primary" : ""}`}>
        {value}
      </div>
    </div>
  );
}
