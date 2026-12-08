ALTER TABLE public.receipt_postings ADD COLUMN verified_cancellation jsonb, ADD COLUMN cancelled_approval_round integer;
ALTER TABLE public.receipt_postings DROP CONSTRAINT receipt_postings_state_check;
ALTER TABLE public.receipt_postings ADD CONSTRAINT receipt_postings_state_check CHECK(state IN ('Prepared','NeedsPreparation','InFlight','Posted','Uncertain','Cancelled'));
ALTER TABLE public.receipt_events DROP CONSTRAINT receipt_events_event_check;
ALTER TABLE public.receipt_events ADD CONSTRAINT receipt_events_event_check CHECK(event IN ('created','header_updated','items_updated','grn_posted','grn_cancelled','ses_posted','grn_cancellation_verified'));
CREATE OR REPLACE FUNCTION public.confirm_grn_cancellation(_actor uuid,_gate text,_expected_updated timestamptz,_reversals jsonb) RETURNS public.receipt_postings LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE j public.receipt_postings; a public.receipt_approvals; doc jsonb;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server verification required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=_actor AND status='active' AND deleted_at IS NULL) OR NOT (public.has_permission(_actor,'grn','create') OR public.has_permission(_actor,'dmr','edit')) THEN RAISE EXCEPTION 'Cancellation recovery permission required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_gate,0));
 SELECT * INTO a FROM receipt_approvals WHERE gate_id=_gate;
 IF a.id IS NOT NULL AND (NOT EXISTS(SELECT 1 FROM plants WHERE id=a.plant_id AND status='active' AND deleted_at IS NULL) OR NOT (public.is_master_admin(_actor) OR EXISTS(SELECT 1 FROM user_plants WHERE user_id=_actor AND plant_id=a.plant_id))) THEN RAISE EXCEPTION 'Active plant assignment required'; END IF;
 SELECT * INTO j FROM receipt_postings WHERE gate_id=_gate AND kind='GRN' FOR UPDATE;
 IF j.state='Cancelled' THEN RETURN j; END IF;
 IF j.id IS NULL OR j.state<>'Posted' OR j.updated_at IS DISTINCT FROM _expected_updated THEN RAISE EXCEPTION 'Posting changed or is not a successful GRN; reload before verification'; END IF;
 IF jsonb_typeof(_reversals) IS DISTINCT FROM 'array' OR jsonb_array_length(_reversals)=0 OR octet_length(_reversals::text)>65536 THEN RAISE EXCEPTION 'Verified SAP reversals required'; END IF;
 IF jsonb_array_length(j.documents)=0 THEN RAISE EXCEPTION 'Original SAP document missing'; END IF;
 FOR doc IN SELECT value FROM jsonb_array_elements(j.documents) LOOP
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(_reversals) r WHERE r->>'gate_id'=_gate AND r->>'cancel_ref_doc'=doc->>'material_doc' AND r->>'cancel_ref_year'=doc->>'material_doc_year' AND coalesce(r->>'material_doc','') NOT IN ('','0') AND coalesce(r->>'material_doc_year','') NOT IN ('','0') AND r->>'material_doc'<>doc->>'material_doc') THEN RAISE EXCEPTION 'SAP reversal does not match original document and year'; END IF;
 END LOOP;
 INSERT INTO receipt_events(gate_id,event,summary,user_id) VALUES(_gate,'grn_cancellation_verified',jsonb_build_object('documents',j.documents,'request_body',j.request_body,'approval_round',j.approval_round,'reversals',_reversals),_actor);
 UPDATE receipt_postings SET state='Cancelled',verified_cancellation=_reversals,cancelled_approval_round=a.round,claim_token=NULL,claimed_by=NULL,review_note='Cancellation verified against SAP document references; eligible for a new request.',updated_at=now() WHERE id=j.id RETURNING * INTO j;
 RETURN j;
END $$;
REVOKE ALL ON FUNCTION public.confirm_grn_cancellation(uuid,text,timestamptz,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_grn_cancellation(uuid,text,timestamptz,jsonb) TO service_role;
DO $$ DECLARE d text; old text; BEGIN
 d:=pg_get_functiondef('public.receipt_posting_command(text,text,text,text,text,jsonb,uuid,jsonb,text,boolean)'::regprocedure);
 old:='  IF a.status=''Rejected'' THEN';
 IF position(old in d)=0 THEN RAISE EXCEPTION 'Posting migration anchor missing'; END IF;
 d:=replace(d,old,'  IF _automatic AND j.verified_cancellation IS NOT NULL AND (a.round IS NULL OR a.round<=j.cancelled_approval_round) THEN RAISE EXCEPTION ''Submit the cancelled GRN for a fresh approval round before automatic posting''; END IF;
  IF a.status=''Rejected'' THEN');
 d:=replace(d,'request_body=excluded.request_body,approval_round=excluded.approval_round,state=''Prepared''','request_body=excluded.request_body,approval_round=excluded.approval_round,documents=''[]''::jsonb,state=''Prepared''');
 EXECUTE d;
 d:=pg_get_functiondef('public.receipt_approval_action(text,text,uuid,text,integer,integer)'::regprocedure);
 old:='IF a.status<>''Rejected'' OR uid<>a.submitted_by';
 IF position(old in d)=0 THEN RAISE EXCEPTION 'Approval migration anchor missing'; END IF;
 d:=replace(d,old,'IF (a.status<>''Rejected'' AND NOT (a.status=''Approved'' AND EXISTS(SELECT 1 FROM receipt_postings WHERE gate_id=_gate AND kind=''GRN'' AND state=''Cancelled'' AND verified_cancellation IS NOT NULL))) OR uid<>a.submitted_by');
 EXECUTE d;
END $$;