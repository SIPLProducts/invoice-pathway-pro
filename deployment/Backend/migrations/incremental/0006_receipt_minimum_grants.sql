REVOKE ALL ON public.receipt_records, public.receipt_events FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.receipt_records, public.receipt_events TO authenticated;
GRANT ALL ON public.receipt_records, public.receipt_events TO service_role;