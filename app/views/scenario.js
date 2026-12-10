// One Scenario on the canvas. Loads the Scenario, validates it, draws it,
// and wires the canvas controls. Editing UI lives elsewhere (later tickets).
import { readScenario } from '../api.js';
import { h, s } from '../dom.js';
import { scenarioFromFiles, validateScenario } from '../model/index.js';
import { renderScenario } from '../render/renderer.js';
import { createViewport } from '../render/viewport.js';
import { t } from '../strings.js';
import { enablePinning, withPreviewPosition } from './pinning.js';

export async function showScenario(container, id) {
  const title = h('h1', {}, '');
  const messages = h('div', { class: 'messages' });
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

  container.append(
    h('header', { class: 'topbar' }, h('a', { class: 'back', href: '#/' }, t('scenario.back')), title),
    h('section', { class: 'canvas-wrap' }, svg, toolbar, messages),
  );

  let loaded;
  try {
    loaded = await readScenario(id);
  } catch (error) {
    messages.append(h('p', { class: 'error', role: 'alert' }, t('scenario.loadFailed', error)));
    return () => viewport.destroy();
  }

  title.textContent = loaded.name;
  document.title = `${loaded.name} · ${t('appTitle')}`;
  svg.setAttribute('aria-label', loaded.name);

  let files = loaded.files;
  const toScenario = () =>
    scenarioFromFiles(Object.fromEntries(Object.entries(files).map(([name, file]) => [name, file.content])));
  const scenario = toScenario();
  const errors = validateScenario(scenario);
  if (errors.length > 0) {
    messages.append(
      h(
        'div',
        { class: 'error', role: 'alert' },
        h('p', {}, t('scenario.invalid')),
        h('ul', {}, ...errors.map((e) => h('li', {}, e.message))),
      ),
    );
  }

  renderScenario(layer, scenario);
  viewport.fit();

  // Pinned positions (#9): drag a Node to pin it, press its marker to unpin.
  const pinMessage = h('div');
  messages.append(pinMessage);
  const disablePinning = enablePinning({
    svg,
    layer,
    viewport,
    scenarioId: id,
    nodesFile: () => files.nodes,
    setNodesFile(file) {
      files = { ...files, nodes: file };
      renderScenario(layer, toScenario());
    },
    preview: (nodeId, position) => renderScenario(layer, withPreviewPosition(toScenario(), nodeId, position)),
    async reload() {
      try {
        files = (await readScenario(id)).files;
        renderScenario(layer, toScenario());
      } catch (error) {
        messages.append(h('p', { class: 'error', role: 'alert' }, t('scenario.loadFailed', error)));
      }
    },
    report: (text) => pinMessage.replaceChildren(h('p', { class: 'error', role: 'alert' }, text)),
  });

  return () => {
    disablePinning();
    viewport.destroy();
  };
}
