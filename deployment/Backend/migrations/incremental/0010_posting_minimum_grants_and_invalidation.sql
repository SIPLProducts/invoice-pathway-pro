REVOKE ALL ON public.receipt_postings FROM anon,authenticated;
GRANT SELECT ON public.receipt_postings TO authenticated;
GRANT ALL ON public.receipt_postings TO service_role;
CREATE OR REPLACE FUNCTION public.invalidate_receipt_posting_on_edit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.event IN ('header_updated','items_updated') THEN UPDATE receipt_postings SET state='NeedsPreparation',updated_at=now() WHERE gate_id=NEW.gate_id AND state='Prepared'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.invalidate_receipt_posting_on_edit() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER receipt_edit_posting_invalidation AFTER INSERT ON public.receipt_events FOR EACH ROW EXECUTE FUNCTION public.invalidate_receipt_posting_on_edit();