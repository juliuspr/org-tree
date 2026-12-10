// Programme groups: a named set of Programmes run together. Membership lives
// on the Programme (its `group` field), so a Programme is in at most one
// Programme group. Every function is pure: it takes a Scenario and returns a new one.
import { RESPONSIBLE_TO_KINDS } from './constants.js';
import { idsInScenario, newId } from './ids.js';
import { TYPE_LISTS, typeListOf } from './type-lists.js';

/** The ids of the Programme groups among `nodes`. */
export function programmeGroupIds(nodes = []) {
  return new Set(nodes.filter((n) => n.kind === 'programme_group').map((n) => n.id));
}

/** Whether a Node `kind` is a Programme or a Programme group: the two kinds a Responsible for can point to. */
export function isProgrammeOrGroup(kind) {
  return RESPONSIBLE_TO_KINDS.includes(kind);
}

/** The Programme types of the Programme group `groupId`'s Programmes, distinct and in the order of the Scenario's list. */
export function programmeGroupTypes(scenario, groupId) {
  const field = TYPE_LISTS.programme.typeField;
  const present = new Set(programmesOf(scenario, groupId).map((p) => p[field]));
  return typeListOf(scenario, 'programme').filter((type) => present.has(type));
}

/**
 * The Responsible for Relationships that copy each Responsible for to the
 * Programme group `groupId` onto every Programme in it, skipping any the
 * Programme already has (from the same Role or Body).
 */
export function responsibleForCopies(scenario, groupId) {
  const relationships = scenario.relationships ?? [];
  const taken = idsInScenario(scenario);
  const copies = [];
  for (const source of relationships.filter((r) => r.type === 'responsible_for' && r.to === groupId)) {
    for (const programme of programmesOf(scenario, groupId)) {
      if ([...relationships, ...copies].some((r) => r.type === 'responsible_for' && r.from === source.from && r.to === programme.id)) continue;
      const { id: _id, ...rest } = source;
      const copy = { ...rest, id: newId('r', taken), to: programme.id };
      taken.add(copy.id);
      copies.push(copy);
    }
  }
  return copies;
}

/** The Programmes in the Programme group `groupId`, in file order. */
export function programmesOf(scenario, groupId) {
  return (scenario.nodes ?? []).filter((n) => n.kind === 'programme' && n.group === groupId);
}

/**
 * Whether the Nodes `a` and `b` are, in either order, a Programme group and
 * one of its own Programmes. `byId` is a Map of the Scenario's Nodes by id,
 * built once by the caller.
 */
export function isGroupAndOwnProgramme(byId, a, b) {
  const owns = (group, programme) =>
    byId.get(group)?.kind === 'programme_group' && byId.get(programme)?.kind === 'programme' && byId.get(programme).group === group;
  return owns(a, b) || owns(b, a);
}

/**
 * Pin each Programme group that had Programmes in `before` and has none in
 * `after` at where it was drawn (`drawnAt`, the layout's Map of centres for
 * `before`), so its empty frame stays put instead of jumping to a stale or
 * automatic position. A Programme group's stored position goes stale when its Programmes
 * are dragged on their own, so it is replaced even when the Programme group is pinned.
 * A Programme group that is gone is left alone.
 */
export function pinEmptiedGroups(before, after, drawnAt) {
  const emptied = (after.nodes ?? []).filter(
    (n) => n.kind === 'programme_group' && programmesOf(before, n.id).length > 0 && programmesOf(after, n.id).length === 0 && drawnAt.has(n.id),
  );
  if (emptied.length === 0) return after;
  const ids = new Set(emptied.map((n) => n.id));
  const pin = ({ x, y }) => ({ x: Math.round(x), y: Math.round(y) });
  return { ...after, nodes: after.nodes.map((n) => (ids.has(n.id) ? { ...n, position: pin(drawnAt.get(n.id)) } : n)) };
}

/**
 * Who is Responsible for the Programme `programmeId`: each Role or Body with a
 * Responsible for to it (`group` null), then each with one to its Programme
 * group (`group` the group). Returns [{ node, relationship, group }] in file order.
 */
export function responsibleFor(scenario, programmeId) {
  const byId = new Map((scenario.nodes ?? []).map((n) => [n.id, n]));
  const named = byId.get(byId.get(programmeId)?.group);
  const group = named?.kind === 'programme_group' ? named : null;
  const to = (id, via) =>
    (scenario.relationships ?? [])
      .filter((r) => r.type === 'responsible_for' && r.to === id && byId.has(r.from))
      .map((relationship) => ({ node: byId.get(relationship.from), relationship, group: via }));
  return [...to(programmeId, null), ...(group ? to(group.id, group) : [])];
}

/**
 * Create a Programme group named `name` and put the Programmes `programmeIds`
 * in it. Returns { scenario, group }.
 */
export function groupProgrammes(scenario, programmeIds, name) {
  const group = { id: newId('n', idsInScenario(scenario)), kind: 'programme_group', name: String(name ?? '').trim() };
  const members = new Set(programmeIds);
  const nodes = (scenario.nodes ?? []).map((node) => (members.has(node.id) ? { ...node, group: group.id } : node));
  return { scenario: { ...scenario, nodes: [...nodes, group] }, group };
}
