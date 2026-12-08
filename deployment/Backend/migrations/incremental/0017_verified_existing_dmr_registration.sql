CREATE TABLE public.dmr_registration_previews (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid NOT NULL, gate_ids text[] NOT NULL, registered_ids text[], created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL DEFAULT now()+interval '15 minutes');
GRANT ALL ON public.dmr_registration_previews TO service_role;
REVOKE ALL ON public.dmr_registration_previews FROM anon, authenticated;
ALTER TABLE public.dmr_registration_previews ENABLE ROW LEVEL SECURITY;
CREATE POLICY dmr_registration_service ON public.dmr_registration_previews FOR ALL TO service_role USING(true) WITH CHECK(true);
COMMENT ON COLUMN public.receipt_records.created_by IS 'App recording actor; for imported SAP receipts this is the registrar, not the original SAP creator.';
ALTER TABLE public.receipt_events DROP CONSTRAINT receipt_events_event_check;
ALTER TABLE public.receipt_events ADD CONSTRAINT receipt_events_event_check CHECK(event IN ('created','header_updated','items_updated','grn_posted','grn_cancelled','ses_posted','grn_cancellation_verified','receipt_registered'));
CREATE FUNCTION public.preview_existing_dmrs(_actor uuid,_gates text[]) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE ids text[]; token uuid;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=_actor AND status='active' AND deleted_at IS NULL) OR NOT public.is_master_admin(_actor) OR NOT public.has_permission(_actor,'dmr','view') THEN RAISE EXCEPTION 'Active administrator required'; END IF;
 IF _gates IS NULL OR cardinality(_gates)>10000 OR EXISTS(SELECT 1 FROM unnest(_gates) g WHERE g IS NULL OR g !~ '^[A-Za-z0-9_-]{1,64}$') THEN RAISE EXCEPTION 'Invalid verified DMR list'; END IF;
 SELECT coalesce(array_agg(g ORDER BY g),'{}') INTO ids FROM (SELECT DISTINCT g FROM unnest(_gates) g WHERE NOT EXISTS(SELECT 1 FROM receipt_records r WHERE r.gate_id=g) AND NOT EXISTS(SELECT 1 FROM receipt_approvals a WHERE a.gate_id=g)) candidates;
 INSERT INTO dmr_registration_previews(actor_id,gate_ids) VALUES(_actor,ids) RETURNING id INTO token;
 RETURN jsonb_build_object('previewId',token,'count',cardinality(ids),'gateIds',to_jsonb(ids));
END $$;
REVOKE ALL ON FUNCTION public.preview_existing_dmrs(uuid,text[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.preview_existing_dmrs(uuid,text[]) TO service_role;
CREATE FUNCTION public.register_existing_dmrs(_actor uuid,_preview uuid,_verified_gates text[]) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.dmr_registration_previews; inserted text[];
BEGIN
 IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=_actor AND status='active' AND deleted_at IS NULL) OR NOT public.is_master_admin(_actor) OR NOT public.has_permission(_actor,'dmr','view') THEN RAISE EXCEPTION 'Active administrator required'; END IF;
 SELECT * INTO p FROM dmr_registration_previews WHERE id=_preview AND actor_id=_actor FOR UPDATE;
 IF p.id IS NULL THEN RAISE EXCEPTION 'Registration preview unavailable; preview again'; END IF;
 IF p.registered_ids IS NOT NULL THEN RETURN jsonb_build_object('registered',cardinality(p.registered_ids),'alreadyCompleted',true); END IF;
 IF p.expires_at<=now() THEN RAISE EXCEPTION 'Registration preview expired; preview again'; END IF;
 IF _verified_gates IS NULL OR NOT p.gate_ids <@ _verified_gates THEN RAISE EXCEPTION 'SAP records changed; preview again before registering'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('existing-dmr-registration',0));
 WITH added AS (INSERT INTO receipt_records(gate_id,receipt_type,created_by) SELECT g,'DMR',_actor FROM unnest(p.gate_ids) g WHERE NOT EXISTS(SELECT 1 FROM receipt_approvals a WHERE a.gate_id=g) ON CONFLICT(gate_id) DO NOTHING RETURNING gate_id)
 SELECT coalesce(array_agg(gate_id),'{}') INTO inserted FROM added;
 INSERT INTO receipt_events(gate_id,event,user_id,summary) SELECT g,'receipt_registered',_actor,jsonb_build_object('type','DMR','source','existing SAP receipt','registration_id',p.id,'note','App registration only; SAP creation date and creator unchanged') FROM unnest(inserted) g;
 UPDATE dmr_registration_previews SET registered_ids=inserted WHERE id=p.id;
 RETURN jsonb_build_object('registered',cardinality(inserted),'alreadyCompleted',false);
END $$;
REVOKE ALL ON FUNCTION public.register_existing_dmrs(uuid,uuid,text[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.register_existing_dmrs(uuid,uuid,text[]) TO service_role;