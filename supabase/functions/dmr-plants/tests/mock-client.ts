export const actor = '10000000-0000-4000-8000-000000000001';
export const plant = '10000000-0000-4000-8000-000000000002';
export const state = { authenticated: true, permission: true, manual: false, automatic: true, middlewareUrl: 'https://192.168.1.40:9000', settingsError: false, calls: [] as { name: string; args: Record<string, unknown> }[] };
export function createClient() {
  return {
    auth: { getUser: async () => ({ data: { user: state.authenticated ? { id: actor } : null }, error: null }) },
    from: (table: string) => {
      const data = table === 'profiles' ? { status: 'active', deleted_at: null }
        : table === 'receipt_records' ? { created_by: actor, receipt_type: 'DMR' }
        : table === 'approval_hierarchies' ? { id: 'hierarchy-test' }
        : table === 'approval_posting_configs' ? { manual_enabled: state.manual, automatic_enabled: state.automatic }
        : table === 'receipt_approvals' ? { plant_id: plant, submitted_by: actor }
        : table === 'plants' ? { status: 'active', deleted_at: null }
        : table === 'user_plants' ? [{ id: plant }]
        : table === 'receipt_postings' ? { state: 'Posted', documents: [{ material_doc: '5000002001', material_doc_year: '2026' }], updated_at: '2026-12-09T00:00:00Z' }
        : [
          { name: '__connection__', config: { middlewareUrl: state.middlewareUrl, proxySecret: 'test-only-secret' } },
          { name: 'Get DMR List', config: { method: 'GET', status: 'Active', baseUrl: 'https://sap.example.test', endpoint: '/sap/custom/Headers', rowsPath: 'value', rowKey: 'gate_id' } },
          { name: 'Get Material Documents By Gate ID', config: { method: 'GET', status: 'Active', baseUrl: 'https://sap.example.test', endpoint: '/sap/custom/Documents?$filter=GateId%20eq%20%27{gate_id}%27', rowsPath: 'value' } },
        ];
      const result = { data, error: table === 'approval_posting_configs' && state.settingsError ? { message: 'read failed' } : null };
      const query = { select: () => query, eq: () => query, in: () => query, maybeSingle: () => Promise.resolve(result), single: () => Promise.resolve(result), order: () => Promise.resolve(result), then: (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve) };
      return query;
    },
    rpc: async (name: string, args: Record<string, unknown>) => {
      state.calls.push({ name, args });
      return { data: name === 'has_permission' ? state.permission : name === 'correct_receipt_type' ? { gateId: args._gate, receiptType: args._type, changed: true } : name === 'bind_dmr_approval_plant' || name === 'bind_receipt_posting_plant' ? plant : name === 'receipt_approval_action' ? 'test-approval-id' : true, error: null };
    },
  };
}