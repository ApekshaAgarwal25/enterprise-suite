
-- DEPARTMENTS
CREATE TABLE public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.departments TO authenticated;
GRANT ALL ON public.departments TO service_role;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "departments read all authed" ON public.departments FOR SELECT TO authenticated USING (true);
CREATE POLICY "departments admin/hr manage" ON public.departments FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr'));
CREATE TRIGGER trg_departments_updated BEFORE UPDATE ON public.departments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- EMPLOYEES
CREATE TYPE public.employment_status AS ENUM ('active','on_leave','terminated');
CREATE TABLE public.employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  employee_code text NOT NULL UNIQUE,
  full_name text NOT NULL,
  email text,
  department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  position text,
  employment_status public.employment_status NOT NULL DEFAULT 'active',
  hire_date date,
  salary numeric(12,2),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.employees TO authenticated;
GRANT ALL ON public.employees TO service_role;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
CREATE POLICY "employees read all authed" ON public.employees FOR SELECT TO authenticated USING (true);
CREATE POLICY "employees admin/hr manage" ON public.employees FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr'));
CREATE TRIGGER trg_employees_updated BEFORE UPDATE ON public.employees
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE INDEX idx_employees_department ON public.employees(department_id);
CREATE INDEX idx_employees_status ON public.employees(employment_status);

-- ATTENDANCE
CREATE TYPE public.attendance_status AS ENUM ('present','absent','leave','late','half_day');
CREATE TABLE public.attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  date date NOT NULL,
  status public.attendance_status NOT NULL DEFAULT 'present',
  check_in timestamptz,
  check_out timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (employee_id, date)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance TO authenticated;
GRANT ALL ON public.attendance TO service_role;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
CREATE POLICY "attendance own read" ON public.attendance FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr')
    OR EXISTS (SELECT 1 FROM public.employees e WHERE e.id = attendance.employee_id AND e.profile_id = auth.uid())
  );
CREATE POLICY "attendance admin/hr manage" ON public.attendance FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr'));
CREATE TRIGGER trg_attendance_updated BEFORE UPDATE ON public.attendance
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE INDEX idx_attendance_date ON public.attendance(date);

-- JOB POSTINGS
CREATE TYPE public.job_status AS ENUM ('open','closed','on_hold');
CREATE TYPE public.employment_type AS ENUM ('full_time','part_time','contract','intern');
CREATE TABLE public.job_postings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  location text,
  employment_type public.employment_type NOT NULL DEFAULT 'full_time',
  status public.job_status NOT NULL DEFAULT 'open',
  openings integer NOT NULL DEFAULT 1,
  description text,
  posted_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_postings TO authenticated;
GRANT ALL ON public.job_postings TO service_role;
ALTER TABLE public.job_postings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "jobs read all authed" ON public.job_postings FOR SELECT TO authenticated USING (true);
CREATE POLICY "jobs admin/hr/recruiter manage" ON public.job_postings FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr') OR public.has_role(auth.uid(),'recruiter'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr') OR public.has_role(auth.uid(),'recruiter'));
CREATE TRIGGER trg_jobs_updated BEFORE UPDATE ON public.job_postings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- PAYROLL RUNS
CREATE TYPE public.payroll_status AS ENUM ('pending','processing','completed','failed');
CREATE TABLE public.payroll_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_month date NOT NULL UNIQUE,
  status public.payroll_status NOT NULL DEFAULT 'pending',
  total_amount numeric(14,2) NOT NULL DEFAULT 0,
  processed_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payroll_runs TO authenticated;
GRANT ALL ON public.payroll_runs TO service_role;
ALTER TABLE public.payroll_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "payroll read all authed" ON public.payroll_runs FOR SELECT TO authenticated USING (true);
CREATE POLICY "payroll admin/hr manage" ON public.payroll_runs FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr'));
CREATE TRIGGER trg_payroll_updated BEFORE UPDATE ON public.payroll_runs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- SEED DEMO DATA so dashboard charts render meaningfully on first login
INSERT INTO public.departments (name, description) VALUES
  ('Engineering','Product & platform engineering'),
  ('Sales','Revenue and partnerships'),
  ('Marketing','Brand and growth'),
  ('People','HR and talent'),
  ('Finance','Accounting & payroll')
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.employees (employee_code, full_name, email, department_id, position, employment_status, hire_date, salary)
SELECT 'E' || lpad(g::text,4,'0'),
       (ARRAY['Aisha Khan','Ravi Patel','Sara Lee','Tom Brown','Maya Rao','John Doe','Priya Singh','Liam Chen','Noah Park','Zoe Wu','Ben Garcia','Ella Kim','Omar Said','Iris Tan','Leo Fox','Nina Vega'])[1+((g-1)%16)],
       'emp' || g || '@example.com',
       (SELECT id FROM public.departments ORDER BY name OFFSET ((g-1)%5) LIMIT 1),
       (ARRAY['Engineer','Manager','Specialist','Lead','Analyst'])[1+((g-1)%5)],
       'active',
       current_date - (g*15),
       50000 + (g*1500)
FROM generate_series(1,22) g
ON CONFLICT (employee_code) DO NOTHING;

INSERT INTO public.attendance (employee_id, date, status)
SELECT e.id, current_date,
  (ARRAY['present','present','present','present','late','absent','leave']::public.attendance_status[])[1+(floor(random()*7))::int]
FROM public.employees e
ON CONFLICT (employee_id, date) DO NOTHING;

INSERT INTO public.job_postings (title, department_id, location, employment_type, status, openings)
VALUES
  ('Senior Frontend Engineer', (SELECT id FROM public.departments WHERE name='Engineering'), 'Remote', 'full_time', 'open', 2),
  ('Account Executive', (SELECT id FROM public.departments WHERE name='Sales'), 'New York', 'full_time', 'open', 3),
  ('Content Marketer', (SELECT id FROM public.departments WHERE name='Marketing'), 'Remote', 'full_time', 'open', 1),
  ('HR Coordinator', (SELECT id FROM public.departments WHERE name='People'), 'London', 'full_time', 'closed', 1);

INSERT INTO public.payroll_runs (period_month, status, total_amount, processed_at)
VALUES
  (date_trunc('month', current_date)::date, 'pending', 0, NULL),
  ((date_trunc('month', current_date) - interval '1 month')::date, 'completed', 185000, now() - interval '15 days');
