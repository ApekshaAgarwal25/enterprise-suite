import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmployeeForm } from "@/components/employees/employee-form";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/employees/$id/edit")({
  ssr: false,
  component: EditEmployeePage,
});

function EditEmployeePage() {
  const { id } = useParams({ from: "/_authenticated/employees/$id/edit" });

  const { data, isLoading, error } = useQuery({
    queryKey: ["employee-edit", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("employees")
        .select("*")
        .eq("id", id)
        .single();
      if (error) throw error;
      return data;
    },
  });

  if (isLoading) {
    return (
      <div className="p-6 lg:p-8 space-y-6 max-w-4xl">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 lg:p-8 max-w-4xl">
        <p className="text-red-500">Failed to load employee.</p>
        <Button variant="outline" className="mt-4" asChild>
          <Link to="/employees">Back to employees</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-4xl">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/employees/$id" params={{ id }}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <h1 className="text-3xl font-bold tracking-tight">Edit employee</h1>
      </div>
      <EmployeeForm initial={data} employeeId={id} />
    </div>
  );
}
