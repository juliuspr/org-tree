// The Job description or Mandate of a Node's type (see TYPE_LISTS), in the
// Node panel: text and/or link, saved together for the type, so every Node of
// it shares them. Without a type there is nothing to write it for, and the
// section says so. Returns { element, update(node, scenario) } (see node-fields.js).
import { h } from '../dom.js';
import { TYPE_LISTS, nodesOfSameType, typeDocumentOf } from '../model/index.js';
import { t } from '../strings.js';
import { collapsible } from './collapsible.js';
import { labelled, show } from './node-fields.js';

/** `actions.changeTypeDocument({ text, url })` saves it for the Node's type. */
export function typeDocumentField(kind, actions) {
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
  const shared = h('small', { class: 'hint' });
  const noType = h('p', { class: 'hint' }, t(`document.needsType.${kind}`));
  const { element: section, sync } = collapsible(
    t(`field.${name}`),
    h(
      'fieldset',
      {},
      h('legend', {}, t(`field.${name}`)),
      labelled(t('field.text'), textInput),
      labelled(t('field.url'), urlInput, link),
      shared,
    ),
  );

  return {
    element: h('div', {}, section, noType),
    update(node, scenario) {
      const doc = typeDocumentOf(scenario, node);
      const url = doc?.url ?? '';
      show(textInput, doc?.text ?? '');
      show(urlInput, url);
      link.hidden = url === '';
      link.href = url || '#';
      sync(!doc);
      const typed = Boolean(node[typeField]);
      section.hidden = !typed;
      noType.hidden = typed;
      shared.textContent = typed ? t(`document.shared.${kind}`, { count: nodesOfSameType(scenario, node), type: node[typeField] }) : '';
    },
  };
}
