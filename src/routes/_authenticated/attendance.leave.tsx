import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Check, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/attendance/leave")({
  head: () => ({ meta: [{ title: "Leave Requests · HR Suite" }] }),
  component: LeavePage,
});

const TYPES = ["casual", "sick", "paid", "unpaid"] as const;
type LeaveType = (typeof TYPES)[number];

function daysBetween(a: string, b: string) {
  const d1 = new Date(a);
  const d2 = new Date(b);
  return Math.max(1, Math.round((d2.getTime() - d1.getTime()) / 86400000) + 1);
}

function LeavePage() {
  const qc = useQueryClient();
  const { user, roles } = useAuth();
  const isAdmin = roles.includes("admin") || roles.includes("hr");
  const [open, setOpen] = useState(false);

  const { data: employees } = useQuery({
    queryKey: ["leave-employees"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("employees")
        .select("id, full_name, employee_code, profile_id")
        .order("full_name");
      if (error) throw error;
      return data;
    },
  });

  const { data: requests, isLoading } = useQuery({
    queryKey: ["leave-requests"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("leave_requests")
        .select("*, employee:employees(id, full_name, employee_code)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

      const decide = useMutation({
    mutationFn: async ({ row, status }: { row: any; status: "approved" | "rejected" }) => {
      const { error } = await supabase
        .from("leave_requests")
        .update({ status, decided_by: user?.id, decided_at: new Date().toISOString() })
        .eq("id", row.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["leave-requests"] });
      qc.invalidateQueries({ queryKey: ["leave-balances"] });
      toast.success("Updated");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // form state
  const myEmployee = useMemo(
    () => employees?.find((e) => e.profile_id === user?.id),
    [employees, user]
  );
  const [form, setForm] = useState({
    employee_id: "",
    leave_type: "casual" as LeaveType,
    start_date: "",
    end_date: "",
    reason: "",
  });

  const create = useMutation({
    mutationFn: async () => {
      const employee_id = isAdmin ? form.employee_id : myEmployee?.id;
      if (!employee_id) throw new Error("Employee required");
      if (!form.start_date || !form.end_date) throw new Error("Dates required");
      const days = daysBetween(form.start_date, form.end_date);
      const { error } = await supabase.from("leave_requests").insert({
        employee_id,
        leave_type: form.leave_type,
        start_date: form.start_date,
        end_date: form.end_date,
        days,
        reason: form.reason || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["leave-requests"] });
      toast.success("Leave request submitted");
      setOpen(false);
      setForm({ employee_id: "", leave_type: "casual", start_date: "", end_date: "", reason: "" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="text-sm text-muted-foreground">
          {isAdmin ? "All leave requests" : "Your leave requests"}
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 mr-2" />Apply for leave</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>New leave request</DialogTitle></DialogHeader>
            <div className="space-y-3">
              {isAdmin && (
                <div>
                  <label className="text-xs text-muted-foreground">Employee</label>
                  <Select value={form.employee_id} onValueChange={(v) => setForm({ ...form, employee_id: v })}>
                    <SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger>
                    <SelectContent>
                      {(employees ?? []).map((e) => (
                        <SelectItem key={e.id} value={e.id}>{e.full_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div>
                <label className="text-xs text-muted-foreground">Type</label>
                <Select value={form.leave_type} onValueChange={(v) => setForm({ ...form, leave_type: v as LeaveType })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TYPES.map((t) => (
                      <SelectItem key={t} value={t}>{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-muted-foreground">Start</label>
                  <Input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">End</label>
                  <Input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Reason</label>
                <Textarea
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  maxLength={500}
                  placeholder="Brief reason…"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={() => create.mutate()} disabled={create.isPending}>Submit</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="p-0 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Dates</TableHead>
              <TableHead>Days</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Status</TableHead>
              {isAdmin && <TableHead className="text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow><TableCell colSpan={7} className="text-center py-6 text-muted-foreground">Loading…</TableCell></TableRow>
            )}
            {!isLoading && (requests ?? []).length === 0 && (
              <TableRow><TableCell colSpan={7} className="text-center py-6 text-muted-foreground">No requests yet.</TableCell></TableRow>
            )}
            {(requests ?? []).map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.employee?.full_name ?? "—"}</TableCell>
                <TableCell className="capitalize">{r.leave_type}</TableCell>
                <TableCell className="text-sm">{r.start_date} → {r.end_date}</TableCell>
                <TableCell>{r.days}</TableCell>
                <TableCell className="max-w-[240px] truncate text-sm text-muted-foreground" title={r.reason ?? ""}>
                  {r.reason ?? "—"}
                </TableCell>
                <TableCell>
                  <Badge
                    variant={r.status === "approved" ? "default" : r.status === "rejected" ? "destructive" : "secondary"}
                    className="capitalize"
                  >
                    {r.status}
                  </Badge>
                </TableCell>
                {isAdmin && (
                  <TableCell className="text-right">
                    {r.status === "pending" ? (
                      <div className="inline-flex gap-1">
                        <Button size="sm" variant="outline" disabled={decide.isPending} onClick={() => decide.mutate({ row: r, status: "approved" })}>
                          <Check className="h-4 w-4" />
                        </Button>
                        <Button size="sm" variant="outline" disabled={decide.isPending} onClick={() => decide.mutate({ row: r, status: "rejected" })}>
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
