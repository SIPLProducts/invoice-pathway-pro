CREATE TABLE public.dmr_invoice_attachments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 gate_id text REFERENCES public.receipt_records(gate_id),
 uploaded_by uuid NOT NULL DEFAULT auth.uid(),
 object_path text NOT NULL UNIQUE,
 file_name text NOT NULL CHECK (length(file_name) BETWEEN 1 AND 255),
 mime_type text NOT NULL CHECK (mime_type IN ('application/pdf','image/jpeg','image/png','image/webp')),
 size_bytes bigint NOT NULL CHECK (size_bytes BETWEEN 1 AND 20971520),
 created_at timestamptz NOT NULL DEFAULT now(),
 linked_at timestamptz,
 CHECK (object_path = uploaded_by::text || '/' || id::text || '/invoice'),
 CHECK ((gate_id IS NULL AND linked_at IS NULL) OR (gate_id IS NOT NULL AND linked_at IS NOT NULL))
);
GRANT SELECT, INSERT, DELETE ON public.dmr_invoice_attachments TO authenticated;
GRANT ALL ON public.dmr_invoice_attachments TO service_role;
ALTER TABLE public.dmr_invoice_attachments ENABLE ROW LEVEL SECURITY;
CREATE INDEX dmr_invoice_attachments_gate_idx ON public.dmr_invoice_attachments(gate_id,created_at DESC);
CREATE INDEX dmr_invoice_attachments_uploader_idx ON public.dmr_invoice_attachments(uploaded_by,created_at DESC);
CREATE POLICY dmr_invoice_read ON public.dmr_invoice_attachments FOR SELECT TO authenticated USING (
 EXISTS(SELECT 1 FROM public.profiles WHERE id=(select auth.uid()) AND status='active' AND deleted_at IS NULL) AND
 ((gate_id IS NOT NULL AND (select public.has_permission((select auth.uid()),'dmr','view'))) OR
 (gate_id IS NULL AND uploaded_by=(select auth.uid()) AND (select public.has_permission((select auth.uid()),'dmr','create')))));
CREATE POLICY dmr_invoice_stage ON public.dmr_invoice_attachments FOR INSERT TO authenticated WITH CHECK (
 uploaded_by=(select auth.uid()) AND gate_id IS NULL AND linked_at IS NULL AND
 EXISTS(SELECT 1 FROM public.profiles WHERE id=(select auth.uid()) AND status='active' AND deleted_at IS NULL) AND
 (select public.has_permission((select auth.uid()),'dmr','create')));
CREATE POLICY dmr_invoice_remove_stage ON public.dmr_invoice_attachments FOR DELETE TO authenticated USING (
 uploaded_by=(select auth.uid()) AND gate_id IS NULL AND
 EXISTS(SELECT 1 FROM public.profiles WHERE id=(select auth.uid()) AND status='active' AND deleted_at IS NULL) AND
 (select public.has_permission((select auth.uid()),'dmr','create')));
CREATE POLICY dmr_invoice_file_read ON storage.objects FOR SELECT TO authenticated USING (
 bucket_id='dmr-invoices' AND EXISTS(SELECT 1 FROM public.dmr_invoice_attachments a WHERE a.object_path=name));
CREATE POLICY dmr_invoice_file_stage ON storage.objects FOR INSERT TO authenticated WITH CHECK (
 bucket_id='dmr-invoices' AND EXISTS(SELECT 1 FROM public.dmr_invoice_attachments a WHERE a.object_path=name AND a.uploaded_by=(select auth.uid()) AND a.gate_id IS NULL));
CREATE POLICY dmr_invoice_file_remove_stage ON storage.objects FOR DELETE TO authenticated USING (
 bucket_id='dmr-invoices' AND EXISTS(SELECT 1 FROM public.dmr_invoice_attachments a WHERE a.object_path=name AND a.uploaded_by=(select auth.uid()) AND a.gate_id IS NULL));
CREATE OR REPLACE FUNCTION public.finalize_dmr_invoice_attachment(_attachment uuid,_gate text)
RETURNS public.dmr_invoice_attachments LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.dmr_invoice_attachments;
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND status='active' AND deleted_at IS NULL) OR NOT public.has_permission(auth.uid(),'dmr','create') THEN RAISE EXCEPTION 'Active DMR creator required'; END IF;
 SELECT * INTO a FROM public.dmr_invoice_attachments WHERE id=_attachment FOR UPDATE;
 IF a.id IS NULL OR a.uploaded_by IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Your staged invoice is required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.receipt_records WHERE gate_id=_gate AND created_by=auth.uid() AND receipt_type='DMR') THEN RAISE EXCEPTION 'Your created DMR record is required'; END IF;
 IF a.gate_id IS NOT NULL THEN
  IF a.gate_id IS DISTINCT FROM _gate THEN RAISE EXCEPTION 'Invoice already linked to another DMR'; END IF;
  RETURN a;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='dmr-invoices' AND name=a.object_path AND (metadata->>'size')::bigint=a.size_bytes AND metadata->>'mimetype'=a.mime_type) THEN RAISE EXCEPTION 'Complete invoice upload required'; END IF;
 UPDATE public.dmr_invoice_attachments SET gate_id=_gate,linked_at=now() WHERE id=a.id RETURNING * INTO a;
 RETURN a;
END $$;
REVOKE EXECUTE ON FUNCTION public.finalize_dmr_invoice_attachment(uuid,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.finalize_dmr_invoice_attachment(uuid,text) TO authenticated,service_role;