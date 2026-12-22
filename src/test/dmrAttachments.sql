-- Disposable PostgreSQL only; never run fixtures against an application database.
DO $$ BEGIN IF current_database()<>'dmr_attachments_test' THEN RAISE EXCEPTION 'Disposable database required'; END IF; END $$;
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; END IF; IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated; END IF; IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role; END IF; END $$;
CREATE SCHEMA auth; CREATE SCHEMA storage;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
GRANT USAGE ON SCHEMA auth,storage TO authenticated,anon;
CREATE TABLE public.profiles(id uuid PRIMARY KEY,user_code text,sap_user_id text,name text,email text,status text DEFAULT 'active',deleted_at timestamptz);
CREATE TABLE public.roles(id uuid PRIMARY KEY,name text);
CREATE TABLE public.user_roles(id uuid PRIMARY KEY,user_id uuid,role_id uuid);
CREATE TABLE public.screens(id uuid PRIMARY KEY,key text);
CREATE TABLE public.screen_permissions(id uuid PRIMARY KEY,role_id uuid,screen_id uuid,can_view boolean DEFAULT false,can_create boolean DEFAULT false);
CREATE TABLE public.receipt_records(gate_id text PRIMARY KEY,receipt_type text,created_by uuid);
CREATE TABLE storage.objects(id uuid DEFAULT gen_random_uuid(),bucket_id text,name text,metadata jsonb);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,DELETE ON storage.objects TO authenticated;
GRANT SELECT ON public.profiles TO authenticated;
CREATE FUNCTION public.has_permission(_user uuid,_screen text,_action text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT EXISTS(SELECT 1 FROM user_roles ur JOIN screen_permissions sp ON sp.role_id=ur.role_id JOIN screens s ON s.id=sp.screen_id WHERE ur.user_id=_user AND s.key=_screen AND CASE _action WHEN 'view' THEN sp.can_view WHEN 'create' THEN sp.can_create ELSE false END)
$$;
INSERT INTO public.screens VALUES ('70000000-0000-4000-8000-000000000020','dmr');
\ir ../../drizzle/migrations/0024_dmr_invoice_attachments.sql
\ir ../../drizzle/migrations/0025_serialize_dmr_invoice_cleanup.sql
\ir ../../drizzle/migrations/0031_receipt_invoice_attachment_types.sql
\ir ../../drizzle/migrations/0039_invoice_screen_access.sql
BEGIN;
INSERT INTO public.profiles(id,user_code,sap_user_id,name,email) VALUES
 ('70000000-0000-4000-8000-000000000001','ATTACH-TEST-1','ATTACH-TEST-1','Attachment test','attachment-test@example.invalid');
INSERT INTO public.roles(id,name) VALUES ('70000000-0000-4000-8000-000000000002','Transactional attachment test');
INSERT INTO public.user_roles(id,user_id,role_id) VALUES ('70000000-0000-4000-8000-000000000003','70000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000002');
INSERT INTO public.screen_permissions(id,role_id,screen_id,can_view,can_create)
 SELECT '70000000-0000-4000-8000-000000000004','70000000-0000-4000-8000-000000000002',id,true,true FROM public.screens WHERE key='dmr';
INSERT INTO public.receipt_records(gate_id,receipt_type,created_by) VALUES ('AT-ATTACHMENT-SQL','DMR','70000000-0000-4000-8000-000000000001');
INSERT INTO public.dmr_invoice_attachments(id,gate_id,uploaded_by,object_path,file_name,mime_type,size_bytes,linked_at) VALUES
 ('70000000-0000-4000-8000-000000000010','AT-ATTACHMENT-SQL','70000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000001/70000000-0000-4000-8000-000000000010/invoice','final.pdf','application/pdf',100,now()),
 ('70000000-0000-4000-8000-000000000011',null,'70000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000001/70000000-0000-4000-8000-000000000011/invoice','own.pdf','application/pdf',100,null),
 ('70000000-0000-4000-8000-000000000012',null,'70000000-0000-4000-8000-000000000099','70000000-0000-4000-8000-000000000099/70000000-0000-4000-8000-000000000012/invoice','other.pdf','application/pdf',100,null);
INSERT INTO storage.objects(bucket_id,name,metadata) VALUES ('dmr-invoices','70000000-0000-4000-8000-000000000001/70000000-0000-4000-8000-000000000010/invoice','{"size":100,"mimetype":"application/pdf"}');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','70000000-0000-4000-8000-000000000001',true);
DO $$ BEGIN
 IF public.dmr_invoice_stage_removable('70000000-0000-4000-8000-000000000001/70000000-0000-4000-8000-000000000010/invoice') THEN RAISE EXCEPTION 'Linked evidence removable'; END IF;
 IF NOT public.dmr_invoice_stage_removable('70000000-0000-4000-8000-000000000001/70000000-0000-4000-8000-000000000011/invoice') THEN RAISE EXCEPTION 'Own unlinked stage not removable'; END IF;
 IF public.dmr_invoice_stage_removable('70000000-0000-4000-8000-000000000099/70000000-0000-4000-8000-000000000012/invoice') THEN RAISE EXCEPTION 'Other stage removable'; END IF;
 IF (SELECT count(*) FROM storage.objects WHERE bucket_id='dmr-invoices')<>1 THEN RAISE EXCEPTION 'Invoice file not visible to DMR viewer'; END IF;
 DELETE FROM storage.objects WHERE bucket_id='dmr-invoices';
 IF (SELECT count(*) FROM storage.objects WHERE bucket_id='dmr-invoices')<>1 THEN RAISE EXCEPTION 'Final invoice file deleted'; END IF;
 IF (SELECT count(*) FROM public.dmr_invoice_attachments WHERE id='70000000-0000-4000-8000-000000000010')<>1 THEN RAISE EXCEPTION 'DMR viewer cannot read finalized invoice'; END IF;
 IF (SELECT count(*) FROM public.dmr_invoice_attachments WHERE id='70000000-0000-4000-8000-000000000011')<>1 THEN RAISE EXCEPTION 'Creator cannot read own staged invoice'; END IF;
 IF EXISTS(SELECT 1 FROM public.dmr_invoice_attachments WHERE id='70000000-0000-4000-8000-000000000012') THEN RAISE EXCEPTION 'Unrelated stage leaked'; END IF;
 BEGIN
  INSERT INTO public.dmr_invoice_attachments(id,uploaded_by,object_path,file_name,mime_type,size_bytes) VALUES('70000000-0000-4000-8000-000000000013','70000000-0000-4000-8000-000000000099','70000000-0000-4000-8000-000000000099/70000000-0000-4000-8000-000000000013/invoice','forged.pdf','application/pdf',100);
  RAISE EXCEPTION 'Forged uploader accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF (public.finalize_dmr_invoice_attachment('70000000-0000-4000-8000-000000000010','AT-ATTACHMENT-SQL')).id <> '70000000-0000-4000-8000-000000000010' THEN RAISE EXCEPTION 'Idempotent finalization changed identity'; END IF;
 BEGIN
  PERFORM public.finalize_dmr_invoice_attachment('70000000-0000-4000-8000-000000000011','AT-ATTACHMENT-SQL');
  RAISE EXCEPTION 'Missing storage object accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'Complete invoice upload required' THEN RAISE; END IF; END;
 BEGIN
  PERFORM public.finalize_dmr_invoice_attachment('70000000-0000-4000-8000-000000000012','AT-ATTACHMENT-SQL');
  RAISE EXCEPTION 'Other uploader accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'Your staged invoice is required' THEN RAISE; END IF; END;
 BEGIN
  UPDATE public.dmr_invoice_attachments SET gate_id=null,linked_at=null WHERE id='70000000-0000-4000-8000-000000000010';
  RAISE EXCEPTION 'Direct invoice mutation allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 DELETE FROM public.dmr_invoice_attachments WHERE id='70000000-0000-4000-8000-000000000010';
 IF NOT EXISTS(SELECT 1 FROM public.dmr_invoice_attachments WHERE id='70000000-0000-4000-8000-000000000010') THEN RAISE EXCEPTION 'Finalized evidence deleted'; END IF;
END $$;
RESET ROLE;
INSERT INTO public.receipt_records(gate_id,receipt_type,created_by) VALUES
 ('AT-DSR-SQL','DSR','70000000-0000-4000-8000-000000000001'),
 ('AT-DER-SQL','DER','70000000-0000-4000-8000-000000000001');
INSERT INTO public.dmr_invoice_attachments(id,uploaded_by,object_path,file_name,mime_type,size_bytes,receipt_type) VALUES
 ('70000000-0000-4000-8000-000000000014','70000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000001/70000000-0000-4000-8000-000000000014/invoice','service.pdf','application/pdf',100,'DSR'),
 ('70000000-0000-4000-8000-000000000015','70000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000001/70000000-0000-4000-8000-000000000015/invoice','expense.pdf','application/pdf',100,'DER'),
 ('70000000-0000-4000-8000-000000000016','70000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000001/70000000-0000-4000-8000-000000000016/invoice','mismatch.pdf','application/pdf',100,'DSR');
INSERT INTO storage.objects(bucket_id,name,metadata) VALUES
 ('dmr-invoices','70000000-0000-4000-8000-000000000001/70000000-0000-4000-8000-000000000014/invoice','{"size":100,"mimetype":"application/pdf"}'),
 ('dmr-invoices','70000000-0000-4000-8000-000000000001/70000000-0000-4000-8000-000000000015/invoice','{"size":100,"mimetype":"application/pdf"}');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','70000000-0000-4000-8000-000000000001',true);
DO $$ BEGIN
 PERFORM public.finalize_dmr_invoice_attachment('70000000-0000-4000-8000-000000000014','AT-DSR-SQL');
 PERFORM public.finalize_dmr_invoice_attachment('70000000-0000-4000-8000-000000000015','AT-DER-SQL');
 IF NOT EXISTS(SELECT 1 FROM public.dmr_invoice_attachments WHERE id='70000000-0000-4000-8000-000000000014' AND gate_id='AT-DSR-SQL' AND receipt_type='DSR') THEN RAISE EXCEPTION 'DSR invoice not linked'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.dmr_invoice_attachments WHERE id='70000000-0000-4000-8000-000000000015' AND gate_id='AT-DER-SQL' AND receipt_type='DER') THEN RAISE EXCEPTION 'DER invoice not linked'; END IF;
 BEGIN
  PERFORM public.finalize_dmr_invoice_attachment('70000000-0000-4000-8000-000000000016','AT-DER-SQL');
  RAISE EXCEPTION 'Mismatched receipt type accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'Your created receipt record with the same type is required' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
UPDATE public.screen_permissions SET can_create=false WHERE id='70000000-0000-4000-8000-000000000004';
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.dmr_invoice_attachments WHERE id='70000000-0000-4000-8000-000000000010') THEN RAISE EXCEPTION 'View-only user cannot read invoice'; END IF;
 IF EXISTS(SELECT 1 FROM public.dmr_invoice_attachments WHERE id='70000000-0000-4000-8000-000000000011') THEN RAISE EXCEPTION 'Stage readable without create permission'; END IF;
 BEGIN
  PERFORM public.finalize_dmr_invoice_attachment('70000000-0000-4000-8000-000000000010','AT-ATTACHMENT-SQL');
  RAISE EXCEPTION 'View-only user finalized attachment';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'Active DMR creator required' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
UPDATE public.screen_permissions SET can_view=false,can_create=true WHERE id='70000000-0000-4000-8000-000000000004';
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.dmr_invoice_attachments WHERE id='70000000-0000-4000-8000-000000000010') THEN RAISE EXCEPTION 'Final invoice leaked without DMR view'; END IF;
 IF EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='dmr-invoices') THEN RAISE EXCEPTION 'Invoice file leaked without DMR view'; END IF;
END $$;
SET LOCAL ROLE anon;
DO $$ BEGIN
 BEGIN
  PERFORM 1 FROM public.dmr_invoice_attachments;
  RAISE EXCEPTION 'Anonymous metadata access allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
  PERFORM public.finalize_dmr_invoice_attachment('70000000-0000-4000-8000-000000000010','AT-ATTACHMENT-SQL');
  RAISE EXCEPTION 'Anonymous finalization allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
INSERT INTO public.screens VALUES ('70000000-0000-4000-8000-000000000021','approvals');
INSERT INTO public.screen_permissions(id,role_id,screen_id,can_view,can_create) VALUES
 ('70000000-0000-4000-8000-000000000022','70000000-0000-4000-8000-000000000002','70000000-0000-4000-8000-000000000021',true,false);
UPDATE public.screen_permissions SET can_create=false WHERE screen_id='70000000-0000-4000-8000-000000000020';
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.dmr_invoice_attachments WHERE gate_id IS NOT NULL)<>3 THEN RAISE EXCEPTION 'Approvals screen viewer cannot read DMR/DSR/DER invoices'; END IF;
 IF (SELECT count(*) FROM storage.objects WHERE bucket_id='dmr-invoices')<>3 THEN RAISE EXCEPTION 'Approvals screen viewer cannot read invoice bytes'; END IF;
 IF EXISTS(SELECT 1 FROM public.dmr_invoice_attachments WHERE gate_id IS NULL) THEN RAISE EXCEPTION 'Approvals access leaked private staging'; END IF;
 DELETE FROM storage.objects WHERE bucket_id='dmr-invoices';
 IF (SELECT count(*) FROM storage.objects WHERE bucket_id='dmr-invoices')<>3 THEN RAISE EXCEPTION 'Approvals viewer deleted invoice evidence'; END IF;
END $$;
RESET ROLE;
UPDATE public.screen_permissions SET can_view=false WHERE screen_id='70000000-0000-4000-8000-000000000021';
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.dmr_invoice_attachments) OR EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='dmr-invoices') THEN RAISE EXCEPTION 'Revoked screen access leaked invoices'; END IF;
END $$;
RESET ROLE;
UPDATE public.screen_permissions SET can_view=true WHERE screen_id='70000000-0000-4000-8000-000000000021';
UPDATE public.profiles SET status='inactive';
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.dmr_invoice_attachments) OR EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='dmr-invoices') THEN RAISE EXCEPTION 'Inactive account read invoices'; END IF;
END $$;
ROLLBACK;
