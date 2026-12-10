// Page entry: picks a view from the URL hash (see route.js).
//   #/                          Scenario picker
//   #/scenario/<id>             one Scenario on the canvas
//   #/scenario/<id>/tables      the same Scenario's Tables view
// Moving between a Scenario's canvas and tables keeps the Scenario page (and
// its session) open: only the view below the top bar changes.
import { t } from './strings.js';
import { showPicker } from './views/picker.js';
import { openScenarioPage } from './views/scenario-page.js';
import { h } from './dom.js';
import { detectReadOnly } from './read-only.js';
import { parseRoute } from './route.js';

const app = document.getElementById('app');
let teardown = () => {};
let page = null; // the open Scenario page, if any
let navigation = 0; // counts routes, so a slow load can tell it was overtaken

async function route() {
  const target = parseRoute(location.hash);
  const mine = ++navigation;

  if (target.name === 'scenario' && page?.id === target.id) {
    page.show(target.view, target.params);
    return;
  }

  teardown();
  teardown = () => {};
  page = null;
  // Each route draws into a container of its own, so one overtaken by a later
  // route cannot draw into the new page.
  const container = h('div', { class: 'route' });
  app.replaceChildren(container);
  document.title = t('appTitle');

  if (target.name !== 'scenario') {
    const cleanup = await showPicker(container);
    if (mine !== navigation) cleanup?.();
    else if (typeof cleanup === 'function') teardown = cleanup;
    return;
  }
  const opened = await openScenarioPage(container, target.id, target.view, target.params);
  if (mine !== navigation) {
    opened.destroy();
    return;
  }
  page = opened;
  teardown = () => opened.destroy();
}

// Without the server the page is read-only (see read-only.js); decide that
// before the first view loads.
if (await detectReadOnly()) {
  document.body.append(
    h('p', { class: 'read-only-notice', role: 'status', title: t('readOnly.explain') }, t('readOnly.notice')),
  );
}

addEventListener('hashchange', route);
route();
