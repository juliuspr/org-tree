// One Scenario on the canvas. Loads the Scenario, validates it, draws it,
// and wires the canvas controls. Editing Nodes lives in node-editor.js and
// saving in scenario-session.js; neither is wired in read-only mode.
import { h, s } from '../dom.js';
import { validateScenario } from '../model/index.js';
import { isReadOnly } from '../read-only.js';
import { renderScenario } from '../render/renderer.js';
import { createViewport } from '../render/viewport.js';
import { createScenarioSession } from '../scenario-session.js';
import { t } from '../strings.js';
import { createNodeEditor } from './node-editor.js';
import { relationshipToggles } from './relationship-toggles.js';

export async function showScenario(container, id) {
  const title = h('h1', {}, '');
  const messages = h('div', { class: 'messages', 'aria-live': 'polite' });
  const problems = h('div', {}); // errors in the data itself
  const notices = h('div', {}); // the outcome of the last save, if it failed
  messages.append(problems, notices);
  const layer = s('g', { class: 'viewport' });
  const svg = s('svg', { class: 'canvas', role: 'img' }, layer);
  const viewport = createViewport(svg, layer);

  const toolbar = h(
    'div',
    { class: 'canvas-controls' },
    h('button', { type: 'button', onclick: () => viewport.zoomIn(), title: t('canvas.zoomIn'), 'aria-label': t('canvas.zoomIn') }, '+'),
    h('button', { type: 'button', onclick: () => viewport.zoomOut(), title: t('canvas.zoomOut'), 'aria-label': t('canvas.zoomOut') }, '−'),
    h('button', { type: 'button', onclick: () => viewport.fit() }, t('canvas.fit')),
  );
  const topbar = h('header', { class: 'topbar' }, h('a', { class: 'back', href: '#/' }, t('scenario.back')), title);
  const workspace = h(
    'div',
    { class: 'workspace' },
    h('section', { class: 'canvas-wrap' }, svg, toolbar, messages, relationshipToggles(svg)),
  );
  container.append(topbar, workspace);

  let editor = null;
  const draw = (scenario) => {
    renderScenario(layer, scenario, { selected: editor?.selected ?? null });
    showProblems(problems, validateScenario(scenario));
  };

  const session = createScenarioSession(id, {
    onChange(scenario) {
      draw(scenario);
      editor?.refresh(scenario);
    },
    onError(problem) {
      showNotice(notices, problem);
    },
  });

  let scenario;
  try {
    scenario = await session.load();
  } catch (error) {
    messages.append(h('p', { class: 'error', role: 'alert' }, t('scenario.loadFailed', error)));
    return () => viewport.destroy();
  }

  const { name } = session.details;
  title.textContent = name;
  document.title = `${name} · ${t('appTitle')}`;
  svg.setAttribute('aria-label', name);

  if (!isReadOnly()) {
    editor = createNodeEditor({
      session,
      svg,
      toolbarHost: topbar,
      panelHost: workspace,
      onSelect: () => draw(session.scenario),
    });
  }

  draw(scenario);
  viewport.fit();
  return () => {
    editor?.destroy();
    viewport.destroy();
  };
}

/** List the data's validation errors, or nothing if it is valid. */
function showProblems(container, errors) {
  container.replaceChildren(
    ...(errors.length === 0
      ? []
      : [
          h(
            'div',
            { class: 'error', role: 'alert' },
            h('p', {}, t('scenario.invalid')),
            h('ul', {}, ...errors.map((e) => h('li', {}, e.message))),
          ),
        ]),
  );
}

/** Show why a save failed, with a button to dismiss it. */
function showNotice(container, { kind, message, errors = [] }) {
  const dismiss = h('button', { type: 'button', class: 'dismiss', 'aria-label': t('edit.dismiss'), title: t('edit.dismiss') }, '×');
  const notice = h(
    'div',
    { class: 'error', role: 'alert' },
    dismiss,
    h('p', {}, kind === 'conflict' ? t('edit.conflict') : message),
    errors.length > 0 && h('ul', {}, ...errors.map((e) => h('li', {}, e.message))),
  );
  dismiss.addEventListener('click', () => notice.remove());
  container.replaceChildren(notice);
}
