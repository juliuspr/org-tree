// Undo and redo for the edits made in this page, kept pure so it can be
// tested without a page. The history holds whole Scenarios: `past` the ones
// before each edit, `future` the ones undone. The Scenario session records an
// edit before committing it and commits what undo or redo returns.
//
// Every function takes the history and returns a new one; nothing is mutated.

export const HISTORY_LIMIT = 100; // edits kept; the oldest are forgotten

export function emptyHistory() {
  return { past: [], future: [] };
}

export const canUndo = (history) => history.past.length > 0;
export const canRedo = (history) => history.future.length > 0;

/** An edit is about to change `before`: remember it, and forget what could be redone. */
export function record(history, before) {
  return { past: [...history.past, before].slice(-HISTORY_LIMIT), future: [] };
}

/** Step back from `current`: { history, scenario } to show, or null if there is nothing to undo. */
export function undo(history, current) {
  if (!canUndo(history)) return null;
  return {
    history: { past: history.past.slice(0, -1), future: [current, ...history.future] },
    scenario: history.past.at(-1),
  };
}

/** Step forward from `current`: { history, scenario } to show, or null if there is nothing to redo. */
export function redo(history, current) {
  if (!canRedo(history)) return null;
  return {
    history: { past: [...history.past, current], future: history.future.slice(1) },
    scenario: history.future[0],
  };
}

/** Forget the last edit, e.g. one the server refused, so undo does not step back into it. */
export function dropLast(history) {
  return { ...history, past: history.past.slice(0, -1) };
}
