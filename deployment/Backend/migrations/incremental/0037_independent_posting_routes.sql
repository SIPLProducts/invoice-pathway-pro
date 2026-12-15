-- Preserve existing access while making the two routes independently configurable.
ALTER TABLE public.approval_posting_configs
 ADD COLUMN manual_enabled boolean NOT NULL DEFAULT true,
 ADD COLUMN automatic_enabled boolean NOT NULL DEFAULT false;
UPDATE public.approval_posting_configs SET automatic_enabled=(mode='Automatic');
ALTER TABLE public.approval_posting_configs ADD CONSTRAINT posting_route_selected CHECK (manual_enabled OR automatic_enabled),
 ADD CONSTRAINT posting_route_mode CHECK (mode=CASE WHEN automatic_enabled THEN 'Automatic' ELSE 'Manual' END);

CREATE OR REPLACE FUNCTION public.get_approval_posting_configs(_plant uuid,_type text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT (public.has_permission(auth.uid(),'approvals','view') OR public.has_permission(auth.uid(),'grn_create','view') OR public.has_permission(auth.uid(),'ses_create','view') OR public.has_permission(auth.uid(),'approval_hierarchies','view')) THEN RAISE EXCEPTION 'Posting settings access required'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('posting_kind',c.kind,'posting_mode',c.mode,'manual_enabled',c.manual_enabled,'automatic_enabled',c.automatic_enabled) ORDER BY c.kind),'[]'::jsonb) FROM approval_posting_configs c JOIN approval_hierarchies h ON h.id=c.hierarchy_id WHERE h.plant_id=_plant AND h.receipt_type=_type AND public.receipt_posting_target_allowed(_type,c.kind));
END $$;
REVOKE ALL ON FUNCTION public.get_approval_posting_configs(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_approval_posting_configs(uuid,text) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.save_approval_posting_configs(_plant uuid,_type text,_rows jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE h uuid; row jsonb; old public.approval_posting_configs; m boolean; a boolean;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=auth.uid() AND status='active' AND deleted_at IS NULL) OR NOT public.has_permission(auth.uid(),'approval_hierarchies','edit') THEN RAISE EXCEPTION 'Not allowed to configure posting'; END IF;
 IF jsonb_typeof(_rows) IS DISTINCT FROM 'array' OR jsonb_array_length(_rows) NOT BETWEEN 1 AND 2 THEN RAISE EXCEPTION 'Select at least one posting option'; END IF;
 IF _type IS NULL OR _type NOT IN ('DMR','DSR','DER') OR EXISTS(SELECT 1 FROM jsonb_array_elements(_rows) r WHERE jsonb_typeof(r) IS DISTINCT FROM 'object' OR coalesce(r->>'posting_kind','') NOT IN ('GRN','SES') OR coalesce(r->>'posting_mode','') NOT IN ('Manual','Automatic')) OR (SELECT count(DISTINCT r->>'posting_kind') FROM jsonb_array_elements(_rows) r)<>jsonb_array_length(_rows) THEN RAISE EXCEPTION 'Select distinct valid posting targets'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(_rows) r WHERE NOT public.receipt_posting_target_allowed(_type,r->>'posting_kind')) THEN RAISE EXCEPTION 'DMR supports GRN only; DSR supports SES only'; END IF;
 SELECT id INTO h FROM approval_hierarchies WHERE plant_id=_plant AND receipt_type=_type FOR UPDATE;
 IF h IS NULL THEN RAISE EXCEPTION 'Save an approval hierarchy first'; END IF;
 IF NOT EXISTS(SELECT 1 FROM plants WHERE id=_plant AND status='active' AND deleted_at IS NULL) THEN RAISE EXCEPTION 'Select an active plant'; END IF;
 FOR row IN SELECT value FROM jsonb_array_elements(_rows) LOOP
  SELECT * INTO old FROM approval_posting_configs WHERE hierarchy_id=h AND kind=row->>'posting_kind';
  IF row ? 'manual_enabled' OR row ? 'automatic_enabled' THEN
   IF jsonb_typeof(row->'manual_enabled') IS DISTINCT FROM 'boolean' OR jsonb_typeof(row->'automatic_enabled') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'Both posting choices must be boolean'; END IF;
   m:=(row->>'manual_enabled')::boolean; a:=(row->>'automatic_enabled')::boolean;
  ELSE
   -- An older client cannot silently re-enable disabled manual access when preserving a mode.
   m:=CASE WHEN old.mode=row->>'posting_mode' THEN old.manual_enabled ELSE true END;
   a:=(row->>'posting_mode'='Automatic');
  END IF;
  IF NOT (m OR a) THEN RAISE EXCEPTION 'Select Manual or Automatic for each target'; END IF;
  IF row->>'posting_mode' IS DISTINCT FROM (CASE WHEN a THEN 'Automatic' ELSE 'Manual' END) THEN RAISE EXCEPTION 'Posting mode does not match selected routes'; END IF;
  INSERT INTO approval_posting_configs(hierarchy_id,kind,mode,manual_enabled,automatic_enabled) VALUES(h,row->>'posting_kind',row->>'posting_mode',m,a)
  ON CONFLICT(hierarchy_id,kind) DO UPDATE SET mode=excluded.mode,manual_enabled=excluded.manual_enabled,automatic_enabled=excluded.automatic_enabled;
 END LOOP;
 DELETE FROM approval_posting_configs c WHERE hierarchy_id=h AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(_rows) r WHERE r->>'posting_kind'=c.kind);
 UPDATE approval_hierarchies SET posting_kind=_rows->0->>'posting_kind',posting_mode=_rows->0->>'posting_mode',updated_by=auth.uid(),updated_at=now() WHERE id=h;
END $$;
REVOKE ALL ON FUNCTION public.save_approval_posting_configs(uuid,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_approval_posting_configs(uuid,text,jsonb) TO authenticated,service_role;

CREATE FUNCTION public.bind_receipt_posting_plant(_actor uuid,_gate text,_code text,_kind text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.plants; t text;
BEGIN
 SELECT receipt_type INTO t FROM receipt_records WHERE gate_id=_gate;
 IF _kind IS NULL OR _kind NOT IN ('GRN','SES') OR t IS NULL OR NOT public.receipt_posting_target_allowed(t,_kind) THEN RAISE EXCEPTION 'Known receipt and matching posting target required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=_actor AND status='active' AND deleted_at IS NULL) OR NOT public.has_permission(_actor,CASE WHEN _kind='SES' THEN 'ses_create' ELSE 'grn_create' END,'create') THEN RAISE EXCEPTION 'Posting permission required'; END IF;
 IF (SELECT count(*) FROM plants WHERE code=btrim(_code) AND status='active' AND deleted_at IS NULL)<>1 THEN RAISE EXCEPTION 'One registered active SAP plant required'; END IF;
 SELECT * INTO p FROM plants WHERE code=btrim(_code) AND status='active' AND deleted_at IS NULL;
 IF NOT public.is_master_admin(_actor) AND NOT EXISTS(SELECT 1 FROM user_plants WHERE user_id=_actor AND plant_id=p.id) THEN RAISE EXCEPTION 'Plant assignment required'; END IF;
 IF EXISTS(SELECT 1 FROM receipt_approvals WHERE gate_id=_gate AND plant_id<>p.id) THEN RAISE EXCEPTION 'SAP plant differs from the approval plant'; END IF;
 INSERT INTO dmr_approval_plant_checks(gate_id,actor_id,plant_id,expires_at) VALUES(_gate,_actor,p.id,now()+interval '2 minutes') ON CONFLICT(gate_id,actor_id) DO UPDATE SET plant_id=excluded.plant_id,expires_at=excluded.expires_at;
 RETURN p.id;
END $$;
REVOKE ALL ON FUNCTION public.bind_receipt_posting_plant(uuid,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bind_receipt_posting_plant(uuid,text,text,text) TO service_role;

-- Called inside the existing receipt advisory lock. Settings are share-locked through claim.
CREATE FUNCTION public.assert_receipt_posting_route(_gate text,_kind text,_automatic boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p uuid; t text; s text; h uuid; c public.approval_posting_configs;
BEGIN
 SELECT plant_id,receipt_type,status INTO p,t,s FROM receipt_approvals WHERE gate_id=_gate;
 IF p IS NULL THEN
  SELECT plant_id INTO p FROM dmr_approval_plant_checks WHERE gate_id=_gate AND actor_id=auth.uid() AND expires_at>now();
  SELECT receipt_type INTO t FROM receipt_records WHERE gate_id=_gate;
 END IF;
 IF p IS NULL OR t IS NULL THEN RAISE EXCEPTION 'Verify the receipt SAP plant before posting'; END IF;
 IF NOT EXISTS(SELECT 1 FROM plants WHERE id=p AND status='active' AND deleted_at IS NULL) THEN RAISE EXCEPTION 'Active receipt plant required'; END IF;
 SELECT id INTO h FROM approval_hierarchies WHERE plant_id=p AND receipt_type=t FOR SHARE;
 SELECT * INTO c FROM approval_posting_configs WHERE hierarchy_id=h AND kind=_kind;
 IF NOT public.receipt_posting_target_allowed(t,_kind) THEN RAISE EXCEPTION 'DMR supports GRN only; DSR supports SES only'; END IF;
 IF _automatic THEN
  IF c.automatic_enabled IS DISTINCT FROM true OR s IS DISTINCT FROM 'Approved' THEN RAISE EXCEPTION 'Final approval and enabled Automatic posting required'; END IF;
 ELSE
  IF c.manual_enabled=false THEN RAISE EXCEPTION 'Automatic posting only: submit this receipt for approval'; END IF;
  IF s IS NOT NULL AND s<>'Approved' THEN RAISE EXCEPTION 'Complete the current approval round before posting'; END IF;
 END IF;
 RETURN p;
END $$;
REVOKE ALL ON FUNCTION public.assert_receipt_posting_route(text,text,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.assert_receipt_posting_route(text,text,boolean) TO service_role;

DO $migration$
DECLARE d text; anchor text;
BEGIN
 d:=pg_get_functiondef('public.receipt_posting_command(text,text,text,text,text,jsonb,uuid,jsonb,text,boolean)'::regprocedure);
 anchor:=$a$ SELECT * INTO j FROM receipt_postings WHERE gate_id=_gate AND kind=_kind FOR UPDATE;$a$;
 IF position(anchor in d)=0 THEN RAISE EXCEPTION 'Posting reservation anchor missing'; END IF;
 d:=replace(d,anchor,anchor||$a$
 IF _action IN ('prepare','claim') THEN
  a.plant_id:=public.assert_receipt_posting_route(_gate,_kind,coalesce(_automatic,false));
  a.receipt_type:=coalesce(a.receipt_type,(SELECT receipt_type FROM receipt_records WHERE gate_id=_gate));
 END IF;$a$);
 anchor:=$a$ IF a.id IS NOT NULL THEN$a$;
 IF position(anchor in d)=0 THEN RAISE EXCEPTION 'Posting plant scope anchor missing'; END IF;
 d:=replace(d,anchor,$a$ IF a.plant_id IS NOT NULL THEN$a$);
 anchor:=$a$  IF a.id IS NULL AND EXISTS(SELECT 1 FROM receipt_records r JOIN approval_hierarchies h ON h.receipt_type=r.receipt_type WHERE r.gate_id=_gate AND EXISTS(SELECT 1 FROM approval_posting_configs c WHERE c.hierarchy_id=h.id)) THEN RAISE EXCEPTION 'Submit this receipt for plant approval first'; END IF;$a$;
 IF position(anchor in d)=0 THEN RAISE EXCEPTION 'Legacy global approval anchor missing'; END IF;
 d:=replace(d,anchor,'');
 anchor:=$a$CASE WHEN cfg.posting_kind=_kind THEN cfg.posting_mode ELSE 'Manual' END$a$;
 IF position(anchor in d)=0 THEN RAISE EXCEPTION 'Posting dispatch mode anchor missing'; END IF;
 d:=replace(d,anchor,$a$CASE WHEN _automatic THEN 'Automatic' ELSE 'Manual' END$a$);
 EXECUTE d;
END $migration$;
-- Legacy saves preserve the other target's independent selections.
DO $migration$
DECLARE d text; anchor text;
BEGIN
 d:=pg_get_functiondef('public.save_posting_config(uuid,text,text,text)'::regprocedure);
 anchor:=$a$jsonb_build_object('posting_kind',c.kind,'posting_mode',c.mode)$a$;
 IF position(anchor in d)=0 THEN RAISE EXCEPTION 'Legacy posting serializer missing'; END IF;
 d:=replace(d,anchor,$a$jsonb_build_object('posting_kind',c.kind,'posting_mode',c.mode,'manual_enabled',c.manual_enabled,'automatic_enabled',c.automatic_enabled)$a$);
 EXECUTE d;
END $migration$;
