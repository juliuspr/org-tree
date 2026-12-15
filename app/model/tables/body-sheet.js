// The Body sheet: one Body with its figures, its members, its Programmes and
// everyone else it deals with. The Role sheet's counterpart for Bodies.
import { membersOf } from '../groups.js';
import { counterpartsOf } from './counterparts.js';
import { byCategory, hasSheet, sheetRows } from './sheet-parts.js';

/**
 * The sheet of the Body `bodyId`, or null when it is not a Body:
 *   body        the Body
 *   figures     { members, students }: how many members it has, and the
 *               students of the Programmes it is Responsible for, each counted once
 *   members     [{ role, function, hasSheet }] in file order (see membersOf)
 *   rows        its Programmes (see sheetRows)
 *   counterparts  the Nodes it deals with other than its members, grouped by
 *               category (see byCategory and counterpartsOf)
 */
export function bodySheet(scenario, bodyId) {
  const body = (scenario.nodes ?? []).find((n) => n.id === bodyId);
  if (body?.kind !== 'body') return null;
  const members = membersOf(scenario, bodyId).map((m) => ({ role: m.role, function: m.function, hasSheet: hasSheet(m.role) }));
  const rows = sheetRows(scenario, bodyId);
  const programmes = new Map(rows.filter((row) => row.kind === 'programme').map((row) => [row.programme.id, row.students]));
  const memberIds = new Set(members.map((m) => m.role.id));
  return {
    body,
    figures: { members: members.length, students: [...programmes.values()].reduce((total, n) => total + n, 0) },
    members,
    rows,
    counterparts: byCategory(counterpartsOf(scenario, bodyId).filter(({ node }) => !memberIds.has(node.id))),
  };
}
