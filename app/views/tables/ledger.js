// The Programme ledger table: one row per Programme in a section per
// Studieleder (see model/tables/ledger.js). Name, students and FTE share are
// editable cells. A Programme group is a row of its own above its Programmes;
// a grouped Programme shows its Programutvalg "via" the Programme group.
import { h } from '../../dom.js';
import { nodeLabel, programmeLedger } from '../../model/index.js';
import { t } from '../../strings.js';
import { countCell, fteCell, nameCell } from './cells.js';
import { figure, percent } from './format.js';

const COLUMNS = ['programme', 'students', 'studentsSum', 'studieleder', 'fte', 'contacts', 'total', 'perStudent', 'programutvalg'];
const NUMERIC = new Set(['students', 'studentsSum', 'fte', 'contacts', 'total', 'perStudent']);

/** The ledger of `ctx.scenario`; `ctx` is { scenario, editable, update, refresh } (see cells.js). */
export function renderLedger(ctx) {
  const { sections, totals } = programmeLedger(ctx.scenario);
  const sums = [t('tables.ledger.sums'), totals.students, null, null, percent(totals.fte), percent(totals.contactFte), percent(totals.total), null, null];
  return h(
    'div',
    {},
    h('h2', { class: 'table-title' }, t('tables.ledger.title')),
    h('p', { class: 'table-note' }, t('tables.ledger.note')),
    h(
      'table',
      { class: 't' },
      h('thead', {}, h('tr', {}, COLUMNS.map((key) => h('th', { class: NUMERIC.has(key) ? 'n' : '' }, t(`tables.ledger.${key}`))))),
      h('tbody', {}, sections.flatMap((section) => sectionRows(ctx, section))),
      h('tfoot', {}, h('tr', {}, sums.map((value, i) => h('td', { class: NUMERIC.has(COLUMNS[i]) ? 'n' : '' }, value)))),
    ),
  );
}

/** The rows of one Studieleder. Its own figures are merged cells in the section's first row. */
function sectionRows(ctx, section) {
  const { studieleder } = section;
  const rows = section.rows.length === 0 ? [{ kind: 'empty' }] : section.rows;
  const merged = (class_, ...content) => h('td', { class: class_, rowspan: rows.length }, ...content);
  const own = {
    studentsSum: merged('n', h('b', {}, section.students)),
    studieleder: merged('name', studieleder ? nameCell(ctx, studieleder) : h('span', { class: 'muted' }, t('tables.ledger.noStudieleder'))),
    fte: merged('n', studieleder && fteCell(ctx, studieleder)),
    total: merged('n', studieleder && h('b', {}, percent(section.total))),
    perStudent: merged('n', studieleder && figure(section.perStudent)),
  };
  return rows.map((row, i) => {
    const cell = (key, ...content) => h('td', { class: NUMERIC.has(key) ? 'n' : '' }, ...content);
    return h(
      'tr',
      { class: row.kind === 'group' ? 'sub' : null },
      cell('programme', programmeCell(ctx, row)),
      cell('students', studentsCell(ctx, row)),
      i === 0 && own.studentsSum,
      i === 0 && own.studieleder,
      i === 0 && own.fte,
      // A group's contacts show on each of its Programmes.
      cell('contacts', row.kind === 'programme' && row.contacts.map((c) => h('div', { class: 'contact' }, h('span', { class: 'muted' }, c.name), ' ', fteCell(ctx, c, `${row.programme.id}/`)))),
      i === 0 && own.total,
      i === 0 && own.perStudent,
      cell('programutvalg', row.kind !== 'empty' && programutvalgCell(row)),
    );
  });
}

function programmeCell(ctx, row) {
  if (row.kind === 'empty') return h('span', { class: 'muted' }, t('tables.ledger.noProgrammes'));
  if (row.kind === 'group') return h('b', {}, nodeLabel(ctx.scenario, row.group));
  const { programme } = row;
  return h('div', { class: `tagrow${row.group ? ' in-group' : ''}` }, h('span', { class: 'tag' }, programme.programmeType), nameCell(ctx, programme));
}

function studentsCell(ctx, row) {
  if (row.kind === 'empty') return null;
  if (row.kind === 'group') return h('b', {}, row.students);
  return countCell(ctx, row.programme, 'students', t('tables.studentsOf', { name: row.programme.name }));
}

function programutvalgCell(row) {
  if (!row.programutvalg) return h('span', { class: 'muted' }, '–');
  return [row.programutvalg.name, row.programutvalgVia && h('span', { class: 'via' }, ` ${t('tables.via', { name: row.programutvalgVia.name })}`)];
}
