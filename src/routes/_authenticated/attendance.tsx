import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { useRole, type Role } from "@/lib/rbac";

export const Route = createFileRoute("/_authenticated/attendance")({
  component: AttendanceLayout,
});

const tabs: { to: string; label: string; exact?: boolean; roles: Role[] }[] = [
  { to: "/attendance", label: "Daily", exact: true, roles: ["admin", "hr", "manager"] },
  { to: "/attendance/history", label: "History", roles: ["admin", "hr", "manager", "employee"] },
  { to: "/attendance/leave", label: "Leave Requests", roles: ["admin", "hr", "manager", "employee"] },
  { to: "/attendance/balances", label: "Leave Balances", roles: ["admin", "hr"] },
  { to: "/attendance/holidays", label: "Holidays", roles: ["admin", "hr", "manager", "employee"] },
];

function AttendanceLayout() {
  const { role, isEmployee } = useRole();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const visibleTabs = tabs.filter((t) => t.roles.includes(role));
  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">Attendance</h1>
        <p className="text-sm text-muted-foreground">
          {isEmployee
            ? "View your attendance history, apply for leave, and see company holidays."
            : "Mark attendance, manage leave, and track holidays."}
        </p>
      </div>
      <nav className="flex flex-wrap gap-1 border-b">
        {visibleTabs.map((t) => {
          const active = t.exact ? path === t.to : path.startsWith(t.to);
          return (
            <Link
              key={t.to}
              to={t.to}
              className={cn(
                "px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors",
                active
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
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
