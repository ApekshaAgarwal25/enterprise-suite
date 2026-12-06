import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

type Props = {
  module: "hrms" | "it-assets";
  moduleName: string;
  pageName: string;
};

export function ModuleBreadcrumb({ module, moduleName, pageName }: Props) {
  return (
    <div className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
      <Link
        to={module === "hrms" ? "/hrms" : "/it-assets"}
        className="hover:text-foreground transition-colors"
      >
        {moduleName}
      </Link>
      <ChevronRight className="h-3.5 w-3.5" />
      <span className="text-foreground font-medium">{pageName}</span>
    </div>
  );
}