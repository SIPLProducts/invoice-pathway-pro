import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.25.76';
import { verifyReceiptGrnCancellation } from '../_shared/verifyGrnCancellation.ts';
const input = z.object({ gateId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/), roleId: z.string().uuid().optional() }).strict();
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'POST required' }, 405);
  try {
    const url = Deno.env.get('SUPABASE_URL'), key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), anon = Deno.env.get('SUPABASE_ANON_KEY');
    if (!url || !key || !anon) throw new Error('Server configuration unavailable.');
    const caller = createClient(url, anon, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } }, auth: { persistSession: false } });
    const { data: auth, error: authError } = await caller.auth.getUser();
    if (authError || !auth.user) return json({ error: 'Sign in to verify GRN cancellation.' }, 401);
    const parsed = input.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Select a valid DMR number and role.' }, 400);
    const service = createClient(url, key, { auth: { persistSession: false } });
    const allowed = await service.rpc('grn_cancel_actor_allowed', { _actor: auth.user.id, _gate: parsed.data.gateId, _role: parsed.data.roleId ?? null, _recovery: true });
    if (allowed.error || allowed.data !== true) return json({ error: 'Receipt cancellation recovery access and active plant assignment required.' }, 403);
    await verifyReceiptGrnCancellation(service, auth.user.id, parsed.data.gateId);
    return json({ verified: true });
  } catch (error) { return json({ error: error instanceof Error ? error.message : 'SAP cancellation could not be verified; posting remains blocked.' }, 400); }
});
