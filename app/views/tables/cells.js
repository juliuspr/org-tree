// The editable cells of the tables. Each saves when its value is committed
// (Enter or leaving the field), through `ctx.update(id, changes)`; a value the
// model refuses to read, or that the browser could not read as a number, is
// put back by `ctx.refresh(key)`, `key` being the input's `data-cell`. Without a server (`ctx.editable` false) a
// cell is plain text.
//
// Every input carries `data-cell="<scope><node id>:<field>"`, which is how
// the view finds it again after a redraw (see keep-focus.js). A Node that
// shows in several rows (a contact under two Programmes) is given the row's
// `scope` so each of its inputs has a key of its own.
import { h } from '../../dom.js';
import { countFromText, fteFromPercentText, percentFromFte } from '../../model/index.js';
import { scenarioHash } from '../../route.js';
import { t } from '../../strings.js';

// `ctx` is { editable, update(id, changes), refresh(key) }, given by the view.
const keyOf = (node, field, scope) => `${scope}${node.id}:${field}`;

/**
 * False when `input` already had a `change` with this very text: the browser's
 * and the one keep-focus.js dispatches for text kept over a redraw can both
 * arrive, and must save once. A redraw makes a new input, so a later edit is new.
 */
function isNewChange(input) {
  if (input.lastChange === input.value) return false;
  input.lastChange = input.value;
  return true;
}

/** The name of `node`: a text input labelled `label`. A blank name is not saved. */
export function nameCell(ctx, node, scope = '', label = t('tables.nameOf', { name: node.name })) {
  if (!ctx.editable) return node.name;
  return h('input', {
    type: 'text',
    value: node.name,
    'data-cell': keyOf(node, 'name', scope),
    'aria-label': label,
    onchange: (event) => {
      if (!isNewChange(event.target)) return;
      const name = event.target.value.trim();
      if (name === '' || name === node.name) ctx.refresh(event.target.dataset?.cell);
      else ctx.update(node.id, { name });
    },
  });
}

/** A whole-number field of `node` (students, Undervisere) with a `label` for assistive technology. */
export function countCell(ctx, node, field, label, scope = '') {
  if (!ctx.editable) return node[field] ?? '';
  return numberInput(ctx, node, field, label, scope, { value: node[field] ?? '', step: 1, read: countFromText });
}

/** The FTE share of the Role `node`, shown and typed as a percentage. */
export function fteCell(ctx, node, scope = '') {
  const label = t('tables.fteOf', { name: node.name });
  if (!ctx.editable) return node.fte == null ? '' : `${percentFromFte(node.fte)} ${t('tables.percentSign')}`;
  return [
    numberInput(ctx, node, 'fte', label, scope, { value: percentFromFte(node.fte), step: 0.5, read: fteFromPercentText }),
    ' ' + t('tables.percentSign'),
  ];
}

function numberInput(ctx, node, field, label, scope, { value, step, read }) {
  return h('input', {
    type: 'number',
    min: 0,
    step,
    value,
    'data-cell': keyOf(node, field, scope),
    'aria-label': label,
    onchange: (event) => {
      if (!isNewChange(event.target)) return;
      // Text the browser cannot read as a number ("1e", "62,5") reads as blank: do not mistake it for clearing the field.
      const reading = event.target.validity?.badInput ? null : read(event.target.value);
      if (reading === null || reading.value === node[field]) ctx.refresh(event.target.dataset?.cell);
      else ctx.update(node.id, { [field]: reading.value });
    },
  });
}

/**
 * The Studieleder or Programutvalg (`kind`) a Programme or Programme group
 * `target` is Responsible-for'd by, as a select of `options` (Nodes) with "—"
 * for none. Choosing saves through `ctx.setResponsible(targetId, kind, nodeId | null, key)`.
 * A Programme group row shows in the section of each Studieleder its Programmes are under, so it is given the section's `scope`.
 * Without a server it is the name as plain text.
 */
export function responsibleCell(ctx, target, kind, options, current, label, scope = '') {
  if (!ctx.editable) return current?.name ?? t('tables.noFigure');
  return h(
    'select',
    {
      'data-cell': keyOf(target, kind, scope),
      'aria-label': label,
      onchange: (event) => ctx.setResponsible(target.id, kind, event.target.value || null, event.target.dataset?.cell),
    },
    h('option', { value: '', selected: !current }, t('tables.none')),
    options.map((node) => h('option', { value: node.id, selected: node.id === current?.id }, node.name)),
  );
}

/** The link to the Sheet of `node`, a resource Role or a Body, keeping the address's other parameters. */
export function sheetLink(ctx, node, text = node.name) {
  const { view: _view, role: _role, sheet: _sheet, ...others } = ctx.params ?? {};
  return h('a', { class: 'link', href: scenarioHash(ctx.scenarioId, 'tables', { ...others, view: 'roles', sheet: node.id }), title: t('tables.roles.goTo', { name: node.name }) }, text);
}
