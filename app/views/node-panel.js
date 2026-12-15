// The side panel for one Node, opened by the node editor (node-editor.js):
// its name, description and the fields of its kind. Each change goes to `actions`.
import { h } from '../dom.js';
import { TYPE_LISTS, hasTeachers, nodeLabel, nodesOfSameType, typeDocumentOf, typeListOf } from '../model/index.js';
import { t } from '../strings.js';
import { collapsible } from './collapsible.js';

let nextPanel = 0;

/**
 * The side panel for one Node. Fields save when they change (on blur or
 * Enter), not on every keystroke. Returns { element, update, focusName }.
 */
export function createNodePanel(node, scenario, actions) {
  const n = ++nextPanel;
  const fields = []; // { input, read: (node, scenario) => value }
  const syncs = []; // (node, scenario) => void, for what depends on more than one field
  const collapsibles = []; // { sync, isEmpty: (node, scenario) => boolean }
  const optional = (label, content, isEmpty) => {
    const { element, sync } = collapsible(label, content);
    collapsibles.push({ sync, isEmpty });
    return element;
  };
  const field = (label, input, read, hint) => {
    input.id = `node-${n}-${fields.length}`;
    const wrapper = h('div', { class: 'field' }, h('label', { for: input.id }, label), input, hint);
    fields.push({ input, read, wrapper });
    return wrapper;
  };

  const text = (name, read, { multiline = false, type = 'text' } = {}) => {
    const input = multiline ? h('textarea', { name, rows: 3 }) : h('input', { name, type, autocomplete: 'off', required: true });
    input.addEventListener('change', () => actions.change({ [name]: input.value }));
    return field(t(`field.${name}`), input, read);
  };
  const optionalText = (name, read) =>
    optional(t(`field.${name}`), text(name, read, { multiline: true }), (node) => !read(node));

  const number = (name, step, { when } = {}) => {
    const hint = h('small', { class: 'hint', id: `node-${n}-${name}-hint` }, t(`field.${name}.hint`));
    const input = h('input', { name, type: 'number', min: 0, step, inputmode: 'decimal', 'aria-describedby': hint.id });
    input.addEventListener('change', () =>
      actions.change({ [name]: input.value === '' ? undefined : Number(input.value) }),
    );
    const wrapper = field(t(`field.${name}`), input, (node) => node[name] ?? '', hint);
    if (when) fields.at(-1).when = when;
    return wrapper;
  };

  // An optional one-line text field with a hint, e.g. a Course's code.
  const hintedText = (name) => {
    const hint = h('small', { class: 'hint', id: `node-${n}-${name}-hint` }, t(`field.${name}.hint`));
    const input = h('input', { name, type: 'text', autocomplete: 'off', 'aria-describedby': hint.id });
    input.addEventListener('change', () => actions.change({ [name]: input.value.trim() }));
    return field(t(`field.${name}`), input, (node) => node[name] ?? '', hint);
  };

  // The Job description or Mandate of a Node's type (see TYPE_LISTS): text and/or link, saved
  // together for the type, so every Node of it shares them. Without a type there is nothing to
  // write it for, and the section says so.
  const typeDocumentFields = (kind) => {
    const { documentField: name, typeField } = TYPE_LISTS[kind];
    const textInput = h('textarea', { name: `${name}-text`, rows: 4 });
    const urlInput = h('input', {
      name: `${name}-url`,
      type: 'url',
      placeholder: 'https://',
      autocomplete: 'off',
      autocorrect: 'off',
      autocapitalize: 'none',
      spellcheck: 'false',
    });
    const save = () => actions.changeTypeDocument({ text: textInput.value, url: urlInput.value });
    textInput.addEventListener('change', save);
    urlInput.addEventListener('change', save);
    const link = h('a', { target: '_blank', rel: 'noopener noreferrer' }, t('edit.openLink'));
    const read = (key) => (node, scenario) => typeDocumentOf(scenario, node)?.[key] ?? '';
    fields.push({ input: link, read: read('url'), link: true });
    const shared = h('small', { class: 'hint' });
    const noType = h('p', { class: 'hint' }, t(`document.needsType.${kind}`));
    const section = optional(
      t(`field.${name}`),
      h(
        'fieldset',
        {},
        h('legend', {}, t(`field.${name}`)),
        field(t('field.text'), textInput, read('text')),
        field(t('field.url'), urlInput, read('url'), link),
        shared,
      ),
      (node, scenario) => !typeDocumentOf(scenario, node),
    );
    syncs.push((node, scenario) => {
      const typed = Boolean(node[typeField]);
      section.hidden = !typed;
      noType.hidden = typed;
      shared.textContent = typed ? t(`document.shared.${kind}`, { count: nodesOfSameType(scenario, node), type: node[typeField] }) : '';
    });
    return h('div', {}, section, noType);
  };

  // The type of a Node of kind `kind` (see TYPE_LISTS): pick one from the
  // Scenario's list, or add a new one behind "+ New", which swaps the select
  // for a text field on the same line. An optional type's list starts with "none".
  const typeFields = (kind) => {
    const { typeField: name, required } = TYPE_LISTS[kind];
    const select = h('select', { name, id: `node-${n}-${name}` });
    select.addEventListener('change', () => actions.change({ [name]: select.value }));
    fields.push({ input: select, read: (node) => node[name] ?? '', options: { kind, optional: !required } });
    const label = t(`edit.newType.${kind}`);
    const newType = h('input', { name: `new-${name}`, type: 'text', autocomplete: 'off', placeholder: label });
    newType.id = `node-${n}-new-${name}`;

    const showNew = h('button', { type: 'button', title: label }, t('edit.showNewType'));
    const pickRow = h('div', { class: 'inline-add' }, select, showNew);
    const newForm = h(
      'form',
      { class: 'inline-add', hidden: true },
      h('label', { for: newType.id, class: 'visually-hidden' }, label),
      newType,
      h('button', { type: 'submit' }, t('edit.addType')),
      h('button', { type: 'button', onclick: () => adding(false) }, t('edit.cancel')),
    );
    const adding = (on) => {
      pickRow.hidden = on;
      newForm.hidden = !on;
      newType.value = '';
      (on ? newType : select).focus();
    };
    showNew.addEventListener('click', () => adding(true));
    newType.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation(); // don't also close the panel
        adding(false);
      }
    });
    newForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!newType.value.trim()) return;
      actions.addType(newType.value);
      adding(false);
    });
    return h('div', { class: 'field' }, h('label', { for: select.id }, t(`field.${name}`)), pickRow, newForm);
  };

  // A Variant's Programme (#43): required, so the list has no "none".
  const programmeField = () => {
    const hint = h('small', { class: 'hint', id: `node-${n}-programme-hint` }, t('variant.programme.hint'));
    const select = h('select', { name: 'programme', 'aria-describedby': hint.id });
    select.addEventListener('change', () => actions.change({ programme: select.value }));
    const wrapper = field(t('variant.programme'), select, (node) => node.programme ?? '', hint);
    fields.at(-1).choices = (scenario) =>
      scenario.nodes.filter((p) => p.kind === 'programme').map((p) => ({ value: p.id, label: nodeLabel(scenario, p) }));
    return wrapper;
  };

  const kindFields = {
    role: () => [
      typeFields('role'),
      number('fte', 'any'),
      number('headcount', 1),
      number('teachers', 1, { when: hasTeachers }),
      typeDocumentFields('role'),
    ],
    body: () => [typeFields('body'), typeDocumentFields('body')],
    programme: () => [typeFields('programme'), number('students', 1)],
    unit: () => [typeFields('unit')],
    variant: () => [programmeField()],
    course: () => [hintedText('code')],
  };

  const heading = h('h2', {}, t(`kind.${node.kind}`));
  const element = h(
    'aside',
    { class: 'side-panel edit-only', 'aria-label': t('edit.panel') },
    h(
      'header',
      {},
      heading,
      h('button', { type: 'button', class: 'close', onclick: actions.close, 'aria-label': t('edit.close'), title: t('edit.close') }, '×'),
    ),
    h(
      'div',
      { class: 'fields' },
      text('name', (node) => node.name ?? ''),
      optionalText('description', (node) => node.description ?? ''),
      ...(kindFields[node.kind]?.() ?? []),
    ),
    h('button', { type: 'button', class: 'danger', onclick: actions.remove }, t('edit.delete')),
  );

  function update(node, scenario) {
    for (const { input, read, options, choices, link, when, wrapper } of fields) {
      if (when) wrapper.hidden = !when(node);
      const value = read(node, scenario);
      if (link) {
        input.hidden = value === '';
        input.href = value || '#';
        continue;
      }
      if (options) {
        // A value missing from the list (invalid data) is still shown, so it isn't lost.
        const types = typeListOf(scenario, options.kind);
        const values = types.includes(value) || value === '' ? types : [value, ...types];
        input.replaceChildren(
          ...(options.optional ? [h('option', { value: '' }, t('edit.noType'))] : []),
          ...values.map((v) => h('option', { value: v }, v)),
        );
      }
      if (choices) {
        // A value missing from the list (invalid data) is still shown, so it isn't lost.
        const list = choices(scenario);
        const all = list.some((c) => c.value === value) ? list : [{ value, label: value }, ...list];
        input.replaceChildren(...all.map((c) => h('option', { value: c.value }, c.label)));
      }
      if (input !== document.activeElement) input.value = value;
    }
    for (const { sync, isEmpty } of collapsibles) sync(isEmpty(node, scenario));
    for (const sync of syncs) sync(node, scenario);
  }
  update(node, scenario);

  return {
    element,
    update,
    focusName() {
      const name = fields[0].input;
      name.focus();
      name.select();
    },
  };
}
