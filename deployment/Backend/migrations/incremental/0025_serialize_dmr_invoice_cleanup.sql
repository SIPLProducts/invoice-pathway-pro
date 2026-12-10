CREATE OR REPLACE FUNCTION public.dmr_invoice_stage_removable(_path text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.dmr_invoice_attachments;
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND status='active' AND deleted_at IS NULL) OR NOT public.has_permission(auth.uid(),'dmr','create') THEN RETURN false; END IF;
 SELECT * INTO a FROM public.dmr_invoice_attachments WHERE object_path=_path AND uploaded_by=auth.uid() FOR UPDATE;
 RETURN a.id IS NOT NULL AND a.gate_id IS NULL;
END $$;
REVOKE EXECUTE ON FUNCTION public.dmr_invoice_stage_removable(text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.dmr_invoice_stage_removable(text) TO authenticated,service_role;
ALTER POLICY dmr_invoice_file_remove_stage ON storage.objects USING (bucket_id='dmr-invoices' AND public.dmr_invoice_stage_removable(name));