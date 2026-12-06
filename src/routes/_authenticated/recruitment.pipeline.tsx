import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/recruitment/pipeline")({
  component: PipelinePage,
});

const STAGES = [
  { id: "applied", label: "Applied", color: "border-t-blue-500" },
  { id: "screening", label: "Screening", color: "border-t-amber-500" },
  { id: "interview", label: "Interview", color: "border-t-violet-500" },
  { id: "offer", label: "Offer", color: "border-t-indigo-500" },
  { id: "hired", label: "Hired", color: "border-t-emerald-500" },
  { id: "rejected", label: "Rejected", color: "border-t-rose-500" },
] as const;

type Stage = typeof STAGES[number]["id"];

function PipelinePage() {
  const qc = useQueryClient();
  const { roles } = useAuth();
  const canEdit = roles.some((r) => ["admin", "hr", "recruiter"].includes(r));

  const { data: candidates } = useQuery({
    queryKey: ["candidates", "pipeline"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("candidates")
        .select("id, full_name, stage, email, job_postings(title)")
        .order("applied_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const move = useMutation({
    mutationFn: async ({ id, stage }: { id: string; stage: Stage }) => {
      const { error } = await supabase.from("candidates").update({ stage }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["candidates"] });
      toast.success(`Moved to ${v.stage}`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const onDrop = (e: React.DragEvent<HTMLDivElement>, stage: Stage) => {
    e.preventDefault();
    if (!canEdit) return;
    const id = e.dataTransfer.getData("text/candidate-id");
    if (id) move.mutate({ id, stage });
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
      {STAGES.map((col) => {
        const items = (candidates ?? []).filter((c) => c.stage === col.id);
        return (
          <div
            key={col.id}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => onDrop(e, col.id)}
            className={`flex flex-col gap-2 rounded-lg bg-muted/40 p-2 border-t-4 ${col.color} min-h-[300px]`}
          >
            <div className="flex items-center justify-between px-1 pt-1">
              <div className="text-sm font-semibold">{col.label}</div>
              <div className="text-xs text-muted-foreground">{items.length}</div>
            </div>
            <div className="flex flex-col gap-2">
              {items.map((c) => (
                <Card
                  key={c.id}
                  draggable={canEdit}
                  onDragStart={(e) => e.dataTransfer.setData("text/candidate-id", c.id)}
                  className="p-3 cursor-grab active:cursor-grabbing hover:shadow-md transition"
                >
                  <Link to="/recruitment/candidates/$id" params={{ id: c.id }} className="text-sm font-medium hover:underline">
                    {c.full_name}
                  </Link>
                  <div className="text-xs text-muted-foreground mt-1 truncate">
                    {(c as { job_postings: { title: string } | null }).job_postings?.title ?? "—"}
                  </div>
                </Card>
              ))}
              {items.length === 0 && (
                <div className="text-xs text-muted-foreground text-center py-6">Empty</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
