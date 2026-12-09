import { expect, it } from 'vitest';
import { approvalUserChoices, assignmentsFromSnapshot, assignmentValue, canSaveApprovalAssignments } from './approvalAssignments';
import type { RoleRow } from './rbac';
const roles = [{ id:'approver',name:'Approver',status:'active',deleted_at:null }] as RoleRow[];
const choices = approvalUserChoices(roles, [{ role_id:'approver',people:[
  { user_id:'user56',name:'Sunil',sap_user_id:'0056' }, { user_id:'user88',name:'Another Approver',sap_user_id:'0088' },
]}]);
it('allows level 1 and level 2 to select different users with the same Approver role', () => {
  expect(canSaveApprovalAssignments([{roleId:'approver',userId:'user56'},{roleId:'approver',userId:'user88'}],choices)).toBe(true);
  expect(choices.map(x=>x.sapUserId)).toEqual(['0056','0088']);
});
it('does not silently select a person from a legacy role-only hierarchy', () => {
  const steps=assignmentsFromSnapshot(['approver','approver'],null);
  expect(steps).toEqual([{roleId:'approver',userId:''},{roleId:'approver',userId:''}]);
  expect(canSaveApprovalAssignments(steps,choices)).toBe(false);
});
it('prevents the same user being selected at two levels', () => {
  expect(canSaveApprovalAssignments([{roleId:'approver',userId:'user56'},{roleId:'approver',userId:'user56'}],choices)).toBe(false);
});
it('blocks missing, unavailable and empty assignments', () => {
  expect(canSaveApprovalAssignments([{roleId:'approver',userId:'removed'}],choices)).toBe(false);
  expect(canSaveApprovalAssignments([{roleId:'approver',userId:''}],choices)).toBe(false);
  expect(canSaveApprovalAssignments([],choices)).toBe(false);
});
it('moving levels preserves the paired person and role', () => {
  const steps=assignmentsFromSnapshot(['approver','approver'],['user56','user88']);
  expect([...steps].reverse()).toEqual([{roleId:'approver',userId:'user88'},{roleId:'approver',userId:'user56'}]);
  expect(assignmentValue(steps[0])).toBe('approver:user56');
});
it('does not offer inactive roles or identities without a stable user ID', () => {
  expect(approvalUserChoices([{...roles[0],status:'inactive'}], [{role_id:'approver',people:[{user_id:'user56',name:'Sunil',sap_user_id:'0056'}]}])).toEqual([]);
  expect(approvalUserChoices(roles,[{role_id:'approver',people:[{name:'Sunil',sap_user_id:'0056'}]}])).toEqual([]);
});