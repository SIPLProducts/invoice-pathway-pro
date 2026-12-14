CREATE OR REPLACE FUNCTION public.normalize_screen_access_operations()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE k text;
BEGIN
 SELECT key INTO k FROM public.screens WHERE id=NEW.screen_id;
 IF k=ANY(ARRAY['dashboard','gate_entries','dmr_all','dmr_create','dmr_change',
  'grn_create','grn_material_documents','grn_po_list','grn_list','ses_create',
  'approvals','documents','reports','sap_tracker','sap_settings','sap_monitor',
  'user_management','role_management','screen_permissions','approval_hierarchies','llm_settings']) THEN
  NEW.can_create:=NEW.can_view AND k=ANY(ARRAY['dmr_create','grn_create','ses_create','sap_settings','user_management','role_management']);
  NEW.can_edit:=NEW.can_view AND k=ANY(ARRAY['dmr_all','dmr_change','sap_settings','user_management','role_management','screen_permissions','approval_hierarchies','llm_settings']);
  NEW.can_delete:=NEW.can_view AND k=ANY(ARRAY['sap_settings','user_management','role_management']);
  IF k<>'dmr_all' THEN NEW.can_approve:=NEW.can_view AND k='approvals'; END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.normalize_screen_access_operations() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS normalize_screen_access_operations ON public.screen_permissions;
CREATE TRIGGER normalize_screen_access_operations BEFORE INSERT OR UPDATE ON public.screen_permissions
 FOR EACH ROW EXECUTE FUNCTION public.normalize_screen_access_operations();
UPDATE public.screen_permissions SET can_view=can_view
 WHERE screen_id IN (SELECT id FROM public.screens WHERE key=ANY(ARRAY[
 'dashboard','gate_entries','dmr_all','dmr_create','dmr_change','grn_create',
 'grn_material_documents','grn_po_list','grn_list','ses_create','approvals',
 'documents','reports','sap_tracker','sap_settings','sap_monitor','user_management',
 'role_management','screen_permissions','approval_hierarchies','llm_settings']));
NOTIFY pgrst,'reload schema';