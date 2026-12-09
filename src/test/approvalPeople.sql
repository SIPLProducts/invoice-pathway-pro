-- Run in a disposable database with approvalPeople fixture and migration 0021.
DO $$
DECLARE result jsonb; history jsonb;
BEGIN
 result:=public.get_plant_approval_people('00000000-0000-0000-0000-000000000010');
 IF result->0->'people'<>'[{"name":"Sunil Kumar","sap_user_id":"0056"}]'::jsonb THEN RAISE EXCEPTION 'Incorrect eligible person/name pairing: %',result; END IF;
 INSERT INTO user_roles VALUES('00000000-0000-0000-0000-000000000003',NULL,'00000000-0000-0000-0000-000000000020');
 INSERT INTO user_plants VALUES('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000010');
 result:=public.get_plant_approval_people('00000000-0000-0000-0000-000000000010');
 IF jsonb_array_length(result->0->'people')<>2 THEN RAISE EXCEPTION 'Global role not included'; END IF;
 UPDATE profiles SET status='inactive' WHERE name='Approver 2';
 result:=public.get_plant_approval_people('00000000-0000-0000-0000-000000000010');
 IF jsonb_array_length(result->0->'people')<>1 THEN RAISE EXCEPTION 'Inactive person included'; END IF;
 UPDATE screen_permissions SET can_approve=false;
 result:=public.get_plant_approval_people('00000000-0000-0000-0000-000000000010');
 IF result->0->'people'<>'[]'::jsonb THEN RAISE EXCEPTION 'Non-approval role considered eligible'; END IF;
 UPDATE profiles SET status='inactive',deleted_at=now() WHERE name='Sunil Kumar';
 history:=public.get_receipt_decision_history('2007260081');
 IF jsonb_array_length(history)<>2 OR history->0->>'name'<>'Sunil Kumar' OR history->0->>'sap_user_id'<>'0056' OR history->0->>'comment'<>'Approved by original actor' THEN RAISE EXCEPTION 'Recorded inactive/deleted actor lost or substituted: %',history; END IF;
 IF history->1->'name'<>'null'::jsonb OR history->1->>'comment'<>'Missing profile comment' THEN RAISE EXCEPTION 'Missing actor discarded'; END IF;
 IF public.get_receipt_decision_history('unrequested')->0->>'comment'<>'Other receipt' THEN RAISE EXCEPTION 'Receipt scope mismatch'; END IF;
 IF public.get_receipt_decision_history('unknown')<>'[]'::jsonb THEN RAISE EXCEPTION 'Unknown receipt leaked data'; END IF;
 IF public.get_receipt_decision_history('2007260081',1000)<>'[]'::jsonb THEN RAISE EXCEPTION 'History offset ignored'; END IF;
 IF has_function_privilege('anon','public.get_receipt_decision_history(text,integer)','EXECUTE') OR has_function_privilege('anon','public.get_plant_approval_people(uuid)','EXECUTE') THEN RAISE EXCEPTION 'Anonymous access allowed'; END IF;
 IF NOT has_function_privilege('authenticated','public.get_receipt_decision_history(text,integer)','EXECUTE') OR NOT has_function_privilege('authenticated','public.get_plant_approval_people(uuid)','EXECUTE') THEN RAISE EXCEPTION 'Authenticated access missing'; END IF;
 PERFORM set_config('test.viewer_allowed','false',false);
 BEGIN
  PERFORM public.get_receipt_decision_history('2007260081');RAISE EXCEPTION 'Unauthorized history viewer accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Receipt approval view permission required' THEN RAISE; END IF; END;
 BEGIN
  PERFORM public.get_plant_approval_people('00000000-0000-0000-0000-000000000010');RAISE EXCEPTION 'Unauthorized hierarchy viewer accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Approval hierarchy view permission required' THEN RAISE; END IF; END;
 RAISE NOTICE 'Role/plant eligibility, identity pairing, history attribution, inactive/missing profiles, scope, pagination and grants passed';
END $$;