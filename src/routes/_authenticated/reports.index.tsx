import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { format } from "date-fns";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/reports/")({
  head: () => ({ meta: [{ title: "Attendance Report · HR Suite" }] }),
  component: AttendanceReport,
});

type Row = {
  employee: string;
  date: string;
  status: string;
};

function monthBounds(monthStr: string) {
  // monthStr: YYYY-MM
  const [y, m] = monthStr.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, 1));
  const end = new Date(Date.UTC(y, m, 0));
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

async function fetchAttendance(month: string): Promise<Row[]> {
  const { start, end } = monthBounds(month);
  const { data, error } = await supabase
    .from("attendance")
    .select("date, status, employees(full_name, employee_code)")
    .gte("date", start)
    .lte("date", end)
    .order("date", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((r: any) => ({
    employee: r.employees
      ? `${r.employees.full_name} (${r.employees.employee_code})`
      : "—",
    date: r.date,
    status: r.status,
  }));
}

function toCSV(rows: Row[]) {
  const header = ["Employee", "Date", "Status"];
  const lines = [header.join(",")];
  for (const r of rows) {
    const cells = [r.employee, r.date, r.status].map((v) => {
      const s = String(v ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    });
    lines.push(cells.join(","));
  }
  return lines.join("\n");
}

function AttendanceReport() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));

  const { data, isLoading } = useQuery({
    queryKey: ["report-attendance", month],
    queryFn: () => fetchAttendance(month),
  });

  const summary = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of data ?? []) counts[r.status] = (counts[r.status] ?? 0) + 1;
    return counts;
  }, [data]);

  const download = () => {
    const csv = toCSV(data ?? []);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-end justify-between gap-4 flex-wrap">
          <div>
            <CardTitle className="text-base">Attendance report</CardTitle>
            <CardDescription>
              Day-wise attendance for selected month
            </CardDescription>
          </div>
          <div className="flex items-end gap-2">
            <div>
              <Label htmlFor="month">Month</Label>
              <Input
                id="month"
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="w-44"
              />
            </div>
            <Button onClick={download} disabled={!data?.length} className="gap-2">
              <Download className="h-4 w-4" /> Export CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2 mb-4">
            {Object.entries(summary).map(([s, c]) => (
              <Badge key={s} variant="secondary" className="capitalize">
                {s.replace("_", " ")}: {c}
              </Badge>
            ))}
            <Badge variant="outline">Total records: {data?.length ?? 0}</Badge>
          </div>
          {isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : (data?.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              No attendance records for this month.
            </p>
          ) : (
            <div className="border rounded-md overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data ?? []).slice(0, 100).map((r, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-medium">{r.employee}</TableCell>
                      <TableCell>{format(new Date(r.date), "MMM d, yyyy")}</TableCell>
                      <TableCell className="capitalize">
                        {r.status.replace("_", " ")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {(data?.length ?? 0) > 100 && (
                <p className="text-xs text-muted-foreground p-2 text-center">
                  Showing first 100 rows. Export to CSV for full data.
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
