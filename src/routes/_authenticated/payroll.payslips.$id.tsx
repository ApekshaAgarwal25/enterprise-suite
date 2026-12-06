import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Download } from "lucide-react";
import jsPDF from "jspdf";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, monthLabel } from "@/lib/payroll";

export const Route = createFileRoute("/_authenticated/payroll/payslips/$id")({
  component: PayslipDetail,
});

function PayslipDetail() {
  const { id } = Route.useParams();
  const { data, isLoading } = useQuery({
    queryKey: ["payslip", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payslips")
        .select("*, employees(full_name, employee_code, email, position, departments(name))")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  if (isLoading) return <div className="text-muted-foreground">Loading…</div>;
  if (!data) return <div className="text-muted-foreground">Payslip not found.</div>;

  const emp = data.employees as any;
  const dept = emp?.departments?.name ?? "—";

  const downloadPdf = () => {
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const W = doc.internal.pageSize.getWidth();
    let y = 50;

    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.text("PAYSLIP", W / 2, y, { align: "center" });
    y += 24;
    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.text(`For ${monthLabel(data.period_month)}`, W / 2, y, { align: "center" });
    y += 30;

    doc.setDrawColor(200);
    doc.line(40, y, W - 40, y);
    y += 20;

    doc.setFontSize(10);
    const rows: [string, string][] = [
      ["Employee", emp?.full_name ?? "—"],
      ["Employee ID", emp?.employee_code ?? "—"],
      ["Designation", emp?.position ?? "—"],
      ["Department", dept],
      ["Status", data.status.toUpperCase()],
    ];
    rows.forEach(([k, v]) => {
      doc.setFont("helvetica", "bold");
      doc.text(`${k}:`, 50, y);
      doc.setFont("helvetica", "normal");
      doc.text(String(v), 180, y);
      y += 16;
    });

    y += 14;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("Earnings", 50, y);
    doc.text("Deductions", W / 2 + 10, y);
    y += 8;
    doc.setDrawColor(180);
    doc.line(50, y, W / 2 - 20, y);
    doc.line(W / 2 + 10, y, W - 50, y);
    y += 16;
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");

    const earnings: [string, number][] = [
      ["Basic", Number(data.basic)],
      ["HRA", Number(data.hra)],
      ["Transport Allowance", Number(data.transport_allowance)],
      ["Other Allowances", Number(data.other_allowances)],
    ];
    const deductions: [string, number][] = [
      ["PF (12%)", Number(data.pf_deduction)],
      ["TDS", Number(data.tds_deduction)],
      ["Professional Tax", Number(data.professional_tax)],
    ];
    const maxRows = Math.max(earnings.length, deductions.length);
    for (let i = 0; i < maxRows; i++) {
      if (earnings[i]) {
        doc.text(earnings[i][0], 50, y);
        doc.text(formatCurrency(earnings[i][1]), W / 2 - 20, y, { align: "right" });
      }
      if (deductions[i]) {
        doc.text(deductions[i][0], W / 2 + 10, y);
        doc.text(formatCurrency(deductions[i][1]), W - 50, y, { align: "right" });
      }
      y += 16;
    }

    y += 6;
    doc.setDrawColor(180);
    doc.line(50, y, W / 2 - 20, y);
    doc.line(W / 2 + 10, y, W - 50, y);
    y += 16;
    doc.setFont("helvetica", "bold");
    doc.text("Gross", 50, y);
    doc.text(formatCurrency(Number(data.gross)), W / 2 - 20, y, { align: "right" });
    doc.text("Total Deductions", W / 2 + 10, y);
    doc.text(formatCurrency(Number(data.deductions)), W - 50, y, { align: "right" });

    y += 40;
    doc.setFillColor(245, 247, 250);
    doc.rect(40, y - 18, W - 80, 36, "F");
    doc.setFontSize(13);
    doc.text("NET PAY", 60, y + 4);
    doc.text(formatCurrency(Number(data.net_pay)), W - 60, y + 4, { align: "right" });

    y += 60;
    doc.setFontSize(9);
    doc.setFont("helvetica", "italic");
    doc.setTextColor(120);
    doc.text("This is a computer-generated payslip and does not require a signature.", W / 2, y, {
      align: "center",
    });

    doc.save(`payslip-${emp?.employee_code || emp?.full_name}-${data.period_month}.pdf`);
  };

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/payroll/payslips">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <h2 className="text-xl font-semibold">Payslip — {monthLabel(data.period_month)}</h2>
        <div className="ml-auto">
          <Button onClick={downloadPdf}>
            <Download className="h-4 w-4" /> Download PDF
          </Button>
        </div>
      </div>

      <div className="rounded-lg border bg-card p-8 space-y-6">
        <div className="flex justify-between items-start border-b pb-4">
          <div>
            <div className="text-2xl font-bold">Payslip</div>
            <div className="text-sm text-muted-foreground">{monthLabel(data.period_month)}</div>
          </div>
          <Badge variant={data.status === "paid" ? "default" : "secondary"}>
            {data.status.toUpperCase()}
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm">
          <Info label="Employee" value={emp?.full_name} />
          <Info label="Employee ID" value={emp?.employee_code} />
          <Info label="Designation" value={emp?.position} />
          <Info label="Department" value={dept} />
          <Info label="Email" value={emp?.email} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Section title="Earnings">
            <Row label="Basic" value={data.basic} />
            <Row label="HRA" value={data.hra} />
            <Row label="Transport allowance" value={data.transport_allowance} />
            <Row label="Other allowances" value={data.other_allowances} />
            <Row label="Gross" value={data.gross} bold />
          </Section>
          <Section title="Deductions">
            <Row label="PF (12%)" value={data.pf_deduction} />
            <Row label="TDS" value={data.tds_deduction} />
            <Row label="Professional tax" value={data.professional_tax} />
            <Row label="Total deductions" value={data.deductions} bold />
          </Section>
        </div>

        <div className="flex items-center justify-between bg-primary/10 border border-primary/20 rounded-md p-4">
          <div className="text-sm font-medium">Net pay</div>
          <div className="text-2xl font-bold text-primary">
            {formatCurrency(data.net_pay)}
          </div>
        </div>

        <p className="text-xs text-muted-foreground text-center italic">
          This is a computer-generated payslip and does not require a signature.
        </p>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium">{value || "—"}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="text-sm font-semibold border-b pb-1">{title}</div>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function Row({
  label,
  value,
  bold,
}: {
  label: string;
  value: number | string;
  bold?: boolean;
}) {
  return (
    <div className={`flex justify-between text-sm ${bold ? "font-semibold pt-1.5 border-t" : ""}`}>
      <span className="text-muted-foreground">{label}</span>
      <span>{formatCurrency(Number(value))}</span>
    </div>
  );
}
