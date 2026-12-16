// One Scenario on the canvas: draws the Scenario of the shared session,
// validates it and wires the canvas controls. The page around it (the session,
// live updates, the Canvas | Tables switch) is scenario-page.js. Editing Nodes
// lives in node-editor.js and saving (with undo and redo) in
// scenario-session.js; neither is wired in read-only mode. A live reload
// redraws in place: the view position and the selection stay.
import { h, s } from '../dom.js';
import { validateScenario } from '../model/index.js';
import { isReadOnly } from '../read-only.js';
import { followChipTooltip } from '../render/chip-tooltip.js';
import { followFocus } from '../render/focus.js';
import { freeSpotNear } from '../render/layout.js';
import { renderScenario } from '../render/renderer.js';
import { createViewport } from '../render/viewport.js';
import { t } from '../strings.js';
import { showNotice, showProblems } from './messages.js';
import { createNodeEditor } from './node-editor.js';
import { createPresentation } from './presentation.js';
import { areaToggle } from './area-toggle.js';
import { relationshipToggles } from './relationship-toggles.js';
import { createSignalEditor } from './signal-editor.js';
import { enableMarquee } from './marquee.js';
import { enablePinning } from './pinning.js';
import { enableUndo } from './undo-controls.js';

/**
 * Draw the session's Scenario into `container` and add the canvas controls to
 * `toolbar`: the editing tools (undo, redo, "+ Add"), then the modes
 * (Signals, Present) after a separator. Returns { onChange(scenario),
 * onError(problem), destroy() }: the page calls the first two when the session
 * reports, and `destroy` to leave the canvas (which removes everything it added).
 */
export function showCanvas({ session, container, toolbar: viewToolbar }) {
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
  const legend = h('div', { class: 'canvas-legend' }, relationshipToggles(svg), areaToggle(svg));
  const canvasWrap = h('section', { class: 'canvas-wrap' }, svg, toolbar, messages, legend);
  const workspace = h('div', { class: 'workspace' }, canvasWrap);
  container.append(workspace);
  const editTools = h('div', { class: 'edit-tools' });
  const modeTools = h('div', { class: 'mode-tools' });
  viewToolbar.append(editTools, modeTools);

  let editor = null;
  let signals = null; // the Signals panel (#10)
  let presentation = null; // presentation mode (#5)
  let undoControls = null;
  const selected = () => (presentation?.active ? presentation.view.selected : editor?.selected ?? null);
  const draw = (scenario) => {
    const view = presentation?.active
      ? presentation.view
      : { selected: editor?.selected ?? null, selection: editor?.selection ?? [], pathways: signals?.pathways ?? [] };
    renderScenario(layer, scenario, view);
    if (session.fileProblems) showProblems(problems, session.problems, t('live.fileProblems'), t('live.fileProblemsHint'));
    else showProblems(problems, validateScenario(scenario), t('scenario.invalid'), isReadOnly() ? null : t('live.invalidHint'));
  };
  const showDetails = () => svg.setAttribute('aria-label', session.details.name);
  showDetails();

  if (!isReadOnly()) {
    // Before the editor, so the buttons sit left of the "+ Add" menu.
    undoControls = enableUndo({ session, svg, toolbarHost: editTools, active: () => !presentation?.active });
    editor = createNodeEditor({
      session,
      svg,
      toolbarHost: editTools,
      panelHost: workspace,
      countHost: canvasWrap,
      onSelect: () => draw(session.scenario),
      placeNew: (scenario) => freeSpotNear(scenario, viewport.centre()),
    });
    signals = createSignalEditor({
      session,
      svg,
      toolbarHost: modeTools,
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
    toolbarHost: modeTools,
    panelHost: workspace,
    cardHost: canvasWrap,
    onChange: () => draw(session.scenario),
    onToggle(active) {
      disablePinning();
      disablePinning = active ? () => {} : pin();
    },
  });

  draw(session.scenario);
  viewport.fit();
  const stopFocus = followFocus(svg, layer, selected);
  const stopTooltip = followChipTooltip(svg, canvasWrap);
  return {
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
    destroy() {
      stopFocus();
      stopTooltip();
      undoControls?.destroy();
      disablePinning();
      editor?.destroy();
      signals?.destroy();
      presentation.destroy();
      viewport.destroy();
      workspace.remove();
      editTools.remove();
      modeTools.remove();
    },
  };
}
