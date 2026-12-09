CREATE OR REPLACE FUNCTION public.get_receipt_approver_names(_gates text[])
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM profiles WHERE id=auth.uid() AND status='active' AND deleted_at IS NULL) OR NOT (public.has_permission(auth.uid(),'dmr','view') OR public.has_permission(auth.uid(),'approvals','view')) THEN
  RAISE EXCEPTION 'Receipt approval view permission required';
 END IF;
 IF _gates IS NULL OR cardinality(_gates)>200 THEN RAISE EXCEPTION 'Select up to 200 receipts'; END IF;
 RETURN (
  SELECT coalesce(jsonb_agg(jsonb_build_object('gate_id',a.gate_id,'level',step.level,'role_id',step.role_id,'names',eligible.names,'people',eligible.people) ORDER BY a.gate_id,step.level),'[]'::jsonb)
  FROM receipt_approvals a CROSS JOIN LATERAL unnest(a.role_ids) WITH ORDINALITY AS step(role_id,level)
  CROSS JOIN LATERAL (
   SELECT coalesce(jsonb_agg(candidate.name ORDER BY candidate.name,candidate.id),'[]'::jsonb) AS names,
    coalesce(jsonb_agg(jsonb_build_object('name',candidate.name,'sap_user_id',candidate.sap_user_id) ORDER BY candidate.name,candidate.id),'[]'::jsonb) AS people
   FROM (
    SELECT DISTINCT p.id,p.name,p.sap_user_id FROM profiles p
    JOIN user_plants up ON up.user_id=p.id AND up.plant_id=a.plant_id
    JOIN plants pl ON pl.id=up.plant_id AND pl.status='active' AND pl.deleted_at IS NULL
    JOIN user_roles ur ON ur.user_id=p.id AND ur.role_id=step.role_id AND (ur.plant_id IS NULL OR ur.plant_id=a.plant_id)
    JOIN roles r ON r.id=ur.role_id AND r.status='active' AND r.deleted_at IS NULL
    WHERE p.status='active' AND p.deleted_at IS NULL
    AND public.has_permission(p.id,'approvals','view')
    AND (r.is_master OR EXISTS (SELECT 1 FROM screen_permissions sp JOIN screens s ON s.id=sp.screen_id WHERE sp.role_id=r.id AND s.key='approvals' AND sp.can_approve))
   ) candidate
  ) eligible
  WHERE a.gate_id=ANY(_gates)
 );
END;
$$;
REVOKE ALL ON FUNCTION public.get_receipt_approver_names(text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_receipt_approver_names(text[]) TO authenticated, service_role;