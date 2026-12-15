// Editing Nodes: a toolbar to add a Role, Unit, Body, Stakeholder, Programme, Variant
// (after choosing its Programme), Course or Course part (pinned at the centre
// of the view), click a Node to select it, and a side panel to edit the selected Node's fields.
// Shift-click adds a Node to the selection or takes it out (a Shift-drag box,
// marquee.js, adds several); with more than one selected the panel gives way
// to a count, and dragging any of them moves them all (pinning.js). With two
// or more Programmes selected, "Group Programmes" puts them in a new
// Programme group (#23).
// Every change goes through the Scenario session, which saves it at once.
// Only wired when the page is not read-only.
import { h } from '../dom.js';
import { NODE_KINDS, TYPE_LISTS, addNode, hasTeachers, addNodeType, groupProgrammes, isProgrammeOrGroup, nodeLabel, nodesOfSameType, pinNode, removalEffects, removeNode, setTypeDocument, typeDocumentOf, typeListOf, updateNode } from '../model/index.js';
import { toggleInSelection } from '../selection.js';
import { t } from '../strings.js';
import { layoutScenario } from '../render/layout.js';
import { collapsible } from './collapsible.js';
import { commitKeepingFrames } from './empty-frames.js';
import { confirmDeleteProgrammeGroup } from './programme-group-delete.js';
import { programmeGroupSection } from './programme-group-section.js';
import { relationshipSection } from './relationship-editor.js';
import { askVariantProgramme } from './variant-dialog.js';
import { variantSection } from './variant-section.js';

const CLICK_SLOP = 4; // px the pointer may move and still count as a click

/**
 * @param {{
 *   session: ReturnType<import('../scenario-session.js').createScenarioSession>,
 *   svg: SVGSVGElement,          the canvas; Nodes carry data-id
 *   toolbarHost: Element,        where the add buttons go
 *   panelHost: Element,          where the side panel goes
 *   countHost: Element,          where the "N selected" label goes
 *   onSelect: () => void,        selection changed (to redraw the highlight)
 *   placeNew: (scenario) => { x, y }, where to pin a Node added to `scenario`
 * }} options
 * Returns { refresh(scenario), selected, selection, select(id), setSelection(ids), destroy() }.
 */
export function createNodeEditor({ session, svg, toolbarHost, panelHost, countHost, onSelect, placeNew }) {
  let selection = []; // ids of the selected Nodes, in the order selected
  let selectedId = null; // the Node in the side panel: the selection's only Node
  let panel = null;
  let relationships = null; // the panel's Relationships section (#4)
  let grouping = null; // the panel's Programme group section, for a Programme or a group (#23)
  let variants = null; // the panel's Variants section, for a Programme (#43)

  const toolbar = h(
    'div',
    { class: 'node-toolbar edit-only', role: 'toolbar', 'aria-label': t('edit.toolbar') },
    // A Programme group is made from selected Programmes ("Group Programmes"), not added empty.
    ...NODE_KINDS.filter((kind) => kind !== 'programme_group').map((kind) =>
      h('button', { type: 'button', onclick: () => add(kind) }, t('edit.add', { kind: t(`kind.${kind}`) })),
    ),
  );
  toolbarHost.append(toolbar);
  // With several Nodes selected: how many, and what can be done with them.
  const countText = h('span', { 'aria-live': 'polite' });
  const groupButton = h('button', { type: 'button', onclick: () => groupSelection(), hidden: true }, t('programmeGroup.create'));
  const count = h('div', { class: 'selection-count edit-only', hidden: true }, countText, groupButton);
  countHost.append(count);

  /** The selected Nodes, if they are two or more Programmes and nothing else. */
  function selectedProgrammes() {
    const nodes = selection.map((id) => session.scenario.nodes.find((n) => n.id === id));
    return nodes.length >= 2 && nodes.every((n) => n?.kind === 'programme') ? nodes : null;
  }

  /** Ask for a name and put the selected Programmes in a new Programme group. */
  function groupSelection() {
    const programmes = selectedProgrammes();
    if (!programmes) return;
    // Programmes run together often share a name (Kirkemusikk BA, MA, VU): suggest it.
    const names = new Set(programmes.map((p) => p.name));
    const name = prompt(t('programmeGroup.namePrompt'), names.size === 1 ? programmes[0].name : '');
    if (!name?.trim()) return;
    const { scenario, group } = groupProgrammes(session.scenario, programmes.map((p) => p.id), name);
    commitKeepingFrames(session, scenario);
    select(group.id);
  }

  /** The Programme to offer first for a new Variant: the selected Programme, or the selected Variant's. */
  function selectedProgramme() {
    const node = session.scenario.nodes.find((n) => n.id === selectedId);
    return node?.kind === 'programme' ? node.id : node?.kind === 'variant' ? node.programme : undefined;
  }

  async function add(kind) {
    let scenario = session.scenario;
    // A Node whose type is required cannot be added until its list has a type.
    if (TYPE_LISTS[kind]?.required && typeListOf(scenario, kind).length === 0) {
      const type = prompt(t(`edit.firstType.${kind}`));
      if (!type?.trim()) return;
      scenario = addNodeType(scenario, kind, type);
    }
    // A Variant cannot be added without its Programme.
    let programme;
    if (kind === 'variant') {
      programme = await askVariantProgramme(scenario, selectedProgramme());
      if (!programme) return;
      // The Scenario may have changed under the open dialog (live reload): add to the current one.
      scenario = session.scenario;
      if (!scenario.nodes.some((n) => n.id === programme)) return;
    }
    const added = addNode(scenario, { kind, name: t('edit.newName', { kind: t(`kind.${kind}`) }), programme });
    session.commit(added.scenario);
    select(added.node.id);
    // Pin it once the panel is open, which narrows the canvas: it lands in
    // the middle of what is still visible, clear of the other Nodes.
    session.commit(pinNode(session.scenario, added.node.id, placeNew(scenario)), { merge: true });
    panel?.focusName();
  }

  /** Select `id` alone, or nothing for null. */
  function select(id) {
    setSelection(id ? [id] : []);
  }

  /** Select the Nodes `ids` (those that exist). */
  function setSelection(ids) {
    const existing = new Set(session.scenario.nodes.map((n) => n.id));
    const next = [...new Set(ids)].filter((id) => existing.has(id));
    if (next.length === selection.length && next.every((id, i) => id === selection[i])) return;
    selection = next;
    showPanel(selection.length === 1 ? selection[0] : null);
    count.hidden = selection.length < 2;
    countText.textContent = t('edit.selectedCount', { count: selection.length });
    groupButton.hidden = !selectedProgrammes();
    onSelect();
  }

  function showPanel(id) {
    if (id === selectedId) return;
    selectedId = id;
    relationships?.destroy();
    relationships = null;
    grouping?.destroy();
    grouping = null;
    variants = null;
    panel?.element.remove();
    panel = null;
    const node = session.scenario.nodes.find((n) => n.id === id);
    if (node) {
      panel = nodePanel(node, session.scenario, {
        change: (changes) => session.commit(updateNode(session.scenario, selectedId, changes)),
        // Add a type to the Scenario's list for this Node's kind and give it to this Node.
        addType: (type) => {
          const value = type.trim();
          const withType = addNodeType(session.scenario, node.kind, value);
          session.commit(updateNode(withType, selectedId, { [TYPE_LISTS[node.kind].typeField]: value }));
        },
        // Set the Job description or Mandate of this Node's type, which every Node of the type shares.
        changeTypeDocument: (doc) => {
          const type = session.scenario.nodes.find((n) => n.id === selectedId)?.[TYPE_LISTS[node.kind].typeField];
          if (type) session.commit(setTypeDocument(session.scenario, node.kind, type, doc));
        },
        remove: () => remove(selectedId),
        close: () => select(null),
      });
      relationships = relationshipSection({ session, svg, nodeId: id });
      panel.element.querySelector('.fields').after(relationships.element);
      if (isProgrammeOrGroup(node.kind)) {
        grouping = programmeGroupSection({ session, svg, nodeId: id });
        relationships.element.before(grouping.element);
      }
      if (node.kind === 'programme') {
        variants = variantSection({ session, nodeId: id });
        relationships.element.before(variants.element);
      }
      panelHost.append(panel.element);
    } else {
      selectedId = null;
    }
  }

  async function remove(id) {
    const scenario = session.scenario;
    const node = scenario.nodes.find((n) => n.id === id);
    // A Programme's Variants are deleted with it, and their Relationships and Pathway stops (#43).
    const { variants: ownVariants, relationships: touching, pathways } = removalEffects(scenario, id);
    const count = touching.length;
    const used = pathways.map(({ signal, pathway }) => `${signal.name}: ${pathway.name}`);
    if (node.kind === 'programme_group') {
      const name = (nodeId) => scenario.nodes.find((n) => n.id === nodeId)?.name ?? nodeId;
      const relationships = touching.map((r) =>
        t('programmeGroup.delete.relationship', { from: name(r.from), type: t(`relationship.${r.type}`), to: name(r.to) }),
      );
      const answer = await confirmDeleteProgrammeGroup(scenario, node, { relationships, pathways: used });
      if (!answer) return;
      // The Scenario may have changed under the open dialog (live reload): delete from the current one.
      const current = session.scenario;
      if (!current.nodes.some((n) => n.id === id)) return;
      select(null);
      session.commit(removeNode(current, id, { ...answer, drawnAt: layoutScenario(current).positions }));
      return;
    }
    let question = t('edit.confirmDelete', { name: node.name, count });
    if (ownVariants.length > 0) {
      question += `\n\n${t('variant.deleteWithProgramme', { name: node.name, variants: ownVariants.map((v) => v.name) })}`;
    }
    if (used.length > 0) question += `\n\n${t('edit.deleteUsedByPathways', { name: node.name, pathways: used })}`;
    if (!confirm(question)) return;
    select(null);
    commitKeepingFrames(session, removeNode(scenario, id));
  }

  // Click a Node to select it, the background to deselect; Shift-click a
  // Node to add it or take it out, the background to keep the selection. Panning captures
  // the pointer, so the click target is not reliable: remember what was
  // under the pointer when it went down, and ignore drags.
  let down = null;
  const onPointerDown = (event) => {
    down = { id: event.target.closest?.('[data-id]')?.dataset.id ?? null, x: event.clientX, y: event.clientY, shift: event.shiftKey };
  };
  const onClick = (event) => {
    if (!down) return;
    const moved = Math.hypot(event.clientX - down.x, event.clientY - down.y);
    if (moved <= CLICK_SLOP && down.shift) {
      if (down.id) setSelection(toggleInSelection(selection, down.id));
    } else if (moved <= CLICK_SLOP) select(down.id);
    down = null;
  };
  const onKey = (event) => {
    if (event.key === 'Escape' && selection.length > 0 && !event.target.closest?.('dialog')) select(null);
  };
  svg.addEventListener('pointerdown', onPointerDown);
  svg.addEventListener('click', onClick);
  addEventListener('keydown', onKey);

  return {
    /** Bring the panel up to date with `scenario` (after a save, reload or undo of a refused edit). */
    refresh(scenario) {
      setSelection(selection); // drop Nodes that no longer exist
      const node = scenario.nodes.find((n) => n.id === selectedId);
      if (node) {
        panel?.update(node, scenario);
        relationships?.update(scenario);
        grouping?.update(scenario);
        variants?.update(scenario);
      }
      groupButton.hidden = !selectedProgrammes();
    },
    /** The selected Node's id when exactly one is selected, else null. */
    get selected() {
      return selectedId;
    },
    /** The ids of all selected Nodes. */
    get selection() {
      return selection;
    },
    select,
    setSelection,
    destroy() {
      relationships?.destroy();
      grouping?.destroy();
      toolbar.remove();
      count.remove();
      svg.removeEventListener('pointerdown', onPointerDown);
      svg.removeEventListener('click', onClick);
      removeEventListener('keydown', onKey);
    },
  };
}

let nextPanel = 0;

/**
 * The side panel for one Node. Fields save when they change (on blur or
 * Enter), not on every keystroke. Returns { element, update, focusName }.
 */
function nodePanel(node, scenario, actions) {
  const n = ++nextPanel;
  const fields = []; // { input, read: (node, scenario) => value }
  const syncs = []; // (node, scenario) => void, for what depends on more than one field
  const collapsibles = []; // { sync, isEmpty: (node, scenario) => boolean }
  const optional = (label, content, isEmpty) => {
    const { element, sync } = collapsible(label, content);
    collapsibles.push({ sync, isEmpty });
    return element;
  };
  const field = (label, input, read, hint) => {
    input.id = `node-${n}-${fields.length}`;
    const wrapper = h('div', { class: 'field' }, h('label', { for: input.id }, label), input, hint);
    fields.push({ input, read, wrapper });
    return wrapper;
  };

  const text = (name, read, { multiline = false, type = 'text' } = {}) => {
    const input = multiline ? h('textarea', { name, rows: 3 }) : h('input', { name, type, autocomplete: 'off', required: true });
    input.addEventListener('change', () => actions.change({ [name]: input.value }));
    return field(t(`field.${name}`), input, read);
  };
  const optionalText = (name, read) =>
    optional(t(`field.${name}`), text(name, read, { multiline: true }), (node) => !read(node));

  const number = (name, step, { when } = {}) => {
    const hint = h('small', { class: 'hint', id: `node-${n}-${name}-hint` }, t(`field.${name}.hint`));
    const input = h('input', { name, type: 'number', min: 0, step, inputmode: 'decimal', 'aria-describedby': hint.id });
    input.addEventListener('change', () =>
      actions.change({ [name]: input.value === '' ? undefined : Number(input.value) }),
    );
    const wrapper = field(t(`field.${name}`), input, (node) => node[name] ?? '', hint);
    if (when) fields.at(-1).when = when;
    return wrapper;
  };

  // An optional one-line text field with a hint, e.g. a Course's code.
  const hintedText = (name) => {
    const hint = h('small', { class: 'hint', id: `node-${n}-${name}-hint` }, t(`field.${name}.hint`));
    const input = h('input', { name, type: 'text', autocomplete: 'off', 'aria-describedby': hint.id });
    input.addEventListener('change', () => actions.change({ [name]: input.value.trim() }));
    return field(t(`field.${name}`), input, (node) => node[name] ?? '', hint);
  };

  // The Job description or Mandate of a Node's type (see TYPE_LISTS): text and/or link, saved
  // together for the type, so every Node of it shares them. Without a type there is nothing to
  // write it for, and the section says so.
  const typeDocumentFields = (kind) => {
    const { documentField: name, typeField } = TYPE_LISTS[kind];
    const textInput = h('textarea', { name: `${name}-text`, rows: 4 });
    const urlInput = h('input', {
      name: `${name}-url`,
      type: 'url',
      placeholder: 'https://',
      autocomplete: 'off',
      autocorrect: 'off',
      autocapitalize: 'none',
      spellcheck: 'false',
    });
    const save = () => actions.changeTypeDocument({ text: textInput.value, url: urlInput.value });
    textInput.addEventListener('change', save);
    urlInput.addEventListener('change', save);
    const link = h('a', { target: '_blank', rel: 'noopener noreferrer' }, t('edit.openLink'));
    const read = (key) => (node, scenario) => typeDocumentOf(scenario, node)?.[key] ?? '';
    fields.push({ input: link, read: read('url'), link: true });
    const shared = h('small', { class: 'hint' });
    const noType = h('p', { class: 'hint' }, t(`document.needsType.${kind}`));
    const section = optional(
      t(`field.${name}`),
      h(
        'fieldset',
        {},
        h('legend', {}, t(`field.${name}`)),
        field(t('field.text'), textInput, read('text')),
        field(t('field.url'), urlInput, read('url'), link),
        shared,
      ),
      (node, scenario) => !typeDocumentOf(scenario, node),
    );
    syncs.push((node, scenario) => {
      const typed = Boolean(node[typeField]);
      section.hidden = !typed;
      noType.hidden = typed;
      shared.textContent = typed ? t(`document.shared.${kind}`, { count: nodesOfSameType(scenario, node), type: node[typeField] }) : '';
    });
    return h('div', {}, section, noType);
  };

  // The type of a Node of kind `kind` (see TYPE_LISTS): pick one from the
  // Scenario's list, or add a new one behind "+ New", which swaps the select
  // for a text field on the same line. An optional type's list starts with "none".
  const typeFields = (kind) => {
    const { typeField: name, required } = TYPE_LISTS[kind];
    const select = h('select', { name, id: `node-${n}-${name}` });
    select.addEventListener('change', () => actions.change({ [name]: select.value }));
    fields.push({ input: select, read: (node) => node[name] ?? '', options: { kind, optional: !required } });
    const label = t(`edit.newType.${kind}`);
    const newType = h('input', { name: `new-${name}`, type: 'text', autocomplete: 'off', placeholder: label });
    newType.id = `node-${n}-new-${name}`;

    const showNew = h('button', { type: 'button', title: label }, t('edit.showNewType'));
    const pickRow = h('div', { class: 'inline-add' }, select, showNew);
    const newForm = h(
      'form',
      { class: 'inline-add', hidden: true },
      h('label', { for: newType.id, class: 'visually-hidden' }, label),
      newType,
      h('button', { type: 'submit' }, t('edit.addType')),
      h('button', { type: 'button', onclick: () => adding(false) }, t('edit.cancel')),
    );
    const adding = (on) => {
      pickRow.hidden = on;
      newForm.hidden = !on;
      newType.value = '';
      (on ? newType : select).focus();
    };
    showNew.addEventListener('click', () => adding(true));
    newType.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation(); // don't also close the panel
        adding(false);
      }
    });
    newForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!newType.value.trim()) return;
      actions.addType(newType.value);
      adding(false);
    });
    return h('div', { class: 'field' }, h('label', { for: select.id }, t(`field.${name}`)), pickRow, newForm);
  };

  // A Variant's Programme (#43): required, so the list has no "none".
  const programmeField = () => {
    const hint = h('small', { class: 'hint', id: `node-${n}-programme-hint` }, t('variant.programme.hint'));
    const select = h('select', { name: 'programme', 'aria-describedby': hint.id });
    select.addEventListener('change', () => actions.change({ programme: select.value }));
    const wrapper = field(t('variant.programme'), select, (node) => node.programme ?? '', hint);
    fields.at(-1).choices = (scenario) =>
      scenario.nodes.filter((p) => p.kind === 'programme').map((p) => ({ value: p.id, label: nodeLabel(scenario, p) }));
    return wrapper;
  };

  const kindFields = {
    role: () => [
      typeFields('role'),
      number('fte', 'any'),
      number('headcount', 1),
      number('teachers', 1, { when: hasTeachers }),
      typeDocumentFields('role'),
    ],
    body: () => [typeFields('body'), typeDocumentFields('body')],
    programme: () => [typeFields('programme'), number('students', 1)],
    unit: () => [typeFields('unit')],
    variant: () => [programmeField()],
    course: () => [hintedText('code')],
  };

  const heading = h('h2', {}, t(`kind.${node.kind}`));
  const element = h(
    'aside',
    { class: 'side-panel edit-only', 'aria-label': t('edit.panel') },
    h(
      'header',
      {},
      heading,
      h('button', { type: 'button', class: 'close', onclick: actions.close, 'aria-label': t('edit.close'), title: t('edit.close') }, '×'),
    ),
    h(
      'div',
      { class: 'fields' },
      text('name', (node) => node.name ?? ''),
      optionalText('description', (node) => node.description ?? ''),
      ...(kindFields[node.kind]?.() ?? []),
    ),
    h('button', { type: 'button', class: 'danger', onclick: actions.remove }, t('edit.delete')),
  );

  function update(node, scenario) {
    for (const { input, read, options, choices, link, when, wrapper } of fields) {
      if (when) wrapper.hidden = !when(node);
      const value = read(node, scenario);
      if (link) {
        input.hidden = value === '';
        input.href = value || '#';
        continue;
      }
      if (options) {
        // A value missing from the list (invalid data) is still shown, so it isn't lost.
        const types = typeListOf(scenario, options.kind);
        const values = types.includes(value) || value === '' ? types : [value, ...types];
        input.replaceChildren(
          ...(options.optional ? [h('option', { value: '' }, t('edit.noType'))] : []),
          ...values.map((v) => h('option', { value: v }, v)),
        );
      }
      if (choices) {
        // A value missing from the list (invalid data) is still shown, so it isn't lost.
        const list = choices(scenario);
        const all = list.some((c) => c.value === value) ? list : [{ value, label: value }, ...list];
        input.replaceChildren(...all.map((c) => h('option', { value: c.value }, c.label)));
      }
      if (input !== document.activeElement) input.value = value;
    }
    for (const { sync, isEmpty } of collapsibles) sync(isEmpty(node, scenario));
    for (const sync of syncs) sync(node, scenario);
  }
  update(node, scenario);

  return {
    element,
    update,
    focusName() {
      const name = fields[0].input;
      name.focus();
      name.select();
    },
  };
}
