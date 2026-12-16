// One Scenario's page: the top bar with the Canvas | Tables switch and the
// view below it. A view puts its controls in the top bar's toolbar, at its
// right end. The page owns the Scenario session and the live updates, so
// the canvas and the Tables view share one session: switching between them
// does not reload, and undo and redo cover edits made in either.
//
// A view (showCanvas, showTables) is mounted with { session, container,
// toolbar, params } and returns { onChange(scenario), onError(problem),
// setParams?(params), destroy() }. The page forwards what the session
// reports to the view shown.
import { h } from '../dom.js';
import { listenForChanges } from '../live-updates.js';
import { isReadOnly } from '../read-only.js';
import { scenarioHash } from '../route.js';
import { createScenarioSession } from '../scenario-session.js';
import { t } from '../strings.js';
import { showCanvas } from './scenario.js';
import { layoutScenario, pinPoints } from '../render/layout.js';
import { showTables } from './tables/tables-view.js';

/**
 * Open Scenario `id` in `container`. Resolves to { id, show(view, params),
 * destroy() }, where `view` is 'canvas' or 'tables'. When the Scenario cannot
 * be loaded, the error is shown with `id: null`: the page is not kept, so the
 * switch's link to the other view opens the Scenario again (the link to the
 * view already shown is the same address and does not; reloading the page does).
 */
export async function openScenarioPage(container, id, view, params) {
  let active = null; // the mounted view: { name, handle }
  let tablesParams = {}; // the last table view chosen, kept for the switch's link
  const title = h('h1', {}, '');
  const switcher = h('nav', { class: 'view-switch', 'aria-label': t('scenario.views') });
  const toolbar = h('div', { class: 'view-toolbar' });
  const topbar = h('header', { class: 'topbar' }, h('a', { class: 'back', href: '#/' }, t('scenario.back')), title, switcher, toolbar);
  container.append(topbar);

  const session = createScenarioSession(id, {
    onChange(scenario) {
      showDetails();
      active?.handle.onChange(scenario);
    },
    onError(problem) {
      active?.handle.onError(problem);
    },
  });

  try {
    await session.load();
  } catch (error) {
    container.append(h('p', { class: 'error', role: 'alert' }, t('scenario.loadFailed', error)));
    // The switch stays, and the page is not registered under this id (`id: null`), so a click on it opens the Scenario again.
    drawSwitch(view);
    return { id: null, show() {}, destroy() {} };
  }

  const stopListening = isReadOnly()
    ? () => {}
    : listenForChanges(
        (change) => {
          session.diskChanged(change);
          active?.handle.diskChanged?.(change); // the Tables view's baseline may be another Scenario
        },
        {
          onReconnect: () => {
            session.reload();
            active?.handle.reconnected?.();
          },
        },
      );

  function showDetails() {
    const { name } = session.details;
    title.textContent = name;
    document.title = `${name} · ${t('appTitle')}`;
  }

  function drawSwitch(name) {
    const link = (target, label) =>
      h('a', { href: scenarioHash(id, target, target === 'tables' ? tablesParams : {}), 'aria-current': target === name ? 'page' : null }, label);
    switcher.replaceChildren(link('canvas', t('scenario.canvas')), link('tables', t('scenario.tables')));
  }

  function show(name, nextParams = {}) {
    if (name === 'tables') tablesParams = nextParams;
    if (active?.name === name) {
      active.handle.setParams?.(nextParams);
      drawSwitch(name);
      return;
    }
    active?.handle.destroy();
    container.replaceChildren(topbar);
    const mount = name === 'tables' ? showTables : showCanvas;
    active = { name, handle: mount({ session, container, toolbar, params: nextParams, drawnAt: (scenario) => pinPoints(layoutScenario(scenario)) }) };
    drawSwitch(name);
  }

  showDetails();
  show(view, params);
  return {
    id,
    show,
    destroy() {
      stopListening();
      active?.handle.destroy();
      active = null;
    },
  };
}
