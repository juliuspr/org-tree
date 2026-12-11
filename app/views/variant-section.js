// The Variants section of a Programme's side panel (#43): the Programme's
// Variants, in file order. A Variant is added with "+ Variant" in the
// toolbar, which offers the selected Programme first.
import { h } from '../dom.js';
import { variantsOf } from '../model/index.js';
import { t } from '../strings.js';

/**
 * @param {{ session: ReturnType<import('../scenario-session.js').createScenarioSession>, nodeId: string }} options
 * `nodeId` is the Programme whose panel this is. Returns { element, update(scenario) }.
 */
export function variantSection({ session, nodeId }) {
  const list = h('ul', { class: 'programme-variants' });
  const element = h('section', { class: 'programme-variants-section' }, h('h3', {}, t('variant.variants')), list);

  function update(current) {
    const variants = variantsOf(current, nodeId);
    list.replaceChildren(
      ...(variants.length > 0 ? variants.map((v) => h('li', {}, v.name)) : [h('li', { class: 'rel-empty' }, t('variant.none'))]),
    );
  }

  update(session.scenario);
  return { element, update };
}
