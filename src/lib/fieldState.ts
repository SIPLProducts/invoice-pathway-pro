export const isEmptyField = (value: unknown) => value == null || String(value).trim() === "";

/** Shared presentation policy; it never changes field values or required rules. */
export function fieldState(value: unknown, options: { invalid?: boolean; readOnly?: boolean; disabled?: boolean } = {}) {
  if (options.readOnly || options.disabled) return "neutral";
  if (options.invalid) return "invalid";
  return isEmptyField(value) ? "empty" : "filled";
}

export function missingRequired(value: unknown, required: boolean, attempted: boolean) {
  return required && attempted && isEmptyField(value);
}