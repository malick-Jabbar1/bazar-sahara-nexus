CREATE TABLE public.platform_admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.platform_admins TO authenticated;
GRANT ALL ON public.platform_admins TO service_role;
ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see own platform admin row" ON public.platform_admins FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.is_platform_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ select exists (select 1 from public.platform_admins where user_id = _user_id) $$;
REVOKE EXECUTE ON FUNCTION public.is_platform_admin(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_platform_admin(uuid) TO authenticated, service_role;

CREATE TABLE public.stores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  tagline text,
  logo_url text,
  owner_name text,
  phone text,
  whatsapp text,
  email text,
  address text,
  tax_number text,
  primary_color text NOT NULL DEFAULT '#1e3a8a',
  accent_color text NOT NULL DEFAULT '#d4a017',
  invoice_terms text,
  invoice_footer text NOT NULL DEFAULT 'Thank You for Shopping with Us!',
  plan_type text NOT NULL DEFAULT 'monthly',
  fee numeric(12,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'PKR',
  renewal_date date,
  status text NOT NULL DEFAULT 'active',
  grace_days integer NOT NULL DEFAULT 5,
  modules jsonb NOT NULL DEFAULT '{"voice_billing":true,"receivables":true,"wholesale_units":true,"multilingual":true}'::jsonb,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.store_members (
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, store_id)
);
CREATE INDEX store_members_store_id_idx ON public.store_members (store_id);
CREATE TABLE public.store_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  username text NOT NULL,
  role text NOT NULL DEFAULT 'admin',
  issued_password text,
  changed_by_user boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX store_credentials_store_id_idx ON public.store_credentials (store_id);
CREATE TABLE public.store_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  amount numeric(12,2) NOT NULL,
  method text NOT NULL,
  reference text,
  note text,
  period_start date,
  period_end date,
  paid_at timestamptz NOT NULL DEFAULT now(),
  recorded_by uuid
);
CREATE INDEX store_payments_store_id_idx ON public.store_payments (store_id, paid_at desc);

GRANT SELECT ON public.stores, public.store_members, public.store_credentials, public.store_payments TO authenticated;
GRANT ALL ON public.stores, public.store_members, public.store_credentials, public.store_payments TO service_role;
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members and platform admins read stores" ON public.stores FOR SELECT TO authenticated
  USING (id IN (select store_id from public.store_members where user_id = (select auth.uid())) OR (select public.is_platform_admin((select auth.uid()))));
CREATE POLICY "Own membership or platform admin" ON public.store_members FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.is_platform_admin((select auth.uid()))));
CREATE POLICY "Platform admins read credentials" ON public.store_credentials FOR SELECT TO authenticated
  USING ((select public.is_platform_admin((select auth.uid()))));
CREATE POLICY "Platform admins read payments" ON public.store_payments FOR SELECT TO authenticated
  USING ((select public.is_platform_admin((select auth.uid()))));

CREATE OR REPLACE FUNCTION public.store_license(_store_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ select jsonb_build_object('server_time', now(), 'status', s.status, 'plan_type', s.plan_type, 'renewal_date', s.renewal_date, 'grace_days', s.grace_days)
  from public.stores s where s.id = _store_id
  and (exists (select 1 from public.store_members m where m.store_id = s.id and m.user_id = auth.uid()) or public.is_platform_admin(auth.uid())) $$;
REVOKE EXECUTE ON FUNCTION public.store_license(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.store_license(uuid) TO authenticated, service_role;

INSERT INTO public.platform_admins (user_id) SELECT id FROM auth.users WHERE lower(email) = 'ajmallack@gmail.com' ON CONFLICT DO NOTHING;
WITH s AS (
  INSERT INTO public.stores (name, tagline, owner_name, email, plan_type, status)
  VALUES ('MJ Traders', 'Quality Products, Better Life', 'malik', 'ajmallack@gmail.com', 'forever', 'active') RETURNING id
)
INSERT INTO public.store_members (store_id, user_id) SELECT s.id, u.id FROM s, auth.users u WHERE lower(u.email) = 'ajmallack@gmail.com';