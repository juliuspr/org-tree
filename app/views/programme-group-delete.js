// The warning before deleting a Programme group (#26): what goes with it
// (its Relationships, its place in Pathways), that its Programmes stay where
// they are, and a checkbox to copy each Responsible for onto its Programmes.
import { h } from '../dom.js';
import { programmesOf } from '../model/index.js';
import { t } from '../strings.js';
import { open } from './scenario-dialogs.js';

let nextId = 0;

/**
 * Ask whether to delete the Programme group `group`. `relationships` lists the
 * lines of text for its Relationships, `pathways` for the Pathways using it, `areas`
 * the labels of the Areas it leaves without members.
 * Resolves to { copyResponsibleFor } to delete, or null if cancelled.
 */
export async function confirmDeleteProgrammeGroup(scenario, group, { relationships, pathways, areas = [] }) {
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
      h('h1', { id: `group-delete-title-${n}` }, t('programmeGroup.delete.title', { name: group.name })),
      h('p', {}, t('programmeGroup.delete.programmes', { count: programmes })),
      ...(relationships.length > 0
        ? [h('p', {}, t('programmeGroup.delete.relationships', { count: relationships.length })), h('ul', { class: 'group-delete-relationships' }, ...relationships.map((line) => h('li', {}, line)))]
        : []),
      ...(pathways.length > 0 ? [h('p', {}, t('edit.deleteUsedByPathways', { name: group.name, pathways }))] : []),
      ...(areas.length > 0 ? [h('p', {}, t('edit.deleteEmptiesAreas', { name: group.name, areas }))] : []),
      ...(copyable ? [h('label', { for: `group-copy-${n}` }, copy, ' ', t('programmeGroup.delete.copy'))] : []),
      h(
        'div',
        { class: 'dialog-actions' },
        h('button', { value: 'cancel', autofocus: true }, t('picker.cancel')),
        h('button', { value: 'delete', class: 'danger' }, t('programmeGroup.delete.confirm')),
      ),
    ),
  );
  const returned = await open(dialog);
  return returned === 'delete' ? { copyResponsibleFor: copy.checked } : null;
}
