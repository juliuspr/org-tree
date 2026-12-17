// The open Area's side panel (area-panel.js), shown by the node editor in
// place of a Node's (#59): each change is one commit through the Scenario
// session, and "Add Node…" waits for a Node to be clicked on the canvas
// (canvas-pick.js).
import { addAreaMember, areaById, canBeInArea, membersOfArea, removeArea, removeAreaMember, updateArea } from '../model/index.js';
import { t } from '../strings.js';
import { createAreaPanel } from './area-panel.js';
import { pickNode } from './canvas-pick.js';

/**
 * @param {{
 *   session: ReturnType<import('../scenario-session.js').createScenarioSession>,
 *   svg: SVGSVGElement,     the canvas, to pick a Node from
 *   panelHost: Element,     where the panel goes
 *   onClose: () => void,    the panel was closed or its Area deleted (to clear the selection)
 * }} options
 * Returns { show(id), update(scenario), id, destroy() }.
 */
export function createAreaEditor({ session, svg, panelHost, onClose }) {
  let areaId = null; // the Area in the panel
  let panel = null;
  let picking = null; // "Add Node…", while it waits for a click

  /** Show the panel of the Area `id`, or none for null. */
  function show(id) {
    if (id === areaId) return;
    areaId = id;
    picking?.stop();
    panel?.element.remove();
    panel = null;
    if (!id) return;
    panel = createAreaPanel(id, session.scenario, {
      change: (changes) => session.commit(updateArea(session.scenario, id, changes)),
      removeMember: (nodeId) => session.commit(removeAreaMember(session.scenario, id, nodeId)),
      pickMember: () => pickMember(id),
      remove: () => {
        onClose();
        session.commit(removeArea(session.scenario, id));
      },
      close: onClose,
    });
    panelHost.append(panel.element);
  }

  /** "Add Node…": add the next Node clicked on the canvas (not a Variant, not a member) to the Area `id`. */
  function pickMember(id) {
    const area = () => areaById(session.scenario, id);
    picking?.stop();
    panel.element.classList.add('is-picking');
    picking = pickNode(svg, {
      message: t('area.pickMember', { label: area()?.label ?? '' }),
      accept: (nodeId) => {
        const node = session.scenario.nodes.find((n) => n.id === nodeId);
        return canBeInArea(node) && !membersOfArea(area()).includes(nodeId);
      },
      onPick: (nodeId) => session.commit(addAreaMember(session.scenario, id, nodeId)),
      onEnd: () => {
        picking = null;
        panel?.element.classList.remove('is-picking');
      },
    });
  }

  return {
    show,
    /** Bring the panel up to date with `scenario`. */
    update(scenario) {
      panel?.update(scenario);
    },
    /** The id of the Area in the panel, or null. */
    get id() {
      return areaId;
    },
    destroy() {
      picking?.stop();
    },
  };
}
