export const GRN_ACTIONS = ["A01 Goods Receipt", "A03 Display", "A04 Cancel"] as const;

export function isGrnDisplay(action: string): boolean {
  return action === "A03 Display";
}

export function grnMovementForAction(action: string, current = "101"): string {
  if (action === "A04 Cancel") return "102";
  if (action === "A01 Goods Receipt" || action === "") return "101";
  return current;
}

export function canWriteGrn(action: string): boolean {
  return action === "A01 Goods Receipt" || action === "A04 Cancel";
}