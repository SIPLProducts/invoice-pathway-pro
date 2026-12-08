DO $$ DECLARE d text; old text; BEGIN
 d:=pg_get_functiondef('public.confirm_grn_cancellation(uuid,text,timestamptz,jsonb)'::regprocedure);
 d:=replace(d,'cancelled_approval_round=a.round','cancelled_approval_round=coalesce(a.round,0)');
 EXECUTE d;
 d:=pg_get_functiondef('public.receipt_posting_command(text,text,text,text,text,jsonb,uuid,jsonb,text,boolean)'::regprocedure);
 old:='  IF _automatic AND a.id IS NULL THEN';
 IF position(old in d)=0 THEN RAISE EXCEPTION 'Posting claim migration anchor missing'; END IF;
 d:=replace(d,old,'  IF _automatic AND j.verified_cancellation IS NOT NULL AND (j.cancelled_approval_round IS NULL OR a.round IS NULL OR a.round<=j.cancelled_approval_round) THEN RAISE EXCEPTION ''A fresh approval round is required for automatic reposting''; END IF;
  IF _automatic AND a.id IS NULL THEN');
 EXECUTE d;
END $$;