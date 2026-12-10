// The dependency matrix: Programmes down, parties across, a filled cell where
// the party is Responsible for the Programme (also through its Programme
// group). A click on a cell is one edit, `toggleResponsible`. Pure, like the
// rest of the model.
import { newId, idsInScenario } from '../ids.js';
import { responsibleFor } from '../programme-groups.js';
import { FAGKONTAKT, PROGRAMKONTAKT, PROGRAMUTVALG, STUDIELEDER } from './constants.js';
import { programmeLedger } from './ledger.js';
import { setResponsible } from './responsible.js';

/** The kind of party a Node is as a matrix column, or null. */
function columnKind(node) {
  if (node?.kind === 'body' && node.bodyType === PROGRAMUTVALG) return 'programutvalg';
  if (node?.kind !== 'role') return null;
  return { [STUDIELEDER]: 'studieleder', [FAGKONTAKT]: 'fagkontakt', [PROGRAMKONTAKT]: 'programkontakt' }[node.roleType] ?? null;
}

const ORDER = ['studieleder', 'programutvalg', 'fagkontakt', 'programkontakt'];

/**
 * The matrix of the Scenario:
 *   columns   { node, kind, count }: every Studieleder, Programutvalg,
 *             Fagkontakt and Programkontakt (in that order, file order within),
 *             `count` being the Programmes it is Responsible for
 *   sections  the Programme ledger's sections ({ studieleder, rows }) with only
 *             the Programmes as rows: { programme, group, filled, count }.
 *             `filled` maps the id of each party Responsible for the Programme
 *             to { node, via }, `via` the Programme group the Responsible for
 *             goes through (null when it goes to the Programme itself);
 *             `count` is the number of parties.
 */
export function dependencyMatrix(scenario) {
  const { sections } = programmeLedger(scenario);
  const rowSections = sections.map(({ studieleder, rows }) => ({
    studieleder,
    rows: rows
      .filter((row) => row.kind === 'programme')
      .map(({ programme, group }) => {
        const filled = {};
        for (const { node, group: via } of responsibleFor(scenario, programme.id)) if (columnKind(node)) filled[node.id] ??= { node, via };
        return { programme, group, filled, count: Object.keys(filled).length };
      }),
  }));
  const allRows = rowSections.flatMap((section) => section.rows);
  const columns = (scenario.nodes ?? [])
    .map((node) => ({ node, kind: columnKind(node) }))
    .filter((column) => column.kind)
    .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))
    .map((column) => ({ ...column, count: allRows.filter((row) => row.filled[column.node.id]).length }));
  return { columns, sections: rowSections };
}

/**
 * What a click on the cell of Programme `programmeId` and party `nodeId` does.
 *
 * A Studieleder or Programutvalg has one link per Programme: the cell makes
 * the party the one that is Responsible for it, or removes it when it is
 * (`setResponsible`). A Fagkontakt or Programkontakt can be one of several:
 * the cell adds or removes just that party's Responsible for.
 *
 * A Programme in a Programme group is changed through the group, so the
 * group's other Programmes follow, and the party's direct links to the
 * group's Programmes are dropped (a group edit wins, as in `setResponsible`).
 * Removing a party whose only link is to the Programme itself removes that
 * link and leaves the group (and a Studieleder it has) alone; removing one is
 * never more than that party's own links.
 *
 * Returns `scenario` itself when `programmeId` is not a Programme or
 * `nodeId` is not a party of the matrix.
 */
export function toggleResponsible(scenario, programmeId, nodeId) {
  const nodes = scenario.nodes ?? [];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const programme = byId.get(programmeId);
  const kind = columnKind(byId.get(nodeId));
  if (programme?.kind !== 'programme' || !kind) return scenario;
  const group = byId.get(programme.group)?.kind === 'programme_group' ? programme.group : null;
  const target = group ?? programmeId;
  const filled = responsibleFor(scenario, programmeId).some((entry) => entry.node.id === nodeId);

  const single = kind === 'studieleder' || kind === 'programutvalg';
  // Setting one replaces the Studieleder or Programutvalg the Programme has (`setResponsible`).
  if (single && !filled) return setResponsible(scenario, target, kind, nodeId);

  const relationships = scenario.relationships ?? [];
  const isLink = (r, to) => r.type === 'responsible_for' && r.from === nodeId && r.to === to;
  const members = group ? new Set(nodes.filter((n) => n.group === group).map((n) => n.id)) : new Set();
  const dropMembers = (r) => r.type === 'responsible_for' && r.from === nodeId && members.has(r.to);
  if (filled) {
    const viaGroup = group && relationships.some((r) => isLink(r, group));
    const gone = viaGroup ? (r) => isLink(r, group) || dropMembers(r) : (r) => isLink(r, programmeId);
    return { ...scenario, relationships: relationships.filter((r) => !gone(r)) };
  }
  const added = { id: newId('r', idsInScenario(scenario)), type: 'responsible_for', from: nodeId, to: target };
  return { ...scenario, relationships: [...relationships.filter((r) => !dropMembers(r)), added] };
}
