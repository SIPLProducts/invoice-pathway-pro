-- A definite SAP rejection ("fail") no longer locks the receipt; an unconfirmed attempt can be released
-- by someone who may post, after the live SAP check showed no posting. Administrator reconcile is unchanged.
DO $$ DECLARE d text; anchor text; BEGIN
 d:=pg_get_functiondef('public.receipt_posting_command(text,text,text,text,text,jsonb,uuid,jsonb,text,boolean)'::regprocedure);
 anchor:=E' ELSE RAISE EXCEPTION \'Invalid posting action\'; END IF;';
 IF strpos(d,anchor)=0 THEN RAISE EXCEPTION 'Posting command prerequisite missing'; END IF;
 IF strpos(d,E'_action=\'release\'')>0 THEN RETURN; END IF;
 d:=replace(d,anchor,E' ELSIF _action=\'fail\' THEN
  IF j.state<>\'InFlight\' OR j.claim_token IS DISTINCT FROM _token OR j.claimed_by IS DISTINCT FROM uid THEN RAISE EXCEPTION \'Posting reservation does not belong to this request\'; END IF;
  IF length(btrim(coalesce(_note,\'\')))<5 THEN RAISE EXCEPTION \'SAP rejection message required\'; END IF;
  UPDATE receipt_postings SET state=\'NeedsPreparation\',documents=\'[]\'::jsonb,claim_token=NULL,review_note=left(_note,2000),updated_at=now() WHERE id=j.id RETURNING * INTO j;
 ELSIF _action=\'release\' THEN
  IF j.id IS NULL OR j.state NOT IN (\'InFlight\',\'Uncertain\') THEN RAISE EXCEPTION \'No unconfirmed posting to release\'; END IF;
  IF j.updated_at>now()-interval \'2 minutes\' THEN RAISE EXCEPTION \'Earlier attempt may still be running; wait two minutes before posting again\'; END IF;
  IF NOT (writer OR actor) OR (a.id IS NOT NULL AND a.status<>\'Approved\') THEN RAISE EXCEPTION \'Final approver or posting permission and plant assignment required\'; END IF;
  UPDATE receipt_postings SET state=\'NeedsPreparation\',documents=\'[]\'::jsonb,claim_token=NULL,claimed_by=NULL,review_note=left(\'Released for a new attempt by \'||coalesce((SELECT name FROM profiles WHERE id=uid),\'user\')||\' on \'||to_char(now() AT TIME ZONE \'UTC\',\'YYYY-MM-DD HH24:MI\')||\' UTC after the live SAP check showed no posting. \'||btrim(coalesce(_note,\'\')),2000),updated_at=now() WHERE id=j.id RETURNING * INTO j;
'||anchor);
 EXECUTE d;
END $$;
