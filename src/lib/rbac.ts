import { useAuth, type AppRole } from "@/hooks/use-auth";

export type Role = AppRole;

/**
 * Resolve a single effective role for the current user.
 * Priority: admin > hr > recruiter > manager > employee.
 * Users with no role default to "employee".
 */
export function effectiveRole(roles: Role[]): Role {
  if (roles.includes("admin")) return "admin";
  if (roles.includes("hr")) return "hr";
  if (roles.includes("recruiter")) return "recruiter";
  if (roles.includes("manager")) return "manager";
  return "employee";
}

export function useRole() {
  const { user, roles, loading } = useAuth();
  const role = effectiveRole(roles);
  return {
    user,
    loading,
    role,
    isAdmin: role === "admin",
    isHR: role === "hr" || role === "admin",
    isEmployee: role === "employee",
    can: (allowed: Role[]) => allowed.includes(role),
  };
}
