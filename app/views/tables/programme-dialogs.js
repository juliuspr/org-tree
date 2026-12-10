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
  const none = h('option', { value: '' }, t('tables.programme.new.none'));
  const options = (nodes, selected) => nodes.map((node) => h('option', { value: node.id, selected: node.id === selected }, node.name));

  const name = h('input', { id: id('name'), name: 'name', required: true, pattern: '.*\\S.*', autocomplete: 'off', autofocus: true });
  const type = h('select', { id: id('type'), name: 'type' }, options(typeListOf(scenario, 'programme').map((value) => ({ id: value, name: value }))));
  const students = h('input', { id: id('students'), name: 'students', type: 'number', min: 0, step: 1 });
  const leaders = h('select', { id: id('studieleder'), name: 'studieleder' }, h('option', { value: '' }, t('tables.programme.new.none')), options(studieledere(scenario), studieleder));
  const utvalg = h('select', { id: id('programutvalg'), name: 'programutvalg' }, none, options(programutvalgBodies(scenario)));
  const groups = (scenario.nodes ?? []).filter((node) => node.kind === 'programme_group');
  const group = h('select', { id: id('group'), name: 'group' }, h('option', { value: '' }, t('tables.programme.new.none')), options(groups, programmeGroupOfStudieleder(scenario, studieleder)?.id));
  leaders.addEventListener('change', () => {
    group.value = programmeGroupOfStudieleder(scenario, leaders.value)?.id ?? '';
  });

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
    studieleder: leaders.value || null,
    programutvalg: utvalg.value || null,
  };
}

/**
 * Ask whether to delete the Programme `programme`, which has `relationships`
 * Relationships (that go with it). Resolves to true to delete.
 */
export async function confirmDeleteProgramme(programme, relationships) {
  const n = ++nextId;
  const dialog = h(
    'dialog',
    { class: 'scenario-dialog', 'aria-labelledby': `delete-programme-title-${n}`, 'aria-describedby': `delete-programme-text-${n}` },
    h(
      'form',
      { method: 'dialog' },
      h('h1', { id: `delete-programme-title-${n}` }, t('tables.programme.delete.title', { name: programme.name })),
      h('p', { id: `delete-programme-text-${n}` }, t('tables.programme.delete.explain', { count: relationships })),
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
