ALTER TABLE public.dmr_invoice_attachments
 ADD COLUMN receipt_type text NOT NULL DEFAULT 'DMR';
ALTER TABLE public.dmr_invoice_attachments
 ADD CONSTRAINT dmr_invoice_attachments_receipt_type_check CHECK (receipt_type IN ('DMR','DSR','DER'));

CREATE OR REPLACE FUNCTION public.finalize_dmr_invoice_attachment(_attachment uuid,_gate text)
RETURNS public.dmr_invoice_attachments LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.dmr_invoice_attachments;
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND status='active' AND deleted_at IS NULL) OR NOT public.has_permission(auth.uid(),'dmr','create') THEN RAISE EXCEPTION 'Active DMR creator required'; END IF;
 SELECT * INTO a FROM public.dmr_invoice_attachments WHERE id=_attachment FOR UPDATE;
 IF a.id IS NULL OR a.uploaded_by IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Your staged invoice is required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.receipt_records WHERE gate_id=_gate AND created_by=auth.uid() AND receipt_type=a.receipt_type) THEN RAISE EXCEPTION 'Your created receipt record with the same type is required'; END IF;
 IF a.gate_id IS NOT NULL THEN
  IF a.gate_id IS DISTINCT FROM _gate THEN RAISE EXCEPTION 'Invoice already linked to another receipt'; END IF;
  RETURN a;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='dmr-invoices' AND name=a.object_path AND (metadata->>'size')::bigint=a.size_bytes AND metadata->>'mimetype'=a.mime_type) THEN RAISE EXCEPTION 'Complete invoice upload required'; END IF;
 UPDATE public.dmr_invoice_attachments SET gate_id=_gate,linked_at=now() WHERE id=a.id RETURNING * INTO a;
 RETURN a;
END $$;
REVOKE EXECUTE ON FUNCTION public.finalize_dmr_invoice_attachment(uuid,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.finalize_dmr_invoice_attachment(uuid,text) TO authenticated,service_role;