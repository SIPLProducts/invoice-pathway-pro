DO $migration$
DECLARE definition text; redundant text := '  ELSIF _automatic THEN
   IF a.id IS NULL OR a.status <> ''Approved'' OR cfg.posting_mode IS DISTINCT FROM ''Automatic'' OR cfg.posting_kind IS DISTINCT FROM _kind OR NOT (writer OR actor) THEN RAISE EXCEPTION ''Final approval and automatic posting authorization required''; END IF;
  ELSIF NOT writer THEN RAISE EXCEPTION ''Posting permission and plant assignment required''; END IF;';
BEGIN
 SELECT pg_get_functiondef('public.receipt_posting_command(text,text,text,text,text,jsonb,uuid,jsonb,text,boolean)'::regprocedure) INTO definition;
 IF position(redundant IN definition)=0 THEN RAISE EXCEPTION 'Expected redundant claim check not found'; END IF;
 EXECUTE replace(definition, redundant, '  ELSIF NOT writer THEN RAISE EXCEPTION ''Posting permission and plant assignment required''; END IF;');
END $migration$;