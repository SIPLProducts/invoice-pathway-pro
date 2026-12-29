import type { PermAction } from './auth';

export interface ScreenDefinition {
  key: string;
  name: string;
  route: string;
  module: string;
  legacy: string;
  entryAction: PermAction;
  actions: PermAction[];
}
// Legacy entry actions preserve which pages were actually accessible before the split.
export const screenDefinitions: ScreenDefinition[] = [
  {key:'dashboard', name:'Dashboard', route:'/', module:'dashboard', legacy:'dashboard', entryAction:'view', actions:[]},
  {key:'gate_entries', name:'OCR Capture', route:'/ocr', module:'dmr', legacy:'gate_entries', entryAction:'view', actions:[]},
  {key:'dmr_all', name:'All DMR', route:'/dmr/sap-gate-entries', module:'dmr', legacy:'dmr', entryAction:'view', actions:['edit']},
  {key:'dmr_create', name:'Create DMR', route:'/dmr/new', module:'dmr', legacy:'dmr', entryAction:'create', actions:['create']},
  {key:'dmr_change', name:'Change DMR', route:'/dmr/update', module:'dmr', legacy:'dmr', entryAction:'edit', actions:['edit']},
  {key:'dmr_display', name:'Display DMR', route:'/dmr/:id', module:'dmr', legacy:'dmr', entryAction:'view', actions:[]},
  {key:'grn_create', name:'Create GRN', route:'/grn/new', module:'grn', legacy:'grn', entryAction:'view', actions:['create']},
  {key:'grn_material_documents', name:'All Mat Doc', route:'/grn/material-documents', module:'grn', legacy:'grn', entryAction:'view', actions:[]},
  {key:'grn_po_list', name:'All Po List', route:'/grn/po-list', module:'grn', legacy:'grn', entryAction:'view', actions:[]},
  {key:'grn_list', name:'GRN', route:'/grn', module:'grn', legacy:'grn', entryAction:'view', actions:[]},
  {key:'ses_create', name:'Create SES', route:'/ses/new', module:'ses', legacy:'grn', entryAction:'view', actions:['create']},
  {key:'dmr2grn', name:'DMR2GRN', route:'/dmr2grn', module:'dmr2grn', legacy:'dmr2grn', entryAction:'view', actions:[]},
  {key:'approvals', name:'Approvals', route:'/approvals', module:'approvals', legacy:'approvals', entryAction:'view', actions:['approve']},
  {key:'documents', name:'Documents', route:'/documents', module:'documents', legacy:'documents', entryAction:'view', actions:[]},
  {key:'reports', name:'Reports', route:'/reports', module:'reports', legacy:'reports', entryAction:'view', actions:[]},
  {key:'sap_tracker', name:'SAP Tracker', route:'/tracker', module:'tracker', legacy:'sap_tracker', entryAction:'view', actions:[]},
  {key:'sap_settings', name:'API Settings', route:'/sap/settings', module:'admin', legacy:'sap_module', entryAction:'view', actions:['create','edit','delete']},
  {key:'sap_monitor', name:'Sync Monitor', route:'/sap/monitor', module:'admin', legacy:'sap_module', entryAction:'view', actions:[]},
  {key:'user_management', name:'Users', route:'/admin/users?tab=users', module:'admin', legacy:'user_management', entryAction:'view', actions:['create','edit','delete']},
  {key:'role_management', name:'Roles', route:'/admin/users?tab=roles', module:'admin', legacy:'role_management', entryAction:'view', actions:['create','edit','delete']},
  {key:'screen_permissions', name:'Screen Permissions', route:'/admin/users?tab=permissions', module:'admin', legacy:'role_management', entryAction:'view', actions:['edit']},
  {key:'approval_hierarchies', name:'Approval Hierarchies', route:'/admin/users?tab=approvals', module:'admin', legacy:'role_management', entryAction:'view', actions:['edit']},
  {key:'llm_settings', name:'LLM Settings', route:'/admin/llm-settings', module:'admin', legacy:'llm_settings', entryAction:'view', actions:['edit']},
];
export const screenModules = [
  {key:'dashboard', name:'Dashboard'}, {key:'dmr', name:'DMR'}, {key:'grn', name:'GRN'},
  {key:'ses', name:'Service Entry Sheet'}, {key:'dmr2grn', name:'DMR2GRN'}, {key:'approvals', name:'Approvals'},
  {key:'documents', name:'Documents'}, {key:'reports', name:'Reports'},
  {key:'tracker', name:'SAP Tracker'}, {key:'admin', name:'Admin Module'},
];
export const retiredScreenKeys = ['dmr','grn','sap_module'];
/** Only navigable, authorized screens can be a landing page. */
export function firstAccessibleScreen(can: (key: string) => boolean): string | undefined {
  return screenDefinitions.find(screen => !screen.route.includes(':') && can(screen.key))?.route;
}
export const userManagementScreenKeys = ['user_management','role_management','screen_permissions','approval_hierarchies'] as const;
export function screenNavigationAllowed(can: (key: string) => boolean, screen: string, accessScreens?: readonly string[]): boolean {
  return (accessScreens ?? [screen]).some(key => can(key));
}
export function permissionTargets(key: string, action: PermAction): string[] {
  // Every All DMR viewer can open its read-only details; no write grants are inherited.
  if (key === 'dmr_display' && action === 'view') return ['dmr_display','dmr_all'];
  if (key === 'dmr') return action === 'view' ? ['dmr_all','dmr_create','dmr_change','dmr_display'] : action === 'create' ? ['dmr_create'] : action === 'edit' ? ['dmr_all','dmr_change'] : [];
  if (key === 'grn') return action === 'view' ? ['grn_create','grn_material_documents','grn_po_list','grn_list','ses_create'] : action === 'create' ? ['grn_create','ses_create'] : [];
  if (key === 'sap_module') return ['sap_settings','sap_monitor'];
  return [key];
}
export function screenPermissionAllowed(permissions: Record<string, Partial<Record<PermAction, boolean>>>, key: string, action: PermAction = 'view'): boolean {
  return permissionTargets(key,action).some(target => !!permissions[target]?.view && !!permissions[target]?.[action]);
}
export function postingScreen(kind: string): string { return kind === 'SES' ? 'ses_create' : 'grn_create'; }

export function screenLinkActive(pathname: string, search: string, target: string, end = false): boolean {
  const [path, query] = target.split('?');
  if (end ? pathname !== path : pathname !== path && !pathname.startsWith(`${path}/`)) return false;
  if (!query) return true;
  const current = new URLSearchParams(search);
  return [...new URLSearchParams(query)].every(([key,value]) => current.get(key) === value);
}
