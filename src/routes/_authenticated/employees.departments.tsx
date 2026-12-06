import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/employees/departments")({
  head: () => ({ meta: [{ title: "Departments · HR Suite" }] }),
  component: DepartmentsPage,
});

type Dept = { id: string; name: string; description: string | null };

function DepartmentsPage() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Dept | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", description: "" });

  const { data, isLoading } = useQuery({
    queryKey: ["departments-manage"],
    queryFn: async () => {
      const [d, e] = await Promise.all([
        supabase.from("departments").select("*").order("name"),
        supabase.from("employees").select("department_id"),
      ]);
      if (d.error) throw d.error;
      const counts = new Map<string, number>();
      (e.data ?? []).forEach((r) => r.department_id && counts.set(r.department_id, (counts.get(r.department_id) ?? 0) + 1));
      return { departments: d.data ?? [], counts };
    },
  });

  function openNew() {
    setEditing(null);
    setForm({ name: "", description: "" });
    setOpen(true);
  }
  function openEdit(d: Dept) {
    setEditing(d);
    setForm({ name: d.name, description: d.description ?? "" });
    setOpen(true);
  }

  async function save() {
    if (!form.name.trim()) return toast.error("Name required");
    const payload = { name: form.name.trim(), description: form.description || null };
    const { error } = editing
      ? await supabase.from("departments").update(payload).eq("id", editing.id)
      : await supabase.from("departments").insert(payload);
    if (error) return toast.error(error.message);
    toast.success(editing ? "Department updated" : "Department added");
    setOpen(false);
    qc.invalidateQueries({ queryKey: ["departments-manage"] });
  }

  async function remove(id: string) {
    const { error } = await supabase.from("departments").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Department deleted");
    qc.invalidateQueries({ queryKey: ["departments-manage"] });
  }

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/employees"><ArrowLeft className="h-4 w-4" /></Link>
          </Button>
          <h1 className="text-3xl font-bold tracking-tight">Departments</h1>
        </div>
        <Button onClick={openNew}><Plus className="h-4 w-4 mr-2" />Add department</Button>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {data?.departments.map((d) => (
            <Card key={d.id}>
              <CardHeader className="flex flex-row items-start justify-between pb-2">
                <div>
                  <CardTitle className="text-base">{d.name}</CardTitle>
                  <p className="text-xs text-muted-foreground mt-1">{data.counts.get(d.id) ?? 0} employees</p>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => openEdit(d)}><Pencil className="h-4 w-4" /></Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild><Button variant="ghost" size="icon"><Trash2 className="h-4 w-4" /></Button></AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete {d.name}?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Employees assigned to this department will become unassigned. This cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => remove(d.id)}>Delete</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </CardHeader>
              {d.description && (
                <CardContent className="pt-0 text-sm text-muted-foreground">{d.description}</CardContent>
              )}
            </Card>
          ))}
          {data?.departments.length === 0 && (
            <p className="text-sm text-muted-foreground">No departments yet.</p>
          )}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit department" : "Add department"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><Label>Description</Label><Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save}>{editing ? "Save" : "Add"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
