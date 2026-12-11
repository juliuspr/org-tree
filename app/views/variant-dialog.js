// Adding a Variant (#43): a Variant belongs to exactly one Programme, so its
// Programme is chosen before it is added.
import { h } from '../dom.js';
import { nodeLabel } from '../model/index.js';
import { t } from '../strings.js';
import { open } from './scenario-dialogs.js';

let nextId = 0;

/**
 * Ask which Programme of `scenario` a new Variant belongs to, starting at
 * `preselected` (a Programme id) when given. Resolves to the Programme's id,
 * or null if cancelled or the Scenario has no Programmes.
 */
export async function askVariantProgramme(scenario, preselected) {
  const programmes = scenario.nodes.filter((n) => n.kind === 'programme');
  if (programmes.length === 0) {
    alert(t('variant.add.noProgrammes'));
    return null;
  }
  const n = ++nextId;
  const select = h(
    'select',
    { id: `variant-programme-${n}`, name: 'programme', autofocus: true },
    ...programmes.map((p) => h('option', { value: p.id, selected: p.id === preselected }, nodeLabel(scenario, p))),
  );
  const dialog = h(
    'dialog',
    { class: 'scenario-dialog', 'aria-labelledby': `variant-add-title-${n}` },
    h(
      'form',
      { method: 'dialog' },
      h('h1', { id: `variant-add-title-${n}` }, t('variant.add.title')),
      h('label', { for: select.id }, t('variant.add.explain')),
      select,
      h(
        'div',
        { class: 'dialog-actions' },
        h('button', { type: 'button', onclick: () => dialog.close('') }, t('picker.cancel')),
        h('button', { value: 'add', class: 'primary' }, t('variant.add.confirm')),
      ),
    ),
  );
  return (await open(dialog)) === 'add' ? select.value : null;
}
