-- Disposable PostgreSQL only: never run fixtures against an application database.
DO $$ BEGIN IF current_database()<>'selected_approvers_test' THEN RAISE EXCEPTION 'Disposable database required'; END IF; END $$;
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.actor',true),'')::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$ SELECT current_user::text $$;
CREATE TABLE profiles(id uuid PRIMARY KEY,name text,sap_user_id text,status text,deleted_at timestamptz);
CREATE TABLE plants(id uuid PRIMARY KEY,code text UNIQUE,name text,status text,deleted_at timestamptz,created_by uuid,updated_by uuid);
CREATE TABLE roles(id uuid PRIMARY KEY,name text,status text,deleted_at timestamptz,is_master boolean);
CREATE TABLE user_plants(user_id uuid,plant_id uuid);
CREATE TABLE user_roles(user_id uuid,plant_id uuid,role_id uuid);
CREATE TABLE screens(id uuid PRIMARY KEY,key text);
CREATE TABLE screen_permissions(role_id uuid,screen_id uuid,can_approve boolean);
CREATE TABLE receipt_records(gate_id text PRIMARY KEY,receipt_type text,created_by uuid);
CREATE TABLE receipt_events(id uuid DEFAULT gen_random_uuid(),gate_id text,event text CONSTRAINT receipt_events_event_check CHECK(event IN ('created','header_updated','items_updated','grn_posted','grn_cancelled','ses_posted')),summary jsonb,user_id uuid);
CREATE TABLE sap_api_configs(name text,config jsonb);
CREATE FUNCTION has_permission(_user_id uuid,_screen_key text,_action text) RETURNS boolean LANGUAGE sql AS $$ SELECT _user_id IS NOT NULL AND ((_screen_key='grn' AND _action='create') IS NOT TRUE) AND (_action='view' OR _user_id='00000000-0000-0000-0000-000000000001'::uuid) $$;
CREATE FUNCTION is_master_admin(_user_id uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT _user_id='00000000-0000-0000-0000-000000000001'::uuid $$;
INSERT INTO profiles VALUES ('00000000-0000-0000-0000-000000000001','Admin','0001','active',NULL),('00000000-0000-0000-0000-000000000002','Sunil Kumar','0056','active',NULL),('00000000-0000-0000-0000-000000000003','Second Approver','0088','active',NULL),('00000000-0000-0000-0000-000000000004','Wrong Plant','0099','active',NULL);
INSERT INTO plants VALUES ('00000000-0000-0000-0000-000000000010','2007','2007','active',NULL,NULL,NULL),('00000000-0000-0000-0000-000000000011','2008','2008','active',NULL,NULL,NULL);
INSERT INTO roles VALUES ('00000000-0000-0000-0000-000000000020','Approver','active',NULL,false);
INSERT INTO screens VALUES ('00000000-0000-0000-0000-000000000030','approvals');
INSERT INTO screen_permissions VALUES ('00000000-0000-0000-0000-000000000020','00000000-0000-0000-0000-000000000030',true);
INSERT INTO user_plants VALUES ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000010'),('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000010'),('00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000011');
INSERT INTO user_roles SELECT id,NULL,'00000000-0000-0000-0000-000000000020'::uuid FROM profiles WHERE sap_user_id IN ('0056','0088','0099');
INSERT INTO receipt_records VALUES ('TEST-NEW','DMR','00000000-0000-0000-0000-000000000001'),('TEST-LEGACY','DMR','00000000-0000-0000-0000-000000000001'),('TEST-BLOCKED','DSR','00000000-0000-0000-0000-000000000001');
INSERT INTO sap_api_configs VALUES ('Test GRN','{"endpoint":"/TEST/PostGRN","status":"Active","method":"POST"}');
\ir ../../drizzle/migrations/0007_receipt_approval_engine.sql
\ir ../../drizzle/migrations/0009_receipt_posting_orchestration.sql
\ir ../../drizzle/migrations/0010_posting_minimum_grants_and_invalidation.sql
\ir ../../drizzle/migrations/0011_allow_final_approver_automatic_grn_preparation.sql
\ir ../../drizzle/migrations/0012_preserve_original_posting_claim_branch.sql
\ir ../../drizzle/migrations/0013_verified_grn_cancellation_reposting.sql
\ir ../../drizzle/migrations/0014_guard_cancelled_grn_automatic_claim.sql
\ir ../../drizzle/migrations/0015_require_new_round_before_automatic_repreparation.sql
\ir ../../drizzle/migrations/0016_verified_dmr_plant_selection.sql
\ir ../../drizzle/migrations/0018_independent_approval_posting_targets.sql
\ir ../../drizzle/migrations/0019_serialize_legacy_posting_settings.sql
\ir ../../drizzle/migrations/0021_approval_people_and_comments.sql
\ir ../../drizzle/migrations/0022_receipt_approver_identities.sql
SELECT set_config('test.actor','00000000-0000-0000-0000-000000000001',false);
SELECT bind_dmr_approval_plant(auth.uid(),'TEST-LEGACY','2007');
INSERT INTO receipt_approvals(gate_id,plant_id,receipt_type,role_ids,submitted_by) VALUES ('TEST-LEGACY','00000000-0000-0000-0000-000000000010','DMR',ARRAY['00000000-0000-0000-0000-000000000020']::uuid[],auth.uid());
INSERT INTO approval_hierarchies(plant_id,receipt_type,role_ids,updated_by) VALUES ('00000000-0000-0000-0000-000000000010','DSR',ARRAY['00000000-0000-0000-0000-000000000020']::uuid[],auth.uid());
\ir ../../drizzle/migrations/0023_selected_approval_users.sql
DO $$
DECLARE plant uuid:='00000000-0000-0000-0000-000000000010'; role uuid:='00000000-0000-0000-0000-000000000020'; admin uuid:='00000000-0000-0000-0000-000000000001'; sunil uuid:='00000000-0000-0000-0000-000000000002'; other uuid:='00000000-0000-0000-0000-000000000003'; result jsonb; a receipt_approvals; j receipt_postings;
BEGIN
 PERFORM save_approval_hierarchy(plant,'DMR',ARRAY[role,role],ARRAY[sunil,other]);
 IF (SELECT approver_user_ids FROM approval_hierarchies WHERE plant_id=plant AND receipt_type='DMR')<>ARRAY[sunil,other] THEN RAISE EXCEPTION 'Same role user selections not saved'; END IF;
 BEGIN PERFORM save_approval_hierarchy(plant,'DMR',ARRAY[role,role],ARRAY[sunil,sunil]); RAISE EXCEPTION 'Duplicate user accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Select one distinct approver user for every level' THEN RAISE; END IF; END;
 BEGIN PERFORM save_approval_hierarchy(plant,'DMR',ARRAY[role],ARRAY['00000000-0000-0000-0000-000000000004']::uuid[]); RAISE EXCEPTION 'Wrong plant accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Every selected user must be active and eligible for the selected plant and role' THEN RAISE; END IF; END;
 BEGIN PERFORM save_approval_hierarchy(plant,'DMR',ARRAY[role]); RAISE EXCEPTION 'Old save overwrote assignment'; EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'Select an approver user for every level%' THEN RAISE; END IF; END;
 PERFORM bind_dmr_approval_plant(admin,'TEST-BLOCKED','2007');
 BEGIN PERFORM receipt_approval_action('TEST-BLOCKED','submit',plant); RAISE EXCEPTION 'Unselected legacy hierarchy accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Select one distinct approver user for every level' THEN RAISE; END IF; END;
 PERFORM bind_dmr_approval_plant(admin,'TEST-NEW','2007');
 PERFORM receipt_approval_action('TEST-NEW','submit',plant);
 SELECT * INTO a FROM receipt_approvals WHERE gate_id='TEST-NEW';
 IF a.approver_user_ids<>ARRAY[sunil,other] THEN RAISE EXCEPTION 'Submission did not snapshot users'; END IF;
 result:=get_receipt_approver_names(ARRAY['TEST-NEW']);
 IF result->0->'people'<>'[{"name":"Sunil Kumar","sap_user_id":"0056"}]'::jsonb OR result->1->'people'<>'[{"name":"Second Approver","sap_user_id":"0088"}]'::jsonb THEN RAISE EXCEPTION 'Lookup shows unselected users: %',result; END IF;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(get_plant_approval_people(plant)->0->'people') x WHERE x->>'user_id'=sunil::text AND x->>'sap_user_id'='0056') THEN RAISE EXCEPTION 'Selection identity missing'; END IF;
 PERFORM save_approval_hierarchy(plant,'DMR',ARRAY[role,role],ARRAY[other,sunil]);
 IF (SELECT approver_user_ids FROM receipt_approvals WHERE gate_id='TEST-NEW')<>ARRAY[sunil,other] THEN RAISE EXCEPTION 'Existing round reassigned'; END IF;
 PERFORM set_config('test.actor',other::text,false);
 IF receipt_approval_actor_allowed('TEST-NEW',1) THEN RAISE EXCEPTION 'Unselected same-role user allowed'; END IF;
 BEGIN PERFORM receipt_approval_action('TEST-NEW','approve',NULL,'',1,1); RAISE EXCEPTION 'Unselected same-role action accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Only the selected current approver may decide' THEN RAISE; END IF; END;
 BEGIN PERFORM save_approval_hierarchy(plant,'DMR',ARRAY[role],ARRAY[other]); RAISE EXCEPTION 'Non-admin saved hierarchy'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Not allowed to configure approvals' THEN RAISE; END IF; END;
 PERFORM set_config('test.actor',sunil::text,false);
 IF NOT receipt_approval_actor_allowed('TEST-NEW',1) THEN RAISE EXCEPTION 'Selected Sunil denied'; END IF;
 PERFORM receipt_approval_action('TEST-NEW','approve',NULL,'',1,1);
 IF (SELECT current_level FROM receipt_approvals WHERE gate_id='TEST-NEW')<>2 THEN RAISE EXCEPTION 'Next level not reached'; END IF;
 BEGIN PERFORM receipt_approval_action('TEST-NEW','approve',NULL,'',1,1); RAISE EXCEPTION 'Stale action accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Approval changed; refresh before acting' THEN RAISE; END IF; END;
 IF receipt_approval_actor_allowed('TEST-NEW',2) THEN RAISE EXCEPTION 'Level 1 user allowed at level 2'; END IF;
 PERFORM set_config('test.actor',other::text,false);
 UPDATE profiles SET status='inactive' WHERE id=other;
 IF receipt_approval_actor_allowed('TEST-NEW',2) THEN RAISE EXCEPTION 'Inactive assigned user allowed'; END IF;
 UPDATE profiles SET status='active' WHERE id=other;
 PERFORM receipt_approval_action('TEST-NEW','reject',NULL,'Needs correction',2,1);
 PERFORM set_config('test.actor',admin::text,false);
 PERFORM bind_dmr_approval_plant(admin,'TEST-NEW','2007');
 PERFORM receipt_approval_action('TEST-NEW','resubmit',NULL,'Corrected',2,1);
 SELECT * INTO a FROM receipt_approvals WHERE gate_id='TEST-NEW';
 IF a.round<>2 OR a.approver_user_ids<>ARRAY[other,sunil] THEN RAISE EXCEPTION 'Resubmission did not snapshot new assignments'; END IF;
 PERFORM set_config('test.actor',other::text,false);
 PERFORM receipt_approval_action('TEST-NEW','approve',NULL,'',1,2);
 PERFORM set_config('test.actor',sunil::text,false);
 PERFORM receipt_approval_action('TEST-NEW','approve',NULL,'',2,2);
 PERFORM set_config('test.actor',admin::text,false);
 INSERT INTO approval_posting_configs SELECT id,'GRN','Automatic' FROM approval_hierarchies WHERE plant_id=plant AND receipt_type='DMR';
 PERFORM set_config('test.actor',other::text,false);
 BEGIN PERFORM receipt_posting_command('TEST-NEW','GRN','prepare','Test GRN','/TEST/PostGRN','{}',NULL,NULL,'',true); RAISE EXCEPTION 'Unselected final actor allowed posting'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Final approval and automatic posting authorization required' THEN RAISE; END IF; END;
 PERFORM set_config('test.actor',sunil::text,false);
 j:=receipt_posting_command('TEST-NEW','GRN','prepare','Test GRN','/TEST/PostGRN','{}',NULL,NULL,'',true);
 IF j.state<>'Prepared' THEN RAISE EXCEPTION 'Selected final actor denied preparation'; END IF;
 j:=receipt_posting_command('TEST-NEW','GRN','claim','Test GRN','/TEST/PostGRN','{}',NULL,NULL,'',true);
 IF j.state<>'InFlight' THEN RAISE EXCEPTION 'Selected final actor denied reservation'; END IF;
 BEGIN PERFORM receipt_posting_command('TEST-NEW','GRN','claim','Test GRN','/TEST/PostGRN','{}',NULL,NULL,'',true); RAISE EXCEPTION 'Duplicate posting claim accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'Posting already sent, not prepared, or uncertain%' THEN RAISE; END IF; END;
 IF NOT receipt_approval_actor_allowed('TEST-LEGACY',1) THEN RAISE EXCEPTION 'Legacy role round stopped working'; END IF;
 PERFORM receipt_approval_action('TEST-LEGACY','approve',NULL,'',1,1);
 IF (SELECT approver_user_ids FROM receipt_approvals WHERE gate_id='TEST-LEGACY') IS NOT NULL THEN RAISE EXCEPTION 'Legacy round silently reassigned'; END IF;
 IF has_function_privilege('anon','public.receipt_approval_actor_allowed(text,integer)','EXECUTE') OR has_function_privilege('anon','public.save_approval_hierarchy(uuid,text,uuid[],uuid[])','EXECUTE') OR has_function_privilege('authenticated','public.approval_user_eligible(uuid,uuid,uuid)','EXECUTE') THEN RAISE EXCEPTION 'Private helper access widened'; END IF;
 IF has_table_privilege('authenticated','receipt_approvals','UPDATE') THEN RAISE EXCEPTION 'Direct approval updates permitted'; END IF;
 RAISE NOTICE 'Selected users, same-role levels, duplicate denial, save/readback, snapshots, current actors, stale rounds, resubmission, posting reservations, legacy compatibility and grants passed';
END $$;
