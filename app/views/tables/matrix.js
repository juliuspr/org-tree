// The Dependency matrix: one row per Programme (in a section per Studieleder),
// one column per Studieleder, Programutvalg, Fagkontakt and Programkontakt.
// A filled cell is a Responsible for (a Role's cell shows its FTE share);
// clicking a cell adds or removes it (see toggleResponsible in
// model/tables/matrix.js). A grouped Programme's cell acts on its Programme
// group. Without a server (`ctx.editable` false) the cells are plain text.
import { h } from '../../dom.js';
import { dependencyMatrix, FAGKONTAKT, nodeLabel, PROGRAMKONTAKT, PROGRAMUTVALG, STUDIELEDER, toggleResponsible } from '../../model/index.js';
import { typeTagAttrs } from '../../render/type-tone.js';
import { t } from '../../strings.js';
import { percent } from './format.js';

const BANDS = [['studieleder', STUDIELEDER], ['programutvalg', PROGRAMUTVALG], ['fagkontakt', FAGKONTAKT], ['programkontakt', PROGRAMKONTAKT]];
const PREFIX = new RegExp(`^(${STUDIELEDER}|${PROGRAMKONTAKT}|${FAGKONTAKT}) `);

/** The matrix of `ctx.scenario`; `ctx` is { scenario, editable, edit } (see tables-view.js). */
export function renderMatrix(ctx) {
  const { columns, sections } = dependencyMatrix(ctx.scenario);
  const rows = sections.flatMap((section) => section.rows);
  return h(
    'div',
    {},
    h('h2', { class: 'table-title' }, t('tables.matrix.title')),
    h('p', { class: 'table-note' }, t('tables.matrix.note')),
    rows.length === 0
      ? h('p', { class: 'tables-empty' }, t('tables.matrix.none'))
      : h(
          'table',
          { class: 't matrix' },
          h(
            'thead',
            {},
            h(
              'tr',
              {},
              h('th', { rowspan: 2 }, t('tables.matrix.programme')),
              h('th', { rowspan: 2, class: 'n' }, t('tables.matrix.students')),
              BANDS.map(([kind, label]) => [kind, label, columns.filter((c) => c.kind === kind).length]).filter(([, , span]) => span > 0).map(([, label, span]) => h('th', { colspan: span, class: 'band' }, label)),
              h('th', { rowspan: 2, class: 'n' }, t('tables.matrix.count')),
            ),
            h('tr', {}, columns.map(({ node }) => h('th', { class: 'rot', title: node.name }, h('div', {}, node.name.replace(PREFIX, ''))))),
          ),
          h('tbody', {}, sections.filter((section) => section.rows.length > 0).flatMap((section) => sectionRows(ctx, section, columns))),
          h(
            'tfoot',
            {},
            h('tr', {}, h('td', {}, t('tables.matrix.count')), h('td', {}), columns.map((column) => h('td', { class: 'n' }, column.count)), h('td', { class: 'n' }, rows.reduce((sum, row) => sum + row.count, 0))),
          ),
        ),
  );
}

function sectionRows(ctx, { studieleder, rows }, columns) {
  return [
    h('tr', { class: 'sub' }, h('td', { colspan: columns.length + 3 }, h('b', {}, studieleder ? studieleder.name : t('tables.ledger.noStudieleder')))),
    ...rows.map((row) =>
      h(
        'tr',
        {},
        h('td', {}, h('div', { class: `tagrow${row.group ? ' in-group' : ''}` }, h('span', typeTagAttrs(ctx.scenario, row.programme, 'tag'), row.programme.programmeType), nodeLabel(ctx.scenario, row.programme))),
        h('td', { class: 'n' }, row.programme.students ?? t('tables.noFigure')),
        columns.map((column) => matrixCell(ctx, row, column)),
        h('td', { class: 'n' }, row.count),
      ),
    ),
  ];
}

function matrixCell(ctx, { programme, filled }, { node, kind }) {
  const entry = filled[node.id];
  const mark = !entry ? '' : node.kind === 'role' && node.fte != null ? percent(node.fte) : t('tables.matrix.mark');
  const via = entry?.via ? ` ${t('tables.via', { name: entry.via.name })}` : '';
  if (!ctx.editable) return h('td', { class: `n${entry ? ' on' : ''}${kind === 'programutvalg' ? ' body' : ''}`, title: via.trim() || null }, mark);
  return h(
    'td',
    { class: `n${entry ? ' on' : ''}${kind === 'programutvalg' ? ' body' : ''}` },
    h(
      'button',
      {
        type: 'button',
        class: 'cell',
        'data-cell': `${programme.id}:${node.id}`,
        'aria-pressed': String(Boolean(entry)),
        'aria-label': t(entry ? 'tables.matrix.remove' : 'tables.matrix.add', { party: node.name, name: nodeLabel(ctx.scenario, programme) }) + via,
        title: via.trim() || null,
        onclick: () => ctx.edit((scenario) => toggleResponsible(scenario, programme.id, node.id)),
      },
      mark,
    ),
  );
}
