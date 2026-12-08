-- Run against an isolated PostgreSQL test database after loading migration 0017.
DO $$
DECLARE actor uuid:='10000000-0000-4000-8000-000000000001'; other uuid:='10000000-0000-4000-8000-000000000002'; preview jsonb; token uuid; result jsonb; denied boolean;
BEGIN
 INSERT INTO profiles(id,status,deleted_at) VALUES(actor,'active',NULL),(other,'active',NULL);
 INSERT INTO receipt_records(gate_id,receipt_type,created_by) VALUES('KNOWN-DSR','DSR',actor),('KNOWN-DER','DER',actor);
 preview:=preview_existing_dmrs(actor,ARRAY['2007260081','KNOWN-DSR','KNOWN-DER','2007260081']); token:=(preview->>'previewId')::uuid;
 IF (preview->>'count')::integer<>1 THEN RAISE EXCEPTION 'FAIL preview must contain only one missing DMR'; END IF;
 denied:=false;
 BEGIN PERFORM register_existing_dmrs(other,token,ARRAY['2007260081']); EXCEPTION WHEN OTHERS THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'FAIL non-administrator registration permitted'; END IF;
 denied:=false;
 BEGIN PERFORM register_existing_dmrs(actor,token,ARRAY['ANOTHER']); EXCEPTION WHEN OTHERS THEN denied:=true; END;
 IF NOT denied OR EXISTS(SELECT 1 FROM receipt_records WHERE gate_id='2007260081') THEN RAISE EXCEPTION 'FAIL missing SAP record must block all registration'; END IF;
 result:=register_existing_dmrs(actor,token,ARRAY['2007260081','ADDED-AFTER-PREVIEW']);
 IF (result->>'registered')::integer<>1 OR NOT EXISTS(SELECT 1 FROM receipt_records WHERE gate_id='2007260081' AND receipt_type='DMR' AND created_by=actor) THEN RAISE EXCEPTION 'FAIL confirmed DMR must register as DMR with recording actor'; END IF;
 IF EXISTS(SELECT 1 FROM receipt_records WHERE gate_id='ADDED-AFTER-PREVIEW') THEN RAISE EXCEPTION 'FAIL confirmation must not extend preview scope'; END IF;
 IF NOT EXISTS(SELECT 1 FROM receipt_records WHERE gate_id='KNOWN-DSR' AND receipt_type='DSR') OR NOT EXISTS(SELECT 1 FROM receipt_records WHERE gate_id='KNOWN-DER' AND receipt_type='DER') THEN RAISE EXCEPTION 'FAIL known types overwritten'; END IF;
 result:=register_existing_dmrs(actor,token,ARRAY['2007260081']);
 IF result->>'alreadyCompleted'<>'true' OR (SELECT count(*) FROM receipt_events WHERE gate_id='2007260081' AND event='receipt_registered')<>1 OR EXISTS(SELECT 1 FROM receipt_events WHERE gate_id='2007260081' AND event='created') THEN RAISE EXCEPTION 'FAIL repeated registration duplicates or invents creation history'; END IF;
 preview:=preview_existing_dmrs(actor,ARRAY['RACE-DSR']); token:=(preview->>'previewId')::uuid;
 INSERT INTO receipt_records VALUES('RACE-DSR','DSR',actor,now());
 result:=register_existing_dmrs(actor,token,ARRAY['RACE-DSR']);
 IF (result->>'registered')::integer<>0 OR NOT EXISTS(SELECT 1 FROM receipt_records WHERE gate_id='RACE-DSR' AND receipt_type='DSR') THEN RAISE EXCEPTION 'FAIL stale preview overwrites new classification'; END IF;
 preview:=preview_existing_dmrs(actor,ARRAY['EXPIRED']); token:=(preview->>'previewId')::uuid;
 UPDATE dmr_registration_previews SET expires_at=now()-interval '1 minute' WHERE id=token;
 denied:=false; BEGIN PERFORM register_existing_dmrs(actor,token,ARRAY['EXPIRED']); EXCEPTION WHEN OTHERS THEN denied:=true; END;
 IF NOT denied OR EXISTS(SELECT 1 FROM receipt_records WHERE gate_id='EXPIRED') THEN RAISE EXCEPTION 'FAIL expired token permitted'; END IF;
 UPDATE profiles SET status='inactive' WHERE id=actor;
 denied:=false; BEGIN PERFORM preview_existing_dmrs(actor,ARRAY['INACTIVE']); EXCEPTION WHEN OTHERS THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'FAIL inactive administrator permitted'; END IF;
 IF has_function_privilege('authenticated','public.register_existing_dmrs(uuid,uuid,text[])','EXECUTE') OR has_table_privilege('authenticated','public.dmr_registration_previews','SELECT') THEN RAISE EXCEPTION 'FAIL browser can bypass verified server route'; END IF;
 RAISE NOTICE 'PASS registration: exact DMR classification, known types, actor, unchanged scope, failed read, duplicates, audit, stale preview, expiry, inactive/non-admin, direct access';
END $$;