import { RoleGuard } from "@/components/role-guard";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { calcPayroll, defaultPF, formatCurrency } from "@/lib/payroll";

export const Route = createFileRoute("/_authenticated/payroll/structures")({
    component: () => (<RoleGuard allow={["admin","hr"]}><StructuresPage /></RoleGuard>),
});

type Row = {
  id: string;
  full_name: string;
  employee_code: string | null;
  structure: {
    id: string;
    basic: number;
    hra: number;
    transport_allowance: number;
    other_allowances: number;
    pf_deduction: number;
    tds_deduction: number;
    professional_tax: number;
  } | null;
};

function StructuresPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["payroll", "structures"],
    queryFn: async (): Promise<Row[]> => {
      const { data: emps, error } = await supabase
        .from("employees")
        .select("id, full_name, employee_code")
        .order("full_name");
      if (error) throw error;
      const { data: structs } = await supabase.from("salary_structures").select("*");
      const map = new Map((structs ?? []).map((s) => [s.employee_id, s]));
      return (emps ?? []).map((e) => ({
        ...e,
        structure: (map.get(e.id) as Row["structure"]) ?? null,
      }));
    },
  });

  const [editing, setEditing] = useState<Row | null>(null);

  return (
    <div className="space-y-4">
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Basic</TableHead>
              <TableHead>HRA</TableHead>
              <TableHead>Transport</TableHead>
              <TableHead>Other</TableHead>
              <TableHead>Deductions</TableHead>
              <TableHead>Net</TableHead>
              <TableHead className="w-20"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                  Loading…
                </TableCell>
              </TableRow>
            )}
            {data?.map((r) => {
              const s = r.structure;
              const calc = s ? calcPayroll(s) : null;
              return (
                <TableRow key={r.id}>
                  <TableCell>
                    <div className="font-medium">{r.full_name}</div>
                    <div className="text-xs text-muted-foreground">{r.employee_code}</div>
                  </TableCell>
                  <TableCell>{s ? formatCurrency(s.basic) : "—"}</TableCell>
                  <TableCell>{s ? formatCurrency(s.hra) : "—"}</TableCell>
                  <TableCell>{s ? formatCurrency(s.transport_allowance) : "—"}</TableCell>
                  <TableCell>{s ? formatCurrency(s.other_allowances) : "—"}</TableCell>
                  <TableCell>{calc ? formatCurrency(calc.deductions) : "—"}</TableCell>
                  <TableCell className="font-semibold">
                    {calc ? formatCurrency(calc.net_pay) : "—"}
                  </TableCell>
                  <TableCell>
                    <Button size="sm" variant="ghost" onClick={() => setEditing(r)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
            {data && data.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                  No employees yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <StructureDialog
        row={editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          qc.invalidateQueries({ queryKey: ["payroll"] });
          setEditing(null);
        }}
      />
    </div>
  );
}

function StructureDialog({
  row,
  onClose,
  onSaved,
}: {
  row: Row | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const s = row?.structure;
  const [form, setForm] = useState({
    basic: s?.basic ?? 0,
    hra: s?.hra ?? 0,
    transport_allowance: s?.transport_allowance ?? 0,
    other_allowances: s?.other_allowances ?? 0,
    pf_deduction: s?.pf_deduction ?? 0,
    tds_deduction: s?.tds_deduction ?? 0,
    professional_tax: s?.professional_tax ?? 0,
  });
  const [saving, setSaving] = useState(false);

  // Re-init when row changes
  const key = row?.id ?? "";
  return (
    <Dialog open={!!row} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Salary structure — {row?.full_name}</DialogTitle>
        </DialogHeader>
        <StructureForm
          key={key}
          initial={{
            basic: Number(s?.basic ?? 0),
            hra: Number(s?.hra ?? 0),
            transport_allowance: Number(s?.transport_allowance ?? 0),
            other_allowances: Number(s?.other_allowances ?? 0),
            pf_deduction: Number(s?.pf_deduction ?? 0),
            tds_deduction: Number(s?.tds_deduction ?? 0),
            professional_tax: Number(s?.professional_tax ?? 0),
          }}
          onSubmit={async (values) => {
            if (!row) return;
            setSaving(true);
            const { error } = await supabase
              .from("salary_structures")
              .upsert(
                { employee_id: row.id, ...values },
                { onConflict: "employee_id" },
              );
            setSaving(false);
            if (error) toast.error(error.message);
            else {
              toast.success("Salary structure saved");
              onSaved();
            }
          }}
          saving={saving}
        />
      </DialogContent>
    </Dialog>
  );
}

function StructureForm({
  initial,
  onSubmit,
  saving,
}: {
  initial: Record<string, number>;
  onSubmit: (v: any) => void;
  saving: boolean;
}) {
  const [v, setV] = useState(initial);
  const totals = calcPayroll(v as any);
  const set = (k: string, val: string) =>
    setV((p) => ({ ...p, [k]: Number(val || 0) }));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(v);
      }}
      className="space-y-4"
    >
      <div className="grid grid-cols-2 gap-4">
        <Field label="Basic salary" value={v.basic} onChange={(val) => set("basic", val)} />
        <Field label="HRA" value={v.hra} onChange={(val) => set("hra", val)} />
        <Field
          label="Transport allowance"
          value={v.transport_allowance}
          onChange={(val) => set("transport_allowance", val)}
        />
        <Field
          label="Other allowances"
          value={v.other_allowances}
          onChange={(val) => set("other_allowances", val)}
        />
        <div className="space-y-1">
          <Field
            label="PF deduction (12% of basic)"
            value={v.pf_deduction}
            onChange={(val) => set("pf_deduction", val)}
          />
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0 text-xs"
            onClick={() => setV((p) => ({ ...p, pf_deduction: defaultPF(p.basic) }))}
          >
            Auto-calc from basic
          </Button>
        </div>
        <Field
          label="TDS deduction"
          value={v.tds_deduction}
          onChange={(val) => set("tds_deduction", val)}
        />
        <Field
          label="Professional tax"
          value={v.professional_tax}
          onChange={(val) => set("professional_tax", val)}
        />
      </div>
      <div className="grid grid-cols-3 gap-4 p-4 rounded-md bg-muted/50 text-sm">
        <div>
          <div className="text-muted-foreground">Gross</div>
          <div className="font-semibold">{formatCurrency(totals.gross)}</div>
        </div>
        <div>
          <div className="text-muted-foreground">Deductions</div>
          <div className="font-semibold">{formatCurrency(totals.deductions)}</div>
        </div>
        <div>
          <div className="text-muted-foreground">Net pay</div>
          <div className="font-semibold text-primary">{formatCurrency(totals.net_pay)}</div>
        </div>
      </div>
      <DialogFooter>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input
        type="number"
        min={0}
        step="0.01"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
