-- Enums
CREATE TYPE public.leave_type AS ENUM ('casual','sick','paid','unpaid');
CREATE TYPE public.leave_status AS ENUM ('pending','approved','rejected','cancelled');

-- Leave requests
CREATE TABLE public.leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  leave_type public.leave_type NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  days numeric(5,1) NOT NULL DEFAULT 1,
  reason text,
  status public.leave_status NOT NULL DEFAULT 'pending',
  decided_by uuid REFERENCES auth.users(id),
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.leave_requests TO authenticated;
GRANT ALL ON public.leave_requests TO service_role;
ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Employees view own leave requests" ON public.leave_requests
  FOR SELECT TO authenticated USING (
    public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr')
    OR employee_id IN (SELECT id FROM public.employees WHERE profile_id = auth.uid())
  );
CREATE POLICY "Employees create own leave requests" ON public.leave_requests
  FOR INSERT TO authenticated WITH CHECK (
    public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr')
    OR employee_id IN (SELECT id FROM public.employees WHERE profile_id = auth.uid())
  );
CREATE POLICY "Admin/HR update leave requests" ON public.leave_requests
  FOR UPDATE TO authenticated USING (
    public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr')
  );
CREATE POLICY "Admin/HR delete leave requests" ON public.leave_requests
  FOR DELETE TO authenticated USING (
    public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr')
  );

CREATE TRIGGER set_leave_requests_updated_at BEFORE UPDATE ON public.leave_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Leave balances
CREATE TABLE public.leave_balances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  leave_type public.leave_type NOT NULL,
  year integer NOT NULL,
  allocated numeric(5,1) NOT NULL DEFAULT 0,
  used numeric(5,1) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (employee_id, leave_type, year)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.leave_balances TO authenticated;
GRANT ALL ON public.leave_balances TO service_role;
ALTER TABLE public.leave_balances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View leave balances" ON public.leave_balances
  FOR SELECT TO authenticated USING (
    public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr')
    OR employee_id IN (SELECT id FROM public.employees WHERE profile_id = auth.uid())
  );
CREATE POLICY "Admin/HR manage leave balances" ON public.leave_balances
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr'));

CREATE TRIGGER set_leave_balances_updated_at BEFORE UPDATE ON public.leave_balances
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Holidays
CREATE TABLE public.holidays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.holidays TO authenticated;
GRANT ALL ON public.holidays TO service_role;
ALTER TABLE public.holidays ENABLE ROW LEVEL SECURITY;

CREATE POLICY "All authenticated view holidays" ON public.holidays
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admin/HR manage holidays" ON public.holidays
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr'));

CREATE TRIGGER set_holidays_updated_at BEFORE UPDATE ON public.holidays
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Seed default leave balances for current year for all existing employees
INSERT INTO public.leave_balances (employee_id, leave_type, year, allocated)
SELECT e.id, lt::public.leave_type, EXTRACT(YEAR FROM CURRENT_DATE)::int,
  CASE lt WHEN 'casual' THEN 10 WHEN 'sick' THEN 8 WHEN 'paid' THEN 15 ELSE 0 END
FROM public.employees e
CROSS JOIN (VALUES ('casual'),('sick'),('paid'),('unpaid')) AS t(lt)
ON CONFLICT DO NOTHING;

-- A few sample holidays
INSERT INTO public.holidays (date, name) VALUES
  (DATE_TRUNC('year', CURRENT_DATE)::date + INTERVAL '0 day', 'New Year''s Day'),
  (DATE_TRUNC('year', CURRENT_DATE)::date + INTERVAL '180 day', 'Mid-Year Holiday'),
  (DATE_TRUNC('year', CURRENT_DATE)::date + INTERVAL '358 day', 'Year End Holiday')
ON CONFLICT (date) DO NOTHING;
