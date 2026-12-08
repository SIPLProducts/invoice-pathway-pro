CREATE TABLE public.dmr_approval_plant_checks (
 gate_id text NOT NULL REFERENCES public.receipt_records(gate_id), actor_id uuid NOT NULL, plant_id uuid NOT NULL REFERENCES public.plants(id), expires_at timestamptz NOT NULL, PRIMARY KEY(gate_id,actor_id)
);
GRANT ALL ON public.dmr_approval_plant_checks TO service_role;
REVOKE ALL ON public.dmr_approval_plant_checks FROM anon, authenticated;
ALTER TABLE public.dmr_approval_plant_checks ENABLE ROW LEVEL SECURITY;
CREATE POLICY dmr_plant_checks_service ON public.dmr_approval_plant_checks FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE FUNCTION public.sync_dmr_plants(_actor uuid,_codes text[]) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE n integer;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=_actor AND status='active' AND deleted_at IS NULL) OR NOT public.has_permission(_actor,'user_management','create') THEN RAISE EXCEPTION 'Plant-create permission required'; END IF;
 IF _codes IS NULL OR cardinality(_codes)>10000 OR EXISTS(SELECT 1 FROM unnest(_codes) c WHERE length(btrim(c))>128) THEN RAISE EXCEPTION 'Invalid SAP plant codes'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('dmr-plant-sync',0));
 INSERT INTO plants(code,name,created_by,updated_by)
 SELECT DISTINCT btrim(c),btrim(c),_actor,_actor FROM unnest(_codes) c WHERE btrim(c)<>'' AND NOT EXISTS(SELECT 1 FROM plants p WHERE lower(btrim(p.code))=lower(btrim(c))) ON CONFLICT DO NOTHING;
 GET DIAGNOSTICS n=ROW_COUNT; RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.sync_dmr_plants(uuid,text[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sync_dmr_plants(uuid,text[]) TO service_role;

CREATE FUNCTION public.bind_dmr_approval_plant(_actor uuid,_gate text,_code text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.plants; a public.receipt_approvals;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=_actor AND status='active' AND deleted_at IS NULL) OR NOT public.has_permission(_actor,'dmr','view') THEN RAISE EXCEPTION 'DMR submission permission required'; END IF;
 SELECT * INTO p FROM plants WHERE code=btrim(_code) AND deleted_at IS NULL;
 IF p.id IS NULL THEN RAISE EXCEPTION 'DMR plant is not registered; ask an administrator to refresh plants from DMR'; END IF;
 IF p.status<>'active' THEN RAISE EXCEPTION 'DMR plant is inactive'; END IF;
 IF NOT public.is_master_admin(_actor) AND NOT EXISTS(SELECT 1 FROM user_plants WHERE user_id=_actor AND plant_id=p.id) THEN RAISE EXCEPTION 'Plant assignment required'; END IF;
 SELECT * INTO a FROM receipt_approvals WHERE gate_id=_gate;
 IF a.id IS NOT NULL AND a.plant_id<>p.id THEN RAISE EXCEPTION 'DMR plant differs from existing approval plant; review the existing request'; END IF;
 INSERT INTO dmr_approval_plant_checks(gate_id,actor_id,plant_id,expires_at) VALUES(_gate,_actor,p.id,now()+interval '2 minutes') ON CONFLICT(gate_id,actor_id) DO UPDATE SET plant_id=excluded.plant_id,expires_at=excluded.expires_at;
 RETURN p.id;
END $$;
REVOKE ALL ON FUNCTION public.bind_dmr_approval_plant(uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bind_dmr_approval_plant(uuid,text,text) TO service_role;

CREATE FUNCTION public.require_verified_dmr_approval_plant() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' AND NEW.plant_id IS DISTINCT FROM OLD.plant_id THEN RAISE EXCEPTION 'An existing approval plant cannot be changed'; END IF;
 IF TG_OP='INSERT' OR NEW.round>OLD.round THEN
  IF NOT EXISTS(SELECT 1 FROM dmr_approval_plant_checks WHERE gate_id=NEW.gate_id AND actor_id=auth.uid() AND plant_id=NEW.plant_id AND expires_at>now()) THEN RAISE EXCEPTION 'Verify the DMR plant through submission before starting an approval round'; END IF;
  DELETE FROM dmr_approval_plant_checks WHERE gate_id=NEW.gate_id AND actor_id=auth.uid();
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.require_verified_dmr_approval_plant() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.require_verified_dmr_approval_plant() TO service_role;
CREATE TRIGGER verified_dmr_approval_plant BEFORE INSERT OR UPDATE ON public.receipt_approvals FOR EACH ROW EXECUTE FUNCTION public.require_verified_dmr_approval_plant();