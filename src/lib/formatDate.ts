/** Format only valid ISO calendar dates, without shifting them through a timezone. */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?)?$/.test(value)) return false;
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

export function formatDateDisplay(value: unknown): string {
  if (value == null || value === "") return "—";
  if (!isIsoDate(value)) return String(value);
  const [year, month, day] = value.slice(0, 10).split("-");
  return `${day}-${month}-${year}`;
}