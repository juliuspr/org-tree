// The Role sheet: one Studieleder, Fagkontakt or Programkontakt with its
// figures, its Programmes and everyone it deals with.
import { programmesOf } from '../programme-groups.js';
import { RESOURCE_ROLE_TYPES } from './constants.js';
import { categoryOf } from './counterparts.js';
import { roleFigures } from './load.js';
import { isResourceRole, partiesOf } from './parties.js';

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
 *   rows            its Programmes in the order of its Responsible fors. A
 *                   Programme group it is Responsible for is a row of its own
 *                   { kind: 'group', group, students, relationship } followed
 *                   by its Programmes; a Programme is a row { kind:
 *                   'programme', programme, group, students, contacts,
 *                   relationship } where `contacts` are the other Fagkontakt
 *                   and Programkontakt Roles of the Programme and
 *                   `relationship` is the Role's own Responsible for to the
 *                   Programme, or null when it only goes through the group
 *   counterparts    the Nodes it deals with, grouped by category in name order:
 *                   [{ category, items: [{ node, connections, isResourceRole }] }]
 *                   (see counterpartsOf for the connections)
 */
export function roleSheet(scenario, roleId) {
  const role = (scenario.nodes ?? []).find((n) => n.id === roleId);
  if (!role || !isResourceRole(role)) return null;
  const figures = roleFigures(scenario, role);
  const byId = new Map((scenario.nodes ?? []).map((n) => [n.id, n]));
  const own = (scenario.relationships ?? []).filter((r) => r.type === 'responsible_for' && r.from === roleId);
  const directTo = (programmeId) => own.find((r) => r.to === programmeId) ?? null;

  const rows = [];
  const placed = new Set();
  const programmeRow = (programme, group) => {
    placed.add(programme.id);
    rows.push({
      kind: 'programme',
      programme,
      group,
      students: programme.students ?? 0,
      contacts: partiesOf(scenario, programme.id).contacts.filter((c) => c.id !== roleId),
      relationship: directTo(programme.id),
    });
  };
  // A Programme whose Programme group the Role is Responsible for is listed under the group's row, wherever its own Responsible for comes.
  const groups = new Set(own.filter((r) => byId.get(r.to)?.kind === 'programme_group').map((r) => r.to));
  for (const relationship of own) {
    const target = byId.get(relationship.to);
    if (target?.kind === 'programme' && !placed.has(target.id) && !groups.has(target.group)) {
      programmeRow(target, byId.get(target.group)?.kind === 'programme_group' ? byId.get(target.group) : null);
    } else if (target?.kind === 'programme_group' && !rows.some((row) => row.kind === 'group' && row.group.id === target.id)) {
      const members = programmesOf(scenario, target.id);
      rows.push({ kind: 'group', group: target, students: sum(members, (p) => p.students ?? 0), relationship });
      for (const programme of members) if (!placed.has(programme.id)) programmeRow(programme, target);
    }
  }

  const byCategory = new Map();
  for (const { node, connections } of figures.counterparts) {
    const category = categoryOf(node);
    if (!byCategory.has(category)) byCategory.set(category, []);
    byCategory.get(category).push({ node, connections, isResourceRole: isResourceRole(node) });
  }
  const counterparts = [...byCategory.keys()].sort().map((category) => ({ category, items: byCategory.get(category) }));
  return { role, figures, rows, counterparts };
}
