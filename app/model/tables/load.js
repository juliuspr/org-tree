// The figures of a resource Role, and the Studieleder load table built from
// them: one row per Studieleder.
import { hasTeachers } from '../type-lists.js';
import { categoryOf, counterpartsOf } from './counterparts.js';
import { partiesOf, programmesOfRole, studieledere } from './parties.js';
import { STUDIELEDER } from './constants.js';

const sum = (items, value) => items.reduce((total, item) => total + value(item), 0);

/**
 * What a Role carries, counted through Programme groups:
 *   programmes     the Programmes it is Responsible for
 *   students       their students
 *   fte            its FTE share (0 without one)
 *   perStudent     its FTE share in percentage points per student (null without students)
 *   counterparts   the Nodes it deals with (see counterpartsOf)
 *   counts         how many counterparts there are of each category
 *   studieplaner   how many Programmes it is Responsible for
 *   teachers       its Undervisere, counted only on Roles that have them (hasTeachers)
 *   overhead       communication overhead: counterparts plus Undervisere
 *   perStakeholder its FTE share in percentage points per unit of overhead (null without overhead)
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
  const overhead = counterparts.length + teachers;
  const contacts = role.roleType === STUDIELEDER ? [...new Map(programmes.flatMap((p) => partiesOf(scenario, p.id).contacts).map((c) => [c.id, c])).values()] : [];
  const contactFte = sum(contacts, (c) => c.fte ?? 0);
  return {
    programmes,
    students,
    fte,
    perStudent: students > 0 ? (fte * 100) / students : null,
    counterparts,
    counts,
    studieplaner: programmes.length,
    teachers,
    overhead,
    perStakeholder: overhead > 0 ? (fte * 100) / overhead : null,
    contactFte,
    total: fte + contactFte,
  };
}

const CATEGORY = 'category:';
const FIGURES = ['students', 'fte', 'perStudent'];
const TAIL = ['studieplaner', 'teachers', 'overhead', 'perStakeholder'];

/**
 * The Studieleder load table:
 *   columns  [{ key, category? }]: students, fte, perStudent, one column per
 *            category of Node any Studieleder deals with (key `category:<name>`,
 *            in name order), studieplaner, teachers, overhead, perStakeholder
 *   rows     one per Studieleder: { role, programmes, figures, values, shade }
 *            `values` has a number (or null: no figure) per column key, `shade`
 *            the value as a fraction of the column's maximum (0 for none), and
 *            `figures` is roleFigures
 * `sort` is { key, direction: 'asc' | 'desc' } and defaults to overhead,
 * descending. A row without a figure sorts as lowest; ties keep file order.
 */
export function studiederLoad(scenario, sort = {}) {
  const leaders = studieledere(scenario).map((role) => ({ role, figures: roleFigures(scenario, role) }));
  const categories = [...new Set(leaders.flatMap(({ figures }) => Object.keys(figures.counts)))].sort();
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

  const sortKey = columns.some((c) => c.key === sort.key) ? sort.key : 'overhead';
  const sign = sort.direction === 'asc' && sortKey === sort.key ? 1 : -1;
  rows.sort((a, b) => ((a.values[sortKey] ?? -1) - (b.values[sortKey] ?? -1)) * sign);
  return { columns, rows };
}
