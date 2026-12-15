// The Relationships section of a Node's side panel: one list with the Node's
// Line first (set, change or remove it), then its other Relationships (edit a
// note or Membership function, remove one), and below it, behind "+ Add a
// Relationship", adding new ones by clicking the other Node on the canvas.
// Every change goes through the Scenario session, which saves it at once.
import { h } from '../dom.js';
import {
  COURSE_RELATIONSHIP_ENDS,
  MEMBERSHIP_FUNCTIONS,
  addRelationship,
  RESPONSIBLE_FROM_KINDS,
  RESPONSIBLE_TO_KINDS,
  isOutsideTree,
  isShownRelationshipType,
  nodeLabel,
  relationshipsOf,
  removeRelationship,
  updateRelationship,
} from '../model/index.js';
import { t } from '../strings.js';
import { pickNode } from './canvas-pick.js';
import { collapsible } from './collapsible.js';

let nextSection = 0;

/**
 * @param {{
 *   session: ReturnType<import('../scenario-session.js').createScenarioSession>,
 *   svg: SVGSVGElement,   the canvas to pick on
 *   nodeId: string,       the Node whose panel this is
 * }} options
 * Returns { element, update(scenario), destroy() }.
 */
export function relationshipSection({ session, svg, nodeId }) {
  const n = ++nextSection;
  let picking = null;
  let inputs = new Map(); // Relationship id → { note, noteField, select } in the list

  // The Line's card, always first in the list; its contents follow the Line.
  const lineText = h('span');
  const setLine = h('button', { type: 'button', class: 'small', onclick: () => pickLine() });
  const removeLine = h(
    'button',
    { type: 'button', class: 'remove', title: t('rel.removeLine'), 'aria-label': t('rel.removeLine'), onclick: () => commitRemove(ownLine()?.id) },
    '×',
  );
  const lineItem = h('li', { class: 'rel-item rel-line' }, h('div', { class: 'rel-summary' }, lineText, setLine, removeLine));
  const list = h('ul', { class: 'rel-list' });
  const problem = h('div', { 'aria-live': 'polite' });

  const typeSelect = h('select', { id: `rel-${n}-type` });
  const showAdd = h('button', { type: 'button', class: 'add-field' }, t('edit.addField', { field: t('rel.add') }));
  const addForm = h(
    'form',
    { class: 'rel-add', hidden: true, onsubmit: (event) => (event.preventDefault(), pickOther()) },
    h('label', { for: typeSelect.id, class: 'visually-hidden' }, t('rel.addType')),
    typeSelect,
    h(
      'div',
      { class: 'inline-add' },
      h('button', { type: 'submit' }, t('rel.pick')),
      h('button', { type: 'button', onclick: () => adding(false) }, t('edit.cancel')),
    ),
  );
  showAdd.addEventListener('click', () => adding(true));

  const element = h('section', { class: 'relationships' }, h('h3', {}, t('rel.heading')), list, showAdd, addForm, problem);

  function adding(on) {
    if (!on) picking?.stop();
    showAdd.hidden = on;
    addForm.hidden = !on;
    (on ? typeSelect : showAdd).focus();
  }

  const scenario = () => session.scenario;
  const node = () => scenario().nodes.find((x) => x.id === nodeId);
  const nameOf = (id) => scenario().nodes.find((x) => x.id === id)?.name ?? id;
  const labelOf = (id) => {
    const other = scenario().nodes.find((x) => x.id === id);
    return other ? nodeLabel(scenario(), other) : id;
  };
  const ownLine = () => scenario().relationships.find((r) => r.type === 'line' && r.from === nodeId);

  /** The kinds of Relationship this Node can start, with which end it is. */
  function addOptions(kind) {
    // Part of and Placed in, from whichever end this Node can be.
    const courseOptions = Object.entries(COURSE_RELATIONSHIP_ENDS).flatMap(([type, ends]) => [
      ...(ends.from.includes(kind) ? [{ type, reverse: false }] : []),
      ...(ends.to.includes(kind) ? [{ type, reverse: true }] : []),
    ]);
    const responsibleTo = RESPONSIBLE_TO_KINDS.includes(kind);
    if (responsibleTo || courseOptions.length > 0) {
      return [
        ...courseOptions,
        ...(responsibleTo ? [{ type: 'responsible_for', reverse: true }] : []),
        { type: 'stakeholder_of', reverse: true },
      ];
    }
    const options = [];
    if (kind === 'role') options.push({ type: 'membership', reverse: false });
    if (kind === 'body' || kind === 'unit') options.push({ type: 'membership', reverse: true });
    if (RESPONSIBLE_FROM_KINDS.includes(kind)) options.push({ type: 'responsible_for', reverse: false });
    options.push({ type: 'appoints', reverse: false }, { type: 'advises', reverse: false });
    options.push({ type: 'stakeholder_of', reverse: kind !== 'stakeholder' });
    return options.filter((o) => isShownRelationshipType(o.type));
  }

  function pickLine() {
    clearProblem();
    startPick(t('rel.pickLine', { name: node().name }), (target) =>
      tryAdd({ type: 'line', from: nodeId, to: target }, { name: node().name, target: nameOf(target) }),
    );
  }

  function pickOther() {
    clearProblem();
    const option = addOptions(node().kind)[Number(typeSelect.value)];
    if (!option) return;
    const type = t(`relationship.${option.type}`);
    const message = option.reverse
      ? t('rel.pickSource', { name: node().name, type })
      : t('rel.pickTarget', { name: node().name, type });
    startPick(message, (other) =>
      tryAdd(
        option.reverse ? { type: option.type, from: other, to: nodeId } : { type: option.type, from: nodeId, to: other },
        { name: node().name, target: nameOf(other) },
      ),
    );
  }

  function startPick(message, onPick) {
    picking?.stop();
    element.classList.add('is-picking');
    picking = pickNode(svg, {
      message,
      accept: (id) => id !== nodeId,
      onPick,
      onEnd: () => {
        picking = null;
        element.classList.remove('is-picking');
      },
    });
  }

  function tryAdd(draft, names) {
    const result = addRelationship(scenario(), draft);
    if (result.errors.length > 0) {
      const [error] = result.errors;
      const key = `rel.refused.${error.code}`;
      const text = t(key, names);
      showProblem(text === key ? result.errors.map((e) => e.message).join(' ') : text);
      return;
    }
    session.commit(result.scenario);
    if (!addForm.hidden) adding(false);
  }

  function commitRemove(id) {
    if (!id) return;
    clearProblem();
    session.commit(removeRelationship(scenario(), id));
  }

  function showProblem(text) {
    problem.replaceChildren(h('p', { class: 'error', role: 'alert' }, text));
  }
  function clearProblem() {
    problem.replaceChildren();
  }

  /** One row of the list: what the Relationship says, its note and function, a remove button. */
  function item(r) {
    const outgoing = r.from === nodeId;
    const other = labelOf(outgoing ? r.to : r.from);
    inputs.set(r.id, {});
    const li = h(
      'li',
      { class: `rel-item rel-${r.type}`, 'data-relationship': r.id },
      h(
        'div',
        { class: 'rel-summary' },
        h('span', {}, t(`rel.${outgoing ? 'out' : 'in'}.${r.type}`, { name: other })),
        h(
          'button',
          {
            type: 'button',
            class: 'remove',
            title: t('rel.remove'),
            'aria-label': t('rel.remove'),
            onclick: () => commitRemove(r.id),
          },
          '×',
        ),
      ),
    );
    if (r.type === 'membership') {
      const select = h(
        'select',
        { id: `rel-${n}-${r.id}-function` },
        h('option', { value: '' }, t('rel.noFunction')),
        ...MEMBERSHIP_FUNCTIONS.map((fn) => h('option', { value: fn }, t(`function.${fn}`))),
      );
      select.value = r.function ?? '';
      inputs.get(r.id).select = select;
      select.addEventListener('change', () =>
        session.commit(updateRelationship(scenario(), r.id, { function: select.value })),
      );
      li.append(h('div', { class: 'field' }, h('label', { for: select.id }, t('rel.function')), select));
    }
    if (r.type !== 'line') {
      const note = h('input', { id: `rel-${n}-${r.id}-note`, type: 'text', autocomplete: 'off', value: r.note ?? '' });
      const noteField = collapsible(t('rel.note'), h('div', { class: 'field' }, h('label', { for: note.id }, t('rel.note')), note));
      noteField.sync(!r.note);
      Object.assign(inputs.get(r.id), { note, noteField });
      note.addEventListener('change', () => session.commit(updateRelationship(scenario(), r.id, { note: note.value })));
      li.append(noteField.element);
    }
    return li;
  }

  function update(current) {
    const self = current.nodes.find((x) => x.id === nodeId);
    if (!self) return;
    const line = current.relationships.find((r) => r.type === 'line' && r.from === nodeId);
    // Nodes outside the tree (see isOutsideTree) get no Line.
    const outside = isOutsideTree(self.kind);
    lineText.textContent = outside
      ? t(`rel.noLine.${self.kind}`)
      : line
        ? t('rel.lineTo', { name: labelOf(line.to) })
        : t('rel.noLine');
    lineItem.classList.toggle('is-empty', !line);
    setLine.hidden = outside;
    setLine.textContent = line ? t('rel.changeLineShort') : t('rel.setLine');
    setLine.title = line ? t('rel.changeLine') : '';
    removeLine.hidden = !line;

    // Rebuild the list only when its rows change, so a field being edited
    // keeps focus; otherwise just bring notes and functions up to date.
    const others = relationshipsOf(current, nodeId).filter((r) => r !== line && isShownRelationshipType(r.type));
    others.sort((a, b) => (a.type === 'line') - (b.type === 'line')); // Nodes below this one last
    const signature = JSON.stringify(others.map((r) => [r.id, r.type, r.from, r.to, labelOf(r.from), labelOf(r.to)]));
    if (signature !== list.dataset.signature) {
      list.dataset.signature = signature;
      inputs = new Map();
      list.replaceChildren(lineItem, ...(others.length ? others.map(item) : [h('li', { class: 'rel-empty' }, t('rel.none'))]));
    } else {
      for (const r of others) {
        const { note, noteField, select } = inputs.get(r.id) ?? {};
        if (note && note !== document.activeElement) note.value = r.note ?? '';
        noteField?.sync(!r.note);
        if (select && select !== document.activeElement) select.value = r.function ?? '';
      }
    }

    const options = addOptions(self.kind);
    const wanted = options.map((o) => t(`rel.option.${o.type}${o.reverse ? '.reverse' : ''}`));
    if (JSON.stringify(wanted) !== typeSelect.dataset.options) {
      typeSelect.dataset.options = JSON.stringify(wanted);
      typeSelect.replaceChildren(...wanted.map((label, i) => h('option', { value: String(i) }, label)));
    }
  }

  update(scenario());

  return {
    element,
    update,
    destroy() {
      picking?.stop();
    },
  };
}
