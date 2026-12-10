// Who a Role deals with: every Node connected to the Role or to its
// Programmes, by any Relationship, in either direction. A Programme group
// counts with its Programmes, so what is connected to the group is connected
// to the Role Responsible for it.
import { t } from '../../strings.js';
import { programmesOfRole } from './parties.js';

/**
 * The category a Node counts under: its Role, Body or Unit type, or its kind
 * for a Stakeholder, Programme or Programme group.
 */
export function categoryOf(node) {
  switch (node.kind) {
    case 'role':
      return node.roleType ?? t('kind.role');
    case 'body':
      return node.bodyType ?? t('kind.body');
    case 'unit':
      return node.unitType ?? t('kind.unit');
    case 'stakeholder':
      return t('kind.stakeholder');
    case 'programme_group':
      return t('kind.programme_group');
    default:
      return t('kind.programme');
  }
}

/**
 * The Nodes the Role `roleId` deals with, each once, in the order of the
 * Relationships that connect them: [{ node, connections }]. A connection is
 * { type, outgoing, via, relationship }:
 *   type          the Relationship's type
 *   outgoing      true when the Relationship leaves the Role or Programme
 *                 (group) it is attached to, false when it arrives there
 *   via           the Programme or Programme group the Relationship is
 *                 attached to; null when it is the Role's own
 *   relationship  the Relationship itself
 * The Role, its Programmes and their Programme groups are not counterparts.
 */
export function counterpartsOf(scenario, roleId) {
  const byId = new Map((scenario.nodes ?? []).map((n) => [n.id, n]));
  const own = new Set([roleId]);
  for (const programme of programmesOfRole(scenario, roleId)) {
    own.add(programme.id);
    if (byId.get(programme.group)?.kind === 'programme_group') own.add(programme.group);
  }
  const found = new Map();
  for (const relationship of scenario.relationships ?? []) {
    for (const outgoing of [true, false]) {
      const here = outgoing ? relationship.from : relationship.to;
      const there = outgoing ? relationship.to : relationship.from;
      if (!own.has(here) || own.has(there) || !byId.has(there)) continue;
      const connection = { type: relationship.type, outgoing, via: here === roleId ? null : byId.get(here), relationship };
      if (!found.has(there)) found.set(there, { node: byId.get(there), connections: [] });
      found.get(there).connections.push(connection);
    }
  }
  return [...found.values()];
}
