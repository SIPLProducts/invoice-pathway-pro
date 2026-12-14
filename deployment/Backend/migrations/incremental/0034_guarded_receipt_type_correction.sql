CREATE OR REPLACE FUNCTION public.correct_receipt_type(_actor uuid, _gate text, _expected text, _type text, _code text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE rec public.receipt_records; p public.plants;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server-verified receipt plant required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=_actor AND status='active' AND deleted_at IS NULL) OR NOT public.has_permission(_actor,'dmr_change','edit') THEN RAISE EXCEPTION 'Change DMR access required'; END IF;
 IF coalesce(_gate,'') !~ '^[A-Za-z0-9_-]{1,64}$' OR _type IS NULL OR _type NOT IN ('DMR','DSR','DER') OR _expected IS NULL OR _expected NOT IN ('DMR','DSR','DER') THEN RAISE EXCEPTION 'Select a verified receipt and valid type'; END IF;
 SELECT * INTO p FROM plants WHERE code=btrim(_code) AND status='active' AND deleted_at IS NULL;
 IF p.id IS NULL THEN RAISE EXCEPTION 'Active verified receipt plant required'; END IF;
 IF NOT public.is_master_admin(_actor) AND NOT EXISTS(SELECT 1 FROM user_plants up JOIN user_roles ur ON ur.user_id=up.user_id AND (ur.plant_id IS NULL OR ur.plant_id=up.plant_id) JOIN roles r ON r.id=ur.role_id AND r.status='active' AND r.deleted_at IS NULL JOIN screen_permissions sp ON sp.role_id=r.id JOIN screens s ON s.id=sp.screen_id AND s.key='dmr_change' WHERE up.user_id=_actor AND up.plant_id=p.id AND sp.can_view AND sp.can_edit) THEN RAISE EXCEPTION 'Change DMR access for the verified plant required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_gate,0));
 SELECT * INTO rec FROM receipt_records WHERE gate_id=_gate FOR UPDATE;
 IF rec.gate_id IS NULL THEN RAISE EXCEPTION 'Receipt classification missing; administrator registration required'; END IF;
 IF rec.receipt_type IS DISTINCT FROM _expected THEN RAISE EXCEPTION 'Receipt type changed; refresh before saving'; END IF;
 IF rec.receipt_type=_type THEN RETURN jsonb_build_object('gateId',_gate,'receiptType',_type,'changed',false); END IF;
 IF EXISTS(SELECT 1 FROM receipt_approvals WHERE gate_id=_gate) OR EXISTS(SELECT 1 FROM receipt_postings WHERE gate_id=_gate) OR EXISTS(SELECT 1 FROM receipt_grn_cancellations WHERE gate_id=_gate) OR EXISTS(SELECT 1 FROM dmr_invoice_attachments WHERE gate_id=_gate) OR EXISTS(SELECT 1 FROM receipt_events WHERE gate_id=_gate AND event IN ('grn_posted','ses_posted','grn_cancelled','grn_cancellation_verified')) THEN RAISE EXCEPTION 'Receipt has approval, posting or linked invoice history; administrator review required'; END IF;
 UPDATE receipt_records SET receipt_type=_type WHERE gate_id=_gate;
 INSERT INTO receipt_events(gate_id,event,user_id,summary) VALUES(_gate,'receipt_registered',_actor,jsonb_build_object('action','type_corrected','previous_type',rec.receipt_type,'type',_type,'plant',p.code,'note','App type correction only; SAP and original creation history unchanged'));
 RETURN jsonb_build_object('gateId',_gate,'receiptType',_type,'changed',true);
END $$;
REVOKE ALL ON FUNCTION public.correct_receipt_type(uuid,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.correct_receipt_type(uuid,text,text,text,text) TO service_role;