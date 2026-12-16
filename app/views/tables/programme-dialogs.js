// The New Programme and Delete Programme dialogs of the Programme ledger. They
// follow the Scenario dialogs (see ../scenario-dialogs.js): built when needed,
// opened with showModal(), removed once closed. Nothing is created or deleted
// here: each asks, and resolves to the answer for the caller to commit.
import { h } from '../../dom.js';
import { countFromText, programmeGroupOfStudieleder, programutvalgBodies, studieledere, typeListOf } from '../../model/index.js';
import { t } from '../../strings.js';
import { open } from '../scenario-dialogs.js';

let nextId = 0;

/**
 * Ask for a new Programme's details. `studieleder` is the id of the
 * Studieleder to start with (the one whose section "+ Programme" was pressed
 * in), and the Programme group is prefilled with the one that Studieleder is
 * Responsible for; choosing another Studieleder changes the Programme group
 * to theirs. Resolves to { name, programmeType, students, group,
 * studieleder, programutvalg } (the last three Node ids or null, students a
 * number or null), or null if cancelled (Cancel or Esc).
 */
export async function askNewProgramme(scenario, { studieleder = null } = {}) {
  const n = ++nextId;
  const id = (field) => `new-programme-${field}-${n}`;
  const field = (field, label, input) => [h('label', { for: id(field) }, label), input];
  const none = h('option', { value: '' }, t('tables.none'));
  const options = (nodes, selected) => nodes.map((node) => h('option', { value: node.id, selected: node.id === selected }, node.name));

  const name = h('input', { id: id('name'), name: 'name', required: true, pattern: '.*\\S.*', autocomplete: 'off', autofocus: true });
  const type = h('select', { id: id('type'), name: 'type', required: true }, options(typeListOf(scenario, 'programme').map((value) => ({ id: value, name: value }))));
  const students = h('input', { id: id('students'), name: 'students', type: 'number', min: 0, step: 1 });
  const leaders = h('select', { id: id('studieleder'), name: 'studieleder' }, h('option', { value: '' }, t('tables.none')), options(studieledere(scenario), studieleder));
  const utvalg = h('select', { id: id('programutvalg'), name: 'programutvalg' }, none, options(programutvalgBodies(scenario)));
  const groups = (scenario.nodes ?? []).filter((node) => node.kind === 'programme_group');
  const group = h('select', { id: id('group'), name: 'group' }, h('option', { value: '' }, t('tables.none')), options(groups, programmeGroupOfStudieleder(scenario, studieleder)?.id));
  // The Studieleder and Programutvalg are ignored while a Programme group is chosen (its own apply).
  const syncParties = () => {
    leaders.disabled = utvalg.disabled = group.value !== '';
  };
  let groupTouched = false; // a Programme group the user chose is not replaced by the Studieleder's
  leaders.addEventListener('change', () => {
    if (!groupTouched) group.value = programmeGroupOfStudieleder(scenario, leaders.value)?.id ?? '';
    syncParties();
  });
  group.addEventListener('change', () => {
    groupTouched = true;
    syncParties();
  });
  syncParties();

  const dialog = h(
    'dialog',
    { class: 'scenario-dialog', 'aria-labelledby': id('title') },
    h(
      'form',
      { method: 'dialog' },
      h('h1', { id: id('title') }, t('tables.programme.new.title')),
      field('name', t('tables.programme.new.name'), name),
      field('type', t('tables.programme.new.type'), type),
      field('students', t('tables.programme.new.students'), students),
      field('studieleder', t('tables.programme.new.studieleder'), leaders),
      field('programutvalg', t('tables.programme.new.programutvalg'), utvalg),
      field('group', t('tables.programme.new.group'), group),
      h('p', { class: 'dialog-hint' }, t('tables.programme.new.groupHint')),
      h(
        'div',
        { class: 'dialog-actions' },
        h('button', { type: 'button', onclick: () => dialog.close('') }, t('picker.cancel')),
        h('button', { value: 'add', class: 'primary' }, t('tables.programme.new.submit')),
      ),
    ),
  );
  if ((await open(dialog)) !== 'add') return null;
  return {
    name: name.value.trim(),
    programmeType: type.value,
    students: countFromText(students.value)?.value ?? null,
    group: group.value || null,
    studieleder: group.value ? null : leaders.value || null,
    programutvalg: group.value ? null : utvalg.value || null,
  };
}

/**
 * Ask whether to delete the Programme `programme`, which has `relationships`
 * Relationships (that go with it) and is used by the Pathways listed in
 * `pathways` (lines of text; it is taken out of them). Its Variants, named in `variants`
 * (a list of names), are deleted with it, and so are the Areas it is the only member of,
 * labelled in `areas`. Resolves to true to delete.
 */
export async function confirmDeleteProgramme(programme, relationships, pathways = [], variants = [], areas = []) {
  const n = ++nextId;
  const dialog = h(
    'dialog',
    { class: 'scenario-dialog', 'aria-labelledby': `delete-programme-title-${n}`, 'aria-describedby': `delete-programme-text-${n}` },
    h(
      'form',
      { method: 'dialog' },
      h('h1', { id: `delete-programme-title-${n}` }, t('tables.programme.delete.title', { name: programme.name })),
      h('p', { id: `delete-programme-text-${n}` }, t('tables.programme.delete.explain', { count: relationships })),
      ...(variants.length > 0 ? [h('p', {}, t('variant.deleteWithProgramme', { name: programme.name, variants }))] : []),
      ...(pathways.length > 0 ? [h('p', {}, t('edit.deleteUsedByPathways', { name: programme.name, pathways }))] : []),
      ...(areas.length > 0 ? [h('p', {}, t('edit.deleteEmptiesAreas', { name: programme.name, areas }))] : []),
      h(
        'div',
        { class: 'dialog-actions' },
        h('button', { value: 'cancel', autofocus: true }, t('picker.cancel')),
        h('button', { value: 'delete', class: 'danger' }, t('tables.programme.delete.confirm')),
      ),
    ),
  );
  return (await open(dialog)) === 'delete';
}
