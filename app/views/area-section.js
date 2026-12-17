// The Areas section of a Node's side panel (#59): the Areas the Node is in,
// in file order, each a button that opens that Area's panel.
import { h } from '../dom.js';
import { areasContaining } from '../model/index.js';
import { t } from '../strings.js';

/**
 * @param {{ scenario: object, nodeId: string, open: (areaId: string) => void }} options
 * `nodeId` is the Node whose panel this is. Returns { element, update(scenario) }.
 */
export function areaSection({ scenario, nodeId, open }) {
  const list = h('ul', { class: 'node-areas' });
  const element = h('section', { class: 'node-areas-section' }, h('h3', {}, t('area.areas')), list);

  function update(current) {
    const areas = areasContaining(current, nodeId);
    list.replaceChildren(
      ...(areas.length > 0
        ? areas.map((area) =>
            h(
              'li',
              {},
              h('button', { type: 'button', class: 'link', title: t('area.open', { label: area.label }), onclick: () => open(area.id) }, area.label),
            ),
          )
        : [h('li', { class: 'rel-empty' }, t('area.none'))]),
    );
  }

  update(scenario);
  return { element, update };
}
