
-- Enums
CREATE TYPE public.candidate_stage AS ENUM ('applied','screening','interview','offer','hired','rejected');

-- Candidates
CREATE TABLE public.candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_posting_id UUID REFERENCES public.job_postings(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  resume_url TEXT,
  stage public.candidate_stage NOT NULL DEFAULT 'applied',
  source TEXT,
  notes TEXT,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.candidates TO authenticated;
GRANT ALL ON public.candidates TO service_role;
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth view candidates" ON public.candidates FOR SELECT TO authenticated USING (true);
CREATE POLICY "HR manage candidates" ON public.candidates FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr') OR public.has_role(auth.uid(),'recruiter'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr') OR public.has_role(auth.uid(),'recruiter'));
CREATE TRIGGER candidates_set_updated_at BEFORE UPDATE ON public.candidates FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Stage history
CREATE TABLE public.candidate_stage_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  from_stage public.candidate_stage,
  to_stage public.candidate_stage NOT NULL,
  changed_by UUID,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.candidate_stage_history TO authenticated;
GRANT ALL ON public.candidate_stage_history TO service_role;
ALTER TABLE public.candidate_stage_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth view stage history" ON public.candidate_stage_history FOR SELECT TO authenticated USING (true);
CREATE POLICY "HR manage stage history" ON public.candidate_stage_history FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr') OR public.has_role(auth.uid(),'recruiter'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr') OR public.has_role(auth.uid(),'recruiter'));

-- Interview notes
CREATE TABLE public.interview_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  interviewer TEXT,
  interview_date DATE,
  rating INT,
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.interview_notes TO authenticated;
GRANT ALL ON public.interview_notes TO service_role;
ALTER TABLE public.interview_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth view interview notes" ON public.interview_notes FOR SELECT TO authenticated USING (true);
CREATE POLICY "HR manage interview notes" ON public.interview_notes FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr') OR public.has_role(auth.uid(),'recruiter'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr') OR public.has_role(auth.uid(),'recruiter'));
CREATE TRIGGER interview_notes_set_updated_at BEFORE UPDATE ON public.interview_notes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Onboarding tasks
CREATE TABLE public.onboarding_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  due_date DATE,
  completed BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMPTZ,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.onboarding_tasks TO authenticated;
GRANT ALL ON public.onboarding_tasks TO service_role;
ALTER TABLE public.onboarding_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth view onboarding" ON public.onboarding_tasks FOR SELECT TO authenticated USING (true);
CREATE POLICY "HR manage onboarding" ON public.onboarding_tasks FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr') OR public.has_role(auth.uid(),'recruiter'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr') OR public.has_role(auth.uid(),'recruiter'));
CREATE TRIGGER onboarding_tasks_set_updated_at BEFORE UPDATE ON public.onboarding_tasks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Trigger: log stage changes
CREATE OR REPLACE FUNCTION public.log_candidate_stage_change()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.candidate_stage_history(candidate_id, from_stage, to_stage)
    VALUES (NEW.id, NULL, NEW.stage);
  ELSIF NEW.stage IS DISTINCT FROM OLD.stage THEN
    INSERT INTO public.candidate_stage_history(candidate_id, from_stage, to_stage)
    VALUES (NEW.id, OLD.stage, NEW.stage);
    -- auto-seed onboarding when hired
    IF NEW.stage = 'hired' AND NOT EXISTS (SELECT 1 FROM public.onboarding_tasks WHERE candidate_id = NEW.id) THEN
      INSERT INTO public.onboarding_tasks(candidate_id, title, sort_order) VALUES
        (NEW.id, 'Send offer letter', 1),
        (NEW.id, 'Collect signed offer & documents', 2),
        (NEW.id, 'Setup email & system accounts', 3),
        (NEW.id, 'Provision laptop & equipment', 4),
        (NEW.id, 'Schedule orientation', 5),
        (NEW.id, 'Assign onboarding buddy', 6),
        (NEW.id, 'Add to payroll', 7),
        (NEW.id, 'Complete HR paperwork', 8);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER candidates_stage_change AFTER INSERT OR UPDATE OF stage ON public.candidates
  FOR EACH ROW EXECUTE FUNCTION public.log_candidate_stage_change();
