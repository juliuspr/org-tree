// The Scenario picker: the page's start view. Lists the Scenarios and, when
// a server is available, creates, duplicates, renames and deletes them.
import {
  createScenario,
  deleteScenario,
  duplicateScenario,
  listScenarios,
  updateScenario,
} from '../api.js';
import { h } from '../dom.js';
import { isReadOnly } from '../read-only.js';
import { t } from '../strings.js';
import { askScenarioDetails, confirmDeleteScenario } from './scenario-dialogs.js';

export async function showPicker(container) {
  const editable = !isReadOnly();
  const list = h('ul', { class: 'picker-list' });
  const messages = h('div', { class: 'picker-messages' });
  const heading = h(
    'div',
    { class: 'picker-heading' },
    h('h2', {}, t('picker.title')),
    editable &&
      h('button', { type: 'button', class: 'primary edit-only', onclick: create }, t('picker.new')),
  );
  container.append(
    h('header', { class: 'topbar' }, h('h1', {}, t('appTitle'))),
    h('section', { class: 'picker' }, heading, messages, list),
  );

  const dateFormat = new Intl.DateTimeFormat(t('locale'), { dateStyle: 'medium', timeStyle: 'short' });

  /** Run a Scenario action, showing its error if it fails. */
  async function attempt(action) {
    messages.replaceChildren();
    try {
      await action();
    } catch (error) {
      messages.append(h('p', { class: 'error', role: 'alert' }, t('picker.actionFailed', error)));
    }
  }

  async function create() {
    const details = await askScenarioDetails({ title: t('picker.newTitle'), submit: t('picker.create') });
    if (!details) return;
    await attempt(async () => {
      const { id } = await createScenario(details);
      location.hash = `#/scenario/${encodeURIComponent(id)}`;
    });
  }

  async function duplicate(scenario) {
    const details = await askScenarioDetails({
      title: t('picker.duplicateTitle', scenario),
      submit: t('picker.duplicate'),
      name: t('scenario.copyName', scenario),
      description: scenario.description,
    });
    if (!details) return;
    await attempt(async () => {
      await duplicateScenario(scenario.id, details);
      await refresh();
    });
  }

  async function edit(scenario) {
    const details = await askScenarioDetails({
      title: t('picker.editTitle', scenario),
      submit: t('picker.save'),
      name: scenario.name,
      description: scenario.description,
    });
    if (!details) return;
    await attempt(async () => {
      await updateScenario(scenario.id, details);
      await refresh();
    });
  }

  async function remove(scenario) {
    if (!(await confirmDeleteScenario(scenario.name))) return;
    await attempt(async () => {
      await deleteScenario(scenario.id);
      await refresh();
    });
  }

  function card(scenario) {
    const { id, name, description, lastChanged } = scenario;
    return h(
      'li',
      { class: 'picker-item' },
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
      // The Tables view is a prototype page for now (app/prototype-tables-live.html).
      h('a', { class: 'picker-tables', href: `prototype-tables-live.html?scenario=${encodeURIComponent(id)}` }, t('picker.tables')),
      editable &&
        h(
          'div',
          { class: 'picker-actions edit-only', role: 'group', 'aria-label': t('picker.actionsFor', { name }) },
          h('button', { type: 'button', onclick: () => edit(scenario) }, t('picker.edit')),
          h('button', { type: 'button', onclick: () => duplicate(scenario) }, t('picker.duplicate')),
          h('button', { type: 'button', class: 'danger', onclick: () => remove(scenario) }, t('picker.delete')),
        ),
    );
  }

  async function refresh() {
    let scenarios;
    try {
      scenarios = await listScenarios();
    } catch (error) {
      list.replaceChildren();
      messages.replaceChildren(h('p', { class: 'error', role: 'alert' }, t('picker.loadFailed', error)));
      return;
    }
    list.replaceChildren(
      ...(scenarios.length === 0
        ? [h('li', { class: 'picker-empty' }, t('picker.empty'))]
        : scenarios.map(card)),
    );
  }

  await refresh();
}
