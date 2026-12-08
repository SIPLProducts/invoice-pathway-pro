CREATE OR REPLACE FUNCTION public.save_posting_config(_plant uuid,_type text,_kind text,_mode text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE rows jsonb; h uuid;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=auth.uid() AND status='active' AND deleted_at IS NULL) OR NOT public.has_permission(auth.uid(),'role_management','edit') THEN RAISE EXCEPTION 'Not allowed to configure posting'; END IF;
 IF _kind IS NULL OR _kind NOT IN ('None','GRN','SES') OR _mode IS NULL OR _mode NOT IN ('Manual','Automatic') OR (_kind='None' AND _mode='Automatic') THEN RAISE EXCEPTION 'Select a posting target and valid mode'; END IF;
 SELECT id INTO h FROM approval_hierarchies WHERE plant_id=_plant AND receipt_type=_type FOR UPDATE;
 IF h IS NULL THEN RAISE EXCEPTION 'Save an approval hierarchy first'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('posting_kind',c.kind,'posting_mode',c.mode) ORDER BY c.kind),'[]'::jsonb) INTO rows FROM approval_posting_configs c WHERE c.hierarchy_id=h AND c.kind<>_kind;
 IF _kind='None' THEN
  IF jsonb_array_length(rows)>1 THEN RAISE EXCEPTION 'Use the new posting settings screen to remove multiple targets'; END IF;
  rows:='[]'::jsonb;
 ELSE rows:=rows||jsonb_build_array(jsonb_build_object('posting_kind',_kind,'posting_mode',_mode)); END IF;
 PERFORM public.save_approval_posting_configs(_plant,_type,rows);
END $$;