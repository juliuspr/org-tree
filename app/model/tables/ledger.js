// The Programme ledger: one row per Programme, in a section per Studieleder.
// A Programme group is a row of its own, followed by its Programmes, under
// the Studieleder that is Responsible for them.
import { partiesOf, programmes, studieledere } from './parties.js';

const sum = (items, value) => items.reduce((total, item) => total + value(item), 0);
const studentsOf = (list) => sum(list, (p) => p.students ?? 0);
const distinct = (nodes) => [...new Map(nodes.map((n) => [n.id, n])).values()];

/**
 * The ledger of the Scenario:
 *   studieledere  the Studieleder Roles
 *   sections      one per Studieleder, in file order, then one with
 *                 `studieleder: null` for Programmes without one (if any):
 *                 { studieleder, rows, students, fte, contactFte, total, perStudent }
 *                 `total` is the Studieleder's FTE share plus that of the
 *                 contacts of the section's Programmes, each counted once
 *                 in the section; `perStudent` is the Studieleder's own FTE
 *                 share in percentage points per student (null without
 *                 students or a Studieleder).
 *   totals        { students, fte, contactFte, total } over the whole
 *                 Scenario, each contact counted once even if it serves
 *                 Programmes under several Studieledere
 *
 * A row is a Programme { kind: 'programme', programme, group, students,
 * studieleder, studielederVia, programutvalg, programutvalgVia, contacts }
 * (see partiesOf; `group` is its Programme group or null) or a Programme group
 * { kind: 'group', group, students, ...the same parties } whose students are
 * the sum of its Programmes in the section.
 */
export function programmeLedger(scenario) {
  const byId = new Map((scenario.nodes ?? []).map((n) => [n.id, n]));
  const groupOf = (p) => (byId.get(p.group)?.kind === 'programme_group' ? byId.get(p.group) : null);
  const parties = new Map([...programmes(scenario), ...(scenario.nodes ?? []).filter((n) => n.kind === 'programme_group')].map((n) => [n.id, partiesOf(scenario, n.id)]));

  const programmeRow = (programme) => ({
    kind: 'programme',
    programme,
    group: groupOf(programme),
    students: programme.students ?? 0,
    ...parties.get(programme.id),
  });

  const sectionFor = (studieleder, members) => {
    const rows = [];
    const placed = new Set();
    for (const programme of members) {
      const group = groupOf(programme);
      if (!group) {
        rows.push(programmeRow(programme));
      } else if (!placed.has(group.id)) {
        placed.add(group.id);
        const inGroup = members.filter((p) => p.group === group.id);
        rows.push({ kind: 'group', group, students: studentsOf(inGroup), ...parties.get(group.id) }, ...inGroup.map(programmeRow));
      }
    }
    const contacts = distinct(members.flatMap((p) => parties.get(p.id).contacts));
    const fte = studieleder?.fte ?? 0;
    const contactFte = sum(contacts, (c) => c.fte ?? 0);
    const students = studentsOf(members);
    return {
      studieleder,
      rows,
      students,
      fte,
      contactFte,
      total: fte + contactFte,
      perStudent: studieleder && students > 0 ? (fte * 100) / students : null,
    };
  };

  const all = programmes(scenario);
  const leaders = studieledere(scenario);
  const sections = leaders.map((sl) => sectionFor(sl, all.filter((p) => parties.get(p.id).studieleder?.id === sl.id)));
  const unled = all.filter((p) => !parties.get(p.id).studieleder);
  if (unled.length > 0) sections.push(sectionFor(null, unled));

  const contactFte = sum(distinct(all.flatMap((p) => parties.get(p.id).contacts)), (c) => c.fte ?? 0);
  const fte = sum(leaders, (sl) => sl.fte ?? 0);
  return { studieledere: leaders, sections, totals: { students: studentsOf(all), fte, contactFte, total: fte + contactFte } };
}
