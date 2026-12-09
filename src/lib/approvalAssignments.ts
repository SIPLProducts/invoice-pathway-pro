import type { PlantApprovalPeople } from './approvalPeople';
import type { RoleRow } from './rbac';

export interface ApprovalAssignment { roleId: string; userId: string }
export interface ApprovalUserChoice extends ApprovalAssignment { name: string; sapUserId: string; roleName: string; value: string }
export function assignmentValue(step: ApprovalAssignment): string {
  return step.userId ? `${step.roleId}:${step.userId}` : `unselected:${step.roleId}`;
}
export function approvalUserChoices(roles: RoleRow[], rows: PlantApprovalPeople[]): ApprovalUserChoice[] {
  return roles.filter(r => r.status === 'active' && !r.deleted_at).flatMap(role =>
    (rows.find(row => row.role_id === role.id)?.people ?? []).flatMap(person => person.user_id ? [{
      roleId: role.id, userId: person.user_id, name: person.name, sapUserId: person.sap_user_id,
      roleName: role.name, value: `${role.id}:${person.user_id}`,
    }] : [])
  );
}
export function canSaveApprovalAssignments(steps: ApprovalAssignment[], choices: ApprovalUserChoice[]): boolean {
  return steps.length > 0 && steps.length <= 20 && new Set(steps.map(x => x.userId)).size === steps.length &&
    steps.every(step => !!step.userId && choices.some(choice => choice.roleId === step.roleId && choice.userId === step.userId));
}
export function assignmentsFromSnapshot(roles: string[], users: string[] | null): ApprovalAssignment[] {
  return roles.map((roleId, i) => ({ roleId, userId: users?.[i] ?? '' }));
}