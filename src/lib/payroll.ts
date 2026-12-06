export type SalaryComponents = {
  basic: number;
  hra: number;
  transport_allowance: number;
  other_allowances: number;
  pf_deduction: number;
  tds_deduction: number;
  professional_tax: number;
};

export function calcPayroll(s: SalaryComponents) {
  const gross =
    Number(s.basic) +
    Number(s.hra) +
    Number(s.transport_allowance) +
    Number(s.other_allowances);
  const deductions =
    Number(s.pf_deduction) + Number(s.tds_deduction) + Number(s.professional_tax);
  const net_pay = gross - deductions;
  return { gross, deductions, net_pay };
}

export function defaultPF(basic: number) {
  return Math.round(Number(basic || 0) * 0.12 * 100) / 100;
}

export function formatCurrency(n: number | string | null | undefined) {
  const num = Number(n ?? 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(num);
}

export function monthLabel(d: string | Date) {
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleString("en-US", { month: "long", year: "numeric" });
}

export function firstOfMonth(year: number, month: number) {
  // month: 1-12
  const m = String(month).padStart(2, "0");
  return `${year}-${m}-01`;
}
