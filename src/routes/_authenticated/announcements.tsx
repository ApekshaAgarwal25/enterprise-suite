import { createFileRoute } from "@tanstack/react-router";
import { AnnouncementsFeed } from "@/components/announcements-feed";

export const Route = createFileRoute("/_authenticated/announcements")({
  head: () => ({ meta: [{ title: "Announcements · HR Suite" }] }),
  component: AnnouncementsPage,
});

function AnnouncementsPage() {
  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-4xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Announcements</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Company-wide updates posted by Admins and HR.
        </p>
      </div>
      <AnnouncementsFeed
        title="All announcements"
        description="Most recent first"
      />
    </div>
  );
}
