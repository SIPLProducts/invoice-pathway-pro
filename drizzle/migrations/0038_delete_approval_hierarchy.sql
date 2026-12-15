CREATE OR REPLACE FUNCTION public.delete_approval_hierarchy(_plant uuid,_type text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE h uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM profiles WHERE id=auth.uid() AND status='active' AND deleted_at IS NULL) OR NOT public.has_permission(auth.uid(),'approval_hierarchies','edit') THEN RAISE EXCEPTION 'Approval hierarchy edit permission required'; END IF;
 IF _plant IS NULL OR _type IS NULL OR _type NOT IN ('DMR','DSR','DER') THEN RAISE EXCEPTION 'Select a plant and receipt type'; END IF;
 SELECT id INTO h FROM approval_hierarchies WHERE plant_id=_plant AND receipt_type=_type FOR UPDATE;
 IF h IS NULL THEN RETURN; END IF;
 IF EXISTS(SELECT 1 FROM receipt_approvals WHERE plant_id=_plant AND receipt_type=_type AND status='Pending') THEN RAISE EXCEPTION 'Complete pending approval requests before deleting this hierarchy'; END IF;
 IF EXISTS(SELECT 1 FROM receipt_postings j JOIN receipt_records r ON r.gate_id=j.gate_id WHERE r.receipt_type=_type AND j.state IN ('InFlight','Uncertain') AND (EXISTS(SELECT 1 FROM receipt_approvals a WHERE a.gate_id=j.gate_id AND a.plant_id=_plant) OR EXISTS(SELECT 1 FROM dmr_approval_plant_checks p WHERE p.gate_id=j.gate_id AND p.plant_id=_plant))) OR EXISTS(SELECT 1 FROM receipt_grn_cancellations c JOIN receipt_records r ON r.gate_id=c.gate_id WHERE r.receipt_type=_type AND c.state IN ('Reserved','Uncertain') AND (EXISTS(SELECT 1 FROM receipt_approvals a WHERE a.gate_id=c.gate_id AND a.plant_id=_plant) OR EXISTS(SELECT 1 FROM dmr_approval_plant_checks p WHERE p.gate_id=c.gate_id AND p.plant_id=_plant))) THEN RAISE EXCEPTION 'Verify active or unconfirmed SAP attempts before deleting this hierarchy'; END IF;
 DELETE FROM approval_hierarchies WHERE id=h;
END $$;
REVOKE ALL ON FUNCTION public.delete_approval_hierarchy(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.delete_approval_hierarchy(uuid,text) TO authenticated,service_role;