// Who a Node deals with: every Node connected to it or to the Programmes it is
// Responsible for, by any Relationship, in either direction. A Programme group
// counts with its Programmes, so what is connected to the group is connected
// to the Role or Body Responsible for it.
import { t } from '../../strings.js';
import { programmesOfRole } from './parties.js';

/**
 * The category a Node counts under: its Role, Body or Unit type, or its kind
 * for any other kind (Stakeholder, Programme, Programme group, Course…).
 */
export function categoryOf(node) {
  switch (node.kind) {
    case 'role':
      return node.roleType ?? t('kind.role');
    case 'body':
      return node.bodyType ?? t('kind.body');
    case 'unit':
      return node.unitType ?? t('kind.unit');
    default:
      return t(`kind.${node.kind}`);
  }
}

/**
 * The Nodes the Node `id` (a Role, a Body, any Node) deals with, each once,
 * in the order of the Relationships that connect them: [{ node, connections }].
 * A connection is { type, outgoing, via, relationship }:
 *   type          the Relationship's type
 *   outgoing      true when the Relationship leaves the Node or Programme
 *                 (group) it is attached to, false when it arrives there
 *   via           the Programme or Programme group the Relationship is
 *                 attached to; null when it is the Node's own
 *   relationship  the Relationship itself
 * The Node, its Programmes and their Programme groups are not counterparts.
 */
export function counterpartsOf(scenario, id) {
  const byId = new Map((scenario.nodes ?? []).map((n) => [n.id, n]));
  const own = new Set([id]);
  for (const programme of programmesOfRole(scenario, id)) {
    own.add(programme.id);
    if (byId.get(programme.group)?.kind === 'programme_group') own.add(programme.group);
  }
  const found = new Map();
  for (const relationship of scenario.relationships ?? []) {
    for (const outgoing of [true, false]) {
      const here = outgoing ? relationship.from : relationship.to;
      const there = outgoing ? relationship.to : relationship.from;
      if (!own.has(here) || own.has(there) || !byId.has(there)) continue;
      const connection = { type: relationship.type, outgoing, via: here === id ? null : byId.get(here), relationship };
      if (!found.has(there)) found.set(there, { node: byId.get(there), connections: [] });
      found.get(there).connections.push(connection);
    }
  }
  return [...found.values()];
}
