CREATE TABLE public.receipt_grn_cancellations (
 gate_id text PRIMARY KEY REFERENCES public.receipt_records(gate_id),
 posting_updated_at timestamptz NOT NULL,
 approval_round integer,
 documents jsonb NOT NULL,
 actor_id uuid NOT NULL,
 role_id uuid NOT NULL,
 token uuid NOT NULL DEFAULT gen_random_uuid(),
 state text NOT NULL DEFAULT 'Reserved' CHECK(state IN ('Reserved','Uncertain','Rejected','Verified')),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.receipt_grn_cancellations TO service_role;
REVOKE ALL ON public.receipt_grn_cancellations FROM anon,authenticated;
ALTER TABLE public.receipt_grn_cancellations ENABLE ROW LEVEL SECURITY;
CREATE INDEX receipt_grn_cancellations_actor_idx ON public.receipt_grn_cancellations(actor_id);

CREATE OR REPLACE FUNCTION public.grn_cancel_actor_allowed(_actor uuid,_gate text,_role uuid DEFAULT NULL,_recovery boolean DEFAULT false)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.receipt_approvals; writer boolean; approver boolean;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=_actor AND status='active' AND deleted_at IS NULL) THEN RETURN false; END IF;
 SELECT * INTO a FROM receipt_approvals WHERE gate_id=_gate;
 IF a.id IS NOT NULL AND (NOT EXISTS(SELECT 1 FROM plants WHERE id=a.plant_id AND status='active' AND deleted_at IS NULL) OR NOT (public.is_master_admin(_actor) OR EXISTS(SELECT 1 FROM user_plants WHERE user_id=_actor AND plant_id=a.plant_id))) THEN RETURN false; END IF;
 SELECT EXISTS(SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id AND r.status='active' AND r.deleted_at IS NULL WHERE ur.user_id=_actor AND (_role IS NULL OR ur.role_id=_role) AND (a.id IS NULL OR ur.plant_id IS NULL OR ur.plant_id=a.plant_id) AND (r.is_master OR EXISTS(SELECT 1 FROM screen_permissions sp JOIN screens s ON s.id=sp.screen_id WHERE sp.role_id=r.id AND sp.can_view AND ((s.key='grn_create' AND sp.can_create) OR (_recovery AND s.key IN ('dmr_all','dmr_change') AND sp.can_edit))))) INTO writer;
 IF writer THEN RETURN true; END IF;
 IF a.id IS NULL OR a.status<>'Approved' THEN RETURN false; END IF;
 SELECT EXISTS(SELECT 1 FROM generate_subscripts(a.role_ids,1) i WHERE (_role IS NULL OR a.role_ids[i]=_role) AND (a.approver_user_ids IS NULL OR a.approver_user_ids[i]=_actor) AND public.approval_user_eligible(_actor,a.plant_id,a.role_ids[i])) INTO approver;
 RETURN coalesce(approver,false);
END $$;
REVOKE ALL ON FUNCTION public.grn_cancel_actor_allowed(uuid,text,uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.grn_cancel_actor_allowed(uuid,text,uuid,boolean) TO service_role;

CREATE OR REPLACE FUNCTION public.claim_grn_cancellation(_actor uuid,_gate text,_role uuid,_updated timestamptz,_round integer,_documents jsonb)
RETURNS public.receipt_grn_cancellations LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE j public.receipt_postings; a public.receipt_approvals; c public.receipt_grn_cancellations;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' OR _role IS NULL THEN RAISE EXCEPTION 'Server cancellation authorization required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_gate,0));
 IF NOT public.grn_cancel_actor_allowed(_actor,_gate,_role,false) THEN RAISE EXCEPTION 'Assigned Approver or GRN cancellation access and active plant assignment required'; END IF;
 SELECT * INTO a FROM receipt_approvals WHERE gate_id=_gate FOR SHARE;
 SELECT * INTO j FROM receipt_postings WHERE gate_id=_gate AND kind='GRN' FOR UPDATE;
 IF j.id IS NULL OR j.state<>'Posted' OR j.updated_at IS DISTINCT FROM _updated OR j.documents IS DISTINCT FROM _documents OR a.round IS DISTINCT FROM _round OR (a.id IS NOT NULL AND j.approval_round IS DISTINCT FROM a.round) THEN RAISE EXCEPTION 'GRN or approval changed; refresh before cancellation'; END IF;
 IF jsonb_typeof(j.documents) IS DISTINCT FROM 'array' OR jsonb_array_length(j.documents)=0 OR EXISTS(SELECT 1 FROM jsonb_array_elements(j.documents) d WHERE coalesce(d->>'material_doc','') !~ '[1-9A-Za-z]' OR coalesce(d->>'material_doc_year','') !~ '[1-9]') THEN RAISE EXCEPTION 'Original Material Document and year required'; END IF;
 SELECT * INTO c FROM receipt_grn_cancellations WHERE gate_id=_gate FOR UPDATE;
 IF c.state IN ('Reserved','Uncertain') THEN RAISE EXCEPTION 'Check cancellation in SAP before another attempt; no duplicate cancellation allowed'; END IF;
 IF c.state='Verified' AND c.documents=j.documents THEN RAISE EXCEPTION 'This original GRN was already cancelled'; END IF;
 INSERT INTO receipt_grn_cancellations(gate_id,posting_updated_at,approval_round,documents,actor_id,role_id) VALUES(_gate,j.updated_at,a.round,j.documents,_actor,_role)
 ON CONFLICT(gate_id) DO UPDATE SET posting_updated_at=excluded.posting_updated_at,approval_round=excluded.approval_round,documents=excluded.documents,actor_id=excluded.actor_id,role_id=excluded.role_id,token=gen_random_uuid(),state='Reserved',created_at=now() RETURNING * INTO c;
 RETURN c;
END $$;
REVOKE ALL ON FUNCTION public.claim_grn_cancellation(uuid,text,uuid,timestamptz,integer,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_grn_cancellation(uuid,text,uuid,timestamptz,integer,jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.finish_grn_cancellation(_gate text,_token uuid,_rejected boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server cancellation result required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_gate,0));
 UPDATE receipt_grn_cancellations SET state=CASE WHEN _rejected THEN 'Rejected' ELSE 'Uncertain' END WHERE gate_id=_gate AND token=_token AND state='Reserved';
 IF NOT FOUND THEN RAISE EXCEPTION 'Cancellation reservation changed'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.finish_grn_cancellation(text,uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finish_grn_cancellation(text,uuid,boolean) TO service_role;

DO $$ DECLARE d text; old text; BEGIN
 d:=pg_get_functiondef('public.confirm_grn_cancellation(uuid,text,timestamptz,jsonb)'::regprocedure);
 old:='NOT (public.has_permission(_actor,''grn_create'',''create'') OR public.has_permission(_actor,''dmr'',''edit''))';
 IF strpos(d,old)=0 THEN RAISE EXCEPTION 'Cancellation verification prerequisite not recognized'; END IF;
 d:=replace(d,old,'NOT public.grn_cancel_actor_allowed(_actor,_gate,NULL,true)');
 old:=' RETURN j;';
 IF strpos(d,old)=0 THEN RAISE EXCEPTION 'Cancellation transition prerequisite not recognized'; END IF;
 d:=replace(d,old,' UPDATE public.receipt_grn_cancellations SET state=''Verified'' WHERE gate_id=_gate AND documents=j.documents; RETURN j;');
 EXECUTE d;
END $$;
COMMENT ON TABLE public.receipt_grn_cancellations IS 'Service-only cancellation reservations; uncertain outcomes require SAP evidence before another write.';