import { createFileRoute, Link } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";
import { effectiveRole, type Role } from "@/lib/rbac";
import {
  LayoutDashboard, Users, CalendarCheck2, Briefcase,
  Wallet, BarChart3, Megaphone,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/hrms")({
  head: () => ({ meta: [{ title: "HR Suite · Workspace" }] }),
  component: HRMSHub,
});

type ModuleCard = {
  title: string;
  description: string;
  url: string;
  icon: typeof LayoutDashboard;
  roles: Role[];
};

const modules: ModuleCard[] = [
  { title: "Dashboard", description: "Overview, stats & announcements", url: "/dashboard", icon: LayoutDashboard, roles: ["admin", "hr", "employee", "manager", "recruiter"] },
  { title: "Employees", description: "Directory, profiles & departments", url: "/employees", icon: Users, roles: ["admin", "hr"] },
  { title: "Attendance", description: "Daily attendance, leave & holidays", url: "/attendance", icon: CalendarCheck2, roles: ["admin", "hr", "employee", "manager"] },
  { title: "Recruitment", description: "Job postings & hiring pipeline", url: "/recruitment", icon: Briefcase, roles: ["admin", "hr", "recruiter"] },
  { title: "Payroll", description: "Salary structures & payslips", url: "/payroll", icon: Wallet, roles: ["admin", "hr", "employee"] },
  { title: "Reports", description: "Headcount, payroll & analytics", url: "/reports", icon: BarChart3, roles: ["admin", "hr"] },
  { title: "Announcements", description: "Company-wide communications", url: "/announcements", icon: Megaphone, roles: ["admin", "hr", "employee", "manager", "recruiter"] },
];

function HRMSHub() {
  const { roles } = useAuth();
  const role = effectiveRole(roles);
  const visible = modules.filter((m) => m.roles.includes(role));

  return (
    <div className="p-6 lg:p-8 max-w-5xl">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-1">
          <div className="p-2 rounded-lg bg-blue-50">
            <Users className="h-6 w-6 text-blue-600" />
          </div>
          <h1 className="text-2xl font-semibold text-foreground">HR Suite</h1>
        </div>
        <p className="text-sm text-muted-foreground ml-14">
          Manage employees, attendance, payroll and more from one place.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {visible.map((mod) => (
          <Link key={mod.title} to={mod.url}
            className="group flex flex-col gap-3 p-5 rounded-xl border border-border bg-card hover:border-blue-300 hover:bg-blue-50/30 transition-all duration-150">
            <div className="p-2.5 rounded-lg bg-blue-50 w-fit group-hover:bg-blue-100 transition-colors">
              <mod.icon className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">{mod.title}</p>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{mod.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}