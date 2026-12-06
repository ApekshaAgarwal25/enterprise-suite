import { useEffect, useState } from "react";
import { createFileRoute, Link, useParams, useNavigate, Outlet, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Pencil, Trash2, Mail, Phone, MapPin, Calendar, Briefcase, Building2, Upload, FileText, Plus, Download, Package, ClipboardList, CheckCircle, Clock, XCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { signedUrl, uploadEmployeeFile } from "@/lib/employee-photo";

export const Route = createFileRoute("/_authenticated/employees/$id")({
  ssr: false,
  head: () => ({ meta: [{ title: "Employee Profile · HR Suite" }] }),
  component: EmployeeIdLayout,
});

function EmployeeIdLayout() {
  const params = useParams({ from: "/_authenticated/employees/$id" });
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isEdit = pathname.endsWith("/edit");
  if (isEdit) return <Outlet />;
  return <ProfilePage />;
}

function ProfilePage() {
  const { id } = useParams({ from: "/_authenticated/employees/$id" });
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [photo, setPhoto] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["employee", id],
    queryFn: async () => {
      const [emp, dept, hist, docs] = await Promise.all([
        supabase.from("employees").select("*").eq("id", id).single(),
        supabase.from("departments").select("id, name"),
        supabase.from("employment_history").select("*").eq("employee_id", id).order("start_date", { ascending: false }),
        supabase.from("employee_documents").select("*").eq("employee_id", id).order("uploaded_at", { ascending: false }),
      ]);
      if (emp.error) throw emp.error;
      return { emp: emp.data, deptMap: new Map((dept.data ?? []).map((d) => [d.id, d.name])), history: hist.data ?? [], docs: docs.data ?? [] };
    },
  });

  useEffect(() => {
    if (data?.emp.photo_url) signedUrl(data.emp.photo_url).then(setPhoto);
  }, [data]);

  async function deleteEmployee() {
    const { error } = await supabase.from("employees").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Employee deleted");
    navigate({ to: "/employees" });
  }

  if (isLoading || !data) {
    return <div className="p-6 lg:p-8 max-w-5xl"><Skeleton className="h-96 w-full" /></div>;
  }

  const e = data.emp;
  const initials = e.full_name.split(" ").map((s) => s[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-5xl">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
                    <h1 className="text-3xl font-bold tracking-tight">Employee profile</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link to="/employees/$id/edit" params={{ id }}><Pencil className="h-4 w-4 mr-2" />Edit</Link>
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive"><Trash2 className="h-4 w-4 mr-2" />Delete</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete {e.full_name}?</AlertDialogTitle>
                <AlertDialogDescription>This permanently removes the employee record and all related history and documents.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={deleteEmployee}>Delete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      <Card>
        <CardContent className="pt-6 flex flex-wrap gap-6 items-start">
          <Avatar className="h-24 w-24">
            <AvatarImage src={photo ?? undefined} />
            <AvatarFallback className="text-xl">{initials}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-[240px] space-y-2">
            <div className="flex items-center flex-wrap gap-3">
              <h2 className="text-2xl font-semibold">{e.full_name}</h2>
              <Badge variant={e.employment_status === "active" ? "default" : "secondary"} className="capitalize">{e.employment_status.replace("_", " ")}</Badge>
              <Badge variant="outline" className="capitalize">{e.employment_type.replace("_", " ")}</Badge>
            </div>
            <p className="text-muted-foreground">{e.position ?? "—"} {e.department_id && <>· {data.deptMap.get(e.department_id)}</>}</p>
            <p className="text-xs font-mono text-muted-foreground">ID {e.employee_code}</p>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="history">Employment history</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="it-assets">IT Assets</TabsTrigger>
        </TabsList>

        <TabsContent value="details" className="mt-4">
          <Card>
            <CardContent className="pt-6 grid gap-4 sm:grid-cols-2">
              <Info icon={Mail} label="Email" value={e.email} />
              <Info icon={Phone} label="Phone" value={e.phone} />
              <Info icon={Calendar} label="Date of joining" value={e.hire_date} />
              <Info icon={Briefcase} label="Designation" value={e.position} />
              <Info icon={Building2} label="Department" value={e.department_id ? data.deptMap.get(e.department_id) : null} />
              <Info icon={Briefcase} label="Salary" value={e.salary ? `₹${Number(e.salary).toLocaleString("en-IN")}` : null} />
              <Info icon={MapPin} label="Address" value={e.address} className="sm:col-span-2" />
              <Info icon={Phone} label="Emergency contact" value={[e.emergency_contact_name, e.emergency_contact_phone].filter(Boolean).join(" · ") || null} className="sm:col-span-2" />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <HistorySection employeeId={id} history={data.history} onChange={() => qc.invalidateQueries({ queryKey: ["employee", id] })} />
        </TabsContent>

        <TabsContent value="documents" className="mt-4">
          <DocumentsSection employeeId={id} docs={data.docs} onChange={() => qc.invalidateQueries({ queryKey: ["employee", id] })} />
        </TabsContent>
        <TabsContent value="it-assets" className="mt-4">
          <ITAssetsTab employeeName={e.full_name} />
        </TabsContent>

        
      </Tabs>
    </div>
  );
}

function Info({ icon: Icon, label, value, className = "" }: { icon: typeof Mail; label: string; value: string | null | undefined; className?: string }) {
  return (
    <div className={`flex items-start gap-3 ${className}`}>
      <Icon className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
      <div className="min-w-0">
        <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
        <div className="text-sm">{value || <span className="text-muted-foreground">—</span>}</div>
      </div>
    </div>
  );
}

function HistorySection({ employeeId, history, onChange }: { employeeId: string; history: any[]; onChange: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", department: "", start_date: "", end_date: "", notes: "" });

  async function add() {
    if (!form.title.trim()) return toast.error("Title required");
    const { error } = await supabase.from("employment_history").insert({
      employee_id: employeeId,
      title: form.title.trim(),
      department: form.department || null,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      notes: form.notes || null,
    });
    if (error) return toast.error(error.message);
    toast.success("History added");
    setForm({ title: "", department: "", start_date: "", end_date: "", notes: "" });
    setOpen(false);
    onChange();
  }

  async function remove(id: string) {
    const { error } = await supabase.from("employment_history").delete().eq("id", id);
    if (error) return toast.error(error.message);
    onChange();
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Employment history</CardTitle>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" />Add entry</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Add history entry</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Title *</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
              <div><Label>Department</Label><Input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Start</Label><Input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></div>
                <div><Label>End</Label><Input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></div>
              </div>
              <div><Label>Notes</Label><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            </div>
            <DialogFooter><Button onClick={add}>Save</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">No employment history yet.</p>
        ) : (
          <ul className="space-y-3">
            {history.map((h) => (
              <li key={h.id} className="flex items-start justify-between border-l-2 border-primary/30 pl-3">
                <div>
                  <div className="font-medium">{h.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {h.department ?? "—"} · {h.start_date ?? "?"} → {h.end_date ?? "Present"}
                  </div>
                  {h.notes && <div className="text-sm mt-1">{h.notes}</div>}
                </div>
                <Button variant="ghost" size="icon" onClick={() => remove(h.id)}><Trash2 className="h-4 w-4" /></Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function DocumentsSection({ employeeId, docs, onChange }: { employeeId: string; docs: any[]; onChange: () => void }) {
  const [uploading, setUploading] = useState(false);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const path = await uploadEmployeeFile(file, `documents/${employeeId}`);
      const { error } = await supabase.from("employee_documents").insert({
        employee_id: employeeId, name: file.name, doc_type: file.type, file_url: path,
      });
      if (error) throw error;
      toast.success("Document uploaded");
      onChange();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function download(path: string, name: string) {
    const url = await signedUrl(path);
    if (!url) return toast.error("Unable to download");
    const a = document.createElement("a");
    a.href = url; a.download = name; a.target = "_blank"; a.click();
  }

  async function remove(id: string) {
    const { error } = await supabase.from("employee_documents").delete().eq("id", id);
    if (error) return toast.error(error.message);
    onChange();
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Documents</CardTitle>
        <Label htmlFor="doc-upload" className="cursor-pointer">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-primary text-primary-foreground text-sm hover:opacity-90">
            <Upload className="h-4 w-4" />{uploading ? "Uploading…" : "Upload"}
          </div>
          <input id="doc-upload" type="file" className="hidden" onChange={handleUpload} disabled={uploading} />
        </Label>
      </CardHeader>
      <CardContent>
        {docs.length === 0 ? (
          <p className="text-sm text-muted-foreground">No documents uploaded.</p>
        ) : (
          <ul className="divide-y">
            {docs.map((d) => (
              <li key={d.id} className="flex items-center justify-between py-2">
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{d.name}</div>
                    <div className="text-xs text-muted-foreground">{new Date(d.uploaded_at).toLocaleDateString()}</div>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => download(d.file_url, d.name)}><Download className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" onClick={() => remove(d.id)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function ITAssetsTab({ employeeName }: { employeeName: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["employee-it-assets", employeeName],
    queryFn: async () => {
      const [assetsRes, requestsRes] = await Promise.all([
        (supabase as any)
          .from("assets")
          .select("*, category:asset_categories(name), location:locations(name)")
          .eq("assigned_to", employeeName),
        (supabase as any)
          .from("asset_requests")
          .select("*")
          .eq("requested_by", employeeName)
          .order("created_at", { ascending: false }),
      ]);
      return {
        assets: assetsRes.data || [],
        requests: requestsRes.data || [],
      };
    },
    enabled: !!employeeName,
  });

  const statusColors: Record<string, string> = {
    Available: "bg-green-100 text-green-800",
    Assigned: "bg-blue-100 text-blue-800",
    "Under Repair": "bg-yellow-100 text-yellow-800",
    Retired: "bg-gray-100 text-gray-800",
    Lost: "bg-red-100 text-red-800",
  };

  const requestStatusColors: Record<string, string> = {
    Pending: "bg-yellow-100 text-yellow-800",
    Approved: "bg-green-100 text-green-800",
    Rejected: "bg-red-100 text-red-800",
    Fulfilled: "bg-blue-100 text-blue-800",
    Closed: "bg-gray-100 text-gray-800",
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="pt-6 space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Package className="h-4 w-4" /> Assigned Assets
            <span className="text-xs font-normal text-muted-foreground ml-1">({data?.assets.length ?? 0})</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {(data?.assets.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground">No assets currently assigned to {employeeName}.</p>
          ) : (
            <div className="space-y-3">
              {data!.assets.map((asset: any) => (
                <div key={asset.id} className="flex items-start justify-between p-3 rounded-lg border bg-gray-50/50">
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-blue-50 rounded-lg mt-0.5">
                      <Package className="h-4 w-4 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-medium text-sm">{asset.name}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {asset.asset_id} · {asset.category?.name || "Uncategorized"}
                        {asset.brand && ` · ${asset.brand}`}
                        {asset.model && ` ${asset.model}`}
                      </p>
                      {asset.location?.name && (
                        <p className="text-xs text-muted-foreground">📍 {asset.location.name}</p>
                      )}
                      {asset.assigned_date && (
                        <p className="text-xs text-muted-foreground">
                          Assigned: {new Date(asset.assigned_date).toLocaleDateString("en-IN")}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className={`px-2 py-1 text-xs font-medium rounded-full ${statusColors[asset.status] ?? "bg-gray-100 text-gray-800"}`}>
                    {asset.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ClipboardList className="h-4 w-4" /> Asset Request History
            <span className="text-xs font-normal text-muted-foreground ml-1">({data?.requests.length ?? 0})</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {(data?.requests.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground">No asset requests found for {employeeName}.</p>
          ) : (
            <div className="space-y-3">
              {data!.requests.map((req: any) => (
                <div key={req.id} className="flex items-start justify-between p-3 rounded-lg border bg-gray-50/50">
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-purple-50 rounded-lg mt-0.5">
                      {req.status === "Fulfilled" || req.status === "Approved" ? (
                        <CheckCircle className="h-4 w-4 text-green-600" />
                      ) : req.status === "Rejected" ? (
                        <XCircle className="h-4 w-4 text-red-600" />
                      ) : (
                        <Clock className="h-4 w-4 text-yellow-600" />
                      )}
                    </div>
                    <div>
                      <p className="font-medium text-sm">{req.request_id}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {req.request_type} · {req.asset_category || "Not specified"}
                        {req.specific_model && ` (${req.specific_model})`}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(req.created_at).toLocaleDateString("en-IN")}
                        {req.priority && ` · ${req.priority} priority`}
                      </p>
                    </div>
                  </div>
                  <span className={`px-2 py-1 text-xs font-medium rounded-full ${requestStatusColors[req.status] ?? "bg-gray-100 text-gray-800"}`}>
                    {req.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
