// The Studieleder load table: one row per Studieleder with its students, FTE
// share, the Nodes it deals with by category, Studieplaner, Undervisere and
// communication overhead (see model/tables/load.js). A column heading sorts
// the rows, a second click on the same heading flips the direction; each
// figure is shaded relative to the largest in its column. FTE share and
// Undervisere are editable cells.
import { h } from '../../dom.js';
import { studiederLoad } from '../../model/index.js';
import { typeTagAttrs } from '../../render/type-tone.js';
import { t } from '../../strings.js';
import { countCell, fteCell, nameCell } from './cells.js';
import { deltaMarker } from './delta.js';
import { figure } from './format.js';

// The sort is kept for as long as the page is open, across redraws and views.
let sort = { key: 'overhead', direction: 'desc' };

/** The sort the table starts with again (for tests). */
export function resetLoadSort() {
  sort = { key: 'overhead', direction: 'desc' };
}

const SHADE = '47, 93, 138'; // the accent colour as red, green, blue
const label = (column) => (column.category ?? t(`tables.load.${column.key}`));

/** The load table of `ctx.scenario`; `ctx` is { scenario, editable, update, redraw, refresh } (see cells.js and tables-view.js). */
export function renderLoad(ctx) {
  const { columns, rows, sort: applied } = studiederLoad(ctx.scenario, sort);
  const heading = (column, class_ = 'n') =>
    h(
      'th',
      { class: class_, 'aria-sort': column.key === applied.key ? (applied.direction === 'asc' ? 'ascending' : 'descending') : 'none' },
      h(
        'button',
        {
          class: 'sort',
          type: 'button',
          'data-cell': `sort:${column.key}`, // lets the view put the focus back on the heading after the redraw
          'aria-label': t('tables.load.sortBy', { column: label(column) }),
          onclick: () => {
            sort = { key: column.key, direction: column.key === applied.key && applied.direction === 'desc' ? 'asc' : 'desc' };
            ctx.redraw();
          },
        },
        label(column) + (column.key === applied.key ? (applied.direction === 'asc' ? ' ↑' : ' ↓') : ''),
      ),
    );
  return h(
    'div',
    {},
    h('h2', { class: 'table-title' }, t('tables.load.title')),
    h('p', { class: 'table-note' }, t('tables.load.note')),
    h(
      'table',
      { class: 't' },
      h('thead', {}, h('tr', {}, heading({ key: 'studieleder' }, ''), heading({ key: 'programmes' }, ''), columns.map((column) => heading(column)))),
      h('tbody', {}, rows.map((row) => loadRow(ctx, columns, row))),
    ),
  );
}

function loadRow(ctx, columns, row) {
  const { role } = row;
  return h(
    'tr',
    {},
    h('td', { class: 'name' }, nameCell(ctx, role)),
    h('td', { class: 'chips' }, row.programmes.map((p) => h('span', { class: 'chip', title: t('tables.load.programmeStudents', { count: p.students ?? 0 }) }, h('span', typeTagAttrs(ctx.scenario, p, 'tag'), p.programmeType), p.name))),
    columns.map((column) => {
      const style = `background: rgba(${SHADE}, ${(row.shade[column.key] * 0.55).toFixed(2)})`;
      return h('td', { class: 'n', style }, valueCell(ctx, role, column, row.values[column.key]));
    }),
  );
}

function valueCell(ctx, role, column, value) {
  switch (column.key) {
    case 'fte':
      return [fteCell(ctx, role), deltaMarker(ctx, role.id, 'fte')].flat();
    case 'students':
    case 'overhead':
      return [value, deltaMarker(ctx, role.id, column.key)];
    case 'teachers':
      return countCell(ctx, role, 'teachers', t('tables.undervisereOf', { name: role.name }));
    case 'perStudent':
    case 'perTeacher':
    case 'perOverhead':
      return figure(value);
    default:
      return value;
  }
}
