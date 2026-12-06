import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileText } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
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
import { Button } from "@/components/ui/button";
import { formatCurrency, monthLabel } from "@/lib/payroll";

export const Route = createFileRoute("/_authenticated/payroll/payslips/")({
  component: PayslipsList,
});

function PayslipsList() {
  const [employeeId, setEmployeeId] = useState<string>("all");

  const { data: employees } = useQuery({
    queryKey: ["employees", "list"],
    queryFn: async () => {
      const { data } = await supabase
        .from("employees")
        .select("id, full_name")
        .order("full_name");
      return data ?? [];
    },
  });

  const { data: slips, isLoading } = useQuery({
    queryKey: ["payslips", "list", employeeId],
    queryFn: async () => {
      let q = supabase
        .from("payslips")
        .select("*, employees(full_name, employee_code)")
        .order("period_month", { ascending: false });
      if (employeeId !== "all") q = q.eq("employee_id", employeeId);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-end gap-3">
        <div>
          <div className="text-xs text-muted-foreground mb-1">Employee</div>
          <Select value={employeeId} onValueChange={setEmployeeId}>
            <SelectTrigger className="w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All employees</SelectItem>
              {employees?.map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {e.full_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Period</TableHead>
              <TableHead>Employee</TableHead>
              <TableHead>Gross</TableHead>
              <TableHead>Deductions</TableHead>
              <TableHead>Net pay</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">View</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  Loading…
                </TableCell>
              </TableRow>
            )}
            {slips?.map((s: any) => (
              <TableRow key={s.id}>
                <TableCell>{monthLabel(s.period_month)}</TableCell>
                <TableCell>
                  <div className="font-medium">{s.employees?.full_name}</div>
                  <div className="text-xs text-muted-foreground">
                    {s.employees?.employee_code}
                  </div>
                </TableCell>
                <TableCell>{formatCurrency(s.gross)}</TableCell>
                <TableCell>{formatCurrency(s.deductions)}</TableCell>
                <TableCell className="font-semibold">{formatCurrency(s.net_pay)}</TableCell>
                <TableCell>
                  <Badge variant={s.status === "paid" ? "default" : "secondary"}>
                    {s.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Button size="sm" variant="ghost" asChild>
                    <Link to="/payroll/payslips/$id" params={{ id: s.id }}>
                      <FileText className="h-4 w-4" />
                    </Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {slips && slips.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  No payslips yet — generate them from Monthly Payroll.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
