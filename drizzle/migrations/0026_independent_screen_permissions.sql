CREATE OR REPLACE FUNCTION public.permission_screen_targets(_key text, _action text)
RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path = public AS $$
 SELECT CASE _key
 WHEN 'dmr' THEN CASE _action WHEN 'view' THEN ARRAY['dmr_all','dmr_create','dmr_change','dmr_display'] WHEN 'create' THEN ARRAY['dmr_create'] WHEN 'edit' THEN ARRAY['dmr_all','dmr_change'] ELSE ARRAY[]::text[] END
 WHEN 'grn' THEN CASE _action WHEN 'view' THEN ARRAY['grn_create','grn_material_documents','grn_po_list','grn_list','ses_create'] WHEN 'create' THEN ARRAY['grn_create','ses_create'] ELSE ARRAY[]::text[] END
 WHEN 'sap_module' THEN ARRAY['sap_settings','sap_monitor']
 ELSE ARRAY[_key] END;
$$;
REVOKE ALL ON FUNCTION public.permission_screen_targets(text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.permission_screen_targets(text,text) TO authenticated, service_role;

DO $migration$
DECLARE d record; leaf uuid;
BEGIN
 FOR d IN SELECT * FROM (VALUES
 ('dashboard','Dashboard','/','dashboard','view',1),
 ('gate_entries','OCR Capture','/ocr','gate_entries','view',2),
 ('dmr_all','All DMR','/dmr/sap-gate-entries','dmr','view',3),
 ('dmr_create','Create DMR','/dmr/new','dmr','create',4),
 ('dmr_change','Change DMR','/dmr/update','dmr','edit',5),
 ('dmr_display','Display DMR','/dmr/:id','dmr','view',6),
 ('grn_create','Create GRN','/grn/new','grn','view',7),
 ('grn_material_documents','All Mat Doc','/grn/material-documents','grn','view',8),
 ('grn_po_list','All Po List','/grn/po-list','grn','view',9),
 ('grn_list','GRN','/grn','grn','view',10),
 ('ses_create','Create SES','/ses/new','grn','view',11),
 ('approvals','Approvals','/approvals','approvals','view',12),
 ('documents','Documents','/documents','documents','view',13),
 ('reports','Reports','/reports','reports','view',14),
 ('sap_tracker','SAP Tracker','/tracker','sap_tracker','view',15),
 ('sap_settings','API Settings','/sap/settings','sap_module','view',16),
 ('sap_monitor','Sync Monitor','/sap/monitor','sap_module','view',17),
 ('user_management','Users','/admin/users?tab=users','user_management','view',18),
 ('role_management','Roles','/admin/users?tab=roles','role_management','view',19),
 ('screen_permissions','Screen Permissions','/admin/users?tab=permissions','role_management','view',20),
 ('approval_hierarchies','Approval Hierarchies','/admin/users?tab=approvals','role_management','view',21),
 ('llm_settings','LLM Settings','/admin/llm-settings','llm_settings','view',22)
 ) AS definitions(key,name,route,legacy,entry_action,sort_order)
 LOOP
  INSERT INTO public.screens(key,name,route,sort_order) VALUES(d.key,d.name,d.route,d.sort_order) ON CONFLICT(key) DO NOTHING;
  SELECT id INTO STRICT leaf FROM public.screens WHERE key=d.key;
  INSERT INTO public.screen_permissions(role_id,screen_id,can_view,can_create,can_edit,can_delete,can_approve)
  SELECT r.id,leaf,
   coalesce(CASE d.entry_action WHEN 'create' THEN old.can_create WHEN 'edit' THEN old.can_edit ELSE old.can_view END,false),
   coalesce(old.can_create,false),coalesce(old.can_edit,false),coalesce(old.can_delete,false),coalesce(old.can_approve,false)
  FROM public.roles r LEFT JOIN public.screens parent ON parent.key=d.legacy
  LEFT JOIN public.screen_permissions old ON old.screen_id=parent.id AND old.role_id=r.id
  ON CONFLICT(role_id,screen_id) DO NOTHING;
 END LOOP;
END $migration$;

CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid,_screen_key text,_action text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.is_master_admin(_user_id) OR EXISTS (
  SELECT 1 FROM public.user_roles ur
  JOIN public.roles r ON r.id=ur.role_id AND r.deleted_at IS NULL AND r.status='active'
  JOIN public.screen_permissions sp ON sp.role_id=r.id
  JOIN public.screens s ON s.id=sp.screen_id AND s.key=ANY(public.permission_screen_targets(_screen_key,_action))
  JOIN public.profiles p ON p.id=ur.user_id AND p.deleted_at IS NULL AND p.status='active'
  WHERE ur.user_id=_user_id AND sp.can_view AND CASE _action
   WHEN 'view' THEN sp.can_view WHEN 'create' THEN sp.can_create WHEN 'edit' THEN sp.can_edit
   WHEN 'delete' THEN sp.can_delete WHEN 'approve' THEN sp.can_approve ELSE false END
 );
$$;
REVOKE ALL ON FUNCTION public.has_permission(uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_permission(uuid,text,text) TO authenticated, service_role;

ALTER POLICY screen_permissions_write ON public.screen_permissions
 USING ((select public.has_permission((select auth.uid()),'screen_permissions','edit')))
 WITH CHECK ((select public.has_permission((select auth.uid()),'screen_permissions','edit')));
ALTER POLICY approval_hierarchy_read ON public.approval_hierarchies
 USING ((select public.has_permission((select auth.uid()),'approval_hierarchies','view')) OR (select public.has_permission((select auth.uid()),'dmr','view')) OR (select public.has_permission((select auth.uid()),'approvals','view')));
ALTER POLICY approval_posting_configs_read ON public.approval_posting_configs
 USING ((select public.has_permission((select auth.uid()),'approvals','view')) OR (select public.has_permission((select auth.uid()),'grn','view')) OR (select public.has_permission((select auth.uid()),'approval_hierarchies','view')));
ALTER POLICY "Authenticated users can insert sap api configs" ON public.sap_api_configs
 WITH CHECK ((select public.has_permission((select auth.uid()),'sap_settings','create')) OR (select public.has_permission((select auth.uid()),'sap_settings','edit')));
ALTER POLICY "Authenticated users can update sap api configs" ON public.sap_api_configs
 USING ((select public.has_permission((select auth.uid()),'sap_settings','edit')))
 WITH CHECK ((select public.has_permission((select auth.uid()),'sap_settings','edit')));
ALTER POLICY "Authenticated users can delete sap api configs" ON public.sap_api_configs
 USING ((select public.has_permission((select auth.uid()),'sap_settings','delete')));
ALTER POLICY receipt_events_append ON public.receipt_events WITH CHECK (
 user_id=(select auth.uid()) AND CASE event
 WHEN 'created' THEN (select public.has_permission((select auth.uid()),'dmr_create','create'))
 WHEN 'header_updated' THEN (select public.has_permission((select auth.uid()),'dmr','edit'))
 WHEN 'items_updated' THEN (select public.has_permission((select auth.uid()),'dmr','edit'))
 WHEN 'grn_posted' THEN (select public.has_permission((select auth.uid()),'grn_create','create'))
 WHEN 'grn_cancelled' THEN (select public.has_permission((select auth.uid()),'grn_create','create'))
 WHEN 'ses_posted' THEN (select public.has_permission((select auth.uid()),'ses_create','create'))
 ELSE false END);

-- Apply only the inspected authorization expressions in named existing functions.
-- CREATE OR REPLACE preserves signatures, grants, owner and all other safeguards.
DO $functions$
DECLARE f record; definition text;
BEGIN
 FOR f IN SELECT p.oid,p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='public' AND p.proname IN ('save_approval_hierarchy','save_approval_posting_configs','save_posting_config','get_plant_approval_people','get_approval_posting_configs','receipt_posting_command','confirm_grn_cancellation','preview_existing_dmrs','register_existing_dmrs')
 LOOP
  definition:=pg_get_functiondef(f.oid);
  IF f.proname IN ('save_approval_hierarchy','save_approval_posting_configs','save_posting_config','get_plant_approval_people','get_approval_posting_configs') THEN
   definition:=replace(definition,'''role_management''','''approval_hierarchies''');
  ELSIF f.proname='receipt_posting_command' THEN
   IF position('writer:=public.has_permission(uid,''grn'',''create'');' IN definition)=0 AND position('CASE WHEN _kind=''SES'' THEN ''ses_create'' ELSE ''grn_create'' END' IN definition)=0 THEN
    RAISE EXCEPTION 'Unexpected posting authorization definition; review before rollout';
   END IF;
   definition:=replace(definition,'writer:=public.has_permission(uid,''grn'',''create'');','writer:=public.has_permission(uid,CASE WHEN _kind=''SES'' THEN ''ses_create'' ELSE ''grn_create'' END,''create'');');
  ELSIF f.proname='confirm_grn_cancellation' THEN
   definition:=replace(definition,'public.has_permission(_actor,''grn'',''create'')','public.has_permission(_actor,''grn_create'',''create'')');
  ELSE
   definition:=replace(definition,'public.has_permission(_actor,''dmr'',''view'')','public.has_permission(_actor,''dmr_all'',''view'')');
  END IF;
  EXECUTE definition;
 END LOOP;
END $functions$;
COMMENT ON FUNCTION public.permission_screen_targets(text,text) IS 'Shared workflow reads/actions resolve only to new screen grants; retired module rows never override a leaf denial.';