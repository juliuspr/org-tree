// Adding and deleting Programmes from the Programme ledger (the New Programme
// and Delete Programme dialogs). Pure: a Scenario in, a new Scenario out.
import { idsInScenario, newId } from '../ids.js';
import { pinEmptiedGroups } from '../programme-groups.js';
import { removeNode } from '../nodes.js';
import { setResponsible } from './responsible.js';

/**
 * Add a Programme at the end of the Node list. `name` (trimmed, not blank) and
 * `programmeType` are required; `students` (a whole number, or null for none)
 * is optional. With a Programme `group` the Programme joins it and gets no
 * Responsible for of its own (the group's apply); without one it gets
 * Responsible for from `studieleder` and `programutvalg` (Node ids, either may
 * be missing). Refused, returning `scenario` itself, with a blank name or a
 * `group` that is not a Programme group.
 */
export function addProgramme(scenario, { name, programmeType, students = null, group = null, studieleder = null, programutvalg = null }) {
  const trimmed = String(name ?? '').trim();
  const nodes = scenario.nodes ?? [];
  if (trimmed === '' || (group && nodes.find((n) => n.id === group)?.kind !== 'programme_group')) return scenario;
  const node = { id: newId('n', idsInScenario(scenario)), kind: 'programme', name: trimmed, programmeType };
  if (students !== null && students !== undefined) node.students = students;
  if (group) node.group = group;
  const next = { ...scenario, nodes: [...nodes, node] };
  if (group) return next;
  // setResponsible adds the Responsible for, and ignores a Node that is not a Studieleder or Programutvalg.
  return [['studieleder', studieleder], ['programutvalg', programutvalg]].reduce((s, [kind, id]) => (id ? setResponsible(s, node.id, kind, id) : s), next);
}

/**
 * Delete the Programme `id` and its Relationships (see removeNode). With
 * `drawnAt` (the layout's Map of centres), a Programme group left without
 * Programmes is pinned where it was drawn, as on the canvas. Anything but a
 * Programme is refused, returning `scenario` itself.
 */
export function deleteProgramme(scenario, id, { drawnAt } = {}) {
  if (!(scenario.nodes ?? []).some((n) => n.id === id && n.kind === 'programme')) return scenario;
  const next = removeNode(scenario, id);
  return drawnAt ? pinEmptiedGroups(scenario, next, drawnAt) : next;
}

/** The first Programme group the Studieleder `id` is Responsible for, or null: what a new Programme of theirs is put in. */
export function programmeGroupOfStudieleder(scenario, id) {
  const nodes = scenario.nodes ?? [];
  const link = (scenario.relationships ?? []).find((r) => r.type === 'responsible_for' && r.from === id && nodes.find((n) => n.id === r.to)?.kind === 'programme_group');
  return link ? nodes.find((n) => n.id === link.to) : null;
}
