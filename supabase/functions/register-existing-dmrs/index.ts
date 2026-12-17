import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.25.76';
import { asRecord, selectDmrApi, readDmrPlants } from '../_shared/dmrPlants.ts';
import { verifiedDmrIds } from '../_shared/dmrRegistration.ts';

const schema = z.discriminatedUnion('action', [z.object({ action: z.literal('preview') }).strict(), z.object({ action: z.literal('register'), previewId: z.string().uuid() }).strict()]);
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'POST required' }, 405);
  try {
    const url = Deno.env.get('SUPABASE_URL'); const anon = Deno.env.get('SUPABASE_ANON_KEY'); const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !anon || !key) throw new Error('Server configuration unavailable.');
    const caller = createClient(url, anon, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } }, auth: { persistSession: false } });
    const { data: auth, error: authError } = await caller.auth.getUser();
    if (authError || !auth.user) return json({ error: 'Sign in to register existing DMRs.' }, 401);
    const service = createClient(url, key, { auth: { persistSession: false } });
    const actor = auth.user.id;
    const [{ data: profile }, admin, permission] = await Promise.all([service.from('profiles').select('status,deleted_at').eq('id', actor).maybeSingle(), service.rpc('is_master_admin', { _user_id: actor }), service.rpc('has_permission', { _user_id: actor, _screen_key: 'dmr_all', _action: 'view' })]);
    if (profile?.status !== 'active' || profile.deleted_at || admin.error || admin.data !== true || permission.error || permission.data !== true) return json({ error: 'Active administrator required to register existing DMRs.' }, 403);
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return json({ error: 'Invalid DMR registration request.' }, 400);
    const { data: settings, error: settingsError } = await service.from('sap_api_configs').select('name,config').order('created_at');
    if (settingsError) throw new Error('SAP settings could not be loaded.');
    const api = selectDmrApi(settings ?? []);
    const connection = asRecord(settings?.find(s => s.name === '__connection__')?.config);
    const rows = await readDmrPlants(api, connection, fetch, Deno.env.get('DMR_MIDDLEWARE_ALLOWED_ORIGINS') ?? '', Deno.env.get('DMR_MIDDLEWARE_INTERNAL_URL') ?? '');
    const ids = verifiedDmrIds(rows, String(api.rowKey || 'gate_id'));
    const result = parsed.data.action === 'preview'
      ? await service.rpc('preview_existing_dmrs', { _actor: actor, _gates: ids })
      : await service.rpc('register_existing_dmrs', { _actor: actor, _preview: parsed.data.previewId, _verified_gates: ids });
    if (result.error) throw new Error(result.error.message);
    return json(result.data);
  } catch (e) { return json({ error: e instanceof Error ? e.message : 'DMR registration could not be completed.' }, 400); }
});