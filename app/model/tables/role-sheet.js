// The Role sheet: one Studieleder, Fagkontakt or Programkontakt with its
// figures, its Programmes and everyone it deals with.
import { roleFigures } from './load.js';
import { isResourceRole } from './parties.js';
import { byCategory, sheetRows } from './sheet-parts.js';

/**
 * The sheet of the Role `roleId`, or null when it is not a Studieleder,
 * Fagkontakt or Programkontakt Role:
 *   role, figures   the Role and roleFigures of it
 *   rows            its Programmes (see sheetRows)
 *   counterparts    the Nodes it deals with, grouped by category in name order
 *                   (see byCategory and counterpartsOf)
 */
export function roleSheet(scenario, roleId) {
  const role = (scenario.nodes ?? []).find((n) => n.id === roleId);
  if (!role || !isResourceRole(role)) return null;
  const figures = roleFigures(scenario, role);
  return { role, figures, rows: sheetRows(scenario, roleId), counterparts: byCategory(figures.counterparts) };
}
