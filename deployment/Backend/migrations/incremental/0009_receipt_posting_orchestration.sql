ALTER TABLE public.approval_hierarchies ADD COLUMN posting_kind text NOT NULL DEFAULT 'None' CHECK (posting_kind IN ('None','GRN','SES')), ADD COLUMN posting_mode text NOT NULL DEFAULT 'Manual' CHECK (posting_mode IN ('Manual','Automatic'));
CREATE TABLE public.receipt_postings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), gate_id text NOT NULL, kind text NOT NULL CHECK(kind IN ('GRN','SES')), mode text NOT NULL CHECK(mode IN ('Manual','Automatic')), api_name text NOT NULL, endpoint text NOT NULL, request_body jsonb NOT NULL, approval_round integer, state text NOT NULL DEFAULT 'Prepared' CHECK(state IN ('Prepared','NeedsPreparation','InFlight','Posted','Uncertain')), claim_token uuid, claimed_by uuid, created_by uuid NOT NULL, documents jsonb NOT NULL DEFAULT '[]', review_note text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(gate_id,kind)
);
GRANT SELECT ON public.receipt_postings TO authenticated;
GRANT ALL ON public.receipt_postings TO service_role;
ALTER TABLE public.receipt_postings ENABLE ROW LEVEL SECURITY;
CREATE POLICY receipt_postings_read ON public.receipt_postings FOR SELECT TO authenticated USING ((select public.has_permission((select auth.uid()),'grn','view')) OR (select public.has_permission((select auth.uid()),'approvals','view')));
CREATE INDEX receipt_postings_state_idx ON public.receipt_postings(state);
CREATE OR REPLACE FUNCTION public.save_posting_config(_plant uuid,_type text,_kind text,_mode text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=auth.uid() AND status='active' AND deleted_at IS NULL) OR NOT public.has_permission(auth.uid(),'role_management','edit') THEN RAISE EXCEPTION 'Not allowed to configure posting'; END IF;
 IF _kind IS NULL OR _kind NOT IN ('None','GRN','SES') OR _mode IS NULL OR _mode NOT IN ('Manual','Automatic') OR (_kind='None' AND _mode='Automatic') THEN RAISE EXCEPTION 'Select a posting target and valid mode'; END IF;
 UPDATE approval_hierarchies SET posting_kind=_kind,posting_mode=_mode,updated_by=auth.uid(),updated_at=now() WHERE plant_id=_plant AND receipt_type=_type;
 IF NOT FOUND THEN RAISE EXCEPTION 'Save an approval hierarchy first'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.save_posting_config(uuid,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_posting_config(uuid,text,text,text) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.receipt_posting_command(_gate text,_kind text,_action text,_api text DEFAULT NULL,_endpoint text DEFAULT NULL,_body jsonb DEFAULT NULL,_token uuid DEFAULT NULL,_documents jsonb DEFAULT NULL,_note text DEFAULT '',_automatic boolean DEFAULT false) RETURNS public.receipt_postings LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); a public.receipt_approvals; j public.receipt_postings; cfg public.approval_hierarchies; writer boolean; actor boolean:=false;
BEGIN
 IF uid IS NULL OR NOT EXISTS(SELECT 1 FROM profiles WHERE id=uid AND status='active' AND deleted_at IS NULL) THEN RAISE EXCEPTION 'Active signed-in account required'; END IF;
 IF coalesce(btrim(_gate),'')='' OR _kind IS NULL OR _kind NOT IN ('GRN','SES') THEN RAISE EXCEPTION 'Select a receipt and posting target'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_gate,0));
 SELECT * INTO a FROM receipt_approvals WHERE gate_id=_gate;
 SELECT * INTO j FROM receipt_postings WHERE gate_id=_gate AND kind=_kind FOR UPDATE;
 writer:=public.has_permission(uid,'grn','create');
 IF a.id IS NOT NULL THEN
  SELECT * INTO cfg FROM approval_hierarchies WHERE plant_id=a.plant_id AND receipt_type=a.receipt_type;
  writer:=writer AND EXISTS(SELECT 1 FROM plants WHERE id=a.plant_id AND status='active' AND deleted_at IS NULL) AND (public.is_master_admin(uid) OR EXISTS(SELECT 1 FROM user_plants WHERE user_id=uid AND plant_id=a.plant_id));
  actor:=a.status='Approved' AND public.has_permission(uid,'approvals','view') AND public.approval_actor_allowed(a.plant_id,a.role_ids[cardinality(a.role_ids)]);
 END IF;
 IF _action='prepare' THEN
  IF NOT writer THEN RAISE EXCEPTION 'Posting permission and plant assignment required'; END IF;
  IF j.state IN ('InFlight','Posted','Uncertain') THEN RAISE EXCEPTION 'Posting already sent or uncertain; review SAP before another attempt'; END IF;
  IF a.status='Rejected' THEN RAISE EXCEPTION 'Resubmit the rejected receipt before preparing posting'; END IF;
  IF a.id IS NULL AND EXISTS(SELECT 1 FROM receipt_records r JOIN approval_hierarchies h ON h.receipt_type=r.receipt_type WHERE r.gate_id=_gate AND h.posting_kind<>'None') THEN RAISE EXCEPTION 'Submit this receipt for plant approval first'; END IF;
  IF cfg.posting_kind<>'None' AND cfg.posting_kind<>_kind THEN RAISE EXCEPTION 'Posting target does not match the plant receipt configuration'; END IF;
  IF _api IS NULL OR _endpoint IS NULL OR jsonb_typeof(_body) IS DISTINCT FROM 'object' OR octet_length(_body::text)>262144 THEN RAISE EXCEPTION 'A valid configured request is required'; END IF;
  IF NOT EXISTS(SELECT 1 FROM sap_api_configs WHERE name=_api AND config->>'endpoint'=_endpoint AND config->>'status'='Active' AND config->>'method'='POST') THEN RAISE EXCEPTION 'Configured SAP action changed or is inactive'; END IF;
  INSERT INTO receipt_postings(gate_id,kind,mode,api_name,endpoint,request_body,approval_round,created_by) VALUES(_gate,_kind,CASE WHEN cfg.posting_kind=_kind THEN cfg.posting_mode ELSE 'Manual' END,_api,_endpoint,_body,a.round,uid)
  ON CONFLICT(gate_id,kind) DO UPDATE SET mode=excluded.mode,api_name=excluded.api_name,endpoint=excluded.endpoint,request_body=excluded.request_body,approval_round=excluded.approval_round,state='Prepared',created_by=uid,claim_token=NULL,claimed_by=NULL,review_note='',updated_at=now() RETURNING * INTO j;
 ELSIF _action='claim' THEN
  IF j.id IS NULL OR j.state<>'Prepared' THEN RAISE EXCEPTION 'Posting already sent, not prepared, or uncertain; no duplicate request allowed'; END IF;
  IF _automatic THEN
   IF j.mode<>'Automatic' OR cfg.posting_mode<>'Automatic' OR cfg.posting_kind<>_kind OR NOT (writer OR actor) THEN RAISE EXCEPTION 'Automatic posting is not authorized'; END IF;
  ELSIF NOT writer THEN RAISE EXCEPTION 'Posting permission and plant assignment required'; END IF;
  IF a.id IS NOT NULL AND (a.status<>'Approved' OR j.approval_round IS DISTINCT FROM a.round) THEN RAISE EXCEPTION 'Final approval and current prepared request required'; END IF;
  IF _automatic AND a.id IS NULL THEN RAISE EXCEPTION 'Final approval required for automatic posting'; END IF;
  IF _api IS DISTINCT FROM j.api_name OR _endpoint IS DISTINCT FROM j.endpoint OR _body IS DISTINCT FROM j.request_body THEN RAISE EXCEPTION 'Prepared request changed; reload before posting'; END IF;
  IF NOT EXISTS(SELECT 1 FROM sap_api_configs WHERE name=j.api_name AND config->>'endpoint'=j.endpoint AND config->>'status'='Active' AND config->>'method'='POST') THEN RAISE EXCEPTION 'Configured SAP action changed or is inactive'; END IF;
  UPDATE receipt_postings SET state='InFlight',claim_token=gen_random_uuid(),claimed_by=uid,updated_at=now() WHERE id=j.id RETURNING * INTO j;
 ELSIF _action='finish' THEN
  IF j.state<>'InFlight' OR j.claim_token IS DISTINCT FROM _token OR j.claimed_by IS DISTINCT FROM uid THEN RAISE EXCEPTION 'Posting reservation does not belong to this request'; END IF;
  IF jsonb_typeof(_documents) IS DISTINCT FROM 'array' OR octet_length(_documents::text)>65536 THEN RAISE EXCEPTION 'Valid document references required'; END IF;
  UPDATE receipt_postings SET state=CASE WHEN jsonb_array_length(_documents)>0 THEN 'Posted' ELSE 'Uncertain' END, documents=_documents, review_note=left(coalesce(_note,''),2000),updated_at=now() WHERE id=j.id RETURNING * INTO j;
 ELSIF _action='reconcile' THEN
  IF NOT public.has_permission(uid,'role_management','edit') OR j.state NOT IN ('InFlight','Uncertain','Posted') OR length(btrim(coalesce(_note,'')))<5 THEN RAISE EXCEPTION 'Administrator review with a SAP verification reason required'; END IF;
  IF jsonb_typeof(_documents) IS DISTINCT FROM 'array' OR octet_length(_documents::text)>65536 THEN RAISE EXCEPTION 'Valid document references required'; END IF;
  UPDATE receipt_postings SET state=CASE WHEN jsonb_array_length(_documents)>0 THEN 'Posted' ELSE 'NeedsPreparation' END, documents=_documents, review_note=left(_note,2000),claim_token=NULL,updated_at=now() WHERE id=j.id RETURNING * INTO j;
 ELSE RAISE EXCEPTION 'Invalid posting action'; END IF;
 RETURN j;
END $$;
REVOKE ALL ON FUNCTION public.receipt_posting_command(text,text,text,text,text,jsonb,uuid,jsonb,text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.receipt_posting_command(text,text,text,text,text,jsonb,uuid,jsonb,text,boolean) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.invalidate_prepared_posting() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.status='Rejected' OR NEW.round<>OLD.round THEN UPDATE receipt_postings SET state='NeedsPreparation',updated_at=now() WHERE gate_id=NEW.gate_id AND state='Prepared'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.invalidate_prepared_posting() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER receipt_approval_posting_invalidation AFTER UPDATE ON public.receipt_approvals FOR EACH ROW EXECUTE FUNCTION public.invalidate_prepared_posting();