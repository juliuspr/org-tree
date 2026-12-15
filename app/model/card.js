// What a Node's card lists in presentation mode: the Nodes related to it.
import { COURSE_RELATIONSHIP_ENDS, RESPONSIBLE_TO_KINDS } from './constants.js';
import { membersOf } from './groups.js';
import { nodeType } from './nodes.js';
import { programmesOf, responsibleFor } from './programme-groups.js';
import { programmeOf, variantsOf } from './variants.js';

/**
 * The lists on `node`'s card, in the order shown, each { list, items }; only
 * those with items. `list` is one of:
 *   members          a Body's or Unit's members: { name, function }
 *   programmes       a Programme group's Programmes
 *   programmeGroup   a Node's Programme group
 *   programme        a Variant's Programme
 *   variants         a Programme's Variants
 *   part_of.in/out, placed_in.in/out
 *                    the Nodes at the other end of a COURSE_RELATIONSHIP_ENDS type, "in"
 *                    when this Node is at its `to` end
 *   responsible.in   who is Responsible for this Node; for a Programme also through its
 *                    group: { name, type, through: the group's name }
 *   responsible.out  what this Role or Body is Responsible for
 * Other items are { name } or, where the type tells same-named Nodes apart, { name, type }.
 */
export function cardOf(scenario, node) {
  const byId = new Map(scenario.nodes.map((n) => [n.id, n]));
  const typed = (n) => ({ name: n.name, type: nodeType(scenario, n) });
  const isResponsibleTarget = RESPONSIBLE_TO_KINDS.includes(node.kind);
  const programme = node.kind === 'variant' ? programmeOf(scenario, node) : null;
  const lists = [
    ['members', node.kind === 'body' || node.kind === 'unit' ? membersOf(scenario, node.id).map((m) => ({ name: m.role.name, function: m.function })) : []],
    ['programmes', node.kind === 'programme_group' ? programmesOf(scenario, node.id).map(typed) : []],
    ['programmeGroup', byId.has(node.group) ? [{ name: byId.get(node.group).name }] : []],
    ['programme', programme ? [typed(programme)] : []],
    ['variants', node.kind === 'programme' ? variantsOf(scenario, node.id).map((v) => ({ name: v.name })) : []],
    ...Object.entries(COURSE_RELATIONSHIP_ENDS).map(([type, ends]) => [
      `${type}.${ends.to.includes(node.kind) ? 'in' : 'out'}`,
      scenario.relationships
        .filter((r) => r.type === type && (r.from === node.id || r.to === node.id))
        .map((r) => byId.get(r.from === node.id ? r.to : r.from))
        .filter(Boolean)
        .map(typed),
    ]),
    [
      isResponsibleTarget ? 'responsible.in' : 'responsible.out',
      node.kind === 'programme'
        ? responsibleFor(scenario, node.id).map(({ node: by, group }) => (group ? { ...typed(by), through: group.name } : typed(by)))
        : scenario.relationships
            .filter((r) => r.type === 'responsible_for' && (isResponsibleTarget ? r.to : r.from) === node.id)
            .map((r) => byId.get(isResponsibleTarget ? r.from : r.to))
            .filter(Boolean)
            .map(typed),
    ],
  ];
  return lists.filter(([, items]) => items.length > 0).map(([list, items]) => ({ list, items }));
}
