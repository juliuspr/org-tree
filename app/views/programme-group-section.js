// The Programme group section of a side panel (#23). A Programme's panel
// shows the group it is in, who is Responsible for it through that group
// (#25), and "Remove from group"; a Programme group's
// panel lists its Programmes, with "Add Programme…" (click one on the
// canvas; a Programme in another group moves to this one). Every change goes
// through the Scenario session, which saves it at once.
import { h } from '../dom.js';
import { nodeLabel, programmesOf, responsibleFor, updateNode } from '../model/index.js';
import { t } from '../strings.js';
import { pickNode } from './canvas-pick.js';
import { commitKeepingFrames } from './empty-frames.js';

/**
 * @param {{
 *   session: ReturnType<import('../scenario-session.js').createScenarioSession>,
 *   svg: SVGSVGElement,   the canvas to pick on
 *   nodeId: string,       the Programme or Programme group whose panel this is
 * }} options
 * Returns { element, update(scenario), destroy() }.
 */
export function programmeGroupSection({ session, svg, nodeId }) {
  let picking = null;
  const scenario = () => session.scenario;
  const node = () => scenario().nodes.find((n) => n.id === nodeId);

  // A Programme: its group.
  const groupInfo = h('p', { class: 'group-info' });
  const through = h('ul', { class: 'rel-list group-responsible' }); // Responsible for through the group
  const leave = h(
    'button',
    { type: 'button', onclick: () => commitKeepingFrames(session, updateNode(scenario(), nodeId, { group: undefined })) },
    t('programmeGroup.remove'),
  );

  // A Programme group: its Programmes.
  const list = h('ul', { class: 'group-programmes' });
  const add = h('button', { type: 'button', onclick: () => pickProgramme() }, t('programmeGroup.addProgramme'));

  const isGroup = node()?.kind === 'programme_group';
  const element = h(
    'section',
    { class: 'programme-group' },
    h('h3', {}, t(isGroup ? 'programmeGroup.programmes' : 'kind.programme_group')),
    ...(isGroup ? [list, h('div', { class: 'rel-actions' }, add)] : [groupInfo, through, h('div', { class: 'rel-actions' }, leave)]),
  );

  function pickProgramme() {
    picking?.stop();
    element.classList.add('is-picking');
    picking = pickNode(svg, {
      message: t('programmeGroup.pickProgramme', { name: node().name }),
      accept: (id) => {
        const other = scenario().nodes.find((n) => n.id === id);
        return other?.kind === 'programme' && other.group !== nodeId;
      },
      onPick: (id) => commitKeepingFrames(session, updateNode(scenario(), id, { group: nodeId })),
      onEnd: () => {
        picking = null;
        element.classList.remove('is-picking');
      },
    });
  }

  function update(current) {
    const self = current.nodes.find((n) => n.id === nodeId);
    if (!self) return;
    if (isGroup) {
      const programmes = programmesOf(current, nodeId);
      list.replaceChildren(
        ...(programmes.length > 0
          ? programmes.map((p) => h('li', {}, nodeLabel(current, p)))
          : [h('li', { class: 'rel-empty' }, t('programmeGroup.noProgrammes'))]),
      );
    } else {
      const group = current.nodes.find((n) => n.id === self.group);
      groupInfo.textContent = group ? t('programmeGroup.in', { name: group.name }) : t('programmeGroup.none');
      leave.hidden = !self.group;
      // Who is Responsible for this Programme through its group; the direct ones are in the Relationships list.
      const viaGroup = responsibleFor(current, nodeId).filter((entry) => entry.group);
      through.hidden = viaGroup.length === 0;
      through.replaceChildren(
        ...viaGroup.map(({ node: by, group: via }) =>
          h('li', { class: 'rel-item rel-responsible_for through-group' },
            t('programmeGroup.inChargeThrough', { name: nodeLabel(current, by), group: via.name })),
        ),
      );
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
