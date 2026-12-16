// Editing Nodes: a "+ Add" menu (add-menu.js) to add a Role, Unit, Body, Stakeholder, Programme, Variant
// (after choosing its Programme), Course or Course part (pinned at the centre
// of the view), click a Node to select it, and a side panel to edit the selected Node's fields.
// Shift-click adds a Node to the selection or takes it out (a Shift-drag box,
// marquee.js, adds several); with more than one selected the panel gives way
// to a count, and dragging any of them moves them all (pinning.js). With two
// or more Programmes selected, "Group Programmes" puts them in a new
// Programme group (#23). Four buttons line the selection up: align top,
// align left, space evenly across and down (arrangeNodes). With two or more
// Nodes selected that aren't Variants, "Make Area" makes an Area of them (#59);
// clicking an Area's label tab selects its members and opens its panel
// (area-panel.js), as does choosing it in a Node's panel (area-section.js).
// Every change goes through the Scenario session, which saves it at once.
// Only wired when the page is not read-only.
import { h, s } from '../dom.js';
import {
  TYPE_LISTS,
  addArea,
  addAreaMember,
  addNode,
  arrangeNodes,
  addNodeType,
  groupProgrammes,
  isProgrammeOrGroup,
  membersOfArea,
  pinNode,
  removalEffects,
  removeArea,
  removeAreaMember,
  removeNode,
  setTypeDocument,
  typeListOf,
  updateArea,
  updateNode,
} from '../model/index.js';
import { toggleInSelection } from '../selection.js';
import { t } from '../strings.js';
import { boxSize, layoutScenario, pinPoint, pinPoints } from '../render/layout.js';
import { addMenu } from './add-menu.js';
import { createAreaPanel } from './area-panel.js';
import { areaSection } from './area-section.js';
import { pickNode } from './canvas-pick.js';
import { deleteQuestion } from './delete-question.js';
import { commitKeepingFrames } from './empty-frames.js';
import { createNodePanel } from './node-panel.js';
import { confirmDeleteProgrammeGroup } from './programme-group-delete.js';
import { programmeGroupSection } from './programme-group-section.js';
import { relationshipSection } from './relationship-editor.js';
import { askVariantProgramme } from './variant-dialog.js';
import { variantSection } from './variant-section.js';

const CLICK_SLOP = 4; // px the pointer may move and still count as a click

// The arrange buttons: what each does (see arrangeNodes), how many Nodes it
// needs, and its icon's lines and boxes in a 16 × 16 square.
const ARRANGE_BUTTONS = [
  { arrangement: 'top', needs: 2, lines: [[1, 2, 15, 2]], boxes: [[3, 4, 4, 10], [9, 4, 4, 6]] },
  { arrangement: 'left', needs: 2, lines: [[2, 1, 2, 15]], boxes: [[4, 3, 10, 4], [4, 9, 6, 4]] },
  { arrangement: 'spaceX', needs: 3, lines: [], boxes: [[1, 4, 3, 8], [6.5, 4, 3, 8], [12, 4, 3, 8]] },
  { arrangement: 'spaceY', needs: 3, lines: [], boxes: [[4, 1, 8, 3], [4, 6.5, 8, 3], [4, 12, 8, 3]] },
];

/**
 * @param {{
 *   session: ReturnType<import('../scenario-session.js').createScenarioSession>,
 *   svg: SVGSVGElement,          the canvas; Nodes carry data-id
 *   toolbarHost: Element,        where the "+ Add" menu goes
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
  let areas = null; // the panel's Areas section (#59)
  let areaId = null; // the Area in the side panel instead of a Node (#59): its members are the selection
  let areaPanel = null;
  let picking = null; // "Add Node…" in the Area panel, while it waits for a click

  const toolbar = addMenu({ onAdd: (kind) => add(kind) });
  toolbarHost.append(toolbar);
  // With several Nodes selected: how many, and what can be done with them.
  const countText = h('span', { 'aria-live': 'polite' });
  const groupButton = h('button', { type: 'button', onclick: () => groupSelection(), hidden: true }, t('programmeGroup.create'));
  const areaButton = h('button', { type: 'button', onclick: () => makeArea(), hidden: true }, t('area.make'));
  const arrangeButtons = ARRANGE_BUTTONS.map(({ arrangement, needs, lines, boxes }) => {
    const label = t(`edit.arrange.${arrangement}`);
    const icon = s(
      'svg',
      { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': 'true' },
      lines.map(([x1, y1, x2, y2]) => s('line', { x1, y1, x2, y2, stroke: 'currentColor', 'stroke-width': 1.5 })),
      boxes.map(([x, y, width, height]) => s('rect', { x, y, width, height, fill: 'currentColor' })),
    );
    const button = h('button', { type: 'button', class: 'icon', title: label, 'aria-label': label, onclick: () => arrange(arrangement) }, icon);
    return { button, needs };
  });
  const count = h(
    'div',
    { class: 'selection-count edit-only', hidden: true },
    countText,
    arrangeButtons.map(({ button }) => button),
    groupButton,
    areaButton,
  );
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

  /** The selected Nodes that can be in an Area (not Variants), if they are two or more. */
  function selectedForArea() {
    const nodes = selection.map((id) => session.scenario.nodes.find((n) => n.id === id)).filter((n) => n && n.kind !== 'variant');
    return nodes.length >= 2 ? nodes : null;
  }

  /** Ask for a label and make an Area of the selected Nodes, then open it. */
  function makeArea() {
    const nodes = selectedForArea();
    if (!nodes) return;
    const label = prompt(t('area.labelPrompt'), '');
    if (!label?.trim()) return;
    const { scenario, area } = addArea(session.scenario, nodes.map((n) => n.id), label);
    session.commit(scenario);
    openArea(area.id);
  }

  /** Select the members of the Area `id` and open its panel. */
  function openArea(id) {
    const area = (session.scenario.areas ?? []).find((a) => a.id === id);
    if (area) setSelection(membersOfArea(area), { area: id });
  }

  /** Line up or space out the selected Nodes as they are drawn now, and pin them there. */
  function arrange(arrangement) {
    const layout = layoutScenario(session.scenario);
    const drawn = Object.fromEntries([...layout.positions].map(([id, p]) => [id, { ...p, ...boxSize(layout, id), pin: pinPoint(layout, id) }]));
    session.commit(arrangeNodes(session.scenario, selection, arrangement, drawn));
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

  /** Select the Nodes `ids` (those that exist); with `area`, they are that Area's members and its panel shows. */
  function setSelection(ids, { area = null } = {}) {
    const existing = new Set(session.scenario.nodes.map((n) => n.id));
    const next = [...new Set(ids)].filter((id) => existing.has(id));
    if (area === areaId && next.length === selection.length && next.every((id, i) => id === selection[i])) return;
    selection = next;
    showArea(area);
    showPanel(selection.length === 1 && !area ? selection[0] : null);
    count.hidden = selection.length < 2;
    countText.textContent = t('edit.selectedCount', { count: selection.length });
    groupButton.hidden = !selectedProgrammes();
    areaButton.hidden = !selectedForArea();
    for (const { button, needs } of arrangeButtons) button.disabled = selection.length < needs;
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
    areas = null;
    panel?.element.remove();
    panel = null;
    const node = session.scenario.nodes.find((n) => n.id === id);
    if (node) {
      panel = createNodePanel(node, session.scenario, {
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
      if (node.kind !== 'variant') {
        areas = areaSection({ scenario: session.scenario, nodeId: id, open: openArea });
        relationships.element.before(areas.element);
      }
      panelHost.append(panel.element);
    } else {
      selectedId = null;
    }
  }

  /** Show the panel of the Area `id` in place of a Node's, or none for null. */
  function showArea(id) {
    if (id === areaId) return;
    areaId = id;
    picking?.stop();
    areaPanel?.element.remove();
    areaPanel = null;
    if (!id) return;
    areaPanel = createAreaPanel(id, session.scenario, {
      change: (changes) => session.commit(updateArea(session.scenario, id, changes)),
      removeMember: (nodeId) => session.commit(removeAreaMember(session.scenario, id, nodeId)),
      pickMember: () => pickMember(id),
      remove: () => {
        select(null);
        session.commit(removeArea(session.scenario, id));
      },
      close: () => select(null),
    });
    panelHost.append(areaPanel.element);
  }

  /** "Add Node…": add the next Node clicked on the canvas (not a Variant, not a member) to the Area `id`. */
  function pickMember(id) {
    const area = () => (session.scenario.areas ?? []).find((a) => a.id === id);
    picking?.stop();
    areaPanel.element.classList.add('is-picking');
    picking = pickNode(svg, {
      message: t('area.pickMember', { label: area()?.label ?? '' }),
      accept: (nodeId) => {
        const node = session.scenario.nodes.find((n) => n.id === nodeId);
        return Boolean(node) && node.kind !== 'variant' && !membersOfArea(area()).includes(nodeId);
      },
      onPick: (nodeId) => session.commit(addAreaMember(session.scenario, id, nodeId)),
      onEnd: () => {
        picking = null;
        areaPanel?.element.classList.remove('is-picking');
      },
    });
  }

  async function remove(id) {
    const scenario = session.scenario;
    const node = scenario.nodes.find((n) => n.id === id);
    if (node.kind === 'programme_group') {
      const { relationships: touching, pathways, areas } = removalEffects(scenario, id);
      const used = pathways.map(({ signal, pathway }) => `${signal.name}: ${pathway.name}`);
      const name = (nodeId) => scenario.nodes.find((n) => n.id === nodeId)?.name ?? nodeId;
      const relationships = touching.map((r) =>
        t('programmeGroup.delete.relationship', { from: name(r.from), type: t(`relationship.${r.type}`), to: name(r.to) }),
      );
      const answer = await confirmDeleteProgrammeGroup(scenario, node, { relationships, pathways: used, areas: areas.map((a) => a.label) });
      if (!answer) return;
      // The Scenario may have changed under the open dialog (live reload): delete from the current one.
      const current = session.scenario;
      if (!current.nodes.some((n) => n.id === id)) return;
      select(null);
      session.commit(removeNode(current, id, { ...answer, drawnAt: pinPoints(layoutScenario(current)) }));
      return;
    }
    if (!confirm(deleteQuestion(scenario, id))) return;
    select(null);
    commitKeepingFrames(session, removeNode(scenario, id));
  }

  // Click a Node to select it, the background to deselect; Shift-click a
  // Node to add it or take it out, the background to keep the selection. Panning captures
  // the pointer, so the click target is not reliable: remember what was
  // under the pointer when it went down, and ignore drags.
  let down = null;
  const onPointerDown = (event) => {
    down = {
      id: event.target.closest?.('[data-id]')?.dataset.id ?? null,
      area: event.target.closest?.('.area-label')?.dataset.area ?? null, // an Area's label tab (render/areas.js)
      x: event.clientX,
      y: event.clientY,
      shift: event.shiftKey,
    };
  };
  const onClick = (event) => {
    if (!down) return;
    const moved = Math.hypot(event.clientX - down.x, event.clientY - down.y);
    if (moved <= CLICK_SLOP && down.area) openArea(down.area);
    else if (moved <= CLICK_SLOP && down.shift) {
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
      // Drop Nodes that no longer exist; an open Area's members stay the selection, and a gone Area closes.
      const area = areaId && (scenario.areas ?? []).find((a) => a.id === areaId);
      if (area) setSelection(membersOfArea(area), { area: areaId });
      else setSelection(areaId ? [] : selection);
      areaPanel?.update(scenario);
      const node = scenario.nodes.find((n) => n.id === selectedId);
      if (node) {
        panel?.update(node, scenario);
        relationships?.update(scenario);
        grouping?.update(scenario);
        variants?.update(scenario);
        areas?.update(scenario);
      }
      groupButton.hidden = !selectedProgrammes();
      areaButton.hidden = !selectedForArea();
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
    openArea,
    destroy() {
      picking?.stop();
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
