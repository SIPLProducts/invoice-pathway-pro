CREATE OR REPLACE FUNCTION public.receipt_posting_target_allowed(_type text, _kind text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$
 SELECT CASE WHEN _type='DMR' THEN _kind='GRN' WHEN _type='DSR' THEN _kind='SES' ELSE _kind IN ('GRN','SES') END
$$;
REVOKE ALL ON FUNCTION public.receipt_posting_target_allowed(text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.receipt_posting_target_allowed(text,text) TO authenticated,service_role;
DO $$ DECLARE d text; anchor text; BEGIN
 d:=pg_get_functiondef('public.get_approval_posting_configs(uuid,text)'::regprocedure);
 anchor:='WHERE h.plant_id=_plant AND h.receipt_type=_type';
 IF strpos(d,anchor)=0 THEN RAISE EXCEPTION 'Posting settings reader prerequisite missing'; END IF;
 d:=replace(d,anchor,anchor||' AND public.receipt_posting_target_allowed(_type,c.kind)');
 EXECUTE d;
 d:=pg_get_functiondef('public.save_approval_posting_configs(uuid,text,jsonb)'::regprocedure);
 anchor:=' SELECT id INTO h FROM approval_hierarchies';
 IF strpos(d,anchor)=0 THEN RAISE EXCEPTION 'Posting settings save prerequisite missing'; END IF;
 d:=replace(d,anchor,E' IF EXISTS(SELECT 1 FROM jsonb_array_elements(_rows) r WHERE NOT public.receipt_posting_target_allowed(_type,r->>\'posting_kind\')) THEN RAISE EXCEPTION \'DMR supports GRN only; DSR supports SES only\'; END IF;\n'||anchor);
 EXECUTE d;
 d:=pg_get_functiondef('public.receipt_posting_command(text,text,text,text,text,jsonb,uuid,jsonb,text,boolean)'::regprocedure);
 anchor:=' SELECT * INTO j FROM receipt_postings WHERE gate_id=_gate AND kind=_kind FOR UPDATE;';
 IF strpos(d,anchor)=0 THEN RAISE EXCEPTION 'Posting command prerequisite missing'; END IF;
 d:=replace(d,anchor,anchor||E'\n IF _action IN (\'prepare\',\'claim\') AND NOT public.receipt_posting_target_allowed(coalesce(a.receipt_type,(SELECT receipt_type FROM receipt_records WHERE gate_id=_gate)),_kind) THEN RAISE EXCEPTION \'DMR supports GRN only; DSR supports SES only\'; END IF;');
 EXECUTE d;
END $$;
COMMENT ON FUNCTION public.receipt_posting_target_allowed(text,text) IS 'Operational target restriction; existing history and recording of in-flight outcomes remain unchanged.';