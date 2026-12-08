CREATE TABLE public.approval_hierarchies (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), plant_id uuid NOT NULL REFERENCES public.plants(id), receipt_type text NOT NULL CHECK(receipt_type IN ('DMR','DSR','DER')), role_ids uuid[] NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), updated_by uuid NOT NULL, UNIQUE(plant_id,receipt_type)
);
GRANT SELECT ON public.approval_hierarchies TO authenticated;
GRANT ALL ON public.approval_hierarchies TO service_role;
ALTER TABLE public.approval_hierarchies ENABLE ROW LEVEL SECURITY;
CREATE POLICY approval_hierarchy_read ON public.approval_hierarchies FOR SELECT TO authenticated USING ((select public.has_permission((select auth.uid()),'role_management','view')) OR (select public.has_permission((select auth.uid()),'dmr','view')) OR (select public.has_permission((select auth.uid()),'approvals','view')));
CREATE TABLE public.receipt_approvals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), gate_id text NOT NULL UNIQUE REFERENCES public.receipt_records(gate_id), plant_id uuid NOT NULL REFERENCES public.plants(id), receipt_type text NOT NULL, role_ids uuid[] NOT NULL, submitted_by uuid NOT NULL, status text NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending','Approved','Rejected')), current_level integer NOT NULL DEFAULT 1, round integer NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.receipt_approvals TO authenticated;
GRANT ALL ON public.receipt_approvals TO service_role;
ALTER TABLE public.receipt_approvals ENABLE ROW LEVEL SECURITY;
CREATE POLICY receipt_approval_read ON public.receipt_approvals FOR SELECT TO authenticated USING ((select public.has_permission((select auth.uid()),'dmr','view')) OR (select public.has_permission((select auth.uid()),'approvals','view')));
CREATE INDEX receipt_approvals_plant_idx ON public.receipt_approvals(plant_id);
CREATE INDEX receipt_approvals_submitter_idx ON public.receipt_approvals(submitted_by,created_at DESC);
CREATE TABLE public.approval_decisions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), approval_id uuid NOT NULL REFERENCES public.receipt_approvals(id), action text NOT NULL CHECK(action IN ('submit','approve','reject','resubmit')), level integer NOT NULL, round integer NOT NULL, user_id uuid NOT NULL, comment text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.approval_decisions TO authenticated;
GRANT ALL ON public.approval_decisions TO service_role;
ALTER TABLE public.approval_decisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY approval_decision_read ON public.approval_decisions FOR SELECT TO authenticated USING ((select public.has_permission((select auth.uid()),'dmr','view')) OR (select public.has_permission((select auth.uid()),'approvals','view')));
CREATE INDEX approval_decisions_request_idx ON public.approval_decisions(approval_id,created_at DESC);
CREATE INDEX approval_decisions_user_idx ON public.approval_decisions(user_id);
CREATE OR REPLACE FUNCTION public.approval_actor_allowed(_plant uuid,_role uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.profiles p JOIN public.user_plants up ON up.user_id=p.id JOIN public.plants pl ON pl.id=up.plant_id JOIN public.user_roles ur ON ur.user_id=p.id JOIN public.roles r ON r.id=ur.role_id WHERE p.id=(select auth.uid()) AND p.status='active' AND p.deleted_at IS NULL AND pl.status='active' AND pl.deleted_at IS NULL AND up.plant_id=_plant AND ur.role_id=_role AND (ur.plant_id IS NULL OR ur.plant_id=_plant) AND r.status='active' AND r.deleted_at IS NULL AND (r.is_master OR EXISTS(SELECT 1 FROM public.screen_permissions sp JOIN public.screens s ON s.id=sp.screen_id WHERE sp.role_id=r.id AND s.key='approvals' AND sp.can_approve)))
$$;
REVOKE ALL ON FUNCTION public.approval_actor_allowed(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.approval_actor_allowed(uuid,uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.save_approval_hierarchy(_plant uuid,_type text,_roles uuid[]) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=auth.uid() AND status='active' AND deleted_at IS NULL) OR NOT public.has_permission(auth.uid(),'role_management','edit') THEN RAISE EXCEPTION 'Not allowed to configure approvals'; END IF;
 IF NOT EXISTS(SELECT 1 FROM plants WHERE id=_plant AND status='active' AND deleted_at IS NULL) OR _type NOT IN ('DMR','DSR','DER') OR _type IS NULL THEN RAISE EXCEPTION 'Select an active plant and receipt type'; END IF;
 IF coalesce(cardinality(_roles),0)<1 OR cardinality(_roles)>20 OR EXISTS(SELECT 1 FROM unnest(_roles) x WHERE x IS NULL) OR (SELECT count(DISTINCT x) FROM unnest(_roles) x)<>cardinality(_roles) THEN RAISE EXCEPTION 'Select 1 to 20 distinct approval roles'; END IF;
 IF EXISTS(SELECT 1 FROM unnest(_roles) x WHERE NOT EXISTS(SELECT 1 FROM roles r WHERE r.id=x AND r.status='active' AND r.deleted_at IS NULL AND (r.is_master OR EXISTS(SELECT 1 FROM screen_permissions sp JOIN screens s ON s.id=sp.screen_id WHERE sp.role_id=r.id AND s.key='approvals' AND sp.can_approve)))) THEN RAISE EXCEPTION 'Every role must be active with Approvals approval permission'; END IF;
 INSERT INTO approval_hierarchies(plant_id,receipt_type,role_ids,updated_by) VALUES(_plant,_type,_roles,auth.uid()) ON CONFLICT(plant_id,receipt_type) DO UPDATE SET role_ids=excluded.role_ids,updated_by=excluded.updated_by,updated_at=now();
END $$;
REVOKE ALL ON FUNCTION public.save_approval_hierarchy(uuid,text,uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_approval_hierarchy(uuid,text,uuid[]) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.receipt_approval_action(_gate text,_action text,_plant uuid DEFAULT NULL,_comment text DEFAULT '',_expected_level integer DEFAULT NULL,_expected_round integer DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.receipt_approvals; rec public.receipt_records; chain uuid[]; uid uuid:=auth.uid(); previous_level integer;
BEGIN
 IF uid IS NULL OR NOT EXISTS(SELECT 1 FROM profiles WHERE id=uid AND status='active' AND deleted_at IS NULL) THEN RAISE EXCEPTION 'Active signed-in account required'; END IF;
 IF _action IS NULL OR _action NOT IN ('submit','approve','reject','resubmit') THEN RAISE EXCEPTION 'Invalid approval action'; END IF;
 IF length(coalesce(_comment,''))>2000 THEN RAISE EXCEPTION 'Comment must be at most 2000 characters'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_gate,0));
 SELECT * INTO a FROM receipt_approvals WHERE gate_id=_gate FOR UPDATE;
 IF _action='submit' THEN
  IF a.id IS NOT NULL THEN RAISE EXCEPTION 'Receipt already submitted'; END IF;
  SELECT * INTO rec FROM receipt_records WHERE gate_id=_gate;
  IF rec.gate_id IS NULL THEN RAISE EXCEPTION 'Receipt type is Unknown; submission unavailable'; END IF;
  IF NOT public.has_permission(uid,'dmr','view') OR NOT (rec.created_by=uid OR public.has_permission(uid,'dmr','edit')) THEN RAISE EXCEPTION 'Not allowed to submit this receipt'; END IF;
  IF NOT public.is_master_admin(uid) AND NOT EXISTS(SELECT 1 FROM user_plants WHERE user_id=uid AND plant_id=_plant) THEN RAISE EXCEPTION 'Plant assignment required'; END IF;
  IF NOT EXISTS(SELECT 1 FROM plants WHERE id=_plant AND status='active' AND deleted_at IS NULL) THEN RAISE EXCEPTION 'Active plant required'; END IF;
  SELECT role_ids INTO chain FROM approval_hierarchies WHERE plant_id=_plant AND receipt_type=rec.receipt_type;
  IF chain IS NULL THEN RAISE EXCEPTION 'No approval hierarchy configured for this plant and receipt type'; END IF;
  INSERT INTO receipt_approvals(gate_id,plant_id,receipt_type,role_ids,submitted_by) VALUES(_gate,_plant,rec.receipt_type,chain,uid) RETURNING * INTO a;
 ELSE
  IF a.id IS NULL THEN RAISE EXCEPTION 'Receipt has not been submitted'; END IF;
  IF _expected_level IS DISTINCT FROM a.current_level OR _expected_round IS DISTINCT FROM a.round THEN RAISE EXCEPTION 'Approval changed; refresh before acting'; END IF;
  IF _action='resubmit' THEN
   IF a.status<>'Rejected' OR uid<>a.submitted_by OR NOT public.has_permission(uid,'dmr','view') THEN RAISE EXCEPTION 'Only the submitter may resubmit a rejected receipt'; END IF;
   IF NOT public.is_master_admin(uid) AND NOT EXISTS(SELECT 1 FROM user_plants WHERE user_id=uid AND plant_id=a.plant_id) THEN RAISE EXCEPTION 'Plant assignment required'; END IF;
   IF NOT EXISTS(SELECT 1 FROM plants WHERE id=a.plant_id AND status='active' AND deleted_at IS NULL) THEN RAISE EXCEPTION 'Active plant required'; END IF;
   SELECT role_ids INTO chain FROM approval_hierarchies WHERE plant_id=a.plant_id AND receipt_type=a.receipt_type;
   IF chain IS NULL THEN RAISE EXCEPTION 'No approval hierarchy configured'; END IF;
   UPDATE receipt_approvals SET status='Pending',current_level=1,round=round+1,role_ids=chain,updated_at=now() WHERE id=a.id RETURNING * INTO a;
  ELSE
   IF a.status<>'Pending' OR NOT public.approval_actor_allowed(a.plant_id,a.role_ids[a.current_level]) OR NOT public.has_permission(uid,'approvals','view') THEN RAISE EXCEPTION 'Only the current plant approver may act on a pending receipt'; END IF;
   IF _action='reject' AND btrim(coalesce(_comment,''))='' THEN RAISE EXCEPTION 'Rejection reason is required'; END IF;
   previous_level:=a.current_level;
   UPDATE receipt_approvals SET status=CASE WHEN _action='reject' THEN 'Rejected' WHEN current_level=cardinality(role_ids) THEN 'Approved' ELSE 'Pending' END,current_level=CASE WHEN _action='approve' AND current_level<cardinality(role_ids) THEN current_level+1 ELSE current_level END,updated_at=now() WHERE id=a.id RETURNING * INTO a;
  END IF;
 END IF;
 INSERT INTO approval_decisions(approval_id,action,level,round,user_id,comment) VALUES(a.id,_action,coalesce(previous_level,a.current_level),a.round,uid,btrim(coalesce(_comment,'')));
 RETURN a.id;
END $$;
REVOKE ALL ON FUNCTION public.receipt_approval_action(text,text,uuid,text,integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.receipt_approval_action(text,text,uuid,text,integer,integer) TO authenticated,service_role;