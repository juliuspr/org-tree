// Reading a Job description or Mandate: a modal page for the Job description of a Role's type
// or the Mandate of a Body's type, from the Node card. Read-only, so it works in every build.
import { h } from '../dom.js';
import { TYPE_LISTS, nodesOfSameType, typeDocumentOf } from '../model/index.js';
import { t } from '../strings.js';
import { open } from './scenario-dialogs.js';

let nextId = 0;

/** Whether `node`'s type has a Job description or Mandate with text or a link to read. */
export function hasTypeDocument(scenario, node) {
  const doc = typeDocumentOf(scenario, node);
  return Boolean(doc?.text || doc?.url);
}

/** Open the Job description or Mandate of `node`'s type; resolves once it is closed. */
export async function readTypeDocument(scenario, node) {
  const doc = typeDocumentOf(scenario, node);
  if (!doc) return;
  const { documentField: name, typeField } = TYPE_LISTS[node.kind];
  const n = ++nextId;
  const paragraphs = (doc.text ?? '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const dialog = h(
    'dialog',
    { class: 'document-dialog', 'aria-labelledby': `document-title-${n}` },
    h(
      'article',
      {},
      h(
        'header',
        {},
        h('p', { class: 'document-kind' }, t(`field.${name}`)),
        h('h1', { id: `document-title-${n}` }, node[typeField]),
        h('p', { class: 'document-applies' }, t(`document.appliesTo.${node.kind}`, { count: nodesOfSameType(scenario, node) })),
      ),
      paragraphs.length > 0 && h('div', { class: 'document-text' }, ...paragraphs.map((p) => h('p', {}, p))),
      doc.url && h('a', { class: 'document-link', href: doc.url, target: '_blank', rel: 'noopener noreferrer' }, t('document.open')),
      h('form', { method: 'dialog', class: 'dialog-actions' }, h('button', { class: 'primary', autofocus: true }, t('document.close'))),
    ),
  );
  // A click on the backdrop (outside the page) closes it, as Esc does.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close('');
  });
  await open(dialog);
}
