// The Programme ledger table: one row per Programme in a section per
// Studieleder (see model/tables/ledger.js). A Programme's name and students
// and a Studieleder's FTE share are editable cells; a Studieleder's name is a
// link to its Role sheet, where it is edited. A Programme group is a row of
// its own above its Programmes, and a Programme outside a group is styled as
// such a heading row itself; a grouped Programme shows its Programutvalg "via"
// the Programme group. The Fagkontakter that Advise the Studieleder share one cell merged across its
// rows; their FTE share is listed, not summed (ADR 0006). A Fagkontakt or
// Programkontakt is a link to its Role sheet with its FTE share as text: it is
// edited there.
import { h } from '../../dom.js';
import { nodeLabel, nodeType, programmeLedger, programutvalgBodies, studieledere } from '../../model/index.js';
import { typeTagAttrs } from '../../render/type-tone.js';
import { t } from '../../strings.js';
import { countCell, fteCell, nameCell, responsibleCell, sheetLink } from './cells.js';
import { deltaMarker, nodeNewMarker } from './delta.js';
import { figure, percent } from './format.js';

const COLUMNS = ['programme', 'students', 'studentsSum', 'studieleder', 'fte', 'perStudent', 'fagkontakter', 'contacts', 'moveStudieleder', 'programutvalg'];
const NUMERIC = new Set(['students', 'studentsSum', 'fte', 'perStudent']); // the contacts columns are lists of names

/** The ledger of `ctx.scenario`; `ctx` is { scenario, editable, update, refresh } (see cells.js). */
export function renderLedger(ctx) {
  const { sections, totals } = programmeLedger(ctx.scenario);
  const sums = [t('tables.ledger.sums'), totals.students, null, null, percent(totals.fte), null, percent(totals.fagkontaktFte), percent(totals.programkontaktFte), null, null];
  return h(
    'div',
    {},
    h('h2', { class: 'table-title' }, t('tables.ledger.title')),
    h('p', { class: 'table-note' }, t('tables.ledger.note')),
    h(
      'table',
      { class: 't' },
      h('thead', {}, h('tr', {}, COLUMNS.map((key) => h('th', { class: NUMERIC.has(key) ? 'n' : '' }, t(`tables.ledger.${key}`))))),
      h('tbody', {}, sections.flatMap((section) => sectionRows(ctx, section))),
      h('tfoot', {}, h('tr', {}, sums.map((value, i) => h('td', { class: NUMERIC.has(COLUMNS[i]) ? 'n' : '' }, value)))),
    ),
  );
}

/** The rows of one Studieleder. Its own figures are merged cells in the section's first row. */
function sectionRows(ctx, section) {
  const { studieleder } = section;
  const rows = section.rows.length === 0 ? [{ kind: 'empty' }] : section.rows;
  const merged = (class_, ...content) => h('td', { class: class_, rowspan: rows.length }, ...content);
  const own = {
    studentsSum: merged('n', h('b', {}, section.students), studieleder && deltaMarker(ctx, studieleder.id, 'students')),
    studieleder: merged('name', studieleder ? [h('div', { class: 'tagrow' }, h('span', { class: 'tag role' }, t('tables.ledger.roleTag')), h('span', typeTagAttrs(ctx.scenario, studieleder, 'tag role-type'), nodeType(ctx.scenario, studieleder)), sheetLink(ctx, studieleder)), addButton(ctx, studieleder)] : h('span', { class: 'muted' }, t('tables.ledger.noStudieleder'))),
    fte: merged('n', studieleder && [fteCell(ctx, studieleder), deltaMarker(ctx, studieleder.id, 'fte')].flat()),
    perStudent: merged('n', studieleder && figure(section.perStudent)),
    fagkontakter: merged(null, section.fagkontakter.map((f) => contact(ctx, f))),
  };
  const scope = (row) => (row.kind === 'group' ? `${studieleder?.id ?? ''}/` : ''); // a Programme group row shows in each section its Programmes are in
  return rows.map((row, i) => {
    const cell = (key, ...content) => h('td', { class: NUMERIC.has(key) ? 'n' : '' }, ...content);
    return h(
      'tr',
      { class: [i === 0 && 'section-start', heads(row) && 'sub', row.kind === 'programme' && !row.group && 'lone'].filter(Boolean).join(' ') || null },
      cell('programme', programmeCell(ctx, row)),
      cell('students', studentsCell(ctx, row)),
      i === 0 && own.studentsSum,
      i === 0 && own.studieleder,
      i === 0 && own.fte,
      i === 0 && own.perStudent,
      i === 0 && own.fagkontakter,
      // A group's contacts show on each of its Programmes.
      cell('contacts', row.kind === 'programme' && row.contacts.map((c) => contact(ctx, c))),
      cell('moveStudieleder', row.kind !== 'empty' && partyCell(ctx, row, 'studieleder', studieledere(ctx.scenario), scope(row))),
      cell('programutvalg', row.kind !== 'empty' && partyCell(ctx, row, 'programutvalg', programutvalgBodies(ctx.scenario), scope(row))),
    );
  });
}

/** A Fagkontakt or Programkontakt: a link to its Role sheet, its FTE share as text. */
const contact = (ctx, role) => h('div', { class: 'contact' }, sheetLink(ctx, role), ' ', percent(role.fte ?? 0), nodeNewMarker(ctx, role.id));

/** Whether `row` heads rows of its own: a Programme group, or a Programme outside one (a group of one). */
const heads = (row) => row.kind === 'group' || (row.kind === 'programme' && !row.group);

function programmeCell(ctx, row) {
  if (row.kind === 'empty') return h('span', { class: 'muted' }, t('tables.ledger.noProgrammes'));
  if (row.kind === 'group') return h('b', {}, nodeLabel(ctx.scenario, row.group));
  const { programme } = row;
  return h('div', { class: `tagrow${row.group ? ' in-group' : ''}` }, h('span', typeTagAttrs(ctx.scenario, programme, 'tag'), programme.programmeType), nameCell(ctx, programme), nodeNewMarker(ctx, programme.id), deleteButton(ctx, programme));
}

/** "+ Programme" under a Studieleder: opens the New Programme dialog with that Studieleder chosen. Not shown without a server. */
function addButton(ctx, studieleder) {
  if (!ctx.editable) return null;
  return h('button', { type: 'button', class: 'add-programme', 'data-add': studieleder.id, 'aria-label': t('tables.programme.addTo', { name: studieleder.name }), onclick: () => ctx.addProgramme(studieleder.id) }, t('tables.programme.add'));
}

/** The Delete button of a Programme row: asks first. Not shown without a server. */
function deleteButton(ctx, programme) {
  if (!ctx.editable) return null;
  return h('button', { type: 'button', class: 'delete-programme', 'aria-label': t('tables.programme.deleteOf', { name: programme.name }), onclick: () => ctx.deleteProgramme(programme.id) }, t('tables.programme.delete'));
}

function studentsCell(ctx, row) {
  if (row.kind !== 'programme') return null; // a Programme group's total would repeat the section sum beside it
  return countCell(ctx, row.programme, 'students', t('tables.studentsOf', { name: row.programme.name }));
}

/**
 * Who is Responsible for the row (`kind`: 'studieleder' | 'programutvalg'). A
 * Programme not in a Programme group has a select; one in a group shows who
 * the group's Responsible for gives it, "via" the group, and is changed on
 * the group's row, so a row edit never breaks up a group.
 */
function partyCell(ctx, row, kind, options, scope) {
  const current = row[kind];
  if (row.kind === 'programme' && row.group) {
    if (!current) return h('span', { class: 'muted' }, t('tables.noFigure'));
    const via = row[`${kind}Via`];
    return [current.name, via && h('span', { class: 'via' }, ` ${t('tables.via', { name: via.name })}`)];
  }
  const target = row.kind === 'group' ? row.group : row.programme;
  const label = t(`tables.responsibleOf.${kind}`, { name: nodeLabel(ctx.scenario, target) });
  return responsibleCell(ctx, target, kind, options, current, label, scope);
}
