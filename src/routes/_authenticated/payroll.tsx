import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { RoleGuard } from "@/components/role-guard";
import { useRole, type Role } from "@/lib/rbac";

export const Route = createFileRoute("/_authenticated/payroll")({
  head: () => ({ meta: [{ title: "Payroll · HR Suite" }] }),
  component: PayrollLayoutGuarded,
});

const tabs: { to: string; label: string; exact?: boolean; roles: Role[] }[] = [
  { to: "/payroll", label: "Monthly Payroll", exact: true, roles: ["admin", "hr"] },
  { to: "/payroll/structures", label: "Salary Structures", roles: ["admin", "hr"] },
  { to: "/payroll/payslips", label: "Payslips", roles: ["admin", "hr", "employee"] },
  { to: "/payroll/summary", label: "Summary", roles: ["admin", "hr"] },
];

function PayrollLayoutGuarded() {
  return (
    <RoleGuard allow={["admin", "hr", "employee"]}>
      <PayrollLayout />
    </RoleGuard>
  );
}

function PayrollLayout() {
  const { role, isEmployee } = useRole();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const visibleTabs = tabs.filter((t) => t.roles.includes(role));
  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">Payroll</h1>
        <p className="text-sm text-muted-foreground">
          {isEmployee
            ? "View and download your payslips."
            : "Manage salary structures, run monthly payroll, and generate payslips."}
        </p>
      </div>
      {visibleTabs.length > 1 && (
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
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {t.label}
              </Link>
            );
          })}
        </nav>
      )}
      <Outlet />
    </div>
  );
}