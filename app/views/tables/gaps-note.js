// The gaps note above the tables: what is missing before the figures add up,
// each gap with the names it concerns in a list that opens on click.
import { h } from '../../dom.js';
import { nodeLabel, programmes, tableGaps } from '../../model/index.js';
import { t } from '../../strings.js';

/** The note for `scenario`: a line per kind of gap, or a sentence saying there is none. */
export function gapsNote(scenario) {
  const gaps = tableGaps(scenario);
  const total = programmes(scenario).length;
  const lines = [
    ['noStudents', gaps.programmesWithoutStudents, { total }],
    ['noFte', gaps.rolesWithoutFte, {}],
    ['noStudieleder', gaps.programmesWithoutStudieleder, { total }],
    ['fagkontaktResponsible', gaps.fagkontakterResponsible, {}],
  ].filter(([, nodes]) => nodes.length > 0);

  if (lines.length === 0) return h('p', { class: 'gaps-note' }, t('tables.gaps.none'));
  return h(
    'div',
    { class: 'gaps-note' },
    h('p', {}, t('tables.gaps.title')),
    h(
      'ul',
      {},
      lines.map(([key, nodes, params]) =>
        h('li', {}, h('details', {}, h('summary', {}, t(`tables.gaps.${key}`, { count: nodes.length, ...params })), nodes.map((n) => nodeLabel(scenario, n)).join(', '))),
      ),
    ),
  );
}
