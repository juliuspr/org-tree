// The small fields of the Node panel (node-panel.js), and what every field
// shares. Each field is { element, update(node, scenario) }: `update` shows the
// saved value, and the field saves through `actions` when it changes (on blur
// or Enter), not on every keystroke.
import { h } from '../dom.js';
import { fteFromPercentText, nodeLabel, percentFromFte } from '../model/index.js';
import { t } from '../strings.js';
import { collapsible } from './collapsible.js';

let nextId = 0;

/** A new element id, unique on the page. */
export function newId() {
  return `node-field-${++nextId}`;
}

/** `input` under its label, with a `hint` (or other element) below. */
export function labelled(label, input, hint) {
  input.id ||= newId();
  return h('div', { class: 'field' }, h('label', { for: input.id }, label), input, hint);
}

/** Show `value` in `input`, unless it is being typed in. */
export function show(input, value) {
  if (input !== document.activeElement) input.value = value;
}

/**
 * Fill `select` with `choices` ({ value, label }), after a "none" option (value
 * '') when `none` is its label, and show `value`. A value missing from them
 * (invalid data) is still shown, first after "none", so it isn't lost.
 */
export function fillSelect(select, choices, value, { none } = {}) {
  const first = none ? [{ value: '', label: none }] : [];
  const missing = [...first, ...choices].some((c) => c.value === value) ? [] : [{ value, label: value }];
  select.replaceChildren(...[...first, ...missing, ...choices].map((c) => h('option', { value: c.value }, c.label)));
  show(select, value);
}

/** A hint below a field, which the field points to for screen readers. */
function hint(key) {
  return h('small', { class: 'hint', id: newId() }, t(key));
}

/** A required text field, e.g. the name. Also { focus() }, which selects its text. */
export function textField(name, actions, { multiline = false } = {}) {
  const input = multiline
    ? h('textarea', { name, rows: 3 })
    : h('input', { name, type: 'text', autocomplete: 'off', required: true });
  input.addEventListener('change', () => actions.change({ [name]: input.value }));
  return {
    element: labelled(t(`field.${name}`), input),
    update: (node) => show(input, node[name] ?? ''),
    focus() {
      input.focus();
      input.select();
    },
  };
}

/** A multi-line text field that takes one line ("+ Label") while empty, e.g. the description. */
export function optionalTextField(name, actions) {
  const field = textField(name, actions, { multiline: true });
  const { element, sync } = collapsible(t(`field.${name}`), field.element);
  return {
    element,
    update(node) {
      field.update(node);
      sync(!node[name]);
    },
  };
}

/** A number of at least 0, with a hint; emptied, it saves nothing. Shown only for Nodes `when` accepts, if given. */
export function numberField(name, step, actions, { when } = {}) {
  const note = hint(`field.${name}.hint`);
  const input = h('input', { name, type: 'number', min: 0, step, inputmode: 'decimal', 'aria-describedby': note.id });
  input.addEventListener('change', () => actions.change({ [name]: input.value === '' ? undefined : Number(input.value) }));
  const element = labelled(t(`field.${name}`), input, note);
  return {
    element,
    update(node) {
      if (when) element.hidden = !when(node);
      show(input, node[name] ?? '');
    },
  };
}

/**
 * A Role's Position share, kept as a fraction (0.5) but shown and typed as a
 * percentage (50 %), as in the tables. Text the tables would refuse is put back.
 */
export function fteField(actions) {
  const note = hint('field.fte.hint');
  const input = h('input', { id: newId(), name: 'fte', type: 'number', min: 0, step: 'any', inputmode: 'decimal', 'aria-describedby': note.id });
  let saved;
  input.addEventListener('change', () => {
    const read = fteFromPercentText(input.value);
    if (read) actions.change({ fte: read.value });
    else input.value = percentFromFte(saved);
  });
  return {
    element: h(
      'div',
      { class: 'field' },
      h('label', { for: input.id }, t('field.fte')),
      h('span', { class: 'with-unit' }, input, ' ', t('tables.percentSign')),
      note,
    ),
    update(node) {
      saved = node.fte;
      show(input, percentFromFte(node.fte));
    },
  };
}

/** An optional one-line text field with a hint, e.g. a Course's code; `attrs` go on the input (e.g. maxlength). */
export function hintedTextField(name, actions, attrs = {}) {
  const note = hint(`field.${name}.hint`);
  const input = h('input', { name, type: 'text', autocomplete: 'off', 'aria-describedby': note.id, ...attrs });
  input.addEventListener('change', () => actions.change({ [name]: input.value.trim() }));
  return {
    element: labelled(t(`field.${name}`), input, note),
    update: (node) => show(input, node[name] ?? ''),
  };
}

/** A Variant's Programme (#43): required, so the list has no "none". */
export function programmeField(actions) {
  const note = hint('variant.programme.hint');
  const select = h('select', { name: 'programme', 'aria-describedby': note.id });
  select.addEventListener('change', () => actions.change({ programme: select.value }));
  return {
    element: labelled(t('variant.programme'), select, note),
    update(node, scenario) {
      const programmes = scenario.nodes.filter((p) => p.kind === 'programme');
      fillSelect(select, programmes.map((p) => ({ value: p.id, label: nodeLabel(scenario, p) })), node.programme ?? '');
    },
  };
}
