export type RolesByPlant = Record<string, string[]>;

export function retainPlantRoles(plantIds: string[], assignments: RolesByPlant): RolesByPlant {
  return Object.fromEntries(Object.entries(assignments).filter(([id]) => plantIds.includes(id)));
}

export function retainSelectedRoles(roleIds: string[], assignments: RolesByPlant): RolesByPlant {
  return Object.fromEntries(Object.entries(assignments).map(([id, roles]) => [id, roles.filter(role => roleIds.includes(role))]));
}

export function collectPlantRoles(assignments: { plant_id: string | null; role_id: string }[]): RolesByPlant {
  const result: RolesByPlant = {};
  for (const assignment of assignments) {
    if (!assignment.plant_id) continue;
    const ids = result[assignment.plant_id] ?? [];
    if (!ids.includes(assignment.role_id)) result[assignment.plant_id] = [...ids, assignment.role_id];
  }
  return result;
}

export function selectedPlantRolePairs(plantIds: string[], roleIds: string[], assignments: RolesByPlant) {
  return [...new Set(plantIds)].flatMap(plant_id =>
    [...new Set(assignments[plant_id] ?? [])].filter(id => roleIds.includes(id)).map(role_id => ({ plant_id, role_id })),
  );
}

export function userPlantLabel(plant: { code: string; name: string }): string {
  const code = plant.code.trim();
  const name = plant.name.trim();
  return name && name !== code ? `${code} · ${name}` : code;
}