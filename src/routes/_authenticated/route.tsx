import { createFileRoute, Outlet, redirect, Link, useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ChevronRight } from "lucide-react";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw redirect({ to: "/auth" });
    return { user: session.user };
  },
  component: AuthedLayout,
});

type Crumb = { label: string; url?: string };

function buildBreadcrumbs(pathname: string): Crumb[] {
  const p = pathname.replace(/\/$/, "");

  // IT Assets pages
  if (p.startsWith("/it-assets")) {
    const base: Crumb[] = [{ label: "IT Assets", url: "/it-assets" }];
    if (p === "/it-assets") return [];
    if (p === "/it-assets/dashboard") return [...base, { label: "Dashboard" }];
    if (p === "/it-assets/register") return [...base, { label: "Asset Register" }];
    if (p === "/it-assets/locations") return [...base, { label: "Asset Locations" }];
    if (p.startsWith("/it-assets/requests") && p !== "/it-assets/requests") return [...base, { label: "Asset Requests", url: "/it-assets/requests" }, { label: "Request Detail" }];
    if (p === "/it-assets/requests") return [...base, { label: "Asset Requests" }];
    if (p.startsWith("/it-assets/assets/")) return [...base, { label: "Asset Register", url: "/it-assets/register" }, { label: "Asset Profile" }];
    if (p === "/it-assets/reports") return [...base, { label: "IT Reports" }];
    if (p === "/it-assets/settings") return [...base, { label: "IT Settings" }];
    return base;
  }

  // HR Suite pages
  const base: Crumb[] = [{ label: "HR Suite", url: "/hrms" }];
  if (p === "/hrms") return [];
  if (p === "/dashboard") return [...base, { label: "Dashboard" }];

  // Employees
  if (p === "/employees" || p === "/employees/") return [...base, { label: "Employees" }];
  if (p === "/employees/new") return [...base, { label: "Employees", url: "/employees" }, { label: "New Employee" }];
  if (p === "/employees/departments") return [...base, { label: "Employees", url: "/employees" }, { label: "Departments" }];
  if (p.endsWith("/edit")) return [...base, { label: "Employees", url: "/employees" }, { label: "Profile", url: p.replace("/edit", "") }, { label: "Edit" }];
  if (p.startsWith("/employees/")) return [...base, { label: "Employees", url: "/employees" }, { label: "Profile" }];

  // Attendance
  if (p.startsWith("/attendance")) {
    const sub: Crumb[] = [...base, { label: "Attendance", url: "/attendance" }];
    if (p === "/attendance" || p === "/attendance/") return [...base, { label: "Attendance" }];
    if (p.includes("/history")) return [...sub, { label: "History" }];
    if (p.includes("/leave")) return [...sub, { label: "Leave Requests" }];
    if (p.includes("/balances")) return [...sub, { label: "Leave Balances" }];
    if (p.includes("/holidays")) return [...sub, { label: "Holidays" }];
    return sub;
  }

  // Payroll
  if (p.startsWith("/payroll")) {
    const sub: Crumb[] = [...base, { label: "Payroll", url: "/payroll" }];
    if (p === "/payroll" || p === "/payroll/") return [...base, { label: "Payroll" }];
    if (p.includes("/payslips/") && p.split("/").length > 3) return [...sub, { label: "Payslips", url: "/payroll/payslips" }, { label: "Payslip Detail" }];
    if (p.includes("/payslips")) return [...sub, { label: "Payslips" }];
    if (p.includes("/structures")) return [...sub, { label: "Salary Structures" }];
    if (p.includes("/summary")) return [...sub, { label: "Summary" }];
    return sub;
  }

  // Recruitment
  if (p.startsWith("/recruitment")) {
    const sub: Crumb[] = [...base, { label: "Recruitment", url: "/recruitment" }];
    if (p === "/recruitment" || p === "/recruitment/") return [...base, { label: "Recruitment" }];
    if (p.includes("/candidates/") && p.split("/").length > 3) return [...sub, { label: "Candidates", url: "/recruitment/candidates" }, { label: "Candidate Profile" }];
    if (p.includes("/candidates")) return [...sub, { label: "Candidates" }];
    if (p.includes("/pipeline")) return [...sub, { label: "Pipeline" }];
    return sub;
  }

  // Reports
  if (p.startsWith("/reports")) {
    const sub: Crumb[] = [...base, { label: "Reports", url: "/reports" }];
    if (p === "/reports" || p === "/reports/") return [...base, { label: "Reports" }];
    if (p.includes("/headcount")) return [...sub, { label: "Headcount" }];
    if (p.includes("/payroll")) return [...sub, { label: "Payroll Report" }];
    return sub;
  }

  if (p === "/announcements") return [...base, { label: "Announcements" }];
  if (p === "/settings") return [{ label: "Settings" }];

  return [];
}

function AutoBreadcrumb() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const crumbs = buildBreadcrumbs(pathname);
  if (crumbs.length === 0) return null;

  return (
    <nav className="flex items-center gap-1.5 text-sm text-muted-foreground px-6 pt-5 pb-1">
      {crumbs.map((crumb, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50" />}
          {crumb.url ? (
            <Link to={crumb.url} className="hover:text-foreground transition-colors">
              {crumb.label}
            </Link>
          ) : (
            <span className="text-foreground font-medium">{crumb.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

function AuthedLayout() {
  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 flex items-center gap-2 border-b border-border bg-card/50 backdrop-blur px-4">
            <SidebarTrigger />
            <div className="ml-2 text-sm text-muted-foreground">HR Suite</div>
          </header>
          <main className="flex-1 overflow-auto">
            <AutoBreadcrumb />
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}