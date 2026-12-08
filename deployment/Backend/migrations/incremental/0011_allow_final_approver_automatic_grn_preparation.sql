DO $migration$
DECLARE definition text; original text := 'IF NOT writer THEN RAISE EXCEPTION ''Posting permission and plant assignment required''; END IF;'; replacement text := 'IF _automatic THEN
   IF a.id IS NULL OR a.status <> ''Approved'' OR cfg.posting_mode IS DISTINCT FROM ''Automatic'' OR cfg.posting_kind IS DISTINCT FROM _kind OR NOT (writer OR actor) THEN RAISE EXCEPTION ''Final approval and automatic posting authorization required''; END IF;
  ELSIF NOT writer THEN RAISE EXCEPTION ''Posting permission and plant assignment required''; END IF;';
BEGIN
 SELECT pg_get_functiondef('public.receipt_posting_command(text,text,text,text,text,jsonb,uuid,jsonb,text,boolean)'::regprocedure) INTO definition;
 IF position(original IN definition)=0 THEN RAISE EXCEPTION 'Expected posting preparation permission check not found'; END IF;
 definition := replace(definition, original, replacement);
 definition := replace(definition, '  INSERT INTO receipt_postings(gate_id,kind,mode,api_name,endpoint,request_body,approval_round,created_by)', '  IF _automatic AND j.state=''Prepared'' AND j.mode=''Automatic'' AND j.approval_round IS NOT DISTINCT FROM a.round THEN RETURN j; END IF;
  INSERT INTO receipt_postings(gate_id,kind,mode,api_name,endpoint,request_body,approval_round,created_by)');
 EXECUTE definition;
END $migration$;