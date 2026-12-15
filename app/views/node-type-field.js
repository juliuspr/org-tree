// The type of a Node of kind `kind` (see TYPE_LISTS), in the Node panel: pick
// one from the Scenario's list, or add a new one behind "+ New", which swaps
// the select for a text field on the same line. An optional type's list starts
// with "none". Returns { element, update(node, scenario) } (see node-fields.js).
import { h } from '../dom.js';
import { TYPE_LISTS, typeListOf } from '../model/index.js';
import { t } from '../strings.js';
import { fillSelect, newId } from './node-fields.js';

/** `actions.change` saves the choice; `actions.addType(name)` adds a new type and gives it to the Node. */
export function typeField(kind, actions) {
  const { typeField: name, required } = TYPE_LISTS[kind];
  const select = h('select', { name, id: newId() });
  select.addEventListener('change', () => actions.change({ [name]: select.value }));
  const label = t(`edit.newType.${kind}`);
  const newType = h('input', { name: `new-${name}`, type: 'text', autocomplete: 'off', placeholder: label, id: newId() });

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

  return {
    element: h('div', { class: 'field' }, h('label', { for: select.id }, t(`field.${name}`)), pickRow, newForm),
    update(node, scenario) {
      const types = typeListOf(scenario, kind).map((type) => ({ value: type, label: type }));
      fillSelect(select, types, node[name] ?? '', { none: required ? undefined : t('edit.noType') });
    },
  };
}
