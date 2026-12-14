DO $$
DECLARE definition text; anchor text := E'BEGIN\n IF auth.uid() IS NULL';
BEGIN
 definition := pg_get_functiondef('public.finalize_dmr_invoice_attachment(uuid,text)'::regprocedure);
 IF strpos(definition,anchor)=0 THEN RAISE EXCEPTION 'Invoice finalization prerequisite missing'; END IF;
 definition := replace(definition,anchor,E'BEGIN\n PERFORM pg_advisory_xact_lock(hashtextextended(_gate,0));\n IF auth.uid() IS NULL');
 EXECUTE definition;
END $$;