// The figures of a resource Role, and the Studieleder load table built from
// them: one row per Studieleder.
import { categoryOf, counterpartsOf } from './counterparts.js';
import { partiesOf, programmesOfRole, studieledere } from './parties.js';
import { variantsOf } from '../variants.js';
import { FAGKONTAKT, LOAD_CATEGORY_ORDER, STUDIELEDER, hasTeachers } from './constants.js';

const sum = (items, value) => items.reduce((total, item) => total + value(item), 0);

/**
 * What a Role carries, counted through Programme groups:
 *   programmes     the Programmes it is Responsible for
 *   students       their students
 *   fte            its FTE share (0 without one)
 *   perStudent     its FTE share in percentage points per student (null without students)
 *   counterparts   the Nodes it deals with (see counterpartsOf)
 *   counts         how many counterparts there are of each category
 *   studieplaner   the Variants of the Programmes it is Responsible for, 1 for a Programme without any
 *   teachers       its Undervisere, counted only on Roles that have them (hasTeachers)
 *   perTeacher     its FTE share in percentage points per Underviser (null without Undervisere)
 *   overhead       communication overhead: counterparts plus Undervisere, except for a
 *                  Studieleder that deals with a Fagkontakt (the Fagkontakt deals with them)
 *   perOverhead    its FTE share in percentage points per unit of overhead (null without overhead)
 *   contactFte     for a Studieleder, the FTE share of the contacts of its Programmes, each once; 0 for others
 *   total          fte + contactFte
 */
export function roleFigures(scenario, role) {
  const programmes = programmesOfRole(scenario, role.id);
  const students = sum(programmes, (p) => p.students ?? 0);
  const fte = role.fte ?? 0;
  const counterparts = counterpartsOf(scenario, role.id);
  const counts = {};
  for (const { node } of counterparts) counts[categoryOf(node)] = (counts[categoryOf(node)] ?? 0) + 1;
  const teachers = hasTeachers(role) ? (role.teachers ?? 0) : 0;
  const viaFagkontakt = role.roleType === STUDIELEDER && (counts[FAGKONTAKT] ?? 0) > 0;
  const overhead = counterparts.length + (viaFagkontakt ? 0 : teachers);
  const contacts = role.roleType === STUDIELEDER ? [...new Map(programmes.flatMap((p) => partiesOf(scenario, p.id).contacts).map((c) => [c.id, c])).values()] : [];
  const contactFte = sum(contacts, (c) => c.fte ?? 0);
  return {
    programmes,
    students,
    fte,
    perStudent: students > 0 ? (fte * 100) / students : null,
    counterparts,
    counts,
    studieplaner: sum(programmes, (p) => Math.max(1, variantsOf(scenario, p.id).length)),
    teachers,
    perTeacher: teachers > 0 ? (fte * 100) / teachers : null,
    overhead,
    perOverhead: overhead > 0 ? (fte * 100) / overhead : null,
    contactFte,
    total: fte + contactFte,
  };
}

const CATEGORY = 'category:';
const FIGURES = ['fte', 'students', 'perStudent', 'teachers', 'perTeacher'];
// Columns of text: sortable too, but not among `columns` (they have no figure, shade or Δ).
const TEXT_KEYS = ['studieleder', 'programmes'];
const textOf = (row, key) => (key === 'studieleder' ? row.role.name : row.programmes.map((p) => p.name).join(', '));
const TAIL = ['overhead', 'perOverhead', 'studieplaner'];
const rank = (category) => (LOAD_CATEGORY_ORDER.includes(category) ? LOAD_CATEGORY_ORDER.indexOf(category) : LOAD_CATEGORY_ORDER.length);
const byLoadOrder = (a, b) => rank(a) - rank(b) || a.localeCompare(b);

/**
 * The Studieleder load table:
 *   columns  [{ key, category? }]: fte, students, perStudent, teachers, perTeacher,
 *            one column per category of Node any Studieleder deals with (key
 *            `category:<name>`, LOAD_CATEGORY_ORDER first, then the others in name
 *            order), overhead, perOverhead, studieplaner
 *   rows     one per Studieleder: { role, programmes, figures, values, shade }
 *            `values` has a number (or null: no figure) per column key, `shade`
 *            the value as a fraction of the column's maximum (0 for none), and
 *            `figures` is roleFigures
 *   sort     the sort applied: { key, direction }. `sort` as asked for is
 *            { key, direction: 'asc' | 'desc' }; a key that is neither a column
 *            nor 'studieleder' (the Studieleder's name) or 'programmes' (their names, in order)
 *            (it may have gone with the last Node of its category) falls
 *            back to overhead, descending. A row without a figure sorts as
 *            lowest; ties keep file order.
 */
export function studiederLoad(scenario, sort = {}) {
  const leaders = studieledere(scenario).map((role) => ({ role, figures: roleFigures(scenario, role) }));
  const categories = [...new Set(leaders.flatMap(({ figures }) => Object.keys(figures.counts)))].sort(byLoadOrder);
  const columns = [
    ...FIGURES.map((key) => ({ key })),
    ...categories.map((category) => ({ key: CATEGORY + category, category })),
    ...TAIL.map((key) => ({ key })),
  ];
  const valueOf = (figures, { key, category }) => (category === undefined ? figures[key] : (figures.counts[category] ?? 0));
  const rows = leaders.map(({ role, figures }) => ({
    role,
    programmes: figures.programmes,
    figures,
    values: Object.fromEntries(columns.map((column) => [column.key, valueOf(figures, column)])),
  }));
  const max = Object.fromEntries(columns.map(({ key }) => [key, Math.max(0, ...rows.map((row) => row.values[key] ?? 0))]));
  for (const row of rows) row.shade = Object.fromEntries(columns.map(({ key }) => [key, max[key] > 0 ? (row.values[key] ?? 0) / max[key] : 0]));

  const applied = columns.some((c) => c.key === sort.key) || TEXT_KEYS.includes(sort.key) ? { key: sort.key, direction: sort.direction === 'asc' ? 'asc' : 'desc' } : { key: 'overhead', direction: 'desc' };
  const sign = applied.direction === 'asc' ? 1 : -1;
  const compare = TEXT_KEYS.includes(applied.key)
    ? (a, b) => textOf(a, applied.key).localeCompare(textOf(b, applied.key), 'nb')
    : (a, b) => (a.values[applied.key] ?? -1) - (b.values[applied.key] ?? -1);
  rows.sort((a, b) => compare(a, b) * sign);
  return { columns, rows, sort: applied };
}
