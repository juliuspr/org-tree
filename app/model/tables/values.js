// The numbers of the tables as people type and read them. An FTE share is kept
// as a fraction in the data (0.5) and shown as a percentage (50).

/** `{ value }` for blank text (value undefined: clear the field) or a number passing `ok`; null if refused. */
function reading(text, ok) {
  const trimmed = String(text ?? '').trim();
  if (trimmed === '') return { value: undefined };
  const number = Number(trimmed);
  return Number.isFinite(number) && ok(number) ? { value: number } : null;
}

/** A whole number ≥ 0 from `text` (students, Undervisere), or { value: undefined } for blank, or null. */
export function countFromText(text) {
  return reading(text, (n) => Number.isInteger(n) && n >= 0);
}

/** An FTE share (a fraction) from a percentage typed as `text`, with the same results as countFromText but any number ≥ 0. */
export function fteFromPercentText(text) {
  const percent = reading(text, (n) => n >= 0);
  return percent?.value === undefined ? percent : { value: Math.round(percent.value * 100) / 10000 };
}

/** The percentage to show for an FTE share, rounded to two decimals; '' when there is none. */
export function percentFromFte(fte) {
  return fte == null ? '' : Math.round(fte * 10000) / 100;
}
