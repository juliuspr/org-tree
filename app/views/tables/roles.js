// The Sheets tab: pick a Studieleder, Fagkontakt or Programkontakt and see its
// Role sheet (figures, Programmes and everyone it deals with, grouped by
// category, the Relationship that connects them on an i), or a Body and see
// its Body sheet (its members instead of FTE figures); see
// model/tables/role-sheet.js, body-sheet.js and sheet-list.js. The list has a
// collapsible section per Role type, then per Body type; what a viewer opens
// or closes stays so while the page is open. The Sheet is kept in the
// address (`sheet=<id>`, or `role=<id>` from older links), so a link to
// another Sheet is an ordinary link and a reload shows the same Sheet. FTE
// share, Undervisere and students are editable; "remove" on a Programme
// removes only this Node's Responsible for to it.
import { h } from '../../dom.js';
import { bodySheet, FAGKONTAKT, isResourceRole, nodeLabel, removeResponsibleFor, roleSheet, sheetList, STUDIELEDER } from '../../model/index.js';
import { typeTagAttrs } from '../../render/type-tone.js';
import { scenarioHash } from '../../route.js';
import { t } from '../../strings.js';
import { countCell, fteCell, nameCell } from './cells.js';
import { deltaMarker } from './delta.js';
import { figure, percent } from './format.js';

/**
 * The Sheets tab of `ctx.scenario`; `ctx` is { scenario, scenarioId, editable,
 * params, edit, update, refresh } (see cells.js and tables-view.js).
 */
export function renderRoles(ctx) {
  const sections = sheetList(ctx.scenario);
  const roles = sections.filter((section) => section.kind === 'role').flatMap((section) => section.nodes);
  const id = ctx.params?.sheet ?? ctx.params?.role;
  const body = bodySheet(ctx.scenario, id);
  if (!body && roles.length === 0) return h('p', { class: 'tables-empty' }, t('tables.roles.none'));
  const chosen = body?.body ?? roles.find((role) => role.id === id) ?? roles[0];
  return h(
    'div',
    {},
    h('h2', { class: 'table-title' }, t('tables.roles.title')),
    h('p', { class: 'table-note' }, t('tables.roles.note')),
    h('div', { class: 'md' }, sheetNav(ctx, sections, chosen), body ? bodySheetOf(ctx, body) : sheetOf(ctx, roleSheet(ctx.scenario, chosen.id))),
  );
}

/**
 * `node`'s name after what it is, so Nodes of one name read apart: a Role
 * after its Role type ("Studieleder Komposisjon"), anything else after its kind
 * ("Programme group Komposisjon", "Programme Komposisjon (MA)").
 */
function kindedName(scenario, node) {
  if (node.kind === 'role') return `${node.roleType || t('kind.role')} ${node.name}`;
  if (node.kind === 'programme_group') return `${t('kind.programme_group')} ${node.name}`;
  return `${t(`kind.${node.kind}`)} ${nodeLabel(scenario, node)}`;
}

/** A small "i" whose `note` shows in a tooltip drawn by the page (Orca's browser does not show `title` tooltips). */
const info = (note) => h('span', { class: 'info', 'data-note': note, 'aria-label': note, tabindex: 0 }, 'i');

/** The link to the Sheet of `node`, a resource Role or a Body. */
function sheetLink(ctx, node, text = node.name) {
  const { view: _view, role: _role, sheet: _sheet, ...others } = ctx.params ?? {};
  return h('a', { class: 'link', href: scenarioHash(ctx.scenarioId, 'tables', { ...others, view: 'roles', sheet: node.id }), title: t('tables.roles.goTo', { name: node.name }) }, text);
}

/** A figure with its label; `note`, when given, explains it on an "i" beside the label. */
const kpi = (label, content, note = null) => h('div', { class: 'kpi' }, h('b', {}, content), h('span', {}, label), note && info(note));

/** The heading of a Sheet: `node`'s type as a tag (class `tagClass`) beside its editable name. */
function heading(ctx, node, type, tagClass) {
  return h('h3', {}, type && h('span', typeTagAttrs(ctx.scenario, node, `tag ${tagClass}`), type), nameCell(ctx, node, '', t('tables.nameOf', { name: kindedName(ctx.scenario, node) })));
}

/**
 * Per Scenario, for the page's life: the open state of each section of the
 * list a viewer opened or closed (by `sectionKey`), and the Sheet chosen when
 * the list was last drawn, so a newly chosen Sheet's section opens.
 */
const memory = new Map();
const sectionKey = (section) => `${section.kind}:${section.type}`;

function sheetNav(ctx, sections, chosen) {
  if (!memory.has(ctx.scenarioId)) memory.set(ctx.scenarioId, { open: new Map(), chosen: null });
  const remembered = memory.get(ctx.scenarioId);
  const holding = sections.find((section) => section.nodes.includes(chosen));
  if (remembered.chosen !== chosen.id) {
    remembered.chosen = chosen.id;
    if (holding) remembered.open.set(sectionKey(holding), true);
  }
  const roles = sections.filter((section) => section.kind === 'role').flatMap((section) => section.nodes);
  const maxFte = Math.max(0, ...roles.map((role) => role.fte ?? 0));
  const row = (node, ...figures) => h('div', { class: `md-item${node.id === chosen.id ? ' sel' : ''}` }, h('span', {}, sheetLink(ctx, node)), ...figures);
  return h(
    'nav',
    { class: 'md-list', 'aria-label': t('tables.roles.list') },
    sections
      .filter((section) => section.nodes.length > 0)
      .map((section) => {
        const key = sectionKey(section);
        const role = section.kind === 'role';
        return h(
          'details',
          { open: remembered.open.get(key) ?? role, ontoggle: (event) => remembered.open.set(key, event.target.open) },
          h('summary', {}, role ? t('tables.roles.listHeading', { type: section.type, fte: percent(section.fte) }) : t('tables.sheets.bodyListHeading', { type: section.type, count: section.count })),
          section.nodes.map((node) =>
            role
              ? row(node, h('span', { class: 'n' }, percent(node.fte ?? 0)), h('div', { class: 'bar', style: `width: ${maxFte > 0 ? ((node.fte ?? 0) / maxFte) * 100 : 0}%` }))
              : row(node, h('span', { class: 'n count' }, t('tables.sheets.memberCount', { count: section.members[node.id] }))),
          ),
        );
      }),
  );
}

function sheetOf(ctx, sheet) {
  const { role, figures, rows } = sheet;
  const label = (key) => t(`tables.roles.${key}`);
  return h(
    'div',
    { class: 'sheet' },
    heading(ctx, role, role.roleType, 'role-type'),
    h(
      'div',
      { class: 'kpis' },
      kpi(label('fte'), [fteCell(ctx, role), deltaMarker(ctx, role.id, 'fte')].flat()),
      kpi(label('students'), [figures.students, deltaMarker(ctx, role.id, 'students')], t('tables.roles.studentsTitle')),
      kpi(label('perStudent'), figure(figures.perStudent)),
      kpi(label('teachers'), countCell(ctx, role, 'teachers', t('tables.undervisereOf', { name: role.name }))),
      kpi(label('perTeacher'), figure(figures.perTeacher)),
      kpi(label('overhead'), [figures.overhead, deltaMarker(ctx, role.id, 'overhead')], t('tables.roles.overheadTitle')),
      kpi(label('perOverhead'), figure(figures.perOverhead)),
      role.roleType === STUDIELEDER && kpi(label('studieplaner'), figures.studieplaner, t('tables.roles.studieplanerTitle')),
    ),
    programmes(ctx, role, rows),
    counterparts(ctx, role, sheet.counterparts),
  );
}

function bodySheetOf(ctx, { body, figures, members, rows, counterparts: categories }) {
  return h(
    'div',
    { class: 'sheet' },
    heading(ctx, body, body.bodyType, 'body-type'),
    h('div', { class: 'kpis' }, kpi(t('tables.sheets.members'), figures.members), kpi(t('tables.roles.students'), [figures.students, deltaMarker(ctx, body.id, 'students')], t('tables.sheets.bodyStudentsTitle'))),
    h(
      'div',
      { class: 'members' },
      h('h4', {}, t('tables.sheets.membersHeading')),
      members.length === 0
        ? h('p', { class: 'muted' }, t('tables.sheets.noMembers'))
        : h(
            'ul',
            {},
            members.map((m) =>
              h('li', {}, m.role.roleType && h('span', typeTagAttrs(ctx.scenario, m.role, 'tag role-type'), m.role.roleType), m.hasSheet ? sheetLink(ctx, m.role) : m.role.name, m.function && h('span', { class: 'muted' }, ` · ${t(`function.${m.function}`)}`)),
            ),
          ),
    ),
    programmes(ctx, body, rows),
    counterparts(ctx, body, categories),
  );
}

// `role` is the Role or Body whose Sheet it is.
function programmes(ctx, role, rows) {
  if (rows.length === 0) return h('p', { class: 'muted' }, t(role.roleType === FAGKONTAKT ? 'tables.roles.noStudieledere' : 'tables.roles.noProgrammes'));
  return h(
    'table',
    { class: 't programmes' },
    h('thead', {}, h('tr', {}, h('th', {}, t('tables.roles.programme')), h('th', { class: 'n' }, t('tables.roles.programmeStudents')), h('th', {}, t('tables.roles.contacts')), h('th', {}))),
    h('tbody', {}, rows.map((row) => programmeRow(ctx, role, row))),
  );
}

function programmeRow(ctx, role, row) {
  const group = row.kind === 'group';
  const target = group ? row.group : row.programme;
  return h(
    'tr',
    { class: group ? 'sub' : null },
    h(
      'td',
      {},
      group
        ? h('b', {}, nodeLabel(ctx.scenario, target))
        : h('div', { class: `tagrow${row.group ? ' in-group' : ''}` }, h('span', typeTagAttrs(ctx.scenario, target, 'tag'), target.programmeType), nameCell(ctx, target), throughNote(ctx, role, row)),
    ),
    h('td', { class: 'n' }, group ? h('b', {}, row.students) : [countCell(ctx, target, 'students', t('tables.studentsOf', { name: target.name })), deltaMarker(ctx, target.id, 'students')]),
    h(
      'td',
      {},
      (row.contacts ?? []).map((c) => h('div', {}, sheetLink(ctx, c), ' ', percent(c.fte ?? 0))),
    ),
    h('td', {}, removeButton(ctx, role, target, row.relationship)),
  );
}

// A Fagkontakt's row comes through a Studieleder it Advises (ADR 0006); any
// other Role's or Body's row without its own Responsible for, through the Programme group.
function throughNote(ctx, role, row) {
  if (row.through) return info(t('tables.roles.servedThrough', { name: kindedName(ctx.scenario, row.through) }));
  return row.group && row.relationship === null && info(t('programmeGroup.inChargeThrough', { name: kindedName(ctx.scenario, role), group: row.group.name }));
}

// A Programme that is Responsible for only through its Programme group has no
// Responsible for of the Role's own to remove: that one is removed on the
// group's row, so a row never breaks a group up.
function removeButton(ctx, role, target, relationship) {
  if (!ctx.editable || !relationship) return null;
  return h(
    'button',
    {
      class: 'link',
      type: 'button',
      'aria-label': t('tables.roles.removeLabel', { role: role.name, name: target.name }),
      onclick: () => ctx.edit((scenario) => removeResponsibleFor(scenario, role.id, target.id)),
    },
    t('tables.roles.remove'),
  );
}

/** The connection `connection` as the counterpart sees it, e.g. "Responsible for Programme Jazz (BA)". */
function connectionText(scenario, role, connection) {
  const name = kindedName(scenario, connection.via ?? role);
  return t(`rel.${connection.outgoing ? 'in' : 'out'}.${connection.type}`, { name });
}

function counterparts(ctx, role, categories) {
  return h(
    'div',
    { class: 'who' },
    h('h4', {}, t('tables.roles.dealsWith')),
    categories.length === 0 && h('p', { class: 'muted' }, t('tables.roles.noCounterparts')),
    categories.map(({ category, items }) =>
      h(
        'section',
        {},
        h('h5', {}, `${category} (${items.length})`),
        h(
          'ul',
          {},
          items.map(({ node, connections, hasSheet }) =>
            h('li', {}, hasSheet ? sheetLink(ctx, node) : node.name, isResourceRole(node) && [' ', percent(node.fte ?? 0)], ' ', info([...new Set(connections.map((c) => connectionText(ctx.scenario, role, c)))].join('; '))),
          ),
        ),
      ),
    ),
  );
}
