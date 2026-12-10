CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid,_screen_key text,_action text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.is_master_admin(_user_id) OR EXISTS (
  SELECT s.key FROM public.user_roles ur
  JOIN public.roles r ON r.id=ur.role_id AND r.deleted_at IS NULL AND r.status='active'
  JOIN public.screen_permissions sp ON sp.role_id=r.id
  JOIN public.screens s ON s.id=sp.screen_id AND s.key=ANY(public.permission_screen_targets(_screen_key,_action))
  JOIN public.profiles p ON p.id=ur.user_id AND p.deleted_at IS NULL AND p.status='active'
  WHERE ur.user_id=_user_id
  GROUP BY s.key
  HAVING bool_or(sp.can_view) AND bool_or(CASE _action
   WHEN 'view' THEN sp.can_view WHEN 'create' THEN sp.can_create WHEN 'edit' THEN sp.can_edit
   WHEN 'delete' THEN sp.can_delete WHEN 'approve' THEN sp.can_approve ELSE false END)
 );
$$;
REVOKE ALL ON FUNCTION public.has_permission(uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_permission(uuid,text,text) TO authenticated, service_role;