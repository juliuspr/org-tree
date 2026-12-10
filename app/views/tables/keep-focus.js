// The tables are redrawn whenever the Scenario changes, which replaces their
// inputs. This keeps the field being worked in: before a redraw, note which
// cell (`data-cell`, see cells.js) has the focus and, if something was typed
// in it, what; after the redraw, focus the same cell again, with the text and
// the caret where they were.
//
// Only typing is kept. Each input remembers the value it was drawn with
// (`drawn`), and a focused field whose value still equals it is just redrawn
// with the new value: otherwise a live update of that very field would be
// undone, and saved over the disk edit when the field is left.
//
// Text put into the new input by a script counts as its saved value for the
// browser, so leaving the field would fire no `change` and the typing would
// never be saved. The kept text is therefore committed by hand: on blur and
// on Enter, a `change` event is dispatched if the text differs from what the
// redraw showed. (The cells ignore a second `change` with the same text.)
//
// A redraw that puts a refused value back says so with `keepText(key)`
// returning false for that cell. Text the browser cannot read as a number
// ("1e") reads as blank and is not kept.

/**
 * Note the focused cell in `root`; returns a function to call once `root` is
 * redrawn: it marks every cell with the value it was drawn with and restores
 * the focused one. `keepText(key)` says whether to keep the text typed in the cell `key`.
 */
export function captureFocus(root, { keepText = () => true } = {}) {
  const focused = document.activeElement;
  const key = focused && root.contains(focused) ? focused.dataset?.cell : null;
  const { value, drawn, selectionStart, selectionEnd } = focused ?? {};
  const keep = Boolean(key) && keepText(key) && value !== drawn && value !== undefined && !focused.validity?.badInput;
  return () => {
    const cells = [...root.querySelectorAll('[data-cell]')];
    for (const cell of cells) cell.drawn = cell.value;
    const same = key && cells.find((el) => el.dataset.cell === key);
    if (!same) return;
    same.focus();
    if (keep && value !== same.value) {
      const redrawn = same.value;
      same.value = value;
      const commit = () => {
        // A blur can also come from the redraw removing the field: nothing to save then.
        if (same.isConnected && same.value !== redrawn) same.dispatchEvent(new Event('change', { bubbles: true }));
      };
      same.addEventListener('blur', commit, { once: true });
      same.addEventListener('keydown', (event) => event.key === 'Enter' && commit());
    }
    try {
      same.setSelectionRange(selectionStart, selectionEnd);
    } catch {
      // number inputs have no caret to restore
    }
  };
}
