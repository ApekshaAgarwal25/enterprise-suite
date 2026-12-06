import { RoleGuard } from "@/components/role-guard";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/attendance/balances")({
  head: () => ({ meta: [{ title: "Leave Balances · HR Suite" }] }),
  component: () => (<RoleGuard allow={["admin","hr"]}><BalancesPage /></RoleGuard>),
});

const TYPES = ["casual", "sick", "paid", "unpaid"] as const;

function BalancesPage() {
  const qc = useQueryClient();
  const { roles } = useAuth();
  const isAdmin = roles.includes("admin") || roles.includes("hr");
  const [year, setYear] = useState(new Date().getFullYear());
  const [search, setSearch] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["leave-balances", year],
    queryFn: async () => {
      const [empRes, balRes] = await Promise.all([
        supabase.from("employees").select("id, full_name, employee_code").order("full_name"),
        supabase.from("leave_balances").select("*").eq("year", year),
      ]);
      if (empRes.error) throw empRes.error;
      if (balRes.error) throw balRes.error;
      return { employees: empRes.data ?? [], balances: balRes.data ?? [] };
    },
  });

  const balMap = useMemo(() => {
    const m = new Map<string, { allocated: number; used: number }>();
    (data?.balances ?? []).forEach((b) =>
      m.set(`${b.employee_id}:${b.leave_type}`, { allocated: Number(b.allocated), used: Number(b.used) })
    );
    return m;
  }, [data]);

  const update = useMutation({
    mutationFn: async (vars: { employee_id: string; leave_type: (typeof TYPES)[number]; allocated: number }) => {
      const { error } = await supabase.from("leave_balances").upsert(
        { ...vars, year },
        { onConflict: "employee_id,leave_type,year" }
      );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["leave-balances", year] });
      toast.success("Saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return (data?.employees ?? []).filter(
      (e) => !q || e.full_name.toLowerCase().includes(q) || e.employee_code.toLowerCase().includes(q)
    );
  }, [data, search]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <label className="text-xs text-muted-foreground">Year</label>
          <Input
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value) || year)}
            className="w-28"
          />
        </div>
        <Input placeholder="Search employees…" value={search} onChange={(e) => setSearch(e.target.value)} className="w-64" />
      </div>

      <Card className="p-0 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              {TYPES.map((t) => (
                <TableHead key={t} className="capitalize">{t}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">Loading…</TableCell></TableRow>
            )}
            {filtered.map((e) => (
              <TableRow key={e.id}>
                <TableCell>
                  <div className="font-medium">{e.full_name}</div>
                  <div className="text-xs text-muted-foreground">{e.employee_code}</div>
                </TableCell>
                {TYPES.map((t) => {
                  const b = balMap.get(`${e.id}:${t}`) ?? { allocated: 0, used: 0 };
                  const remaining = b.allocated - b.used;
                  return (
                    <TableCell key={t}>
                      <div className="flex items-center gap-2">
                        {isAdmin ? (
                          <Input
                            type="number"
                            defaultValue={b.allocated}
                            className="w-20 h-8"
                            onBlur={(ev) => {
                              const v = Number(ev.target.value);
                              if (v !== b.allocated)
                                update.mutate({ employee_id: e.id, leave_type: t, allocated: v });
                            }}
                          />
                        ) : (
                          <span className="font-medium">{b.allocated}</span>
                        )}
                        <span className="text-xs text-muted-foreground">
                          used {b.used} · <span className={remaining < 0 ? "text-rose-600" : ""}>{remaining} left</span>
                        </span>
                      </div>
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
