DO $$ DECLARE d text; old text; BEGIN
 d:=pg_get_functiondef('public.receipt_posting_command(text,text,text,text,text,jsonb,uuid,jsonb,text,boolean)'::regprocedure);
 old:='IF _automatic AND j.verified_cancellation IS NOT NULL AND (a.round IS NULL OR a.round<=j.cancelled_approval_round)';
 IF position(old in d)=0 THEN RAISE EXCEPTION 'Cancellation preparation anchor missing'; END IF;
 d:=replace(d,old,'IF (_automatic OR (cfg.posting_mode=''Automatic'' AND cfg.posting_kind=_kind)) AND j.verified_cancellation IS NOT NULL AND (j.cancelled_approval_round IS NULL OR a.round IS NULL OR a.round<=j.cancelled_approval_round)');
 EXECUTE d;
END $$;