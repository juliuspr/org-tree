// The tables are redrawn whenever the Scenario changes, which replaces their
// inputs. This keeps the field being worked in: before a redraw, note which
// cell (`data-cell`, see cells.js) has the focus; after it, focus the same
// cell again, with the caret where it was.

/** Note the focused cell in `root`; returns a function that focuses it again in the redrawn `root`. */
export function captureFocus(root) {
  const focused = document.activeElement;
  const key = root.contains(focused) ? focused.dataset?.cell : null;
  if (!key) return () => {};
  const { selectionStart, selectionEnd } = focused;
  return () => {
    const same = [...root.querySelectorAll('[data-cell]')].find((el) => el.dataset.cell === key);
    if (!same) return;
    same.focus();
    try {
      same.setSelectionRange(selectionStart, selectionEnd);
    } catch {
      // number inputs have no caret to restore
    }
  };
}
