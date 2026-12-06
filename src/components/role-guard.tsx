import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useRole, type Role } from "@/lib/rbac";

interface RoleGuardProps {
  allow: Role[];
  children: ReactNode;
  /** Optional fallback node when access is denied. Defaults to a Not Authorized card. */
  fallback?: ReactNode;
}

export function RoleGuard({ allow, children, fallback }: RoleGuardProps) {
  const { loading, role, can } = useRole();

  if (loading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!can(allow)) {
    if (fallback !== undefined) return <>{fallback}</>;
    return (
      <div className="p-6 lg:p-8 flex items-center justify-center min-h-[60vh]">
        <Card className="max-w-md w-full p-8 text-center space-y-4">
          <div className="mx-auto h-12 w-12 rounded-full bg-destructive/10 flex items-center justify-center">
            <ShieldAlert className="h-6 w-6 text-destructive" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">Not authorized</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Your role ({role}) doesn't have access to this page.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link to="/dashboard">Back to dashboard</Link>
          </Button>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
