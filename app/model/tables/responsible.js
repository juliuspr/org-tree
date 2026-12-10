// Moving a Programme (or Programme group) between Studieledere and
// Programutvalg: the one edit the Programme ledger makes to Relationships.
// Pure, like the rest of the model: a Scenario in, a new Scenario out.
import { newId, idsInScenario } from '../ids.js';
import { PROGRAMUTVALG, STUDIELEDER } from './constants.js';

/** What each `kind` of Responsible for is: the Node it comes from must satisfy `is`. */
const KINDS = {
  studieleder: (node) => node.kind === 'role' && node.roleType === STUDIELEDER,
  programutvalg: (node) => node.kind === 'body' && node.bodyType === PROGRAMUTVALG,
};

/**
 * Make `nodeId` the Studieleder or Programutvalg (`kind`: 'studieleder' |
 * 'programutvalg') that is Responsible for `targetId`, a Programme or a
 * Programme group, replacing the Responsible for of that kind it had.
 * `nodeId` null removes it. Responsible for from other Roles (contacts) stay.
 * For a Programme group, the direct Responsible for of that kind on its
 * Programmes is removed too, so the group's wins and every Programme follows
 * (one edit, one undo step).
 *
 * The edit is refused, returning `scenario` itself, when `targetId` is a
 * Programme in a Programme group (its Studieleder and Programutvalg come
 * from the group: pass the group's id instead, which moves every Programme
 * of it), when it is neither a Programme nor a Programme group, or when
 * `nodeId` is not a Role or Body of that kind.
 */
export function setResponsible(scenario, targetId, kind, nodeId) {
  const is = KINDS[kind];
  const nodes = scenario.nodes ?? [];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const target = byId.get(targetId);
  if (!is || !target || (target.kind !== 'programme' && target.kind !== 'programme_group')) return scenario;
  if (target.kind === 'programme' && byId.get(target.group)?.kind === 'programme_group') return scenario;
  if (nodeId !== null && !(byId.has(nodeId) && is(byId.get(nodeId)))) return scenario;

  const relationships = scenario.relationships ?? [];
  const isKind = (r) => r.type === 'responsible_for' && byId.has(r.from) && is(byId.get(r.from));
  const replaced = (r) => isKind(r) && r.to === targetId;
  // A group edit wins over the direct links of that kind on the group's Programmes
  // (they would otherwise be preferred, and the group row would show nothing).
  const members = new Set(target.kind === 'programme_group' ? nodes.filter((n) => n.kind === 'programme' && n.group === targetId).map((n) => n.id) : []);
  const overridden = (r) => isKind(r) && members.has(r.to);
  const current = relationships.filter(replaced);
  const unchanged = nodeId === null ? current.length === 0 : current.length === 1 && current[0].from === nodeId;
  if (unchanged && !relationships.some(overridden)) return scenario;

  const kept = relationships.filter((r) => !(unchanged ? overridden(r) : replaced(r) || overridden(r)));
  const added = unchanged || nodeId === null ? [] : [{ id: newId('r', idsInScenario(scenario)), type: 'responsible_for', from: nodeId, to: targetId }];
  return { ...scenario, relationships: unchanged ? kept : [...kept, ...added] };
}

/** The Bodies of the Body type Programutvalg, in file order: what a Programme can be moved to. */
export function programutvalgBodies(scenario) {
  return (scenario.nodes ?? []).filter(KINDS.programutvalg);
}
