CREATE OR REPLACE FUNCTION public.record_promotion_activity(_promotion_id uuid, _store_id uuid, _display_id uuid, _kind text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.store_promotions; changed integer;
BEGIN
 IF auth.uid() IS NULL OR public.is_platform_admin(auth.uid()) OR _kind IS NULL OR _kind NOT IN ('view','click') OR _display_id IS NULL THEN RETURN false; END IF;
 SELECT * INTO p FROM public.store_promotions WHERE id = _promotion_id FOR UPDATE;
 IF NOT FOUND OR NOT p.active OR (p.starts_at IS NOT NULL AND p.starts_at > now()) OR (p.ends_at IS NOT NULL AND p.ends_at <= now()) THEN RETURN false; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.store_members m JOIN public.stores s ON s.id=m.store_id
  WHERE m.user_id=auth.uid() AND s.id=_store_id AND s.status <> 'blocked' AND (
   p.audience='all' OR (p.audience='stores' AND s.id=ANY(p.target_store_ids)) OR
   (p.audience='business' AND s.business_type=ANY(p.target_business_types)) OR
   (p.audience='plan' AND s.plan_type=ANY(p.target_plans)))) THEN RETURN false; END IF;
 IF _kind='view' THEN
  INSERT INTO public.promotion_displays(promotion_id,display_id,user_id,store_id) VALUES (_promotion_id,_display_id,auth.uid(),_store_id) ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed=1 THEN UPDATE public.store_promotions SET view_count=view_count+1 WHERE id=_promotion_id; END IF;
 ELSE
  IF p.button_url IS NULL OR p.button_label IS NULL THEN RETURN false; END IF;
  UPDATE public.promotion_displays SET clicked=true WHERE promotion_id=_promotion_id AND display_id=_display_id AND user_id=auth.uid() AND store_id=_store_id AND NOT clicked;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed=1 THEN UPDATE public.store_promotions SET click_count=click_count+1 WHERE id=_promotion_id; END IF;
 END IF;
 RETURN EXISTS(SELECT 1 FROM public.promotion_displays WHERE promotion_id=_promotion_id AND display_id=_display_id AND user_id=auth.uid() AND store_id=_store_id AND (_kind='view' OR clicked));
END $$;
REVOKE EXECUTE ON FUNCTION public.record_promotion_activity(uuid,uuid,uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_promotion_activity(uuid,uuid,uuid,text) TO authenticated;