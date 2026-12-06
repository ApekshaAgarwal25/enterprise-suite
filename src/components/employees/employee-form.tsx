import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Upload, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { uploadEmployeeFile, signedUrl } from "@/lib/employee-photo";
import type { Database } from "@/integrations/supabase/types";

type Employee = Database["public"]["Tables"]["employees"]["Row"];
type EmploymentType = Database["public"]["Enums"]["employment_type"];
type EmploymentStatus = Database["public"]["Enums"]["employment_status"];

export type EmployeeFormValues = {
  full_name: string;
  employee_code: string;
  email: string;
  phone: string;
  hire_date: string;
  department_id: string;
  position: string;
  employment_type: EmploymentType;
  employment_status: EmploymentStatus;
  salary: string;
  address: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  photo_url: string | null;
};

const empty: EmployeeFormValues = {
  full_name: "", employee_code: "", email: "", phone: "", hire_date: "",
  department_id: "", position: "", employment_type: "full_time",
  employment_status: "active", salary: "", address: "",
  emergency_contact_name: "", emergency_contact_phone: "", photo_url: null,
};

export function EmployeeForm({ initial, employeeId }: { initial?: Employee; employeeId?: string }) {
  const navigate = useNavigate();
  const [values, setValues] = useState<EmployeeFormValues>(empty);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data: departments } = useQuery({
    queryKey: ["departments-options"],
    queryFn: async () => {
      const { data, error } = await supabase.from("departments").select("id, name").order("name");
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (initial) {
      setValues({
        full_name: initial.full_name,
        employee_code: initial.employee_code,
        email: initial.email ?? "",
        phone: initial.phone ?? "",
        hire_date: initial.hire_date ?? "",
        department_id: initial.department_id ?? "",
        position: initial.position ?? "",
        employment_type: initial.employment_type,
        employment_status: initial.employment_status,
        salary: initial.salary?.toString() ?? "",
        address: initial.address ?? "",
        emergency_contact_name: initial.emergency_contact_name ?? "",
        emergency_contact_phone: initial.emergency_contact_phone ?? "",
        photo_url: initial.photo_url,
      });
      signedUrl(initial.photo_url).then(setPhotoPreview);
    }
  }, [initial]);

  const set = <K extends keyof EmployeeFormValues>(k: K, v: EmployeeFormValues[K]) =>
    setValues((p) => ({ ...p, [k]: v }));

  async function handlePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const path = await uploadEmployeeFile(file, "photos");
      set("photo_url", path);
      setPhotoPreview(await signedUrl(path));
      toast.success("Photo uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!values.full_name.trim() || !values.employee_code.trim()) {
      toast.error("Full name and employee ID are required");
      return;
    }
    setSaving(true);
    const payload = {
      full_name: values.full_name.trim(),
      employee_code: values.employee_code.trim(),
      email: values.email || null,
      phone: values.phone || null,
      hire_date: values.hire_date || null,
      department_id: values.department_id || null,
      position: values.position || null,
      employment_type: values.employment_type,
      employment_status: values.employment_status,
      salary: values.salary ? Number(values.salary) : null,
      address: values.address || null,
      emergency_contact_name: values.emergency_contact_name || null,
      emergency_contact_phone: values.emergency_contact_phone || null,
      photo_url: values.photo_url,
    };
    try {
      if (employeeId) {
        const { error } = await supabase.from("employees").update(payload).eq("id", employeeId);
        if (error) throw error;
        toast.success("Employee updated");
        navigate({ to: "/employees/$id", params: { id: employeeId } });
      } else {
        const { data, error } = await supabase.from("employees").insert(payload).select("id").single();
        if (error) throw error;
        toast.success("Employee added");
        navigate({ to: "/employees/$id", params: { id: data.id } });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  const initialsLabel = values.full_name.split(" ").map((s) => s[0]).join("").slice(0, 2).toUpperCase() || "?";

  return (
    <form onSubmit={submit} className="space-y-6">
      <Card>
        <CardHeader><CardTitle className="text-base">Profile photo</CardTitle></CardHeader>
        <CardContent className="flex items-center gap-4">
          <Avatar className="h-20 w-20">
            <AvatarImage src={photoPreview ?? undefined} />
            <AvatarFallback>{initialsLabel}</AvatarFallback>
          </Avatar>
          <Label htmlFor="photo" className="cursor-pointer">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-md border bg-background hover:bg-accent text-sm">
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Upload photo
            </div>
            <input id="photo" type="file" accept="image/*" className="hidden" onChange={handlePhoto} disabled={uploading} />
          </Label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Basic info</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name *"><Input value={values.full_name} onChange={(e) => set("full_name", e.target.value)} required /></Field>
          <Field label="Employee ID *"><Input value={values.employee_code} onChange={(e) => set("employee_code", e.target.value)} required /></Field>
          <Field label="Email"><Input type="email" value={values.email} onChange={(e) => set("email", e.target.value)} /></Field>
          <Field label="Phone"><Input value={values.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
          <Field label="Date of joining"><Input type="date" value={values.hire_date} onChange={(e) => set("hire_date", e.target.value)} /></Field>
          <Field label="Designation"><Input value={values.position} onChange={(e) => set("position", e.target.value)} /></Field>
          <Field label="Department">
            <Select value={values.department_id || "none"} onValueChange={(v) => set("department_id", v === "none" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— Unassigned —</SelectItem>
                {departments?.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Employment type">
            <Select value={values.employment_type} onValueChange={(v) => set("employment_type", v as EmploymentType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="full_time">Full time</SelectItem>
                <SelectItem value="part_time">Part time</SelectItem>
                <SelectItem value="contract">Contract</SelectItem>
                <SelectItem value="intern">Intern</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Status">
            <Select value={values.employment_status} onValueChange={(v) => set("employment_status", v as EmploymentStatus)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="on_leave">On leave</SelectItem>
                <SelectItem value="terminated">Terminated</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Salary"><Input type="number" step="0.01" value={values.salary} onChange={(e) => set("salary", e.target.value)} /></Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Address & emergency</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Address" className="sm:col-span-2">
            <Textarea rows={3} value={values.address} onChange={(e) => set("address", e.target.value)} />
          </Field>
          <Field label="Emergency contact name"><Input value={values.emergency_contact_name} onChange={(e) => set("emergency_contact_name", e.target.value)} /></Field>
          <Field label="Emergency contact phone"><Input value={values.emergency_contact_phone} onChange={(e) => set("emergency_contact_phone", e.target.value)} /></Field>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => navigate({ to: "/employees" })}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          {employeeId ? "Save changes" : "Add employee"}
        </Button>
      </div>
    </form>
  );
}

function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
