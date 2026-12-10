// Undo and redo: two small buttons in the top bar and the keyboard
// shortcuts (⌘Z / Ctrl+Z to undo, ⇧⌘Z / Ctrl+Shift+Z / Ctrl+Y to redo).
// The history itself lives in the Scenario session. In a text field the
// shortcuts are left to the browser's own text undo; during a drag on the
// canvas (moving Nodes or drawing a selection box) they do nothing. The canvas and the Tables view both use them. Not wired in read-only mode; hidden (class
// `edit-only`) and inactive while presenting.
import { h } from '../dom.js';
import { t } from '../strings.js';

/**
 * @param {{
 *   session,                where the history lives (undo, redo, canUndo, canRedo)
 *   svg?: SVGSVGElement,    the canvas, to tell when a drag is in progress (none in the Tables view)
 *   toolbarHost: Element,   where the buttons go
 *   active: () => boolean,  false while undo is switched off (presenting)
 * }} options
 * Returns { refresh(), destroy() }; call refresh when the session changes.
 */
export function enableUndo({ session, svg, toolbarHost, active }) {
  const button = (label, symbol, onclick) =>
    h('button', { type: 'button', onclick, title: label, 'aria-label': label }, symbol);
  const undoButton = button(t('edit.undo'), '↶', () => session.undo());
  const redoButton = button(t('edit.redo'), '↷', () => session.redo());
  const toolbar = h(
    'div',
    { class: 'history-toolbar edit-only', role: 'toolbar', 'aria-label': t('edit.history') },
    undoButton,
    redoButton,
  );
  toolbarHost.append(toolbar);

  function refresh() {
    undoButton.disabled = !session.canUndo;
    redoButton.disabled = !session.canRedo;
  }

  function onKey(event) {
    if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    const redo = (key === 'z' && event.shiftKey) || (key === 'y' && event.ctrlKey && !event.shiftKey);
    if (key !== 'z' && !redo) return;
    if (isTextField(event.target) || event.target.closest?.('dialog')) return;
    if (!active() || svg?.querySelector('.node.dragging, .marquee')) return;
    event.preventDefault();
    if (redo) session.redo();
    else session.undo();
  }

  refresh();
  addEventListener('keydown', onKey);
  return {
    refresh,
    destroy() {
      toolbar.remove();
      removeEventListener('keydown', onKey);
    },
  };
}

function isTextField(element) {
  return Boolean(element?.closest?.('input, textarea, select, [contenteditable]'));
}
