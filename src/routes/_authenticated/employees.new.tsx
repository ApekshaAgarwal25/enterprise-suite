import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmployeeForm } from "@/components/employees/employee-form";

export const Route = createFileRoute("/_authenticated/employees/new")({
  head: () => ({ meta: [{ title: "Add Employee · HR Suite" }] }),
  component: NewEmployeePage,
});

function NewEmployeePage() {
  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-4xl">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/employees"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <h1 className="text-3xl font-bold tracking-tight">Add employee</h1>
      </div>
      <EmployeeForm />
    </div>
  );
}
