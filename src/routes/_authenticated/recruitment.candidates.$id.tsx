import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Upload, Plus, Trash2, ExternalLink } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { uploadEmployeeFile, signedUrl } from "@/lib/employee-photo";

export const Route = createFileRoute("/_authenticated/recruitment/candidates/$id")({
  component: CandidateProfile,
});

const STAGES = ["applied", "screening", "interview", "offer", "hired", "rejected"] as const;

function CandidateProfile() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const { roles, user } = useAuth();
  const canEdit = roles.some((r) => ["admin", "hr", "recruiter"].includes(r));
  const [resumeLink, setResumeLink] = useState<string | null>(null);
  const [noteForm, setNoteForm] = useState({ interviewer: "", interview_date: "", rating: "", notes: "" });
  const [taskTitle, setTaskTitle] = useState("");

  const { data: candidate, isLoading } = useQuery({
    queryKey: ["candidate", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("candidates")
        .select("*, job_postings(title)")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: history } = useQuery({
    queryKey: ["candidate_stage_history", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("candidate_stage_history")
        .select("*")
        .eq("candidate_id", id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: notes } = useQuery({
    queryKey: ["interview_notes", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("interview_notes")
        .select("*")
        .eq("candidate_id", id)
        .order("interview_date", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: tasks } = useQuery({
    queryKey: ["onboarding_tasks", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("onboarding_tasks")
        .select("*")
        .eq("candidate_id", id)
        .order("sort_order");
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    let active = true;
    if (candidate?.resume_url) {
      signedUrl(candidate.resume_url).then((u) => active && setResumeLink(u));
    } else {
      setResumeLink(null);
    }
    return () => { active = false; };
  }, [candidate?.resume_url]);

  const updateStage = useMutation({
    mutationFn: async (stage: string) => {
      const { error } = await supabase.from("candidates").update({ stage: stage as typeof STAGES[number] }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["candidate", id] });
      qc.invalidateQueries({ queryKey: ["candidate_stage_history", id] });
      qc.invalidateQueries({ queryKey: ["onboarding_tasks", id] });
      toast.success("Stage updated");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const uploadResume = useMutation({
    mutationFn: async (file: File) => {
      const path = await uploadEmployeeFile(file, `resumes/${id}`);
      const { error } = await supabase.from("candidates").update({ resume_url: path }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["candidate", id] });
      toast.success("Resume uploaded");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const addNote = useMutation({
    mutationFn: async () => {
      if (!noteForm.notes.trim()) throw new Error("Notes required");
      const { error } = await supabase.from("interview_notes").insert({
        candidate_id: id,
        interviewer: noteForm.interviewer.trim() || null,
        interview_date: noteForm.interview_date || null,
        rating: noteForm.rating ? parseInt(noteForm.rating) : null,
        notes: noteForm.notes.trim(),
        created_by: user?.id ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["interview_notes", id] });
      toast.success("Note added");
      setNoteForm({ interviewer: "", interview_date: "", rating: "", notes: "" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleTask = useMutation({
    mutationFn: async ({ taskId, completed }: { taskId: string; completed: boolean }) => {
      const { error } = await supabase.from("onboarding_tasks").update({
        completed,
        completed_at: completed ? new Date().toISOString() : null,
      }).eq("id", taskId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["onboarding_tasks", id] }),
  });

  const addTask = useMutation({
    mutationFn: async () => {
      if (!taskTitle.trim()) throw new Error("Title required");
      const max = (tasks ?? []).reduce((m, t) => Math.max(m, t.sort_order), 0);
      const { error } = await supabase.from("onboarding_tasks").insert({
        candidate_id: id, title: taskTitle.trim(), sort_order: max + 1,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["onboarding_tasks", id] });
      setTaskTitle("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeTask = useMutation({
    mutationFn: async (taskId: string) => {
      const { error } = await supabase.from("onboarding_tasks").delete().eq("id", taskId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["onboarding_tasks", id] }),
  });

  if (isLoading) return <div className="text-muted-foreground">Loading…</div>;
  if (!candidate) return <div>Candidate not found.</div>;

  const isHired = candidate.stage === "hired";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Button asChild variant="ghost" size="sm">
          <Link to="/recruitment/candidates"><ArrowLeft className="h-4 w-4 mr-1" />Back to candidates</Link>
        </Button>
      </div>

      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold">{candidate.full_name}</h2>
            <div className="text-sm text-muted-foreground mt-1">
              {candidate.email ?? "no email"} · {candidate.phone ?? "no phone"}
            </div>
            <div className="text-sm mt-2">
              Applied for: <span className="font-medium">
                {(candidate as { job_postings: { title: string } | null }).job_postings?.title ?? "—"}
              </span>
            </div>
            <div className="text-xs text-muted-foreground mt-1">
              Source: {candidate.source ?? "—"} · Applied {new Date(candidate.applied_at).toLocaleDateString()}
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <Badge variant="secondary">{candidate.stage}</Badge>
            {canEdit && (
              <Select value={candidate.stage} onValueChange={(v) => updateStage.mutate(v)}>
                <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STAGES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>
        {candidate.notes && (
          <div className="mt-4 text-sm text-muted-foreground whitespace-pre-wrap">{candidate.notes}</div>
        )}
      </Card>

      <Tabs defaultValue="resume">
        <TabsList>
          <TabsTrigger value="resume">Resume</TabsTrigger>
          <TabsTrigger value="interviews">Interview notes</TabsTrigger>
          <TabsTrigger value="history">Stage history</TabsTrigger>
          {isHired && <TabsTrigger value="onboarding">Onboarding</TabsTrigger>}
        </TabsList>

        <TabsContent value="resume" className="mt-4">
          <Card className="p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium">Resume</div>
              {resumeLink ? (
                <a href={resumeLink} target="_blank" rel="noreferrer" className="text-sm text-primary hover:underline inline-flex items-center gap-1 mt-1">
                  View resume <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <div className="text-sm text-muted-foreground">No resume uploaded</div>
              )}
            </div>
            {canEdit && (
              <label className="cursor-pointer">
                <input type="file" accept=".pdf,.doc,.docx" className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadResume.mutate(f); }} />
                <span className="inline-flex items-center gap-2 px-3 py-2 rounded-md bg-primary text-primary-foreground text-sm hover:opacity-90">
                  <Upload className="h-4 w-4" /> Upload
                </span>
              </label>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="interviews" className="mt-4 space-y-4">
          {canEdit && (
            <Card className="p-4">
              <div className="text-sm font-medium mb-3">Add interview note</div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <Input placeholder="Interviewer" value={noteForm.interviewer}
                  onChange={(e) => setNoteForm({ ...noteForm, interviewer: e.target.value })} />
                <Input type="date" value={noteForm.interview_date}
                  onChange={(e) => setNoteForm({ ...noteForm, interview_date: e.target.value })} />
                <Input type="number" min={1} max={5} placeholder="Rating (1-5)" value={noteForm.rating}
                  onChange={(e) => setNoteForm({ ...noteForm, rating: e.target.value })} />
              </div>
              <Textarea className="mt-3" rows={3} placeholder="Notes"
                value={noteForm.notes} onChange={(e) => setNoteForm({ ...noteForm, notes: e.target.value })} />
              <div className="mt-3 flex justify-end">
                <Button onClick={() => addNote.mutate()} disabled={addNote.isPending}>Add note</Button>
              </div>
            </Card>
          )}
          {(notes ?? []).length === 0 && (
            <div className="text-sm text-muted-foreground">No interview notes yet.</div>
          )}
          {(notes ?? []).map((n) => (
            <Card key={n.id} className="p-4">
              <div className="flex justify-between text-sm">
                <div className="font-medium">{n.interviewer ?? "Interviewer"}</div>
                <div className="text-muted-foreground">
                  {n.interview_date ? new Date(n.interview_date).toLocaleDateString() : ""}
                  {n.rating ? ` · ${n.rating}/5` : ""}
                </div>
              </div>
              <div className="mt-2 text-sm whitespace-pre-wrap">{n.notes}</div>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <Card className="p-4">
            {(history ?? []).length === 0 && (
              <div className="text-sm text-muted-foreground">No history yet.</div>
            )}
            <ul className="space-y-3">
              {(history ?? []).map((h) => (
                <li key={h.id} className="flex items-center justify-between text-sm border-b pb-2 last:border-b-0">
                  <div>
                    <span className="text-muted-foreground">{h.from_stage ?? "created"}</span>
                    {" → "}
                    <span className="font-medium">{h.to_stage}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">{new Date(h.created_at).toLocaleString()}</div>
                </li>
              ))}
            </ul>
          </Card>
        </TabsContent>

        {isHired && (
          <TabsContent value="onboarding" className="mt-4 space-y-3">
            <Card className="p-4">
              <div className="text-sm font-medium mb-3">Onboarding checklist</div>
              <ul className="space-y-2">
                {(tasks ?? []).map((t) => (
                  <li key={t.id} className="flex items-center gap-3 py-1">
                    <Checkbox
                      checked={t.completed}
                      onCheckedChange={(v) => canEdit && toggleTask.mutate({ taskId: t.id, completed: !!v })}
                      disabled={!canEdit}
                    />
                    <span className={`flex-1 text-sm ${t.completed ? "line-through text-muted-foreground" : ""}`}>
                      {t.title}
                    </span>
                    {canEdit && (
                      <Button size="sm" variant="ghost" onClick={() => removeTask.mutate(t.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </li>
                ))}
                {(tasks ?? []).length === 0 && (
                  <li className="text-sm text-muted-foreground">No tasks.</li>
                )}
              </ul>
              {canEdit && (
                <div className="mt-4 flex gap-2">
                  <Input placeholder="New task…" value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") addTask.mutate(); }} />
                  <Button onClick={() => addTask.mutate()} disabled={addTask.isPending}>
                    <Plus className="h-4 w-4 mr-1" />Add
                  </Button>
                </div>
              )}
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
