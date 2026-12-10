// The warning before deleting a Programme group (#26): what goes with it
// (its Relationships, its place in Pathways), that its Programmes stay where
// they are, and a checkbox to copy each Responsible for onto its Programmes.
import { h } from '../dom.js';
import { programmesOf } from '../model/index.js';
import { t } from '../strings.js';

let nextId = 0;

/**
 * Ask whether to delete the Programme group `group`. `relationships` lists the
 * lines of text for its Relationships, `pathways` for the Pathways using it.
 * Resolves to { copyResponsibleFor } to delete, or null if cancelled.
 */
export function confirmDeleteProgrammeGroup(scenario, group, { relationships, pathways }) {
  const n = ++nextId;
  const programmes = programmesOf(scenario, group.id).length;
  const copyable = programmes > 0 && scenario.relationships.some((r) => r.type === 'responsible_for' && r.to === group.id);
  const copy = h('input', { type: 'checkbox', id: `group-copy-${n}`, name: 'copy' });
  const dialog = h(
    'dialog',
    { class: 'scenario-dialog', 'aria-labelledby': `group-delete-title-${n}` },
    h(
      'form',
      { method: 'dialog' },
      h('h1', { id: `group-delete-title-${n}` }, t('group.delete.title', { name: group.name })),
      h('p', {}, t('group.delete.programmes', { count: programmes })),
      ...(relationships.length > 0
        ? [h('p', {}, t('group.delete.relationships', { count: relationships.length })), h('ul', { class: 'group-delete-relationships' }, ...relationships.map((line) => h('li', {}, line)))]
        : []),
      ...(pathways.length > 0 ? [h('p', {}, t('edit.deleteUsedByPathways', { name: group.name, pathways }))] : []),
      ...(copyable ? [h('label', { for: `group-copy-${n}` }, copy, ' ', t('group.delete.copy'))] : []),
      h(
        'div',
        { class: 'dialog-actions' },
        h('button', { value: 'cancel', autofocus: true }, t('picker.cancel')),
        h('button', { value: 'delete', class: 'danger' }, t('group.delete.confirm')),
      ),
    ),
  );
  document.body.append(dialog);
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => {
      const deleted = dialog.returnValue === 'delete';
      const copyResponsibleFor = copy.checked;
      dialog.remove();
      resolve(deleted ? { copyResponsibleFor } : null);
    });
    dialog.showModal();
  });
}
