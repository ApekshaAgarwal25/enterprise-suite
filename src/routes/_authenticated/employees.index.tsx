import { useMemo, useState, useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search, Eye, Pencil, Building2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { signedUrlMap } from "@/lib/employee-photo";

export const Route = createFileRoute("/_authenticated/employees/")({
  head: () => ({ meta: [{ title: "Employees · HR Suite" }] }),
  component: EmployeesPage,
});

async function fetchEmployees() {
  const [empRes, deptRes] = await Promise.all([
    supabase.from("employees").select("*").order("full_name"),
    supabase.from("departments").select("id, name").order("name"),
  ]);
  if (empRes.error) throw empRes.error;
  if (deptRes.error) throw deptRes.error;
  return { employees: empRes.data ?? [], departments: deptRes.data ?? [] };
}

function initials(name: string) {
  return name.split(" ").map((s) => s[0]).join("").slice(0, 2).toUpperCase();
}

function EmployeesPage() {
  const { data, isLoading } = useQuery({ queryKey: ["employees-list"], queryFn: fetchEmployees });
  const [q, setQ] = useState("");
  const [dept, setDept] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");
  const [urls, setUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!data?.employees) return;
    signedUrlMap(data.employees.map((e) => e.photo_url)).then(setUrls);
  }, [data]);

  const deptMap = useMemo(
    () => new Map((data?.departments ?? []).map((d) => [d.id, d.name])),
    [data],
  );

  const filtered = useMemo(() => {
    const list = data?.employees ?? [];
    const query = q.trim().toLowerCase();
    return list.filter((e) => {
      if (dept !== "all" && e.department_id !== dept) return false;
      if (status !== "all" && e.employment_status !== status) return false;
      if (query) {
        const hay = [e.full_name, e.employee_code, e.email, e.position, e.phone]
          .filter(Boolean).join(" ").toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [data, q, dept, status]);

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Employees</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {filtered.length} of {data?.employees.length ?? 0} people
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link to="/employees/departments"><Building2 className="h-4 w-4 mr-2" />Departments</Link>
          </Button>
          <Button asChild>
            <Link to="/employees/new"><Plus className="h-4 w-4 mr-2" />Add Employee</Link>
          </Button>
        </div>
      </div>

      <Card className="p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, ID, email, role…"
            className="pl-9"
          />
        </div>
        <Select value={dept} onValueChange={setDept}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Department" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All departments</SelectItem>
            {data?.departments.map((d) => (
              <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="on_leave">On leave</SelectItem>
            <SelectItem value="terminated">Terminated</SelectItem>
          </SelectContent>
        </Select>
      </Card>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12"></TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Employee ID</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Designation</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && Array.from({ length: 5 }).map((_, i) => (
              <TableRow key={i}><TableCell colSpan={9}><Skeleton className="h-8 w-full" /></TableCell></TableRow>
            ))}
            {!isLoading && filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-sm text-muted-foreground py-10">
                  No employees match your filters.
                </TableCell>
              </TableRow>
            )}
            {filtered.map((e) => (
              <TableRow key={e.id}>
                <TableCell>
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={e.photo_url ? urls[e.photo_url] : undefined} alt={e.full_name} />
                    <AvatarFallback className="text-xs">{initials(e.full_name)}</AvatarFallback>
                  </Avatar>
                </TableCell>
                <TableCell className="font-medium">{e.full_name}</TableCell>
                <TableCell className="font-mono text-xs">{e.employee_code}</TableCell>
                <TableCell>{e.department_id ? deptMap.get(e.department_id) : <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell>{e.position ?? <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell className="text-sm">{e.email ?? "—"}</TableCell>
                <TableCell className="text-sm">{e.phone ?? "—"}</TableCell>
                <TableCell>
                  <Badge variant={e.employment_status === "active" ? "default" : "secondary"} className="capitalize">
                    {e.employment_status.replace("_", " ")}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="icon" asChild>
                    <Link to="/employees/$id" params={{ id: e.id }}><Eye className="h-4 w-4" /></Link>
                  </Button>
                  <Button variant="ghost" size="icon" asChild>
                    <Link to="/employees/$id/edit" params={{ id: e.id }}><Pencil className="h-4 w-4" /></Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
