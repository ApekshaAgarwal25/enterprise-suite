import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { RoleGuard } from "@/components/role-guard";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({ meta: [{ title: "Reports · HR Suite" }] }),
  component: ReportsLayoutGuarded,
});

const tabs = [
  { to: "/reports", label: "Attendance", exact: true },
  { to: "/reports/headcount", label: "Headcount" },
  { to: "/reports/payroll", label: "Payroll" },
];

function ReportsLayoutGuarded() {
  return (
    <RoleGuard allow={["admin", "hr"]}>
      <ReportsLayout />
    </RoleGuard>
  );
}

function ReportsLayout() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">Reports</h1>
        <p className="text-sm text-muted-foreground">
          Insights across attendance, headcount, and payroll.
        </p>
      </div>
      <nav className="flex flex-wrap gap-1 border-b">
        {tabs.map((t) => {
          const active = t.exact ? path === t.to : path.startsWith(t.to);
          return (
            <Link
              key={t.to}
              to={t.to}
              className={cn(
                "px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors",
                active
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
      <Outlet />
    </div>
  );
}
