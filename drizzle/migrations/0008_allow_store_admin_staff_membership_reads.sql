CREATE OR REPLACE FUNCTION public.my_store_ids() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT store_id FROM public.store_members WHERE user_id=auth.uid() $$;
REVOKE ALL ON FUNCTION public.my_store_ids() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.my_store_ids() TO authenticated,service_role;
DROP POLICY "Own membership or platform admin" ON public.store_members;
CREATE POLICY "Own membership or authorized store admin" ON public.store_members FOR SELECT TO authenticated USING (user_id=(select auth.uid()) OR (select public.is_platform_admin((select auth.uid()))) OR ((select public.has_role((select auth.uid()),'admin')) AND store_id IN (SELECT public.my_store_ids())));