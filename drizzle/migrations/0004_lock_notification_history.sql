DROP POLICY IF EXISTS "Allow insert from service role" ON public.notification_history;
DROP POLICY IF EXISTS "Allow public read access" ON public.notification_history;
REVOKE ALL ON public.notification_history FROM anon;
GRANT SELECT ON public.notification_history TO authenticated;
GRANT ALL ON public.notification_history TO service_role;
CREATE POLICY "Admins and managers read notification history" ON public.notification_history FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'manager'::app_role));