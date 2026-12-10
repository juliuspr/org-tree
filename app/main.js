// Page entry: picks a view from the URL hash.
//   #/                 Scenario picker
//   #/scenario/<id>    one Scenario on the canvas
import { t } from './strings.js';
import { showPicker } from './views/picker.js';
import { showScenario } from './views/scenario.js';
import { h } from './dom.js';
import { detectReadOnly } from './read-only.js';

const app = document.getElementById('app');
let teardown = () => {};

function route() {
  teardown();
  teardown = () => {};
  app.replaceChildren();
  document.title = t('appTitle');

  const match = location.hash.match(/^#\/scenario\/(.+)$/);
  const result = match
    ? showScenario(app, decodeURIComponent(match[1]))
    : showPicker(app);
  Promise.resolve(result).then((cleanup) => {
    if (typeof cleanup === 'function') teardown = cleanup;
  });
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
