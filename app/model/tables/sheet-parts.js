// The parts a Role sheet and a Body sheet share: the Programmes a Node is
// Responsible for, as rows, and who it deals with, grouped by category.
import { programmesOf } from '../programme-groups.js';
import { categoryOf } from './counterparts.js';
import { isResourceRole, partiesOf } from './parties.js';

const sum = (items, value) => items.reduce((total, item) => total + value(item), 0);

/** Whether `node` has a Sheet of its own: a Studieleder, Fagkontakt or Programkontakt Role, or a Body. */
export const hasSheet = (node) => isResourceRole(node) || node.kind === 'body';

/**
 * The Programmes the Role or Body `id` is Responsible for, as rows in the
 * order of its Responsible fors. A Programme group it is Responsible for is a
 * row of its own { kind: 'group', group, students, relationship } followed by
 * its Programmes; a Programme is a row { kind: 'programme', programme, group,
 * students, contacts, relationship } where `contacts` are the Fagkontakt and
 * Programkontakt Roles of the Programme other than `id` and `relationship` is
 * the Node's own Responsible for to the Programme, or null when it only goes
 * through the group.
 */
export function sheetRows(scenario, id) {
  const byId = new Map((scenario.nodes ?? []).map((n) => [n.id, n]));
  const own = (scenario.relationships ?? []).filter((r) => r.type === 'responsible_for' && r.from === id);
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
      contacts: partiesOf(scenario, programme.id).contacts.filter((c) => c.id !== id),
      relationship: directTo(programme.id),
    });
  };
  // A Programme whose Programme group the Node is Responsible for is listed under the group's row, wherever its own Responsible for comes.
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
  return rows;
}

/**
 * The counterparts `found` (see counterpartsOf) grouped by category, in
 * category order: [{ category, items: [{ node, connections, hasSheet }] }].
 */
export function byCategory(found) {
  const groups = new Map();
  for (const { node, connections } of found) {
    const category = categoryOf(node);
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push({ node, connections, hasSheet: hasSheet(node) });
  }
  return [...groups.keys()].sort().map((category) => ({ category, items: groups.get(category) }));
}
