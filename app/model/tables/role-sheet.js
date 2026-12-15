// The Role sheet: one Studieleder, Fagkontakt or Programkontakt with its
// figures, its Programmes and everyone it deals with.
import { RESOURCE_ROLE_TYPES } from './constants.js';
import { roleFigures } from './load.js';
import { isResourceRole } from './parties.js';
import { byCategory, sheetRows } from './sheet-parts.js';

const sum = (items, value) => items.reduce((total, item) => total + value(item), 0);

/**
 * The Roles to pick from: one entry per Role type the tables count resources
 * for, in the tables' order: { type, roles, fte } with the Roles of that type
 * in file order and the sum of their FTE shares.
 */
export function resourceRoles(scenario) {
  const roles = (scenario.nodes ?? []).filter(isResourceRole);
  return RESOURCE_ROLE_TYPES.map((type) => {
    const ofType = roles.filter((role) => role.roleType === type);
    return { type, roles: ofType, fte: sum(ofType, (role) => role.fte ?? 0) };
  });
}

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
