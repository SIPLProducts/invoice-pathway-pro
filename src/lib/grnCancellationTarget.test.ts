import { describe, expect, it } from 'vitest';
import { cancellationHeaders, cancellationTarget } from '../../supabase/functions/_shared/grnCancellationTarget';
const endpoint="/sap/service/0001/GateHeader('{gate_id}')/postGoodsReceipt";
const cancel={name:'Cancel',config:{endpoint:endpoint.replace('postGoodsReceipt','cancelGoodsReceipt'),status:'Active',method:'POST',scripts:{csrfFetch:true,authUser:'SAP_USER'}}};
describe('server cancellation target',()=>{
 it('selects only the original configured service',()=>expect(cancellationTarget([{...cancel,config:{...cancel.config,endpoint:cancel.config.endpoint.replace('/service/','/other/')}},cancel],endpoint).endpoint).toBe(cancel.config.endpoint));
 it.each([{settings:[cancel,cancel]},{settings:[{...cancel,config:{...cancel.config,method:'GET'}}]},{settings:[{...cancel,config:{...cancel.config,status:'Inactive'}}]}])('refuses duplicate or invalid targets',({settings})=>expect(()=>cancellationTarget(settings,endpoint)).toThrow());
 it('preserves the configured path and CSRF/user headers without injecting app metadata',()=>{
 const headers=cancellationHeaders(cancel.config,'2007260107','');expect(headers['x-sap-path']).toBe("/sap/service/0001/GateHeader('2007260107')/cancelGoodsReceipt");expect(headers['x-sap-csrf']).toBe('on');expect(headers['x-sap-user']).toBe('SAP_USER');expect(headers['x-sap-service-path']).toBe('/sap/service/0001');expect(headers).not.toHaveProperty('roleId');
 });
 it('blocks unresolved placeholders',()=>expect(()=>cancellationHeaders({...cancel.config,endpoint:cancel.config.endpoint+'?x={unexpected}'},'2007260107','')).toThrow());
});
