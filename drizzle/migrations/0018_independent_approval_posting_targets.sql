CREATE TABLE public.approval_posting_configs (
 hierarchy_id uuid NOT NULL REFERENCES public.approval_hierarchies(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK (kind IN ('GRN','SES')),
 mode text NOT NULL CHECK (mode IN ('Manual','Automatic')),
 PRIMARY KEY(hierarchy_id,kind)
);
GRANT SELECT ON public.approval_posting_configs TO authenticated;
GRANT ALL ON public.approval_posting_configs TO service_role;
ALTER TABLE public.approval_posting_configs ENABLE ROW LEVEL SECURITY;
CREATE POLICY approval_posting_configs_read ON public.approval_posting_configs FOR SELECT TO authenticated USING (public.has_permission((select auth.uid()),'approvals','view') OR public.has_permission((select auth.uid()),'grn','view') OR public.has_permission((select auth.uid()),'role_management','view'));
INSERT INTO public.approval_posting_configs(hierarchy_id,kind,mode) SELECT id,posting_kind,posting_mode FROM public.approval_hierarchies WHERE posting_kind IN ('GRN','SES');
CREATE OR REPLACE FUNCTION public.get_approval_posting_configs(_plant uuid,_type text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT (public.has_permission(auth.uid(),'approvals','view') OR public.has_permission(auth.uid(),'grn','view') OR public.has_permission(auth.uid(),'role_management','view')) THEN RAISE EXCEPTION 'Posting settings access required'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('posting_kind',c.kind,'posting_mode',c.mode) ORDER BY c.kind),'[]'::jsonb) FROM approval_posting_configs c JOIN approval_hierarchies h ON h.id=c.hierarchy_id WHERE h.plant_id=_plant AND h.receipt_type=_type);
END $$;
REVOKE ALL ON FUNCTION public.get_approval_posting_configs(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_approval_posting_configs(uuid,text) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.save_approval_posting_configs(_plant uuid,_type text,_rows jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE h uuid; row jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=auth.uid() AND status='active' AND deleted_at IS NULL) OR NOT public.has_permission(auth.uid(),'role_management','edit') THEN RAISE EXCEPTION 'Not allowed to configure posting'; END IF;
 IF jsonb_typeof(_rows) IS DISTINCT FROM 'array' OR jsonb_array_length(_rows)>2 THEN RAISE EXCEPTION 'Select up to two distinct posting targets'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(_rows) r WHERE jsonb_typeof(r) IS DISTINCT FROM 'object' OR coalesce(r->>'posting_kind','') NOT IN ('GRN','SES') OR coalesce(r->>'posting_mode','') NOT IN ('Manual','Automatic')) OR (SELECT count(DISTINCT r->>'posting_kind') FROM jsonb_array_elements(_rows) r)<>jsonb_array_length(_rows) THEN RAISE EXCEPTION 'Select distinct GRN or SES rows with valid modes'; END IF;
 SELECT id INTO h FROM approval_hierarchies WHERE plant_id=_plant AND receipt_type=_type FOR UPDATE;
 IF h IS NULL THEN RAISE EXCEPTION 'Save an approval hierarchy first'; END IF;
 IF NOT EXISTS(SELECT 1 FROM plants WHERE id=_plant AND status='active' AND deleted_at IS NULL) THEN RAISE EXCEPTION 'Select an active plant'; END IF;
 DELETE FROM approval_posting_configs WHERE hierarchy_id=h;
 FOR row IN SELECT value FROM jsonb_array_elements(_rows) LOOP INSERT INTO approval_posting_configs(hierarchy_id,kind,mode) VALUES(h,row->>'posting_kind',row->>'posting_mode'); END LOOP;
 UPDATE approval_hierarchies SET posting_kind=coalesce(_rows->0->>'posting_kind','None'),posting_mode=coalesce(_rows->0->>'posting_mode','Manual'),updated_by=auth.uid(),updated_at=now() WHERE id=h;
END $$;
REVOKE ALL ON FUNCTION public.save_approval_posting_configs(uuid,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_approval_posting_configs(uuid,text,jsonb) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.save_posting_config(_plant uuid,_type text,_kind text,_mode text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE rows jsonb;
BEGIN
 SELECT coalesce(jsonb_agg(jsonb_build_object('posting_kind',c.kind,'posting_mode',c.mode) ORDER BY c.kind),'[]'::jsonb) INTO rows FROM approval_posting_configs c JOIN approval_hierarchies h ON h.id=c.hierarchy_id WHERE h.plant_id=_plant AND h.receipt_type=_type AND c.kind<>_kind;
 IF _kind='None' THEN
  IF jsonb_array_length(rows)>1 THEN RAISE EXCEPTION 'Use the new posting settings screen to remove multiple targets'; END IF;
  rows:='[]'::jsonb;
 ELSE rows:=rows||jsonb_build_array(jsonb_build_object('posting_kind',_kind,'posting_mode',_mode)); END IF;
 PERFORM public.save_approval_posting_configs(_plant,_type,rows);
END $$;
DO $$
DECLARE d text; old text;
BEGIN
 d:=pg_get_functiondef('public.receipt_posting_command(text,text,text,text,text,jsonb,uuid,jsonb,text,boolean)'::regprocedure);
 old:='SELECT * INTO cfg FROM approval_hierarchies WHERE plant_id=a.plant_id AND receipt_type=a.receipt_type;';
 IF position(old in d)=0 THEN RAISE EXCEPTION 'Posting configuration resolver not found'; END IF;
 d:=replace(d,old,old||E'\n  cfg.posting_kind:=\'None\'; cfg.posting_mode:=\'Manual\';\n  SELECT kind,mode INTO cfg.posting_kind,cfg.posting_mode FROM approval_posting_configs WHERE hierarchy_id=cfg.id AND kind=_kind;\n  cfg.posting_kind:=coalesce(cfg.posting_kind,\'None\'); cfg.posting_mode:=coalesce(cfg.posting_mode,\'Manual\');');
 d:=replace(d,'h.posting_kind<>''None''','EXISTS(SELECT 1 FROM approval_posting_configs c WHERE c.hierarchy_id=h.id)');
 d:=replace(d,'IF cfg.posting_kind<>''None'' AND cfg.posting_kind<>_kind THEN','IF cfg.id IS NOT NULL AND cfg.posting_kind=''None'' AND EXISTS(SELECT 1 FROM approval_posting_configs WHERE hierarchy_id=cfg.id) THEN');
 EXECUTE d;
END $$;
COMMENT ON COLUMN public.approval_hierarchies.posting_kind IS 'Legacy summary only; target authorization resolves approval_posting_configs.';
COMMENT ON COLUMN public.approval_hierarchies.posting_mode IS 'Legacy summary only; each approval_posting_configs target owns its mode.';