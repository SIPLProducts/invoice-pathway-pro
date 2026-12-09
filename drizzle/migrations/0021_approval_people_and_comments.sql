CREATE OR REPLACE FUNCTION public.get_plant_approval_people(_plant uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM profiles WHERE id=auth.uid() AND status='active' AND deleted_at IS NULL) OR NOT public.has_permission(auth.uid(),'role_management','view') THEN RAISE EXCEPTION 'Approval hierarchy view permission required'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('role_id',r.id,'people',(
  SELECT coalesce(jsonb_agg(jsonb_build_object('name',candidate.name,'sap_user_id',candidate.sap_user_id) ORDER BY candidate.name,candidate.id),'[]'::jsonb) FROM (
   SELECT DISTINCT p.id,p.name,p.sap_user_id FROM profiles p
   JOIN user_plants up ON up.user_id=p.id AND up.plant_id=_plant
   JOIN plants pl ON pl.id=up.plant_id AND pl.status='active' AND pl.deleted_at IS NULL
   JOIN user_roles ur ON ur.user_id=p.id AND ur.role_id=r.id AND (ur.plant_id IS NULL OR ur.plant_id=_plant)
   WHERE p.status='active' AND p.deleted_at IS NULL AND public.has_permission(p.id,'approvals','view')
   AND r.status='active' AND r.deleted_at IS NULL
   AND (r.is_master OR EXISTS(SELECT 1 FROM screen_permissions sp JOIN screens s ON s.id=sp.screen_id WHERE sp.role_id=r.id AND s.key='approvals' AND sp.can_approve))
  ) candidate
  )) ORDER BY r.name,r.id),'[]'::jsonb) FROM roles r WHERE r.deleted_at IS NULL);
END $$;
REVOKE ALL ON FUNCTION public.get_plant_approval_people(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_plant_approval_people(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_receipt_decision_history(_gate text, _offset integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM profiles WHERE id=auth.uid() AND status='active' AND deleted_at IS NULL) OR NOT (public.has_permission(auth.uid(),'dmr','view') OR public.has_permission(auth.uid(),'approvals','view')) THEN RAISE EXCEPTION 'Receipt approval view permission required'; END IF;
 IF _offset IS NULL OR _offset<0 THEN RAISE EXCEPTION 'Invalid history offset'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('id',e.id,'action',e.action,'level',e.level,'round',e.round,'comment',e.comment,'created_at',e.created_at,'name',p.name,'sap_user_id',p.sap_user_id) ORDER BY e.created_at DESC,e.id),'[]'::jsonb)
 FROM (SELECT d.* FROM approval_decisions d JOIN receipt_approvals a ON a.id=d.approval_id WHERE a.gate_id=_gate ORDER BY d.created_at DESC,d.id LIMIT 1000 OFFSET _offset) e LEFT JOIN profiles p ON p.id=e.user_id);
END $$;
REVOKE ALL ON FUNCTION public.get_receipt_decision_history(text,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_receipt_decision_history(text,integer) TO authenticated, service_role;