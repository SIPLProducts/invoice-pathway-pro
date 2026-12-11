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
 SELECT EXISTS(SELECT 1 FROM generate_subscripts(a.role_ids,1) i WHERE (_role IS NULL OR a.role_ids[i]=_role) AND (a.approver_user_ids IS NULL OR a.approver_user_ids[i]=_actor) AND public.approval_user_eligible(_actor,a.plant_id,a.role_ids[i]) AND EXISTS(SELECT 1 FROM roles r WHERE r.id=a.role_ids[i] AND r.status='active' AND r.deleted_at IS NULL AND (r.is_master OR EXISTS(SELECT 1 FROM screen_permissions sp JOIN screens s ON s.id=sp.screen_id WHERE sp.role_id=r.id AND s.key='approvals' AND sp.can_view AND sp.can_approve)))) INTO approver;
 RETURN coalesce(approver,false);
END $$;
REVOKE ALL ON FUNCTION public.grn_cancel_actor_allowed(uuid,text,uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.grn_cancel_actor_allowed(uuid,text,uuid,boolean) TO service_role;