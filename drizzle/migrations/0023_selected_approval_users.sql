ALTER TABLE public.approval_hierarchies ADD COLUMN approver_user_ids uuid[];
ALTER TABLE public.receipt_approvals ADD COLUMN approver_user_ids uuid[];
COMMENT ON COLUMN public.approval_hierarchies.approver_user_ids IS 'Selected user paired by ordinal position with role_ids; NULL marks a legacy hierarchy requiring explicit selection.';
COMMENT ON COLUMN public.receipt_approvals.approver_user_ids IS 'Immutable per-round selected-user snapshot; NULL preserves an existing role-based round.';
ALTER TABLE public.approval_hierarchies ADD CONSTRAINT hierarchy_user_pairs CHECK (approver_user_ids IS NULL OR (cardinality(approver_user_ids)=cardinality(role_ids) AND cardinality(approver_user_ids) BETWEEN 1 AND 20 AND array_position(approver_user_ids,NULL) IS NULL));
ALTER TABLE public.receipt_approvals ADD CONSTRAINT receipt_user_pairs CHECK (approver_user_ids IS NULL OR (cardinality(approver_user_ids)=cardinality(role_ids) AND cardinality(approver_user_ids) BETWEEN 1 AND 20 AND array_position(approver_user_ids,NULL) IS NULL));
CREATE OR REPLACE FUNCTION public.approval_user_eligible(_user uuid,_plant uuid,_role uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM profiles p JOIN user_plants up ON up.user_id=p.id AND up.plant_id=_plant JOIN plants pl ON pl.id=up.plant_id AND pl.status='active' AND pl.deleted_at IS NULL JOIN user_roles ur ON ur.user_id=p.id AND ur.role_id=_role AND (ur.plant_id IS NULL OR ur.plant_id=_plant) JOIN roles r ON r.id=ur.role_id AND r.status='active' AND r.deleted_at IS NULL WHERE p.id=_user AND p.status='active' AND p.deleted_at IS NULL AND public.has_permission(p.id,'approvals','view') AND (r.is_master OR EXISTS(SELECT 1 FROM screen_permissions sp JOIN screens s ON s.id=sp.screen_id WHERE sp.role_id=r.id AND s.key='approvals' AND sp.can_approve)))
$$;
REVOKE ALL ON FUNCTION public.approval_user_eligible(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.approval_user_eligible(uuid,uuid,uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.validate_approval_user_chain(_plant uuid,_roles uuid[],_users uuid[])
RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF _users IS NULL OR _roles IS NULL OR cardinality(_users) NOT BETWEEN 1 AND 20 OR cardinality(_users)<>cardinality(_roles) OR array_ndims(_users)<>1 OR array_ndims(_roles)<>1 OR array_lower(_users,1)<>1 OR array_lower(_roles,1)<>1 OR array_position(_users,NULL) IS NOT NULL OR array_position(_roles,NULL) IS NOT NULL OR (SELECT count(DISTINCT x) FROM unnest(_users) x)<>cardinality(_users) THEN RAISE EXCEPTION 'Select one distinct approver user for every level'; END IF;
 IF EXISTS(SELECT 1 FROM generate_subscripts(_roles,1) i WHERE NOT public.approval_user_eligible(_users[i],_plant,_roles[i])) THEN RAISE EXCEPTION 'Every selected user must be active and eligible for the selected plant and role'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.validate_approval_user_chain(uuid,uuid[],uuid[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.validate_approval_user_chain(uuid,uuid[],uuid[]) TO service_role;
CREATE OR REPLACE FUNCTION public.save_approval_hierarchy(_plant uuid,_type text,_roles uuid[],_users uuid[])
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM profiles WHERE id=auth.uid() AND status='active' AND deleted_at IS NULL) OR NOT public.has_permission(auth.uid(),'role_management','edit') THEN RAISE EXCEPTION 'Not allowed to configure approvals'; END IF;
 IF NOT EXISTS(SELECT 1 FROM plants WHERE id=_plant AND status='active' AND deleted_at IS NULL) OR _type IS NULL OR _type NOT IN ('DMR','DSR','DER') THEN RAISE EXCEPTION 'Select an active plant and receipt type'; END IF;
 PERFORM public.validate_approval_user_chain(_plant,_roles,_users);
 INSERT INTO approval_hierarchies(plant_id,receipt_type,role_ids,approver_user_ids,updated_by) VALUES(_plant,_type,_roles,_users,auth.uid()) ON CONFLICT(plant_id,receipt_type) DO UPDATE SET role_ids=excluded.role_ids,approver_user_ids=excluded.approver_user_ids,updated_by=excluded.updated_by,updated_at=now();
END $$;
REVOKE ALL ON FUNCTION public.save_approval_hierarchy(uuid,text,uuid[],uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_approval_hierarchy(uuid,text,uuid[],uuid[]) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.save_approval_hierarchy(_plant uuid,_type text,_roles uuid[])
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN RAISE EXCEPTION 'Select an approver user for every level and save using the updated approval hierarchy screen'; END $$;
REVOKE ALL ON FUNCTION public.save_approval_hierarchy(uuid,text,uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_approval_hierarchy(uuid,text,uuid[]) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.receipt_approval_actor_allowed(_gate text,_level integer)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT coalesce((SELECT _level BETWEEN 1 AND cardinality(a.role_ids) AND public.has_permission(auth.uid(),'approvals','view') AND (a.approver_user_ids IS NULL OR a.approver_user_ids[_level]=auth.uid()) AND public.approval_actor_allowed(a.plant_id,a.role_ids[_level]) FROM receipt_approvals a WHERE a.gate_id=_gate),false)
$$;
REVOKE ALL ON FUNCTION public.receipt_approval_actor_allowed(text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.receipt_approval_actor_allowed(text,integer) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.guard_receipt_approver_assignment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE h public.approval_hierarchies;
BEGIN
 IF TG_OP='INSERT' OR NEW.round IS DISTINCT FROM OLD.round THEN
  SELECT * INTO h FROM approval_hierarchies WHERE plant_id=NEW.plant_id AND receipt_type=NEW.receipt_type FOR SHARE;
  IF h.id IS NULL THEN RAISE EXCEPTION 'No approval hierarchy configured'; END IF;
  PERFORM public.validate_approval_user_chain(h.plant_id,h.role_ids,h.approver_user_ids);
  IF NEW.role_ids IS DISTINCT FROM h.role_ids THEN RAISE EXCEPTION 'Approval hierarchy changed; refresh before submitting'; END IF;
  NEW.approver_user_ids:=h.approver_user_ids;
 ELSE
  IF NEW.role_ids IS DISTINCT FROM OLD.role_ids OR NEW.approver_user_ids IS DISTINCT FROM OLD.approver_user_ids THEN RAISE EXCEPTION 'Approval assignments cannot change within a round'; END IF;
  IF OLD.status='Pending' AND (NEW.status IS DISTINCT FROM OLD.status OR NEW.current_level IS DISTINCT FROM OLD.current_level) AND NOT public.receipt_approval_actor_allowed(OLD.gate_id,OLD.current_level) THEN RAISE EXCEPTION 'Only the selected current approver may decide'; END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_receipt_approver_assignment() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.guard_receipt_approver_assignment() TO service_role;
CREATE TRIGGER guard_receipt_approver_assignment BEFORE INSERT OR UPDATE ON public.receipt_approvals FOR EACH ROW EXECUTE FUNCTION public.guard_receipt_approver_assignment();
DO $$
DECLARE definition text; old_check text:='public.approval_actor_allowed(a.plant_id,a.role_ids[cardinality(a.role_ids)])';
BEGIN
 SELECT pg_get_functiondef(oid) INTO definition FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='receipt_posting_command';
 IF definition IS NULL OR strpos(definition,old_check)=0 THEN RAISE EXCEPTION 'Posting engine prerequisite not recognized'; END IF;
 EXECUTE replace(definition,old_check,'public.receipt_approval_actor_allowed(a.gate_id,cardinality(a.role_ids))');
END $$;
CREATE OR REPLACE FUNCTION public.get_plant_approval_people(_plant uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM profiles WHERE id=auth.uid() AND status='active' AND deleted_at IS NULL) OR NOT public.has_permission(auth.uid(),'role_management','view') THEN RAISE EXCEPTION 'Approval hierarchy view permission required'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('role_id',r.id,'people',(
  SELECT coalesce(jsonb_agg(jsonb_build_object('user_id',candidate.id,'name',candidate.name,'sap_user_id',candidate.sap_user_id) ORDER BY candidate.name,candidate.id),'[]'::jsonb) FROM (
   SELECT DISTINCT p.id,p.name,p.sap_user_id FROM profiles p JOIN user_plants up ON up.user_id=p.id AND up.plant_id=_plant JOIN plants pl ON pl.id=up.plant_id AND pl.status='active' AND pl.deleted_at IS NULL JOIN user_roles ur ON ur.user_id=p.id AND ur.role_id=r.id AND (ur.plant_id IS NULL OR ur.plant_id=_plant)
   WHERE p.status='active' AND p.deleted_at IS NULL AND public.has_permission(p.id,'approvals','view') AND r.status='active' AND r.deleted_at IS NULL AND (r.is_master OR EXISTS(SELECT 1 FROM screen_permissions sp JOIN screens s ON s.id=sp.screen_id WHERE sp.role_id=r.id AND s.key='approvals' AND sp.can_approve))
  ) candidate
  )) ORDER BY r.name,r.id),'[]'::jsonb) FROM roles r WHERE r.deleted_at IS NULL);
END $$;
REVOKE ALL ON FUNCTION public.get_plant_approval_people(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_plant_approval_people(uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.get_receipt_approver_names(_gates text[])
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM profiles WHERE id=auth.uid() AND status='active' AND deleted_at IS NULL) OR NOT (public.has_permission(auth.uid(),'dmr','view') OR public.has_permission(auth.uid(),'approvals','view')) THEN RAISE EXCEPTION 'Receipt approval view permission required'; END IF;
 IF _gates IS NULL OR cardinality(_gates)>200 THEN RAISE EXCEPTION 'Select up to 200 receipts'; END IF;
 RETURN (
  SELECT coalesce(jsonb_agg(jsonb_build_object('gate_id',a.gate_id,'level',step.level,'role_id',step.role_id,'names',eligible.names,'people',eligible.people,'assignment_mode',CASE WHEN a.approver_user_ids IS NULL THEN 'role' ELSE 'user' END) ORDER BY a.gate_id,step.level),'[]'::jsonb)
  FROM receipt_approvals a CROSS JOIN LATERAL unnest(a.role_ids) WITH ORDINALITY AS step(role_id,level)
  CROSS JOIN LATERAL (
   SELECT coalesce(jsonb_agg(candidate.name ORDER BY candidate.name,candidate.id),'[]'::jsonb) AS names,coalesce(jsonb_agg(jsonb_build_object('name',candidate.name,'sap_user_id',candidate.sap_user_id) ORDER BY candidate.name,candidate.id),'[]'::jsonb) AS people
   FROM (
    SELECT DISTINCT p.id,p.name,p.sap_user_id FROM profiles p JOIN user_plants up ON up.user_id=p.id AND up.plant_id=a.plant_id JOIN plants pl ON pl.id=up.plant_id AND pl.status='active' AND pl.deleted_at IS NULL JOIN user_roles ur ON ur.user_id=p.id AND ur.role_id=step.role_id AND (ur.plant_id IS NULL OR ur.plant_id=a.plant_id) JOIN roles r ON r.id=ur.role_id AND r.status='active' AND r.deleted_at IS NULL
    WHERE (a.approver_user_ids IS NULL OR p.id=a.approver_user_ids[step.level]) AND p.status='active' AND p.deleted_at IS NULL AND public.has_permission(p.id,'approvals','view') AND (r.is_master OR EXISTS(SELECT 1 FROM screen_permissions sp JOIN screens s ON s.id=sp.screen_id WHERE sp.role_id=r.id AND s.key='approvals' AND sp.can_approve))
   ) candidate
  ) eligible WHERE a.gate_id=ANY(_gates)
 );
END $$;
REVOKE ALL ON FUNCTION public.get_receipt_approver_names(text[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_receipt_approver_names(text[]) TO authenticated,service_role;