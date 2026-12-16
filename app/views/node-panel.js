// The side panel for one Node, opened by the node editor (node-editor.js):
// its name, description and the fields of its kind. Each field is a module
// of its own (node-fields.js, node-type-field.js, node-type-document-field.js)
// and saves through `actions` when it changes.
import { h } from '../dom.js';
import { hasTeachers } from '../model/index.js';
import { t } from '../strings.js';
import { fteField, hintedTextField, numberField, optionalTextField, programmeField, textField } from './node-fields.js';
import { typeDocumentField } from './node-type-document-field.js';
import { typeField } from './node-type-field.js';

/** The fields of each Node kind, after the name and description. */
const KIND_FIELDS = {
  role: (actions) => [
    typeField('role', actions),
    fteField(actions),
    numberField('headcount', 1, actions),
    numberField('teachers', 1, actions, { when: hasTeachers }),
    typeDocumentField('role', actions),
  ],
  body: (actions) => [typeField('body', actions), typeDocumentField('body', actions)],
  programme: (actions) => [typeField('programme', actions), numberField('students', 1, actions)],
  unit: (actions) => [typeField('unit', actions)],
  variant: (actions) => [programmeField(actions), hintedTextField('initials', actions, { maxlength: 2 })],
  course: (actions) => [hintedTextField('code', actions)],
};

/**
 * The side panel for one Node. Fields save when they change (on blur or
 * Enter), not on every keystroke.
 * `actions`: change(fields), addType(name), changeTypeDocument({ text, url }), remove(), close().
 * Returns { element, update(node, scenario), focusName() }.
 */
export function createNodePanel(node, scenario, actions) {
  const name = textField('name', actions);
  const fields = [name, optionalTextField('description', actions), ...(KIND_FIELDS[node.kind]?.(actions) ?? [])];

  const element = h(
    'aside',
    { class: 'side-panel edit-only', 'aria-label': t('edit.panel') },
    h(
      'header',
      {},
      h('h2', {}, t(`kind.${node.kind}`)),
      h('button', { type: 'button', class: 'close', onclick: actions.close, 'aria-label': t('edit.close'), title: t('edit.close') }, '×'),
    ),
    h('div', { class: 'fields' }, ...fields.map((field) => field.element)),
    h('button', { type: 'button', class: 'danger', onclick: actions.remove }, t('edit.delete')),
  );

  function update(node, scenario) {
    for (const field of fields) field.update(node, scenario);
  }
  update(node, scenario);

  return { element, update, focusName: name.focus };
}
