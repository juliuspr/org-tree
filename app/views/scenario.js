// One Scenario on the canvas. Loads the Scenario, validates it, draws it,
// and wires the canvas controls. Editing Nodes lives in node-editor.js and
// saving (with undo and redo) in scenario-session.js; neither is wired in read-only mode, and
// neither are live updates (live-updates.js). A live reload redraws in
// place: the view position and the selection stay.
import { h, s } from '../dom.js';
import { listenForChanges } from '../live-updates.js';
import { validateScenario } from '../model/index.js';
import { isReadOnly } from '../read-only.js';
import { followGroupHover } from '../render/groups.js';
import { freeSpotNear } from '../render/layout.js';
import { renderScenario } from '../render/renderer.js';
import { createViewport } from '../render/viewport.js';
import { createScenarioSession } from '../scenario-session.js';
import { t } from '../strings.js';
import { createNodeEditor } from './node-editor.js';
import { createPresentation } from './presentation.js';
import { relationshipToggles } from './relationship-toggles.js';
import { createSignalEditor } from './signal-editor.js';
import { enableMarquee } from './marquee.js';
import { enablePinning } from './pinning.js';
import { enableUndo } from './undo-controls.js';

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
  const canvasWrap = h('section', { class: 'canvas-wrap' }, svg, toolbar, messages, relationshipToggles(svg));
  const workspace = h('div', { class: 'workspace' }, canvasWrap);
  container.append(topbar, workspace);

  let editor = null;
  let signals = null; // the Signals panel (#10)
  let presentation = null; // presentation mode (#5)
  const selected = () => (presentation?.active ? presentation.view.selected : editor?.selected ?? null);
  const draw = (scenario) => {
    const view = presentation?.active
      ? presentation.view
      : { selected: editor?.selected ?? null, selection: editor?.selection ?? [], pathways: signals?.pathways ?? [] };
    renderScenario(layer, scenario, view);
    if (session.fileProblems) showProblems(problems, session.problems, t('live.fileProblems'), t('live.fileProblemsHint'));
    else showProblems(problems, validateScenario(scenario), t('scenario.invalid'), isReadOnly() ? null : t('live.invalidHint'));
  };
  const showDetails = () => {
    const { name } = session.details;
    title.textContent = name;
    document.title = `${name} · ${t('appTitle')}`;
    svg.setAttribute('aria-label', name);
  };

  const session = createScenarioSession(id, {
    onChange(scenario) {
      undoControls?.refresh();
      showDetails();
      presentation?.refresh(scenario); // before drawing: drop what no longer exists
      draw(scenario);
      editor?.refresh(scenario);
      signals?.refresh(scenario);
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

  showDetails();

  let stopListening = () => {};
  let undoControls = null;
  if (!isReadOnly()) {
    // Before the editor, so the buttons sit left of the add-Node toolbar.
    undoControls = enableUndo({ session, svg, toolbarHost: topbar, active: () => !presentation?.active });
    stopListening = listenForChanges((change) => session.diskChanged(change), {
      onReconnect: () => session.reload(),
    });
    editor = createNodeEditor({
      session,
      svg,
      toolbarHost: topbar,
      panelHost: workspace,
      countHost: canvasWrap,
      onSelect: () => draw(session.scenario),
      placeNew: (scenario) => freeSpotNear(scenario, viewport.centre()),
    });
    signals = createSignalEditor({
      session,
      svg,
      toolbarHost: topbar,
      panelHost: workspace,
      onShow: () => draw(session.scenario),
    });
  }
  // Pinned positions (#9): drag a Node (or a selection of several) to pin it,
  // press its marker to unpin, Option-drag (Alt) to pin a copy and select it;
  // Shift-drag the background to select with a box. Presentation mode
  // switches these off, as read-only mode does.
  const selection = () => editor?.selection ?? [];
  const pin = () => {
    const stopPinning = enablePinning({
      svg,
      layer,
      viewport,
      session,
      preview: draw,
      onDuplicate: (id) => editor?.select(id),
      selection,
      onGrab: (id) => editor?.select(id),
    });
    const stopMarquee = enableMarquee({ svg, viewport, session, selection, setSelection: (ids) => editor?.setSelection(ids) });
    return () => {
      stopPinning();
      stopMarquee();
    };
  };
  let disablePinning = pin();

  presentation = createPresentation({
    svg,
    scenario: () => session.scenario,
    toolbarHost: topbar,
    panelHost: workspace,
    cardHost: canvasWrap,
    onChange: () => draw(session.scenario),
    onToggle(active) {
      disablePinning();
      disablePinning = active ? () => {} : pin();
    },
  });

  draw(scenario);
  viewport.fit();
  const stopGroupHover = followGroupHover(svg, layer, selected);
  return () => {
    stopGroupHover();
    stopListening();
    undoControls?.destroy();
    disablePinning();
    editor?.destroy();
    signals?.destroy();
    presentation.destroy();
    viewport.destroy();
  };
}

/** List the data's errors under `heading`, or nothing if there are none. */
function showProblems(container, errors, heading, hint) {
  container.replaceChildren(
    ...(errors.length === 0
      ? []
      : [
          h(
            'div',
            { class: 'error', role: 'alert' },
            h('p', {}, heading),
            h('ul', {}, ...errors.map((e) => h('li', {}, e.message))),
            hint && h('p', { class: 'hint' }, hint),
          ),
        ]),
  );
}

/**
 * Show why a save failed, and/or that the undo history was cleared by a
 * reload from disk, with a button to dismiss it.
 */
function showNotice(container, { kind, message, errors = [], historyCleared = false }) {
  const dismiss = h('button', { type: 'button', class: 'dismiss', 'aria-label': t('edit.dismiss'), title: t('edit.dismiss') }, '×');
  const notice = h(
    'div',
    { class: 'error', role: 'alert' },
    dismiss,
    kind !== 'reloaded' && h('p', {}, kind === 'conflict' ? t('edit.conflict') : message),
    errors.length > 0 && h('ul', {}, ...errors.map((e) => h('li', {}, e.message))),
    historyCleared && h('p', {}, t('edit.historyCleared')),
  );
  dismiss.addEventListener('click', () => notice.remove());
  container.replaceChildren(notice);
}
