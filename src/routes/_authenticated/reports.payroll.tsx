import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import {
  Bar, BarChart, CartesianGrid, XAxis, YAxis,
} from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig,
} from "@/components/ui/chart";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/reports/payroll")({
  head: () => ({ meta: [{ title: "Payroll Report · HR Suite" }] }),
  component: PayrollReport,
});

async function fetchPayroll() {
  const { data, error } = await supabase
    .from("payslips")
    .select("period_month, net_pay, gross, status")
    .order("period_month", { ascending: true });
  if (error) throw error;
  const months = new Map<string, { paid: number; total: number; count: number }>();
  for (const p of data ?? []) {
    const key = (p.period_month as string).slice(0, 7);
    const entry = months.get(key) ?? { paid: 0, total: 0, count: 0 };
    const net = Number(p.net_pay ?? 0);
    entry.total += net;
    entry.count += 1;
    if (p.status === "paid") entry.paid += net;
    months.set(key, entry);
  }
  return Array.from(months.entries())
    .map(([month, v]) => ({
      month,
      label: format(parseISO(`${month}-01`), "MMM yyyy"),
      ...v,
    }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

const config: ChartConfig = {
  total: { label: "Total", color: "var(--color-chart-1)" },
  paid: { label: "Paid", color: "var(--color-chart-2)" },
};

const fmt = (n: number) =>
  n.toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

function PayrollReport() {
  const { data, isLoading } = useQuery({
    queryKey: ["report-payroll"],
    queryFn: fetchPayroll,
  });

  const grand = (data ?? []).reduce((s, r) => s + r.total, 0);
  const paid = (data ?? []).reduce((s, r) => s + r.paid, 0);

  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader>
            <CardDescription>Total payroll</CardDescription>
            <CardTitle className="text-2xl">{fmt(grand)}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Paid out</CardDescription>
            <CardTitle className="text-2xl">{fmt(paid)}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Outstanding</CardDescription>
            <CardTitle className="text-2xl">{fmt(grand - paid)}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Total salary paid per month</CardTitle>
          <CardDescription>Across all employees</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-[320px] w-full" />
          ) : (data?.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              No payroll runs recorded yet.
            </p>
          ) : (
            <ChartContainer config={config} className="h-[320px] w-full">
              <BarChart data={data ?? []} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis tickLine={false} axisLine={false} fontSize={12} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="paid" fill="var(--color-paid)" radius={[6, 6, 0, 0]} />
                <Bar dataKey="total" fill="var(--color-total)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Monthly breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : (
            <div className="border rounded-md overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Month</TableHead>
                    <TableHead className="text-right">Payslips</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data ?? []).map((r) => (
                    <TableRow key={r.month}>
                      <TableCell className="font-medium">{r.label}</TableCell>
                      <TableCell className="text-right">{r.count}</TableCell>
                      <TableCell className="text-right">{fmt(r.total)}</TableCell>
                      <TableCell className="text-right">{fmt(r.paid)}</TableCell>
                      <TableCell className="text-right">
                        {r.paid >= r.total ? (
                          <Badge variant="secondary">Fully paid</Badge>
                        ) : r.paid > 0 ? (
                          <Badge variant="outline">Partial</Badge>
                        ) : (
                          <Badge variant="destructive">Pending</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
