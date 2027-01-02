CREATE TABLE public.store_promotions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 2 AND 120),
  message text NOT NULL DEFAULT '' CHECK (length(message) <= 600),
  image_path text,
  video_kind text NOT NULL DEFAULT 'none' CHECK (video_kind IN ('none','upload','youtube')),
  video_path text,
  youtube_id text CHECK (youtube_id IS NULL OR youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  button_label text CHECK (button_label IS NULL OR length(button_label) <= 40),
  button_url text CHECK (button_url IS NULL OR (length(button_url) <= 500 AND button_url ~ '^(https://|/[a-zA-Z])')),
  audience text NOT NULL DEFAULT 'all' CHECK (audience IN ('all','stores','business','plan')),
  target_store_ids uuid[] NOT NULL DEFAULT '{}',
  target_business_types text[] NOT NULL DEFAULT '{}',
  target_plans text[] NOT NULL DEFAULT '{}',
  active boolean NOT NULL DEFAULT false,
  priority integer NOT NULL DEFAULT 0 CHECK (priority BETWEEN 0 AND 100),
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at),
  CHECK ((video_kind = 'upload') = (video_path IS NOT NULL)),
  CHECK ((video_kind = 'youtube') = (youtube_id IS NOT NULL)),
  CHECK ((button_label IS NULL) = (button_url IS NULL))
);
CREATE INDEX store_promotions_active_idx ON public.store_promotions (active, priority DESC, created_at DESC);
GRANT SELECT ON public.store_promotions TO authenticated;
GRANT ALL ON public.store_promotions TO service_role;
ALTER TABLE public.store_promotions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Platform owner reads promotions" ON public.store_promotions FOR SELECT TO authenticated
  USING ((SELECT public.is_platform_admin((SELECT auth.uid()))));

CREATE OR REPLACE FUNCTION public.my_store_promotions()
RETURNS TABLE (id uuid, title text, message text, image_path text, video_kind text, video_path text, youtube_id text,
  button_label text, button_url text, priority integer, starts_at timestamptz, ends_at timestamptz, updated_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT p.id, p.title, p.message, p.image_path, p.video_kind, p.video_path, p.youtube_id,
         p.button_label, p.button_url, p.priority, p.starts_at, p.ends_at, p.updated_at
  FROM public.store_promotions p
  WHERE p.active
    AND (p.starts_at IS NULL OR p.starts_at <= now())
    AND (p.ends_at IS NULL OR p.ends_at > now())
    AND EXISTS (
      SELECT 1 FROM public.store_members m JOIN public.stores s ON s.id = m.store_id
      WHERE m.user_id = auth.uid() AND s.status <> 'blocked' AND (
        p.audience = 'all'
        OR (p.audience = 'stores' AND s.id = ANY (p.target_store_ids))
        OR (p.audience = 'business' AND s.business_type = ANY (p.target_business_types))
        OR (p.audience = 'plan' AND s.plan_type = ANY (p.target_plans))))
  ORDER BY p.priority DESC, p.created_at DESC, p.id
  LIMIT 20
$$;
REVOKE EXECUTE ON FUNCTION public.my_store_promotions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_store_promotions() TO authenticated, service_role;

CREATE POLICY "Platform owner uploads promotion media" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'store-promotions' AND (SELECT public.is_platform_admin((SELECT auth.uid()))));
CREATE POLICY "Targeted stores read promotion media" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'store-promotions' AND (
    (SELECT public.is_platform_admin((SELECT auth.uid())))
    OR (storage.foldername(name))[1] IN (SELECT mp.id::text FROM public.my_store_promotions() mp)));

CREATE TABLE public.store_payment_archive (
  id uuid PRIMARY KEY,
  store_name text NOT NULL,
  currency text NOT NULL,
  amount numeric NOT NULL,
  method text NOT NULL,
  reference text,
  note text,
  period_start date,
  period_end date,
  paid_at timestamptz NOT NULL,
  removed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX store_payment_archive_paid_at_idx ON public.store_payment_archive (paid_at DESC);
GRANT SELECT ON public.store_payment_archive TO authenticated;
GRANT ALL ON public.store_payment_archive TO service_role;
ALTER TABLE public.store_payment_archive ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Platform owner reads archived payments" ON public.store_payment_archive FOR SELECT TO authenticated
  USING ((SELECT public.is_platform_admin((SELECT auth.uid()))));

CREATE OR REPLACE FUNCTION public.delete_store_records(_store_id uuid, _confirm_name text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE s public.stores; members uuid[]; removable uuid[];
BEGIN
  SELECT * INTO s FROM public.stores WHERE id = _store_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Store not found'; END IF;
  IF trim(coalesce(_confirm_name, '')) <> trim(s.name) THEN RAISE EXCEPTION 'Type the store name exactly to confirm'; END IF;

  SELECT coalesce(array_agg(DISTINCT x.user_id), '{}') INTO members FROM (
    SELECT user_id FROM public.store_members WHERE store_id = _store_id
    UNION SELECT user_id FROM public.store_credentials WHERE store_id = _store_id) x;
  SELECT coalesce(array_agg(u), '{}') INTO removable FROM unnest(members) u
  WHERE NOT EXISTS (SELECT 1 FROM public.platform_admins a WHERE a.user_id = u)
    AND NOT EXISTS (SELECT 1 FROM public.store_members m WHERE m.user_id = u AND m.store_id <> _store_id)
    AND NOT EXISTS (SELECT 1 FROM public.software_purchases sp WHERE sp.user_id = u);

  INSERT INTO public.store_payment_archive (id, store_name, currency, amount, method, reference, note, period_start, period_end, paid_at)
  SELECT p.id, s.name, s.currency, p.amount, p.method, p.reference, p.note, p.period_start, p.period_end, p.paid_at
  FROM public.store_payments p WHERE p.store_id = _store_id;

  UPDATE public.store_applications SET store_id = NULL,
    review_note = trim(coalesce(review_note, '') || ' [Store deleted ' || current_date || ']')
  WHERE store_id = _store_id;
  UPDATE public.store_promotions SET target_store_ids = array_remove(target_store_ids, _store_id), updated_at = now()
  WHERE _store_id = ANY (target_store_ids);

  DELETE FROM public.stores WHERE id = _store_id;
  RETURN jsonb_build_object('store_name', s.name, 'members', to_jsonb(members), 'removable', to_jsonb(removable));
END
$$;
REVOKE EXECUTE ON FUNCTION public.delete_store_records(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_store_records(uuid, text) TO service_role;