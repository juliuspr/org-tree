// The Scenario picker: the page's start view.
import { listScenarios } from '../api.js';
import { h } from '../dom.js';
import { t } from '../strings.js';

export async function showPicker(container) {
  const list = h('ul', { class: 'picker-list' });
  container.append(
    h('header', { class: 'topbar' }, h('h1', {}, t('appTitle'))),
    h('section', { class: 'picker' }, h('h2', {}, t('picker.title')), list),
  );

  let scenarios;
  try {
    scenarios = await listScenarios();
  } catch (error) {
    list.replaceWith(h('p', { class: 'error', role: 'alert' }, t('picker.loadFailed', error)));
    return;
  }

  if (scenarios.length === 0) list.replaceWith(h('p', {}, t('picker.empty')));
  const dateFormat = new Intl.DateTimeFormat(t('locale'), { dateStyle: 'medium', timeStyle: 'short' });

  list.append(
    ...scenarios.map(({ id, name, description, lastChanged }) =>
      h(
        'li',
        {},
        h(
          'a',
          { class: 'picker-card', href: `#/scenario/${encodeURIComponent(id)}` },
          h('span', { class: 'picker-name' }, name),
          description && h('span', { class: 'picker-description' }, description),
          lastChanged &&
            h(
              'time',
              { class: 'picker-changed', datetime: lastChanged },
              t('picker.lastChanged', { date: dateFormat.format(new Date(lastChanged)) }),
            ),
        ),
      ),
    ),
  );
}
