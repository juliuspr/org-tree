// Δ against a baseline Scenario: a Role's figures compared with the same Role
// (matched by Node id) in another Scenario. Read-only; the tables only show it.
import { roleFigures } from './load.js';

/** Whether Node `id` is in `scenario` but not in `baseline` (false without a baseline). */
export function isNewNode(scenario, baseline, id) {
  if (!baseline) return false;
  return (scenario.nodes ?? []).some((n) => n.id === id) && !(baseline.nodes ?? []).some((n) => n.id === id);
}

/** The figures the Δ overlay covers. */
export const DELTA_KEYS = Object.freeze(['fte', 'total', 'students', 'overhead']);

const EPSILON = 1e-9;

/**
 * The Δ of figure `key` (one of DELTA_KEYS) of the Role `id` in `scenario`
 * against `baseline`:
 *   null                                    no baseline, or `id` is not a Node of `scenario`
 *   { status: 'new' }                       `id` is not a Node of the baseline
 *   { status: 'up' | 'down' | 'same', change, previous }
 *                                           `change` is the signed difference, `previous` the baseline's value
 */
export function roleDelta(scenario, baseline, id, key) {
  if (!baseline) return null;
  const node = (scenario.nodes ?? []).find((n) => n.id === id);
  if (!node) return null;
  const before = (baseline.nodes ?? []).find((n) => n.id === id);
  if (!before) return { status: 'new' };
  const previous = roleFigures(baseline, before)[key] ?? 0;
  const change = (roleFigures(scenario, node)[key] ?? 0) - previous;
  if (Math.abs(change) < EPSILON) return { status: 'same', change: 0, previous };
  return { status: change > 0 ? 'up' : 'down', change, previous };
}
