ALTER POLICY dmr_invoice_read ON public.dmr_invoice_attachments USING (
 EXISTS(SELECT 1 FROM public.profiles WHERE id=(select auth.uid()) AND status='active' AND deleted_at IS NULL) AND
 ((gate_id IS NOT NULL AND ((select public.has_permission((select auth.uid()),'dmr','view')) OR (select public.has_permission((select auth.uid()),'approvals','view')))) OR
 (gate_id IS NULL AND uploaded_by=(select auth.uid()) AND (select public.has_permission((select auth.uid()),'dmr','create')))));
