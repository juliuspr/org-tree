// The Programme ledger: one row per Programme, in a section per Studieleder.
// A Programme group is a row of its own, followed by its Programmes, under
// the Studieleder that is Responsible for them.
import { FAGKONTAKT } from './constants.js';
import { advisingFagkontakter, partiesOf, programmes, studieledere } from './parties.js';

const sum = (items, value) => items.reduce((total, item) => total + value(item), 0);
const studentsOf = (list) => sum(list, (p) => p.students ?? 0);
const distinct = (nodes) => [...new Map(nodes.map((n) => [n.id, n])).values()];

/**
 * The ledger of the Scenario:
 *   studieledere  the Studieleder Roles
 *   sections      one per Studieleder, in file order, then one with
 *                 `studieleder: null` for Programmes without one (if any):
 *                 { studieleder, rows, students, fte, fagkontakter, perStudent }
 *                 `fagkontakter` are the Fagkontakt Roles that Advise the
 *                 Studieleder (see advisingFagkontakter; none without one);
 *                 a Fagkontakt is shared, so its FTE share is listed, not
 *                 added (ADR 0006). `perStudent` is the Studieleder's own
 *                 FTE share in percentage points per student (null without
 *                 students or a Studieleder).
 *   totals        { students, fte, fagkontaktFte, programkontaktFte } over
 *                 the whole Scenario: the FTE share of the Studieledere, of
 *                 every Fagkontakt (also one advising no Studieleder) and of
 *                 the Programkontakter Responsible for Programmes, apart,
 *                 each Role once; there is no combined total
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
    const fte = studieleder?.fte ?? 0;
    const students = studentsOf(members);
    return {
      studieleder,
      rows,
      students,
      fte,
      fagkontakter: studieleder ? advisingFagkontakter(scenario, studieleder.id) : [],
      perStudent: studieleder && students > 0 ? (fte * 100) / students : null,
    };
  };

  const all = programmes(scenario);
  const leaders = studieledere(scenario);
  const sections = leaders.map((sl) => sectionFor(sl, all.filter((p) => parties.get(p.id).studieleder?.id === sl.id)));
  const unled = all.filter((p) => !parties.get(p.id).studieleder);
  if (unled.length > 0) sections.push(sectionFor(null, unled));

  const fteOf = (roles) => sum(roles, (r) => r.fte ?? 0);
  const fagkontakter = (scenario.nodes ?? []).filter((n) => n.kind === 'role' && n.roleType === FAGKONTAKT);
  const programkontakter = distinct(all.flatMap((p) => parties.get(p.id).contacts)); // a Programme's Contacts are its Programkontakter
  return {
    studieledere: leaders,
    sections,
    totals: { students: studentsOf(all), fte: fteOf(leaders), fagkontaktFte: fteOf(fagkontakter), programkontaktFte: fteOf(programkontakter) },
  };
}
