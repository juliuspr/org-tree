// Page entry: picks a view from the URL hash.
//   #/                 Scenario picker
//   #/scenario/<id>    one Scenario on the canvas
import { t } from './strings.js';
import { showPicker } from './views/picker.js';
import { showScenario } from './views/scenario.js';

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

addEventListener('hashchange', route);
route();
