import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Bar, BarChart, CartesianGrid, XAxis, YAxis,
} from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig,
} from "@/components/ui/chart";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/reports/headcount")({
  head: () => ({ meta: [{ title: "Headcount Report · HR Suite" }] }),
  component: HeadcountReport,
});

async function fetchHeadcount() {
  const [empRes, deptRes] = await Promise.all([
    supabase
      .from("employees")
      .select("id, department_id, employment_status")
      .eq("employment_status", "active"),
    supabase.from("departments").select("id, name").order("name"),
  ]);
  const employees = empRes.data ?? [];
  const depts = deptRes.data ?? [];
  const map = new Map(depts.map((d) => [d.id, d.name]));
  const counts = new Map<string, number>();
  for (const d of depts) counts.set(d.name, 0);
  for (const e of employees) {
    const name = e.department_id ? map.get(e.department_id) ?? "Unassigned" : "Unassigned";
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
}

const config: ChartConfig = {
  count: { label: "Headcount", color: "var(--color-chart-1)" },
};

function HeadcountReport() {
  const { data, isLoading } = useQuery({
    queryKey: ["report-headcount"],
    queryFn: fetchHeadcount,
  });

  const total = (data ?? []).reduce((s, d) => s + d.count, 0);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Employees per department</CardTitle>
          <CardDescription>Active employees only · Total: {total}</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-[320px] w-full" />
          ) : (
            <ChartContainer config={config} className="h-[320px] w-full">
              <BarChart data={data ?? []} margin={{ top: 10, right: 10, bottom: 0, left: -20 }}>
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

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <div className="border rounded-md overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Department</TableHead>
                    <TableHead className="text-right">Headcount</TableHead>
                    <TableHead className="text-right">% of total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data ?? []).map((d) => (
                    <TableRow key={d.name}>
                      <TableCell className="font-medium">{d.name}</TableCell>
                      <TableCell className="text-right">{d.count}</TableCell>
                      <TableCell className="text-right">
                        {total === 0 ? "0%" : `${Math.round((d.count / total) * 100)}%`}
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
