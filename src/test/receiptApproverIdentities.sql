-- Run in the disposable approval-people fixture with migration 0022 loaded.
DO $$
DECLARE result jsonb;
BEGIN
 result := public.get_receipt_approver_names(ARRAY['2007260081']);
 IF result->0->'people' <> '[{"name":"Sunil Kumar","sap_user_id":"0056"}]'::jsonb THEN RAISE EXCEPTION 'Incorrect paired identity: %', result; END IF;
 IF result->0->'names' <> '["Sunil Kumar"]'::jsonb THEN RAISE EXCEPTION 'Legacy names changed'; END IF;
 INSERT INTO public.user_roles VALUES('00000000-0000-0000-0000-000000000003',NULL,'00000000-0000-0000-0000-000000000020');
 INSERT INTO public.user_plants VALUES('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000010');
 result := public.get_receipt_approver_names(ARRAY['2007260081']);
 IF result->0->'people' <> '[{"name":"Approver 2","sap_user_id":"002"},{"name":"Sunil Kumar","sap_user_id":"0056"}]'::jsonb THEN RAISE EXCEPTION 'Identity pairing or global-role eligibility changed'; END IF;
 UPDATE public.profiles SET status='inactive' WHERE name='Approver 2';
 result := public.get_receipt_approver_names(ARRAY['2007260081']);
 IF jsonb_array_length(result->0->'people') <> 1 THEN RAISE EXCEPTION 'Inactive person included'; END IF;
 UPDATE public.profiles SET deleted_at=now() WHERE name='Sunil Kumar';
 result := public.get_receipt_approver_names(ARRAY['2007260081']);
 IF result->0->'people' <> '[]'::jsonb THEN RAISE EXCEPTION 'Deleted person included or empty level omitted'; END IF;
 IF public.get_receipt_approver_names(ARRAY['not-submitted']) <> '[]'::jsonb THEN RAISE EXCEPTION 'Receipt isolation failed'; END IF;
 IF has_function_privilege('anon','public.get_receipt_approver_names(text[])','EXECUTE') THEN RAISE EXCEPTION 'Anonymous access allowed'; END IF;
 IF NOT has_function_privilege('authenticated','public.get_receipt_approver_names(text[])','EXECUTE') THEN RAISE EXCEPTION 'Authenticated grant missing'; END IF;
 PERFORM set_config('test.viewer_allowed','false',false);
 BEGIN
  PERFORM public.get_receipt_approver_names(ARRAY['2007260081']);
  RAISE EXCEPTION 'Unauthorized viewer accepted';
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM <> 'Receipt approval view permission required' THEN RAISE; END IF;
 END;
 RAISE NOTICE 'Paired identities, legacy names, eligibility, receipt isolation and grants passed';
END $$;