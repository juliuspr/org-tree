// The Role sheet: pick a Studieleder, Fagkontakt or Programkontakt and see its
// figures, its Programmes and everyone it deals with, grouped by category with
// the Relationship that connects them (see model/tables/role-sheet.js). The
// Role is kept in the address (`role=<id>`), so a link to another resource
// Role is an ordinary link and a reload shows the same sheet. FTE share and
// Undervisere are editable; "remove" on a Programme removes only this Role's
// Responsible for to it.
import { h } from '../../dom.js';
import { nodeLabel, removeResponsibleFor, resourceRoles, roleSheet, STUDIELEDER } from '../../model/index.js';
import { typeTagAttrs } from '../../render/type-tone.js';
import { scenarioHash } from '../../route.js';
import { t } from '../../strings.js';
import { countCell, fteCell, nameCell } from './cells.js';
import { deltaMarker } from './delta.js';
import { figure, percent } from './format.js';

/**
 * The Role sheet of `ctx.scenario`; `ctx` is { scenario, scenarioId, editable,
 * params, edit, update, refresh } (see cells.js and tables-view.js).
 */
export function renderRoles(ctx) {
  const lists = resourceRoles(ctx.scenario);
  const all = lists.flatMap((list) => list.roles);
  if (all.length === 0) return h('p', { class: 'tables-empty' }, t('tables.roles.none'));
  const chosen = all.find((role) => role.id === ctx.params?.role) ?? all[0];
  const sheet = roleSheet(ctx.scenario, chosen.id);
  const maxFte = Math.max(0, ...all.map((role) => role.fte ?? 0));
  return h(
    'div',
    {},
    h('h2', { class: 'table-title' }, t('tables.roles.title')),
    h('p', { class: 'table-note' }, t('tables.roles.note')),
    h('div', { class: 'md' }, roleList(ctx, lists, chosen, maxFte), sheetOf(ctx, sheet)),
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

/** The link to the sheet of the Role `id`. */
function roleLink(ctx, role, text = role.name) {
  const { view: _view, role: _role, ...others } = ctx.params ?? {};
  return h('a', { class: 'link', href: scenarioHash(ctx.scenarioId, 'tables', { ...others, view: 'roles', role: role.id }), title: t('tables.roles.goTo', { name: role.name }) }, text);
}

function roleList(ctx, lists, chosen, maxFte) {
  return h(
    'nav',
    { class: 'md-list', 'aria-label': t('tables.roles.list') },
    lists
      .filter((list) => list.roles.length > 0)
      .flatMap((list) => [
        h('h4', {}, t('tables.roles.listHeading', { type: list.type, fte: percent(list.fte) })),
        ...list.roles.map((role) =>
          h(
            'div',
            { class: `md-item${role.id === chosen.id ? ' sel' : ''}` },
            h('span', {}, roleLink(ctx, role)),
            h('span', { class: 'n' }, percent(role.fte ?? 0)),
            h('div', { class: 'bar', style: `width: ${maxFte > 0 ? ((role.fte ?? 0) / maxFte) * 100 : 0}%` }),
          ),
        ),
      ]),
  );
}

function sheetOf(ctx, sheet) {
  const { role, figures } = sheet;
  // `note`, when given, explains the figure on an "i" beside its label.
  const kpi = (key, content, note = null) => h('div', { class: 'kpi' }, h('b', {}, content), h('span', {}, t(`tables.roles.${key}`)), note && info(note));
  return h(
    'div',
    { class: 'sheet' },
    h('h3', {}, role.roleType && h('span', typeTagAttrs(ctx.scenario, role, 'tag role-type'), role.roleType), nameCell(ctx, role, '', t('tables.nameOf', { name: kindedName(ctx.scenario, role) }))),
    h(
      'div',
      { class: 'kpis' },
      kpi('fte', [fteCell(ctx, role), deltaMarker(ctx, role.id, 'fte')].flat()),
      kpi('students', [figures.students, deltaMarker(ctx, role.id, 'students')], t('tables.roles.studentsTitle')),
      kpi('perStudent', figure(figures.perStudent)),
      kpi('teachers', countCell(ctx, role, 'teachers', t('tables.undervisereOf', { name: role.name }))),
      kpi('perTeacher', figure(figures.perTeacher)),
      kpi('overhead', [figures.overhead, deltaMarker(ctx, role.id, 'overhead')]),
      kpi('perOverhead', figure(figures.perOverhead)),
      role.roleType === STUDIELEDER && kpi('contactFte', percent(figures.contactFte), t('tables.roles.contactFteTitle')),
    ),
    programmes(ctx, sheet),
    counterparts(ctx, sheet),
  );
}

function programmes(ctx, { role, rows }) {
  if (rows.length === 0) return h('p', { class: 'muted' }, t('tables.roles.noProgrammes'));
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
        : h('div', { class: `tagrow${row.group ? ' in-group' : ''}` }, h('span', typeTagAttrs(ctx.scenario, target, 'tag'), target.programmeType), nameCell(ctx, target), row.group && row.relationship === null && info(t('programmeGroup.inChargeThrough', { name: kindedName(ctx.scenario, role), group: row.group.name }))),
    ),
    h('td', { class: 'n' }, group ? h('b', {}, row.students) : countCell(ctx, target, 'students', t('tables.studentsOf', { name: target.name }))),
    h(
      'td',
      {},
      (row.contacts ?? []).map((c) => h('div', {}, roleLink(ctx, c), ' ', percent(c.fte ?? 0))),
    ),
    h('td', {}, removeButton(ctx, role, target, row.relationship)),
  );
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

function counterparts(ctx, { role, counterparts: categories }) {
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
          items.map(({ node, connections, isResourceRole }) =>
            h('li', {}, isResourceRole ? roleLink(ctx, node) : node.name, h('span', { class: 'muted' }, ` · ${[...new Set(connections.map((c) => connectionText(ctx.scenario, role, c)))].join('; ')}`)),
          ),
        ),
      ),
    ),
  );
}
