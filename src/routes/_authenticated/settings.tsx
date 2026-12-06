import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Building2, Clock, Calendar, Wallet, Users, Package, MapPin, Plus, Edit2, Trash2, X, Save, LayoutGrid } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { RoleGuard } from "@/components/role-guard";

export const Route = createFileRoute("/_authenticated/settings")({
  component: () => <RoleGuard allow={["admin"]}><SettingsPage /></RoleGuard>,
});

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const ROLES = ["admin", "hr", "manager", "recruiter", "employee"] as const;

function SettingsPage() {
  const qc = useQueryClient();

  const { data: settings, isLoading } = useQuery({
    queryKey: ["company-settings"],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("company_settings").select("*").maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: users } = useQuery({
    queryKey: ["all-users-roles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("user_id, role");
      if (error) throw error;
      const { data: profiles } = await supabase
        .from("employees")
        .select("id, full_name, email");
      return (data ?? []).map((u) => ({
        ...u,
        name: profiles?.find((p) => p.id === u.user_id)?.full_name ?? u.user_id,
        email: profiles?.find((p) => p.id === u.user_id)?.email ?? "",
      }));
    },
  });

  const updateSettings = useMutation({
    mutationFn: async (payload: any) => {
      const { error } = await supabase
        .from("company_settings" as any)
        .update({ ...payload, updated_at: new Date().toISOString() })
        .eq("id", settings?.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["company-settings"] });
      toast.success("Settings saved!");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <div className="p-8 text-muted-foreground">Loading...</div>;

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-4xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground mt-1">Manage your organization settings.</p>
      </div>

      <Tabs defaultValue="company">
        <TabsList>
          <TabsTrigger value="company"><Building2 className="h-4 w-4 mr-2" />Company</TabsTrigger>
          <TabsTrigger value="working-hours"><Clock className="h-4 w-4 mr-2" />Working Hours</TabsTrigger>
          <TabsTrigger value="leave"><Calendar className="h-4 w-4 mr-2" />Leave Policy</TabsTrigger>
          <TabsTrigger value="roles"><Users className="h-4 w-4 mr-2" />Roles & Users</TabsTrigger>
          <TabsTrigger value="it-assets"><Package className="h-4 w-4 mr-2" />IT Assets</TabsTrigger>
        </TabsList>

        {/* Company Profile */}
        <TabsContent value="company" className="mt-4">
          <CompanyForm settings={settings} onSave={(p: any) => updateSettings.mutate(p)} saving={updateSettings.isPending} />
        </TabsContent>

        {/* Working Hours */}
        <TabsContent value="working-hours" className="mt-4">
          <WorkingHoursForm settings={settings} onSave={(p: any) => updateSettings.mutate(p)} saving={updateSettings.isPending} />
        </TabsContent>

        {/* Leave Policy */}
        <TabsContent value="leave" className="mt-4">
          <LeaveForm settings={settings} onSave={(p: any) => updateSettings.mutate(p)} saving={updateSettings.isPending} onApply={async (form: any) => {
  await supabase.from("leave_balances").update({ allocated: form.casual_leave_days }).eq("leave_type", "casual");
  await supabase.from("leave_balances").update({ allocated: form.sick_leave_days }).eq("leave_type", "sick");
  await supabase.from("leave_balances").update({ allocated: form.paid_leave_days }).eq("leave_type", "paid");
  await supabase.from("leave_balances").update({ allocated: form.unpaid_leave_days }).eq("leave_type", "unpaid");
  toast.success("Leave balances updated for all employees!");
  qc.invalidateQueries({ queryKey: ["leave-balances"] });
}} />
        </TabsContent>

        {/* Roles & Users */}
        <TabsContent value="roles" className="mt-4">
          <RolesSection users={users ?? []} onRefresh={() => qc.invalidateQueries({ queryKey: ["all-users-roles"] })} />
        </TabsContent>

        {/* IT Assets Settings */}
        <TabsContent value="it-assets" className="mt-4">
          <ITAssetSettingsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function CompanyForm({ settings, onSave, saving }: any) {
  const [form, setForm] = useState({
    company_name: "", address: "", website: "", industry: "", company_size: "",
  });

  useEffect(() => {
    if (settings) setForm({
      company_name: settings.company_name ?? "",
      address: settings.address ?? "",
      website: settings.website ?? "",
      industry: settings.industry ?? "",
      company_size: settings.company_size ?? "",
    });
  }, [settings]);

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Company Profile</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Company Name</Label>
            <Input value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Industry</Label>
            <Input value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} placeholder="e.g. Technology" />
          </div>
          <div className="space-y-1.5">
            <Label>Website</Label>
            <Input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://..." />
          </div>
          <div className="space-y-1.5">
            <Label>Company Size</Label>
            <Select value={form.company_size} onValueChange={(v) => setForm({ ...form, company_size: v })}>
              <SelectTrigger><SelectValue placeholder="Select size" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="1-10">1-10 employees</SelectItem>
                <SelectItem value="11-50">11-50 employees</SelectItem>
                <SelectItem value="51-200">51-200 employees</SelectItem>
                <SelectItem value="201-500">201-500 employees</SelectItem>
                <SelectItem value="500+">500+ employees</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Address</Label>
            <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Office address" />
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={async () => {
            const { error } = await supabase.from("leave_balances").update({ allocated: (form as any).casual_leave_days }).eq("leave_type", "casual");
            await supabase.from("leave_balances").update({ allocated: (form as any).sick_leave_days }).eq("leave_type", "sick");
            await supabase.from("leave_balances").update({ allocated: (form as any).paid_leave_days }).eq("leave_type", "paid");
            await supabase.from("leave_balances").update({ allocated: (form as any).unpaid_leave_days }).eq("leave_type", "unpaid");
            if (!error) toast.success("Leave balances updated for all employees!");
          }}>
            Apply to all employees
          </Button>
          <Button onClick={() => onSave(form)} disabled={saving}>
            {saving ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function WorkingHoursForm({ settings, onSave, saving }: any) {
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("18:00");
  const [workingDays, setWorkingDays] = useState<string[]>(["monday","tuesday","wednesday","thursday","friday"]);

  useEffect(() => {
    if (settings) {
      setStartTime(settings.work_start_time?.slice(0, 5) ?? "09:00");
      setEndTime(settings.work_end_time?.slice(0, 5) ?? "18:00");
      setWorkingDays(settings.working_days ?? ["monday","tuesday","wednesday","thursday","friday"]);
    }
  }, [settings]);

  const toggleDay = (day: string) => {
    setWorkingDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Working Hours</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Start Time</Label>
            <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>End Time</Label>
            <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </div>
        </div>
        <div className="space-y-2">
          <Label>Working Days</Label>
          <div className="flex flex-wrap gap-3">
            {DAYS.map((day) => (
              <div key={day} className="flex items-center gap-2">
                <Checkbox
                  id={day}
                  checked={workingDays.includes(day)}
                  onCheckedChange={() => toggleDay(day)}
                />
                <label htmlFor={day} className="text-sm capitalize cursor-pointer">{day}</label>
              </div>
            ))}
          </div>
        </div>
        <div className="flex justify-end">
          <Button onClick={() => onSave({ work_start_time: startTime, work_end_time: endTime, working_days: workingDays })} disabled={saving}>
            {saving ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function LeaveForm({ settings, onSave, saving, onApply }: any) {
  const [form, setForm] = useState({
    casual_leave_days: 12, sick_leave_days: 12, paid_leave_days: 12, unpaid_leave_days: 0,
    pf_percentage: 12, professional_tax: 200,
  });

  useEffect(() => {
    if (settings) setForm({
      casual_leave_days: (settings as any).casual_leave_days ?? 12,
      sick_leave_days: (settings as any).sick_leave_days ?? 12,
      paid_leave_days: (settings as any).paid_leave_days ?? 12,
      unpaid_leave_days: (settings as any).unpaid_leave_days ?? 0,
      pf_percentage: (settings as any).pf_percentage ?? 12,
      professional_tax: (settings as any).professional_tax ?? 200,
    });
  }, [settings]);

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Leave Policy & Payroll</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Casual Leave Days</Label>
            <Input type="number" value={form.casual_leave_days} onChange={(e) => setForm({ ...form, casual_leave_days: Number(e.target.value) })} />
          </div>
          <div className="space-y-1.5">
            <Label>Sick Leave Days</Label>
            <Input type="number" value={form.sick_leave_days} onChange={(e) => setForm({ ...form, sick_leave_days: Number(e.target.value) })} />
          </div>
          <div className="space-y-1.5">
            <Label>Paid Leave Days</Label>
            <Input type="number" value={form.paid_leave_days} onChange={(e) => setForm({ ...form, paid_leave_days: Number(e.target.value) })} />
          </div>
          <div className="space-y-1.5">
            <Label>Unpaid Leave Days</Label>
            <Input type="number" value={form.unpaid_leave_days} onChange={(e) => setForm({ ...form, unpaid_leave_days: Number(e.target.value) })} />
          </div>
          <div className="space-y-1.5">
            <Label>PF Percentage (%)</Label>
            <Input type="number" value={form.pf_percentage} onChange={(e) => setForm({ ...form, pf_percentage: Number(e.target.value) })} />
          </div>
          <div className="space-y-1.5">
            <Label>Professional Tax (₹)</Label>
            <Input type="number" value={form.professional_tax} onChange={(e) => setForm({ ...form, professional_tax: Number(e.target.value) })} />
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onApply(form)}>
            Apply to all employees
          </Button>
          <Button onClick={() => onSave(form)} disabled={saving}>
            {saving ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function RolesSection({ users, onRefresh }: { users: any[]; onRefresh: () => void }) {
  const updateRole = async (userId: string, newRole: string) => {
    const { error } = await supabase
      .from("user_roles")
      .update({ role: newRole as any })
      .eq("user_id", userId);
    if (error) toast.error(error.message);
    else {
      toast.success("Role updated!");
      onRefresh();
    }
  };

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Roles & Users</CardTitle></CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Current Role</TableHead>
              <TableHead>Change Role</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.length === 0 && (
              <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground">No users found.</TableCell></TableRow>
            )}
            {users.map((u) => (
              <TableRow key={u.user_id}>
                <TableCell>
                  <div className="font-medium">{u.name}</div>
                  <div className="text-xs text-muted-foreground">{u.email}</div>
                </TableCell>
                <TableCell>
                  <Badge variant="secondary" className="capitalize">{u.role}</Badge>
                </TableCell>
                <TableCell>
                  <Select value={u.role} onValueChange={(v) => updateRole(u.user_id, v)}>
                    <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {ROLES.map((r) => <SelectItem key={r} value={r} className="capitalize">{r}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

const locationTypes = ["Building", "Floor", "Department", "Room", "Desk"];

function ITAssetSettingsTab() {
  const [categories, setCategories] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [assetSettings, setAssetSettings] = useState({ company_name: "IT Asset Management", asset_id_prefix: "AST", logo_url: "" });
  const [loading, setLoading] = useState(true);
  const [activeSubTab, setActiveSubTab] = useState<"categories" | "locations" | "company">("categories");
  const [savingSettings, setSavingSettings] = useState(false);

  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<any>(null);
  const [categoryForm, setCategoryForm] = useState({ name: "", description: "" });

  const [showLocationModal, setShowLocationModal] = useState(false);
  const [editingLocation, setEditingLocation] = useState<any>(null);
  const [locationForm, setLocationForm] = useState({ name: "", type: "Department", parent_id: "" });

  useEffect(() => { fetchData(); }, []);

  async function fetchData() {
    try {
      const [categoriesRes, locationsRes, settingsRes] = await Promise.all([
        (supabase as any).from("asset_categories").select("*").order("name"),
        (supabase as any).from("locations").select("*").order("name"),
        (supabase as any).from("app_settings").select("*").limit(1),
      ]);
      setCategories(categoriesRes.data || []);
      setLocations(locationsRes.data || []);
      if (settingsRes.data?.length > 0) {
        setAssetSettings({
          company_name: settingsRes.data[0].company_name || "IT Asset Management",
          asset_id_prefix: settingsRes.data[0].asset_id_prefix || "AST",
          logo_url: settingsRes.data[0].logo_url || "",
        });
      }
    } catch (error) {
      console.error("Error fetching IT asset settings:", error);
    } finally {
      setLoading(false);
    }
  }

  async function saveAssetSettings() {
    setSavingSettings(true);
    try {
      const { data: existing } = await (supabase as any).from("app_settings").select("id").limit(1);
      if (existing && existing.length > 0) {
        await (supabase as any).from("app_settings").update(assetSettings).eq("id", existing[0].id);
      } else {
        await (supabase as any).from("app_settings").insert([assetSettings]);
      }
      window.dispatchEvent(new Event("app-settings-updated"));
      toast.success("IT Asset settings saved!");
    } catch (error) {
      toast.error("Failed to save settings.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleCategorySubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (editingCategory) {
        await (supabase as any).from("asset_categories").update({ name: categoryForm.name, description: categoryForm.description || null }).eq("id", editingCategory.id);
      } else {
        await (supabase as any).from("asset_categories").insert([{ name: categoryForm.name, description: categoryForm.description || null }]);
      }
      setShowCategoryModal(false);
      setCategoryForm({ name: "", description: "" });
      setEditingCategory(null);
      fetchData();
    } catch (error) { console.error(error); }
  }

  async function deleteCategory(id: string) {
    if (!confirm("Delete this category?")) return;
    await (supabase as any).from("asset_categories").delete().eq("id", id);
    fetchData();
  }

  async function handleLocationSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const data = { name: locationForm.name, type: locationForm.type, parent_id: locationForm.parent_id || null };
      if (editingLocation) {
        await (supabase as any).from("locations").update(data).eq("id", editingLocation.id);
      } else {
        await (supabase as any).from("locations").insert([data]);
      }
      setShowLocationModal(false);
      setLocationForm({ name: "", type: "Department", parent_id: "" });
      setEditingLocation(null);
      fetchData();
    } catch (error) { console.error(error); }
  }

  async function deleteLocation(id: string) {
    if (!confirm("Delete this location?")) return;
    await (supabase as any).from("locations").delete().eq("id", id);
    fetchData();
  }

  if (loading) return <Card><CardContent className="pt-6 text-center text-muted-foreground">Loading...</CardContent></Card>;

  return (
    <div className="space-y-4">
      <div className="flex gap-2 border-b pb-2">
        {[
          { id: "categories", label: "Categories", icon: LayoutGrid },
          { id: "locations", label: "Locations", icon: MapPin },
          { id: "company", label: "Company", icon: Building2 },
        ].map((tab) => (
          <button key={tab.id} onClick={() => setActiveSubTab(tab.id as any)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${activeSubTab === tab.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-accent"}`}>
            <tab.icon className="h-4 w-4" />{tab.label}
          </button>
        ))}
      </div>

      {activeSubTab === "categories" && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Asset Categories ({categories.length})</CardTitle>
            <Button size="sm" onClick={() => { setEditingCategory(null); setCategoryForm({ name: "", description: "" }); setShowCategoryModal(true); }}>
              <Plus className="h-4 w-4 mr-1" /> Add Category
            </Button>
          </CardHeader>
          <CardContent>
            {categories.length === 0 ? (
              <p className="text-sm text-muted-foreground">No categories yet.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {categories.map((cat: any) => (
                  <div key={cat.id} className="flex items-center justify-between p-3 rounded-lg border bg-accent/20">
                    <div><p className="font-medium text-sm">{cat.name}</p>{cat.description && <p className="text-xs text-muted-foreground">{cat.description}</p>}</div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditingCategory(cat); setCategoryForm({ name: cat.name, description: cat.description || "" }); setShowCategoryModal(true); }}><Edit2 className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => deleteCategory(cat.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeSubTab === "locations" && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Asset Locations ({locations.length})</CardTitle>
            <Button size="sm" onClick={() => { setEditingLocation(null); setLocationForm({ name: "", type: "Department", parent_id: "" }); setShowLocationModal(true); }}>
              <Plus className="h-4 w-4 mr-1" /> Add Location
            </Button>
          </CardHeader>
          <CardContent>
            {locations.length === 0 ? (
              <p className="text-sm text-muted-foreground">No locations yet.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {locations.map((loc: any) => (
                  <div key={loc.id} className="flex items-center justify-between p-3 rounded-lg border bg-accent/20">
                    <div><p className="font-medium text-sm">{loc.name}</p><p className="text-xs text-muted-foreground">{loc.type}</p></div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditingLocation(loc); setLocationForm({ name: loc.name, type: loc.type, parent_id: loc.parent_id || "" }); setShowLocationModal(true); }}><Edit2 className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => deleteLocation(loc.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeSubTab === "company" && (
        <Card>
          <CardHeader><CardTitle className="text-base">IT Asset Company Settings</CardTitle></CardHeader>
          <CardContent className="space-y-4 max-w-lg">
            <div className="space-y-1.5">
              <Label>Company Name</Label>
              <Input value={assetSettings.company_name} onChange={(e) => setAssetSettings({ ...assetSettings, company_name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Asset ID Prefix</Label>
              <Input value={assetSettings.asset_id_prefix} maxLength={5} onChange={(e) => setAssetSettings({ ...assetSettings, asset_id_prefix: e.target.value.toUpperCase() })} />
              <p className="text-xs text-muted-foreground">Used for auto-generated asset IDs (e.g., AST-001)</p>
            </div>
            <div className="space-y-1.5">
              <Label>Logo URL</Label>
              <Input value={assetSettings.logo_url} onChange={(e) => setAssetSettings({ ...assetSettings, logo_url: e.target.value })} placeholder="https://example.com/logo.png" />
            </div>
            <div className="flex justify-end">
              <Button onClick={saveAssetSettings} disabled={savingSettings}>
                {savingSettings ? "Saving..." : <><Save className="h-4 w-4 mr-2" />Save Settings</>}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {showCategoryModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-background rounded-xl shadow-xl w-full max-w-md border">
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="text-lg font-semibold">{editingCategory ? "Edit Category" : "Add Category"}</h2>
              <Button variant="ghost" size="icon" onClick={() => setShowCategoryModal(false)}><X className="h-5 w-5" /></Button>
            </div>
            <form onSubmit={handleCategorySubmit} className="p-4 space-y-4">
              <div className="space-y-1.5"><Label>Name *</Label><Input required value={categoryForm.name} onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>Description</Label><Input value={categoryForm.description} onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })} /></div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setShowCategoryModal(false)}>Cancel</Button>
                <Button type="submit">{editingCategory ? "Update" : "Add"} Category</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showLocationModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-background rounded-xl shadow-xl w-full max-w-md border">
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="text-lg font-semibold">{editingLocation ? "Edit Location" : "Add Location"}</h2>
              <Button variant="ghost" size="icon" onClick={() => setShowLocationModal(false)}><X className="h-5 w-5" /></Button>
            </div>
            <form onSubmit={handleLocationSubmit} className="p-4 space-y-4">
              <div className="space-y-1.5"><Label>Name *</Label><Input required value={locationForm.name} onChange={(e) => setLocationForm({ ...locationForm, name: e.target.value })} /></div>
              <div className="space-y-1.5">
                <Label>Type</Label>
                <select value={locationForm.type} onChange={(e) => setLocationForm({ ...locationForm, type: e.target.value })} className="w-full px-3 py-2 border rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-ring bg-background">
                  {locationTypes.map((t) => (<option key={t} value={t}>{t}</option>))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Parent Location</Label>
                <select value={locationForm.parent_id} onChange={(e) => setLocationForm({ ...locationForm, parent_id: e.target.value })} className="w-full px-3 py-2 border rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-ring bg-background">
                  <option value="">None (Top Level)</option>
                  {locations.filter((loc: any) => loc.id !== editingLocation?.id).map((loc: any) => (<option key={loc.id} value={loc.id}>{loc.name}</option>))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setShowLocationModal(false)}>Cancel</Button>
                <Button type="submit">{editingLocation ? "Update" : "Add"} Location</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}