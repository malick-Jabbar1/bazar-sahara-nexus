CREATE TABLE public.convergence_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  run_label text NOT NULL,
  branch text,
  commit_sha text,
  ci_run_url text,
  summary_html_url text,
  status text NOT NULL CHECK (status IN ('pass','fail')),
  total_cycles int NOT NULL DEFAULT 0,
  failed_cycles int NOT NULL DEFAULT 0,
  raw jsonb
);
GRANT SELECT ON public.convergence_runs TO authenticated;
GRANT ALL ON public.convergence_runs TO service_role;
ALTER TABLE public.convergence_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read runs" ON public.convergence_runs FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE INDEX convergence_runs_created_idx ON public.convergence_runs (created_at DESC);

CREATE TABLE public.convergence_cycles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES public.convergence_runs(id) ON DELETE CASCADE,
  cycle int NOT NULL,
  expected int,
  actual int,
  diverged boolean NOT NULL DEFAULT false,
  events jsonb,
  UNIQUE (run_id, cycle)
);
GRANT SELECT ON public.convergence_cycles TO authenticated;
GRANT ALL ON public.convergence_cycles TO service_role;
ALTER TABLE public.convergence_cycles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read cycles" ON public.convergence_cycles FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.convergence_explanations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES public.convergence_runs(id) ON DELETE CASCADE,
  model text NOT NULL,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.convergence_explanations TO authenticated;
GRANT ALL ON public.convergence_explanations TO service_role;
ALTER TABLE public.convergence_explanations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read explanations" ON public.convergence_explanations FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));