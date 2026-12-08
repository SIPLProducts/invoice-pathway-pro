export const state = { authenticated: true, admin: true, active: true, permission: true, calls: [] as { name: string; args: Record<string, unknown> }[] };
export function createClient() {
  return {
    auth: { getUser: async () => ({ data: { user: state.authenticated ? { id: '10000000-0000-4000-8000-000000000001' } : null }, error: null }) },
    from: (table: string) => {
      const data = table === 'profiles' ? { status: state.active ? 'active' : 'inactive', deleted_at: null } : [
        { name: '__connection__', config: { middlewareUrl: 'https://middleware.example.test' } },
        { name: 'Get DMR List', config: { method: 'GET', status: 'Active', baseUrl: 'https://sap.example.test', endpoint: '/sap/custom/Headers', rowsPath: 'value', rowKey: 'gate_id' } },
      ];
      const query = { select: () => query, eq: () => query, maybeSingle: () => Promise.resolve({ data, error: null }), order: () => Promise.resolve({ data, error: null }) };
      return query;
    },
    rpc: async (name: string, args: Record<string, unknown>) => {
      state.calls.push({ name, args });
      return { data: name === 'is_master_admin' ? state.admin : name === 'has_permission' ? state.permission : name === 'preview_existing_dmrs' ? { previewId: '10000000-0000-4000-8000-000000000003', count: 2, gateIds: args._gates } : { registered: 2 }, error: null };
    },
  };
}