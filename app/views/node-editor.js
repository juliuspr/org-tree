// Editing Nodes: a toolbar to add a Role, Unit, Body, Stakeholder or Programme (pinned
// at the centre of the view), click a Node to select it, and a side panel to edit the selected Node's fields.
// Shift-click adds a Node to the selection or takes it out (a Shift-drag box,
// marquee.js, adds several); with more than one selected the panel gives way
// to a count, and dragging any of them moves them all (pinning.js).
// Every change goes through the Scenario session, which saves it at once.
// Only wired when the page is not read-only.
import { h } from '../dom.js';
import { NODE_KINDS, PROGRAMME_TYPES, addBodyType, addNode, addRoleType, pinNode, removeNode, updateNode } from '../model/index.js';
import { pathwaysUsingNode } from '../model/index.js';
import { toggleInSelection } from '../selection.js';
import { t } from '../strings.js';
import { relationshipSection } from './relationship-editor.js';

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

  toolbarHost.append(
    h(
      'div',
      { class: 'node-toolbar edit-only', role: 'toolbar', 'aria-label': t('edit.toolbar') },
      ...NODE_KINDS.map((kind) =>
        h('button', { type: 'button', onclick: () => add(kind) }, t('edit.add', { kind: t(`kind.${kind}`) })),
      ),
    ),
  );
  const count = h('p', { class: 'selection-count edit-only', 'aria-live': 'polite', hidden: true });
  countHost.append(count);

  function add(kind) {
    let scenario = session.scenario;
    if (kind === 'body' && scenario.bodyTypes.length === 0) {
      const bodyType = prompt(t('edit.firstBodyType'));
      if (!bodyType?.trim()) return;
      scenario = addBodyType(scenario, bodyType);
    }
    const added = addNode(scenario, { kind, name: t('edit.newName', { kind: t(`kind.${kind}`) }) });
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
    count.textContent = t('edit.selectedCount', { count: selection.length });
    onSelect();
  }

  function showPanel(id) {
    if (id === selectedId) return;
    selectedId = id;
    relationships?.destroy();
    relationships = null;
    panel?.element.remove();
    panel = null;
    const node = session.scenario.nodes.find((n) => n.id === id);
    if (node) {
      panel = nodePanel(node, session.scenario, {
        change: (changes) => session.commit(updateNode(session.scenario, selectedId, changes)),
        // Add a Body or Role type to the Scenario's list and give it to this Node.
        addType: (field, type) => {
          const value = type.trim();
          const withType = (field === 'roleType' ? addRoleType : addBodyType)(session.scenario, value);
          session.commit(updateNode(withType, selectedId, { [field]: value }));
        },
        remove: () => remove(selectedId),
        close: () => select(null),
      });
      relationships = relationshipSection({ session, svg, nodeId: id });
      panel.element.querySelector('.fields').after(relationships.element);
      panelHost.append(panel.element);
    } else {
      selectedId = null;
    }
  }

  function remove(id) {
    const scenario = session.scenario;
    const node = scenario.nodes.find((n) => n.id === id);
    const count = scenario.relationships.filter((r) => r.from === id || r.to === id).length;
    const used = pathwaysUsingNode(scenario, id).map(({ signal, pathway }) => `${signal.name}: ${pathway.name}`);
    let question = t('edit.confirmDelete', { name: node.name, count });
    if (used.length > 0) question += `\n\n${t('edit.deleteUsedByPathways', { name: node.name, pathways: used })}`;
    if (!confirm(question)) return;
    select(null);
    session.commit(removeNode(scenario, id));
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
      }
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
  const fields = []; // { input, read: (node) => value }
  const field = (label, input, read, hint) => {
    input.id = `node-${n}-${fields.length}`;
    fields.push({ input, read });
    return h('div', { class: 'field' }, h('label', { for: input.id }, label), input, hint);
  };

  const text = (name, read, { multiline = false, type = 'text' } = {}) => {
    const input = multiline ? h('textarea', { name, rows: 3 }) : h('input', { name, type, autocomplete: 'off', required: true });
    input.addEventListener('change', () => actions.change({ [name]: input.value }));
    return field(t(`field.${name}`), input, read);
  };

  const number = (name, step) => {
    const input = h('input', { name, type: 'number', min: 0, step, inputmode: 'decimal' });
    input.addEventListener('change', () =>
      actions.change({ [name]: input.value === '' ? undefined : Number(input.value) }),
    );
    return field(t(`field.${name}`), input, (node) => node[name] ?? '');
  };

  // Job description or Mandate: text and/or link, saved together.
  const documentFields = (name) => {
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
    const save = () => actions.change({ [name]: { text: textInput.value, url: urlInput.value } });
    textInput.addEventListener('change', save);
    urlInput.addEventListener('change', save);
    const link = h('a', { target: '_blank', rel: 'noopener noreferrer' }, t('edit.openLink'));
    fields.push({ input: link, read: (node) => node[name]?.url ?? '', link: true });
    return h(
      'fieldset',
      {},
      h('legend', {}, t(`field.${name}`)),
      field(t('field.text'), textInput, (node) => node[name]?.text ?? ''),
      field(t('field.url'), urlInput, (node) => node[name]?.url ?? '', link),
    );
  };

  // A Body type or Role type: pick one from the Scenario's list (`list`), or
  // add a new one. A Role's type is optional, so its list starts with "none".
  const typeFields = (name, list, { optional = false } = {}) => {
    const select = h('select', { name });
    select.addEventListener('change', () => actions.change({ [name]: select.value }));
    fields.push({ input: select, read: (node) => node[name] ?? '', options: { list, optional } });
    const label = name === 'roleType' ? t('edit.newRoleType') : t('edit.newBodyType');
    const newType = h('input', { name: `new-${name}`, type: 'text', autocomplete: 'off', placeholder: label });
    newType.id = `node-${n}-new-${name}`;
    const addType = (event) => {
      event.preventDefault();
      if (!newType.value.trim()) return;
      actions.addType(name, newType.value);
      newType.value = '';
    };
    return h(
      'div',
      {},
      field(t(`field.${name}`), select, (node) => node[name] ?? ''),
      h(
        'form',
        { class: 'inline-add', onsubmit: addType },
        h('label', { for: newType.id, class: 'visually-hidden' }, label),
        newType,
        h('button', { type: 'submit' }, t('edit.addType')),
      ),
    );
  };

  // A Programme type: one of the fixed list, which cannot be added to.
  const programmeTypeField = () => {
    const select = h('select', { name: 'programmeType' }, ...PROGRAMME_TYPES.map((v) => h('option', { value: v }, v)));
    select.addEventListener('change', () => actions.change({ programmeType: select.value }));
    return field(t('field.programmeType'), select, (node) => node.programmeType ?? '');
  };

  const kindFields = {
    role: () => [
      typeFields('roleType', 'roleTypes', { optional: true }),
      number('fte', 'any'),
      number('headcount', 1),
      documentFields('jobDescription'),
    ],
    body: () => [typeFields('bodyType', 'bodyTypes'), documentFields('mandate')],
    programme: () => [programmeTypeField()],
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
      text('description', (node) => node.description ?? '', { multiline: true }),
      ...(kindFields[node.kind]?.() ?? []),
    ),
    h('button', { type: 'button', class: 'danger', onclick: actions.remove }, t('edit.delete')),
  );

  function update(node, scenario) {
    for (const { input, read, options, link } of fields) {
      const value = read(node);
      if (link) {
        input.hidden = value === '';
        input.href = value || '#';
        continue;
      }
      if (options) {
        // A value missing from the list (invalid data) is still shown, so it isn't lost.
        const types = scenario[options.list] ?? [];
        const values = types.includes(value) || value === '' ? types : [value, ...types];
        input.replaceChildren(
          ...(options.optional ? [h('option', { value: '' }, t('edit.noType'))] : []),
          ...values.map((v) => h('option', { value: v }, v)),
        );
      }
      if (input !== document.activeElement) input.value = value;
    }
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
