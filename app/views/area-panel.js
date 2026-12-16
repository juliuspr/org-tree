// The side panel for one Area (#59), opened by the node editor when an
// Area's label tab is clicked or an Area is chosen in a Node's panel: its
// label, description and colour, its members (each with a remove button),
// "Add Node…" and "Delete Area". Fields save through `actions` when they
// change (on blur or Enter), not on every keystroke.
import { h } from '../dom.js';
import { AREA_COLOURS, areaColour, membersOfArea, nodeLabel } from '../model/index.js';
import { t } from '../strings.js';
import { fillSelect, labelled, show } from './node-fields.js';

/**
 * The panel for the Area `areaId` of `scenario`.
 * `actions`: change(fields), removeMember(nodeId), pickMember(), remove(), close().
 * Returns { element, update(scenario), focusLabel() }.
 */
export function createAreaPanel(areaId, scenario, actions) {
  const label = h('input', { name: 'label', type: 'text', autocomplete: 'off', required: true });
  const description = h('textarea', { name: 'description', rows: 3 });
  const colour = h('select', { name: 'colour' });
  label.addEventListener('change', () => actions.change({ label: label.value }));
  description.addEventListener('change', () => actions.change({ description: description.value }));
  colour.addEventListener('change', () => actions.change({ colour: colour.value }));
  const members = h('ul', { class: 'area-members' });

  const element = h(
    'aside',
    { class: 'side-panel area-panel edit-only', 'aria-label': t('area.panel') },
    h(
      'header',
      {},
      h('h2', {}, t('area.title')),
      h('button', { type: 'button', class: 'close', onclick: actions.close, 'aria-label': t('edit.close'), title: t('edit.close') }, '×'),
    ),
    h('div', { class: 'fields' }, labelled(t('area.label'), label), labelled(t('area.description'), description), labelled(t('area.colour'), colour)),
    h(
      'section',
      { class: 'area-members-section' },
      h('h3', {}, t('area.members')),
      members,
      h('div', { class: 'rel-actions' }, h('button', { type: 'button', onclick: actions.pickMember }, t('area.addMember'))),
    ),
    h('button', { type: 'button', class: 'danger', onclick: actions.remove }, t('area.delete')),
  );

  function update(current) {
    const areas = current.areas ?? [];
    const index = areas.findIndex((a) => a.id === areaId);
    const area = areas[index];
    if (!area) return;
    show(label, area.label ?? '');
    show(description, area.description ?? '');
    fillSelect(colour, AREA_COLOURS.map((name) => ({ value: name, label: t(`area.colour.${name}`) })), areaColour(area, index));
    members.replaceChildren(
      ...membersOfArea(area).map((id) => {
        const node = current.nodes.find((n) => n.id === id);
        const name = node ? nodeLabel(current, node) : id;
        const remove = h(
          'button',
          { type: 'button', class: 'icon', 'aria-label': t('area.removeMember', { name }), title: t('area.removeMember', { name }), onclick: () => actions.removeMember(id) },
          '×',
        );
        return h('li', { class: 'area-member' }, h('span', {}, name), remove);
      }),
    );
  }
  update(scenario);

  return {
    element,
    update,
    focusLabel() {
      label.focus();
      label.select();
    },
  };
}
