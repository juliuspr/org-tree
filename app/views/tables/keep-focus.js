// The tables are redrawn whenever the Scenario changes, which replaces their
// inputs. This keeps the field being worked in: before a redraw, note which
// cell (`data-cell`, see cells.js) has the focus and what is typed in it;
// after it, focus the same cell again, with the text and the caret where
// they were. A redraw that puts a refused value back passes `keepText: false`.

/** Note the focused cell in `root`; returns a function that restores it in the redrawn `root`. */
export function captureFocus(root, { keepText = true } = {}) {
  const focused = document.activeElement;
  const key = focused && root.contains(focused) ? focused.dataset?.cell : null;
  if (!key) return () => {};
  const { value, selectionStart, selectionEnd } = focused;
  return () => {
    const same = [...root.querySelectorAll('[data-cell]')].find((el) => el.dataset.cell === key);
    if (!same) return;
    if (keepText && value !== undefined) same.value = value;
    same.focus();
    try {
      same.setSelectionRange(selectionStart, selectionEnd);
    } catch {
      // number inputs have no caret to restore
    }
  };
}
