import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';

// Execute the actual deployed handler with isolated service/auth clients.
function handlerFor(user: { id: string } | null) {
  const mutations = vi.fn(() => { throw new Error('Unexpected database mutation'); });
  const createUser = vi.fn(() => { throw new Error('Unexpected account creation'); });
  const admin = { from: mutations, auth: { admin: { createUser } } };
  const caller = { auth: { getUser: async () => ({ data: { user } }) } };
  let handler: ((request: Request) => Promise<Response>) | undefined;
  const source = readFileSync('supabase/functions/admin-users/index.ts', 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  runInNewContext(compiled, {
    exports: {}, Response,
    require: (name: string) => name.endsWith('/cors') ? { corsHeaders: {} } : { createClient: (_url: string, key: string) => key === 'test-service' ? admin : caller },
    Deno: {
      env: { get: (key: string) => key === 'SUPABASE_SERVICE_ROLE_KEY' ? 'test-service' : 'test-public' },
      serve: (value: typeof handler) => { handler = value; },
    },
  });
  if (!handler) throw new Error('Handler was not registered');
  return { handler, mutations, createUser };
}

describe('administrator bootstrap protection', () => {
  it('denies anonymous administrator creation before any database operation', async () => {
    const { handler, mutations, createUser } = handlerFor(null);
    const response = await handler(new Request('https://test.example/admin-users', { method: 'POST', body: JSON.stringify({ action: 'seed_master' }) }));
    expect(response.status).toBe(401);
    expect(mutations).not.toHaveBeenCalled();
    expect(createUser).not.toHaveBeenCalled();
  });
  it('does not create or reset administrators even for a signed-in caller', async () => {
    const { handler, mutations, createUser } = handlerFor({ id: 'test-user' });
    const response = await handler(new Request('https://test.example/admin-users', { method: 'POST', headers: { Authorization: 'Bearer test-session' }, body: JSON.stringify({ action: 'seed_master' }) }));
    expect(response.status).toBe(410);
    expect(mutations).not.toHaveBeenCalled();
    expect(createUser).not.toHaveBeenCalled();
  });
});