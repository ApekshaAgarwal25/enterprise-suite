import { RoleGuard } from "@/components/role-guard";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/attendance/")({
  head: () => ({ meta: [{ title: "Daily Attendance · HR Suite" }] }),
  component: () => (<RoleGuard allow={["admin","hr","manager"]}><DailyAttendancePage /></RoleGuard>),
});

type Status = "present" | "absent" | "half_day" | "leave";
const STATUSES: { value: Status; label: string; cls: string }[] = [
  { value: "present", label: "Present", cls: "bg-emerald-600 hover:bg-emerald-700 text-white" },
  { value: "absent", label: "Absent", cls: "bg-rose-600 hover:bg-rose-700 text-white" },
  { value: "half_day", label: "Half Day", cls: "bg-amber-500 hover:bg-amber-600 text-white" },
  { value: "leave", label: "On Leave", cls: "bg-indigo-600 hover:bg-indigo-700 text-white" },
];

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function DailyAttendancePage() {
  const [date, setDate] = useState(todayStr());
  const [search, setSearch] = useState("");
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["daily-attendance", date],
    queryFn: async () => {
      const [empRes, attRes] = await Promise.all([
        supabase
          .from("employees")
          .select("id, full_name, employee_code, position, department:departments(name)")
          .eq("employment_status", "active")
          .order("full_name"),
        supabase.from("attendance").select("*").eq("date", date),
      ]);
      if (empRes.error) throw empRes.error;
      if (attRes.error) throw attRes.error;
      return { employees: empRes.data ?? [], attendance: attRes.data ?? [] };
    },
  });

  const statusMap = useMemo(() => {
    const m = new Map<string, Status>();
    (data?.attendance ?? []).forEach((a) => m.set(a.employee_id, a.status as Status));
    return m;
  }, [data]);

  const mark = useMutation({
    mutationFn: async ({ employee_id, status }: { employee_id: string; status: Status }) => {
      const { error } = await supabase
        .from("attendance")
        .upsert(
          { employee_id, date, status },
          { onConflict: "employee_id,date" }
        );
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["daily-attendance", date] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return (data?.employees ?? []).filter(
      (e) =>
        !q ||
        e.full_name.toLowerCase().includes(q) ||
        e.employee_code.toLowerCase().includes(q)
    );
  }, [data, search]);

  const counts = useMemo(() => {
    const c: Record<Status | "unmarked", number> = {
      present: 0, absent: 0, half_day: 0, leave: 0, unmarked: 0,
    };
    (data?.employees ?? []).forEach((e) => {
      const s = statusMap.get(e.id);
      if (s && s in c) (c as Record<string, number>)[s]++;
      else c.unmarked++;
    });
    return c;
  }, [data, statusMap]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3 justify-between">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="text-xs text-muted-foreground">Date</label>
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-44"
            />
          </div>
          <Input
            placeholder="Search employees…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64"
          />
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {STATUSES.map((s) => (
            <span key={s.value} className={`px-2 py-1 rounded ${s.cls}`}>
              {s.label}: {counts[s.value]}
            </span>
          ))}
          <span className="px-2 py-1 rounded bg-muted text-muted-foreground">
            Unmarked: {counts.unmarked}
          </span>
        </div>
      </div>

      <Card className="p-0 overflow-hidden">
        {isLoading ? (
          <div className="p-4 space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Mark</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                    No employees found.
                  </TableCell>
                </TableRow>
              )}
              {filtered.map((e) => {
                const current = statusMap.get(e.id);
                return (
                  <TableRow key={e.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="text-xs">
                            {e.full_name.split(" ").map((s) => s[0]).join("").slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-medium">{e.full_name}</div>
                          <div className="text-xs text-muted-foreground">{e.employee_code}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {e.department?.name ?? "—"}
                    </TableCell>
                    <TableCell>
                      {current ? (
                        <span className="text-xs font-medium px-2 py-1 rounded bg-muted">
                          {STATUSES.find((s) => s.value === current)?.label ?? current}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1">
                        {STATUSES.map((s) => (
                          <Button
                            key={s.value}
                            size="sm"
                            variant={current === s.value ? "default" : "outline"}
                            className={current === s.value ? s.cls : ""}
                            disabled={mark.isPending}
                            onClick={() => mark.mutate({ employee_id: e.id, status: s.value })}
                          >
                            {s.label}
                          </Button>
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
