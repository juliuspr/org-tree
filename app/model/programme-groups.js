// Programme groups: a named set of Programmes run together. Membership lives
// on the Programme (its `group` field), so a Programme is in at most one
// group. Every function is pure: it takes a Scenario and returns a new one.
import { idsInScenario, newId } from './ids.js';

/** The Programmes in the Programme group `groupId`, in file order. */
export function programmesOf(scenario, groupId) {
  return (scenario.nodes ?? []).filter((n) => n.kind === 'programme' && n.group === groupId);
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
