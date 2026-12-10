// Modal dialogs for managing Scenarios from the picker: asking for a
// Scenario's name and description, and confirming a delete. Each dialog is
// built when needed, opened with showModal(), and removed once closed.
import { h } from '../dom.js';
import { t } from '../strings.js';

let nextId = 0;

/** Open `dialog` modally; resolve with its returnValue ('' if dismissed). */
export function open(dialog) {
  document.body.append(dialog);
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => {
      const value = dialog.returnValue;
      dialog.remove();
      resolve(value);
    });
    dialog.showModal();
  });
}

/**
 * Ask for a Scenario's name and description.
 * Resolves to { name, description }, or null if cancelled.
 */
export async function askScenarioDetails({ title, submit, name = '', description = '' }) {
  const n = ++nextId;
  const nameInput = h('input', {
    id: `scenario-name-${n}`,
    name: 'name',
    required: true,
    autocomplete: 'off',
    value: name,
    autofocus: true,
  });
  const descriptionInput = h('textarea', { id: `scenario-description-${n}`, name: 'description', rows: 3 });
  descriptionInput.value = description;

  const dialog = h(
    'dialog',
    { class: 'scenario-dialog', 'aria-labelledby': `scenario-dialog-title-${n}` },
    h(
      'form',
      { method: 'dialog' },
      h('h1', { id: `scenario-dialog-title-${n}` }, title),
      h('label', { for: nameInput.id }, t('picker.fieldName')),
      nameInput,
      h('label', { for: descriptionInput.id }, t('picker.fieldDescription')),
      descriptionInput,
      h(
        'div',
        { class: 'dialog-actions' },
        h('button', { type: 'button', onclick: () => dialog.close('') }, t('picker.cancel')),
        h('button', { value: 'save', class: 'primary' }, submit),
      ),
    ),
  );
  if ((await open(dialog)) !== 'save') return null;
  return { name: nameInput.value.trim(), description: descriptionInput.value.trim() };
}

/** Ask whether to delete the Scenario named `name`. Resolves to true to delete. */
export async function confirmDeleteScenario(name) {
  const n = ++nextId;
  const dialog = h(
    'dialog',
    {
      class: 'scenario-dialog',
      'aria-labelledby': `delete-title-${n}`,
      'aria-describedby': `delete-text-${n}`,
    },
    h(
      'form',
      { method: 'dialog' },
      h('h1', { id: `delete-title-${n}` }, t('picker.deleteTitle', { name })),
      h('p', { id: `delete-text-${n}` }, t('picker.deleteExplain')),
      h(
        'div',
        { class: 'dialog-actions' },
        h('button', { value: 'cancel', autofocus: true }, t('picker.cancel')),
        h('button', { value: 'delete', class: 'danger' }, t('picker.delete')),
      ),
    ),
  );
  return (await open(dialog)) === 'delete';
}
