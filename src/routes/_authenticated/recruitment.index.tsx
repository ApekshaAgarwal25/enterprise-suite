import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/recruitment/")({
  component: JobsPage,
});

type FormState = {
  id?: string;
  title: string;
  department_id: string | null;
  location: string;
  employment_type: "full_time" | "part_time" | "contract" | "intern";
  status: "open" | "closed" | "on_hold";
  openings: number;
  description: string;
};

const empty: FormState = {
  title: "",
  department_id: null,
  location: "",
  employment_type: "full_time",
  status: "open",
  openings: 1,
  description: "",
};

const typeLabel: Record<string, string> = {
  full_time: "Full time", part_time: "Part time", contract: "Contract", intern: "Intern",
};

function JobsPage() {
  const qc = useQueryClient();
  const { roles } = useAuth();
  const canEdit = roles.some((r) => ["admin", "hr", "recruiter"].includes(r));
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(empty);

  const { data: jobs, isLoading } = useQuery({
    queryKey: ["job_postings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("job_postings")
        .select("*, departments(name)")
        .order("posted_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: departments } = useQuery({
    queryKey: ["departments"],
    queryFn: async () => {
      const { data, error } = await supabase.from("departments").select("id,name").order("name");
      if (error) throw error;
      return data;
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!form.title.trim()) throw new Error("Title required");
      const payload = {
        title: form.title.trim(),
        department_id: form.department_id,
        location: form.location.trim() || null,
        employment_type: form.employment_type,
        status: form.status,
        openings: Number(form.openings) || 1,
        description: form.description.trim() || null,
      };
      if (form.id) {
        const { error } = await supabase.from("job_postings").update(payload).eq("id", form.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("job_postings").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["job_postings"] });
      toast.success(form.id ? "Job updated" : "Job created");
      setOpen(false);
      setForm(empty);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("job_postings").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["job_postings"] });
      toast.success("Job removed");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const openEdit = (j: NonNullable<typeof jobs>[number]) => {
    setForm({
      id: j.id,
      title: j.title,
      department_id: j.department_id,
      location: j.location ?? "",
      employment_type: j.employment_type,
      status: j.status,
      openings: j.openings,
      description: j.description ?? "",
    });
    setOpen(true);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="text-sm text-muted-foreground">All job openings</div>
        {canEdit && (
          <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setForm(empty); }}>
            <DialogTrigger asChild>
              <Button onClick={() => setForm(empty)}>
                <Plus className="h-4 w-4 mr-2" />Create job
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{form.id ? "Edit job" : "Create job"}</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-muted-foreground">Title</label>
                  <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-muted-foreground">Department</label>
                    <Select
                      value={form.department_id ?? "none"}
                      onValueChange={(v) => setForm({ ...form, department_id: v === "none" ? null : v })}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">—</SelectItem>
                        {(departments ?? []).map((d) => (
                          <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Location</label>
                    <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs text-muted-foreground">Type</label>
                    <Select value={form.employment_type} onValueChange={(v) => setForm({ ...form, employment_type: v as FormState["employment_type"] })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="full_time">Full time</SelectItem>
                        <SelectItem value="part_time">Part time</SelectItem>
                        <SelectItem value="contract">Contract</SelectItem>
                        <SelectItem value="intern">Intern</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Status</label>
                    <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as FormState["status"] })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="open">Open</SelectItem>
                        <SelectItem value="on_hold">On hold</SelectItem>
                        <SelectItem value="closed">Closed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Openings</label>
                    <Input type="number" min={1} value={form.openings}
                      onChange={(e) => setForm({ ...form, openings: parseInt(e.target.value) || 1 })} />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Description</label>
                  <Textarea rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={() => save.mutate()} disabled={save.isPending}>
                  {form.id ? "Save" : "Create"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <Card className="p-0 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Openings</TableHead>
              <TableHead>Status</TableHead>
              {canEdit && <TableHead className="text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow><TableCell colSpan={7} className="text-center py-6 text-muted-foreground">Loading…</TableCell></TableRow>
            )}
            {!isLoading && (jobs ?? []).length === 0 && (
              <TableRow><TableCell colSpan={7} className="text-center py-6 text-muted-foreground">No jobs yet.</TableCell></TableRow>
            )}
            {(jobs ?? []).map((j) => (
              <TableRow key={j.id}>
                <TableCell className="font-medium">{j.title}</TableCell>
                <TableCell>{(j as { departments: { name: string } | null }).departments?.name ?? "—"}</TableCell>
                <TableCell>{j.location ?? "—"}</TableCell>
                <TableCell>{typeLabel[j.employment_type]}</TableCell>
                <TableCell>{j.openings}</TableCell>
                <TableCell>
                  <Badge variant={j.status === "open" ? "default" : j.status === "closed" ? "secondary" : "outline"}>
                    {j.status.replace("_", " ")}
                  </Badge>
                </TableCell>
                {canEdit && (
                  <TableCell className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => openEdit(j)}><Pencil className="h-4 w-4" /></Button>
                    <Button size="sm" variant="ghost" onClick={() => remove.mutate(j.id)}><Trash2 className="h-4 w-4" /></Button>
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
