// An optional field that takes one line while empty: a "+ Label" button that
// opens it. Once it has a value it stays open; emptied and left, it closes again.
import { h } from '../dom.js';
import { t } from '../strings.js';

/**
 * @param {string} label    the field's name, shown as "+ label"
 * @param {Element} content the field itself, shown once opened
 * Returns { element, sync(isEmpty) }: call sync with whether the saved value is empty.
 */
export function collapsible(label, content) {
  const add = h('button', { type: 'button', class: 'add-field' }, t('edit.addField', { field: label }));
  const element = h('div', { class: 'collapsible' }, add, content);
  const inputs = () => [...content.querySelectorAll('input, textarea')];
  let opened = false;
  let empty = true;

  const show = () => {
    const collapsed = empty && !opened && !content.contains(document.activeElement);
    add.hidden = !collapsed;
    content.hidden = collapsed;
  };
  add.addEventListener('click', () => {
    opened = true;
    show();
    inputs()[0]?.focus();
  });
  content.addEventListener('focusout', (event) => {
    if (content.contains(event.relatedTarget)) return;
    opened = false;
    empty = inputs().every((input) => input.value.trim() === '');
    show();
  });

  return {
    element,
    sync(isEmpty) {
      empty = isEmpty;
      show();
    },
  };
}
