import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/attendance/history")({
  head: () => ({ meta: [{ title: "Attendance History · HR Suite" }] }),
  component: HistoryPage,
});

const STATUS_COLORS: Record<string, string> = {
  present: "bg-emerald-500 text-white",
  absent: "bg-rose-500 text-white",
  half_day: "bg-amber-500 text-white",
  leave: "bg-indigo-500 text-white",
  late: "bg-orange-500 text-white",
};

const STATUS_LABEL: Record<string, string> = {
  present: "P", absent: "A", half_day: "H", leave: "L", late: "Lt",
};

function thisMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function HistoryPage() {
  const [month, setMonth] = useState(thisMonth());
  const [employeeId, setEmployeeId] = useState<string>("");

  const { data: employees } = useQuery({
    queryKey: ["history-employees"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("employees")
        .select("id, full_name, employee_code")
        .order("full_name");
      if (error) throw error;
      return data;
    },
  });

  const [year, monthNum] = month.split("-").map(Number);
  const start = `${month}-01`;
  const endDate = new Date(year, monthNum, 0);
  const end = `${month}-${String(endDate.getDate()).padStart(2, "0")}`;

  const { data: records } = useQuery({
    queryKey: ["history", employeeId, month],
    enabled: !!employeeId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("attendance")
        .select("date, status")
        .eq("employee_id", employeeId)
        .gte("date", start)
        .lte("date", end);
      if (error) throw error;
      return data;
    },
  });

  const { data: holidays } = useQuery({
    queryKey: ["history-holidays", month],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("holidays")
        .select("date, name")
        .gte("date", start)
        .lte("date", end);
      if (error) throw error;
      return data;
    },
  });

  const map = useMemo(() => {
    const m = new Map<string, string>();
    (records ?? []).forEach((r) => m.set(r.date, r.status));
    return m;
  }, [records]);
  const holidayMap = useMemo(() => {
    const m = new Map<string, string>();
    (holidays ?? []).forEach((h) => m.set(h.date, h.name));
    return m;
  }, [holidays]);

  const firstDow = new Date(year, monthNum - 1, 1).getDay();
  const totalDays = endDate.getDate();
  const cells: ({ day: number; date: string } | null)[] = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= totalDays; d++) {
    cells.push({
      day: d,
      date: `${month}-${String(d).padStart(2, "0")}`,
    });
  }

  const summary = useMemo(() => {
    const c: Record<string, number> = { present: 0, absent: 0, half_day: 0, leave: 0, late: 0 };
    (records ?? []).forEach((r) => {
      c[r.status] = (c[r.status] ?? 0) + 1;
    });
    return c;
  }, [records]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <label className="text-xs text-muted-foreground">Employee</label>
          <Select value={employeeId} onValueChange={setEmployeeId}>
            <SelectTrigger className="w-64">
              <SelectValue placeholder="Select employee" />
            </SelectTrigger>
            <SelectContent>
              {(employees ?? []).map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {e.full_name} ({e.employee_code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-xs text-muted-foreground">Month</label>
          <Input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="w-44"
          />
        </div>
      </div>

      {!employeeId ? (
        <Card className="p-8 text-center text-muted-foreground">
          Select an employee to view attendance history.
        </Card>
      ) : (
        <>
          <Card className="p-4">
            <div className="flex flex-wrap gap-2 text-xs mb-4">
              {Object.entries(summary).map(([k, v]) => (
                <span key={k} className={cn("px-2 py-1 rounded", STATUS_COLORS[k])}>
                  {k.replace("_", " ")}: {v}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-muted-foreground mb-2">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-2">
              {cells.map((cell, i) => {
                if (!cell) return <div key={i} />;
                const status = map.get(cell.date);
                const holiday = holidayMap.get(cell.date);
                return (
                  <div
                    key={i}
                    className={cn(
                      "aspect-square rounded border p-2 flex flex-col text-xs",
                      holiday && "border-blue-400 bg-blue-50",
                      status && STATUS_COLORS[status]
                    )}
                    title={holiday ?? status ?? ""}
                  >
                    <div className="font-semibold">{cell.day}</div>
                    <div className="mt-auto text-[10px] truncate">
                      {status ? STATUS_LABEL[status] : holiday ? "🎉" : ""}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
