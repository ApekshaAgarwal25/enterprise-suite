import { RoleGuard } from "@/components/role-guard";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileText, Play } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { calcPayroll, firstOfMonth, formatCurrency, monthLabel } from "@/lib/payroll";

export const Route = createFileRoute("/_authenticated/payroll/")({
    component: () => (<RoleGuard allow={["admin","hr"]}><MonthlyPayroll /></RoleGuard>),
});

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function MonthlyPayroll() {
  const qc = useQueryClient();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const period = firstOfMonth(year, month);

  const { data, isLoading } = useQuery({
    queryKey: ["payroll", "monthly", period],
    queryFn: async () => {
      const { data: emps, error } = await supabase
        .from("employees")
        .select("id, full_name, employee_code")
        .order("full_name");
      if (error) throw error;
      const { data: structures } = await supabase
        .from("salary_structures")
        .select("*");
      const structMap = new Map((structures ?? []).map((s: any) => [s.employee_id, s]));
      if (error) throw error;
      const { data: slips } = await supabase
        .from("payslips")
        .select("*")
        .eq("period_month", period);
      const slipMap = new Map((slips ?? []).map((s) => [s.employee_id, s]));
      return (emps ?? []).map((e: any) => ({
        id: e.id,
        full_name: e.full_name,
        employee_code: e.employee_code,
        structure: structMap.get(e.id) ?? null,
        slip: slipMap.get(e.id) ?? null,
      }));
    },
  });

  const years = useMemo(() => {
    const y = now.getFullYear();
    return [y - 2, y - 1, y, y + 1];
  }, [now]);

  const generatePayroll = async () => {
    if (!data) return;
    const rows = data
      .filter((r) => r.structure)
      .map((r) => {
        const s = r.structure!;
        const c = calcPayroll(s);
        return {
          employee_id: r.id,
          period_month: period,
          basic: s.basic,
          hra: s.hra,
          transport_allowance: s.transport_allowance,
          other_allowances: s.other_allowances,
          pf_deduction: s.pf_deduction,
          tds_deduction: s.tds_deduction,
          professional_tax: s.professional_tax,
          gross: c.gross,
          deductions: c.deductions,
          net_pay: c.net_pay,
          status: "unpaid",
        };
      });
    if (rows.length === 0) {
      toast.error("No employees with salary structures");
      return;
    }
    const { error } = await supabase
      .from("payslips")
      .upsert(rows, { onConflict: "employee_id,period_month" });
    if (error) toast.error(error.message);
    else {
      toast.success(`Generated ${rows.length} payslips for ${monthLabel(period)}`);
      qc.invalidateQueries({ queryKey: ["payroll"] });
    }
  };

  const togglePaid = async (slipId: string, currentStatus: string) => {
    const next = currentStatus === "paid" ? "unpaid" : "paid";
    const { error } = await supabase
      .from("payslips")
      .update({ status: next, paid_at: next === "paid" ? new Date().toISOString() : null })
      .eq("id", slipId);
    if (error) toast.error(error.message);
    else {
      toast.success(`Marked as ${next}`);
      qc.invalidateQueries({ queryKey: ["payroll"] });
    }
  };

  const totals = (data ?? []).reduce(
    (acc, r) => {
      if (r.slip) {
        acc.gross += Number(r.slip.gross);
        acc.deductions += Number(r.slip.deductions);
        acc.net += Number(r.slip.net_pay);
      }
      return acc;
    },
    { gross: 0, deductions: 0, net: 0 },
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <div className="text-xs text-muted-foreground mb-1">Month</div>
          <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MONTHS.map((m, i) => (
                <SelectItem key={m} value={String(i + 1)}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <div className="text-xs text-muted-foreground mb-1">Year</div>
          <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
            <SelectTrigger className="w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {years.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="ml-auto">
          <Button onClick={generatePayroll}>
            <Play className="h-4 w-4" /> Generate / Refresh payslips
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <SummaryCard label="Gross payroll" value={formatCurrency(totals.gross)} />
        <SummaryCard label="Total deductions" value={formatCurrency(totals.deductions)} />
        <SummaryCard label="Net payout" value={formatCurrency(totals.net)} highlight />
      </div>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Gross</TableHead>
              <TableHead>Deductions</TableHead>
              <TableHead>Net pay</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  Loading…
                </TableCell>
              </TableRow>
            )}
            {data?.map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <div className="font-medium">{r.full_name}</div>
                  <div className="text-xs text-muted-foreground">{r.employee_code}</div>
                </TableCell>
                <TableCell>{r.slip ? formatCurrency(r.slip.gross) : "—"}</TableCell>
                <TableCell>{r.slip ? formatCurrency(r.slip.deductions) : "—"}</TableCell>
                <TableCell className="font-semibold">
                  {r.slip ? formatCurrency(r.slip.net_pay) : "—"}
                </TableCell>
                <TableCell>
                  {r.slip ? (
                    <Badge variant={r.slip.status === "paid" ? "default" : "secondary"}>
                      {r.slip.status}
                    </Badge>
                  ) : !r.structure ? (
                    <span className="text-xs text-muted-foreground">No structure</span>
                  ) : (
                    <span className="text-xs text-muted-foreground">Not generated</span>
                  )}
                </TableCell>
                <TableCell className="text-right space-x-2">
                  {r.slip && (
                    <>
                      <Button
                        size="sm"
                        variant={r.slip.status === "paid" ? "outline" : "default"}
                        onClick={() => togglePaid(r.slip!.id, r.slip!.status)}
                      >
                        {r.slip.status === "paid" ? "Mark unpaid" : "Mark paid"}
                      </Button>
                      <Button size="sm" variant="ghost" asChild>
                        <Link
                          to="/payroll/payslips/$id"
                          params={{ id: r.slip.id }}
                        >
                          <FileText className="h-4 w-4" />
                        </Link>
                      </Button>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function SummaryCard({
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
