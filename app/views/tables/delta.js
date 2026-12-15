// The read-only Δ marker next to a figure: how it differs from the baseline
// Scenario chosen with "Compare with" (see model/tables/delta.js). Plain
// text only, never an input, so it takes no part in editing or keep-focus.
import { h } from '../../dom.js';
import { isNewNode, roleDelta } from '../../model/index.js';
import { t } from '../../strings.js';
import { figure, percent } from './format.js';

// How each figure is written: FTE share and sum are shares, the rest counts.
const FORMAT = { fte: (value) => percent(value), total: (value) => percent(value) };

function newMarker() {
  return h('span', { class: 'd new', title: t('tables.delta.newTitle') }, t('tables.delta.new'));
}

/** "new" for the Node `id` (a Programme, a contact) when it is not in the baseline; otherwise null. */
export function nodeNewMarker(ctx, id) {
  return isNewNode(ctx.scenario, ctx.baseline, id) ? newMarker() : null;
}

/**
 * The marker for figure `key` ('fte', 'total', 'students' or 'overhead') of
 * the Role or Body `id` (or 'students' of a Programme): "+2", "−5 %", "±0",
 * or "new" when the Node is not in the baseline, with the baseline's value on
 * hover. Null without a baseline (`ctx.baseline`, the baseline Scenario as
 * loaded) or when the Node is not in the Scenario shown.
 */
export function deltaMarker(ctx, id, key) {
  const delta = roleDelta(ctx.scenario, ctx.baseline, id, key);
  if (!delta) return null;
  if (delta.status === 'new') return newMarker();
  const format = FORMAT[key] ?? figure;
  const title = t('tables.delta.was', { value: format(delta.previous) });
  if (delta.status === 'same') return h('span', { class: 'd', title }, '±0');
  return h('span', { class: `d ${delta.status}`, title }, `${delta.change > 0 ? '+' : '−'}${format(Math.abs(delta.change))}`);
}
