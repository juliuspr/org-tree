// The Role sheet: one Studieleder, Fagkontakt or Programkontakt with its
// figures, its Programmes and everyone it deals with.
import { roleFigures } from './load.js';
import { FAGKONTAKT } from './constants.js';
import { advisedStudieledere, isResourceRole } from './parties.js';
import { byCategory, sheetRows } from './sheet-parts.js';

/**
 * The sheet of the Role `roleId`, or null when it is not a Studieleder,
 * Fagkontakt or Programkontakt Role:
 *   role, figures   the Role and roleFigures of it
 *   rows            its Programmes (see sheetRows); for a Fagkontakt, the rows of
 *                   each Studieleder it Advises in turn, each Programme and
 *                   Programme group once, with no Responsible for of its own
 *                   (`relationship` null), so nothing can be removed there,
 *                   and `through`, the Studieleder the row comes from
 *   counterparts    the Nodes it deals with, grouped by category in name order
 *                   (see byCategory and counterpartsOf)
 */
export function roleSheet(scenario, roleId) {
  const role = (scenario.nodes ?? []).find((n) => n.id === roleId);
  if (!role || !isResourceRole(role)) return null;
  const figures = roleFigures(scenario, role);
  const rows = role.roleType === FAGKONTAKT ? servedRows(scenario, roleId) : sheetRows(scenario, roleId);
  return { role, figures, rows, counterparts: byCategory(figures.counterparts) };
}

function servedRows(scenario, roleId) {
  const placed = new Set();
  const rows = [];
  for (const sl of advisedStudieledere(scenario, roleId)) {
    for (const row of sheetRows(scenario, sl.id)) {
      const id = row.kind === 'group' ? row.group.id : row.programme.id;
      if (placed.has(id)) continue;
      placed.add(id);
      rows.push({ ...row, relationship: null, through: sl });
    }
  }
  return rows;
}
