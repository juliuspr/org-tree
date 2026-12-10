// "Compare with": the select that picks the baseline Scenario for the Δ
// overlay, and the note naming it. The choice goes into the address
// (`baseline=<id>`), so it survives a reload and a link carries it.
import { h } from '../../dom.js';
import { scenarioHash } from '../../route.js';
import { t } from '../../strings.js';

/**
 * The bar for Scenario `scenarioId`: `scenarios` are the Scenarios to choose
 * from ([{ id, name }]), `baseline` the baseline's state (see baseline.js) and
 * `params` the address parameters, kept when the choice changes.
 */
export function compareBar(scenarioId, scenarios, baseline, params) {
  const others = scenarios.filter((s) => s.id !== scenarioId);
  // A baseline that is no longer in the list (deleted) stays selectable so the select shows what is in the address.
  const options = baseline.id && !others.some((s) => s.id === baseline.id) ? [...others, { id: baseline.id, name: baseline.name ?? baseline.id }] : others;
  const select = h(
    'select',
    {
      'data-compare': '',
      onchange: (event) => {
        const { baseline: _old, ...rest } = params;
        location.hash = scenarioHash(scenarioId, 'tables', { ...rest, baseline: event.target.value });
      },
    },
    h('option', { value: '', selected: !baseline.id }, t('tables.compare.none')),
    options.map((s) => h('option', { value: s.id, selected: s.id === baseline.id }, s.name)),
  );
  const bar = h('div', { class: 'compare' }, h('label', {}, t('tables.compare.label'), ' ', select), note(baseline, options));
  bar.select = select; // so the view can put the focus back after a redraw
  return bar;
}

function note(baseline, options) {
  if (!baseline.id) return null;
  const name = baseline.name ?? options.find((s) => s.id === baseline.id)?.name ?? baseline.id;
  if (baseline.status === 'unreadable') return h('p', { class: 'table-note compare-note problem' }, t('tables.compare.unreadable', { name, message: baseline.message }));
  if (baseline.status === 'loading') return h('p', { class: 'table-note compare-note' }, t('tables.compare.loading', { name }));
  return h('p', { class: 'table-note compare-note' }, t('tables.compare.note', { name }));
}
