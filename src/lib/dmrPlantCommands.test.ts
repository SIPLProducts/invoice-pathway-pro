import { beforeEach, expect, it, vi } from 'vitest';
import { dmrPlantCommand } from './dmrPlantCommands';
const { invoke }=vi.hoisted(()=>({invoke:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{functions:{invoke}}}));
beforeEach(()=>vi.clearAllMocks());
it('accepts exact independently verified posting choices',async()=>{
 const data={plantId:'10000000-0000-4000-8000-000000000002',manual_enabled:false,automatic_enabled:true};
 invoke.mockResolvedValue({data,error:null});
 expect(await dmrPlantCommand({action:'postingPlant',gateId:'G1',kind:'GRN'})).toEqual(data);
});
it.each([{plantId:'plant',manual_enabled:true,automatic_enabled:true},{plantId:'10000000-0000-4000-8000-000000000002'},{plantId:'10000000-0000-4000-8000-000000000002',manual_enabled:'false',automatic_enabled:true}])('rejects incomplete or malformed posting verification',async data=>{
 invoke.mockResolvedValue({data,error:null});
 await expect(dmrPlantCommand({action:'postingPlant',gateId:'G1',kind:'GRN'})).rejects.toThrow('confirmed result');
});
