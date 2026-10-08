CREATE TABLE public.convergence_report_settings (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  enabled boolean NOT NULL DEFAULT false,
  recipients text[] NOT NULL DEFAULT '{}',
  frequency text NOT NULL DEFAULT 'weekly' CHECK (frequency IN ('daily','weekly')),
  send_hour_utc int NOT NULL DEFAULT 4 CHECK (send_hour_utc BETWEEN 0 AND 23),
  weekday int NOT NULL DEFAULT 1 CHECK (weekday BETWEEN 0 AND 6),
  include_pass_rate boolean NOT NULL DEFAULT true,
  include_mismatches boolean NOT NULL DEFAULT true,
  include_recent_runs boolean NOT NULL DEFAULT true,
  app_url text,
  last_sent_at timestamptz,
  last_error text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.convergence_report_settings TO authenticated;
GRANT ALL ON public.convergence_report_settings TO service_role;
ALTER TABLE public.convergence_report_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read report settings" ON public.convergence_report_settings FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins insert report settings" ON public.convergence_report_settings FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins update report settings" ON public.convergence_report_settings FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));