
-- Audit log table
CREATE TABLE public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  performed_by uuid NOT NULL,
  action text NOT NULL,
  target_user_id uuid,
  details jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

-- Only admins can read audit logs
CREATE POLICY "Admins can read audit logs"
ON public.audit_log FOR SELECT
USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Authenticated users can insert (the app logs actions on their behalf)
CREATE POLICY "Authenticated users can insert audit logs"
ON public.audit_log FOR INSERT
WITH CHECK (auth.uid() = performed_by);
