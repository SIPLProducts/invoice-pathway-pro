-- Run only in a disposable database with 0020_receipt_approver_names.sql loaded.
DO $$
DECLARE result jsonb; names jsonb;
BEGIN
 SELECT public.get_receipt_approver_names(ARRAY['2007260081']) INTO result;
 IF jsonb_array_length(result)<>1 THEN RAISE EXCEPTION 'Expected exactly the requested receipt level'; END IF;
 names:=result->0->'names';
 IF names<> '["Sunil Kumar"]'::jsonb THEN RAISE EXCEPTION 'Expected Sunil Kumar only, got %',names; END IF;
 -- A global role still requires membership of the receipt plant.
 INSERT INTO public.user_roles VALUES('00000000-0000-0000-0000-000000000003',NULL,'00000000-0000-0000-0000-000000000020');
 INSERT INTO public.user_plants VALUES('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000010');
 SELECT public.get_receipt_approver_names(ARRAY['2007260081'])->0->'names' INTO names;
 IF names<>'["Approver 2", "Sunil Kumar"]'::jsonb THEN RAISE EXCEPTION 'Expected both eligible people, got %',names; END IF;
 UPDATE public.profiles SET status='inactive' WHERE name='Approver 2';
 SELECT public.get_receipt_approver_names(ARRAY['2007260081'])->0->'names' INTO names;
 IF names<>'["Sunil Kumar"]'::jsonb THEN RAISE EXCEPTION 'Inactive user included'; END IF;
 UPDATE public.profiles SET deleted_at=now() WHERE name='Sunil Kumar';
 SELECT public.get_receipt_approver_names(ARRAY['2007260081'])->0->'names' INTO names;
 IF names<>'[]'::jsonb THEN RAISE EXCEPTION 'Deleted user included or empty level lost'; END IF;
 IF public.get_receipt_approver_names(ARRAY['not-submitted'])<>'[]'::jsonb THEN RAISE EXCEPTION 'Unrelated receipt returned'; END IF;
 IF has_function_privilege('anon','public.get_receipt_approver_names(text[])','EXECUTE') THEN RAISE EXCEPTION 'Anonymous execution allowed'; END IF;
 IF NOT has_function_privilege('authenticated','public.get_receipt_approver_names(text[])','EXECUTE') THEN RAISE EXCEPTION 'Signed-in execution missing'; END IF;
 PERFORM set_config('test.viewer_allowed','false',false);
 BEGIN
  PERFORM public.get_receipt_approver_names(ARRAY['2007260081']);
  RAISE EXCEPTION 'Unauthorized viewer accepted';
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM<>'Receipt approval view permission required' THEN RAISE; END IF;
 END;
 RAISE NOTICE 'Receipt-specific eligibility, global roles, inactive/deleted users, empty levels, grants and viewer authorization passed';
END $$;