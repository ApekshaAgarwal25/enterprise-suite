import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Megaphone, AlertTriangle, Pencil, Trash2, Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/lib/rbac";

type Announcement = {
  id: string;
  title: string;
  message: string;
  is_urgent: boolean;
  posted_on: string;
  created_at: string;
};

async function fetchAnnouncements(limit?: number): Promise<Announcement[]> {
  let q = supabase
    .from("announcements")
    .select("id, title, message, is_urgent, posted_on, created_at")
    .order("posted_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (limit) q = q.limit(limit);
  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
}

interface AnnouncementsFeedProps {
  /** Limit number of announcements shown. */
  limit?: number;
  /** Enable admin/HR create/edit/delete controls. Defaults to true. */
  manageable?: boolean;
  /** Card title. */
  title?: string;
  /** Card description. */
  description?: string;
}

export function AnnouncementsFeed({
  limit,
  manageable = true,
  title = "Announcements",
  description = "Latest updates from your organization",
}: AnnouncementsFeedProps) {
  const { isHR } = useRole();
  const qc = useQueryClient();
  const canManage = manageable && isHR;

  const { data, isLoading } = useQuery({
    queryKey: ["announcements", limit ?? "all"],
    queryFn: () => fetchAnnouncements(limit),
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["announcements"], refetchType: "all" });

  return (
    <Card className="border-border/60">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <div className="min-w-0">
          <CardTitle className="text-base flex items-center gap-2">
            <Megaphone className="h-4 w-4" /> {title}
          </CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        {canManage && <AnnouncementDialog onSaved={refresh} />}
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <>
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </>
        ) : (data?.length ?? 0) === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">
            No announcements yet.
          </p>
        ) : (
          data!.map((a) => (
            <div
              key={a.id}
              className="rounded-lg border p-3 flex flex-col gap-2 hover:bg-accent/40 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold text-sm truncate">{a.title}</h3>
                    {a.is_urgent && (
                      <Badge variant="destructive" className="gap-1">
                        <AlertTriangle className="h-3 w-3" /> Urgent
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {format(new Date(a.posted_on), "MMM d, yyyy")}
                  </p>
                </div>
                {canManage && (
                  <div className="flex items-center gap-1 shrink-0">
                    <AnnouncementDialog initial={a} onSaved={refresh} />
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-7 w-7">
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete announcement?</AlertDialogTitle>
                          <AlertDialogDescription>
                            "{a.title}" will be removed for all employees.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={async () => {
                              const { error } = await supabase
                                .from("announcements")
                                .delete()
                                .eq("id", a.id);
                              if (error) toast.error(error.message);
                              else {
                                toast.success("Announcement deleted");
                                refresh();
                              }
                            }}
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                )}
              </div>
              <p className="text-sm text-foreground/90 whitespace-pre-wrap">
                {a.message}
              </p>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

function AnnouncementDialog({
  initial,
  onSaved,
}: {
  initial?: Announcement;
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [message, setMessage] = useState(initial?.message ?? "");
  const [postedOn, setPostedOn] = useState(
    initial?.posted_on ?? new Date().toISOString().slice(0, 10)
  );
  const [isUrgent, setIsUrgent] = useState(initial?.is_urgent ?? false);
  const [saving, setSaving] = useState(false);

  const handleOpen = (o: boolean) => {
    if (o && initial) {
      setTitle(initial.title);
      setMessage(initial.message);
      setPostedOn(initial.posted_on);
      setIsUrgent(initial.is_urgent);
    }
    setOpen(o);
  };

  const save = async () => {
    if (!title.trim() || !message.trim()) {
      toast.error("Title and message are required");
      return;
    }
    setSaving(true);
    const { data: userRes } = await supabase.auth.getUser();
    const payload = {
      title: title.trim(),
      message: message.trim(),
      posted_on: postedOn,
      is_urgent: Boolean(isUrgent),
    };
    let error;
    if (initial) {
      const res = await supabase.from("announcements").update(payload).eq("id", initial.id);
      error = res.error;
    } else {
      const res = await supabase.from("announcements").insert({ ...payload, created_by: userRes.user?.id });
      error = res.error;
    }
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(initial ? "Announcement updated" : "Announcement posted");
    onSaved();
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogTrigger asChild>
        {initial ? (
          <Button variant="ghost" size="icon" className="h-7 w-7">
            <Pencil className="h-3.5 w-3.5" />
          </Button>
        ) : (
          <Button size="sm" className="gap-1">
            <Plus className="h-4 w-4" /> New
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {initial ? "Edit announcement" : "New announcement"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="ann-title">Title</Label>
            <Input
              id="ann-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Office closed on Friday"
            />
          </div>
          <div>
            <Label htmlFor="ann-msg">Message</Label>
            <Textarea
              id="ann-msg"
              value={message}
              rows={5}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Share details with the team..."
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="ann-date">Date</Label>
              <Input
                id="ann-date"
                type="date"
                value={postedOn}
                onChange={(e) => setPostedOn(e.target.value)}
              />
            </div>
            <div className="flex items-end gap-2">
              <Switch
                id="ann-urgent"
                checked={isUrgent}
                onCheckedChange={setIsUrgent}
              />
              <Label htmlFor="ann-urgent" className="mb-2">
                Mark as urgent
              </Label>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving..." : initial ? "Save changes" : "Post"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
