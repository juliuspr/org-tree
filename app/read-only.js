// Read-only mode (#11): the page's single switch for "no saving possible".
//
// At start-up the page probes the server's API. If it is unreachable (the
// page sits on a static host, or the server is down) the page reads the data
// files directly and the page is read-only. Editing features respect it so:
//
//   - In JS, check `isReadOnly()` before wiring any editing behaviour
//     (side panel inputs, toolbar actions, dragging, picker create/rename…)
//     and before opening the live-update event stream: there is no server.
//   - In markup, give editing-only controls the class `edit-only`; the
//     stylesheet hides them while <html> has the class `read-only`.
//   - Writes through app/api.js are refused in read-only mode anyway, with a
//     readable error, so nothing can half-save.
import { apiAvailable } from './data-source.js';

let readOnly = false;

/** True when the page can only view: no server, no saving. */
export function isReadOnly() {
  return readOnly;
}

/** Probe the API once at start-up and set the mode. Resolves to isReadOnly(). */
export async function detectReadOnly() {
  readOnly = !(await apiAvailable(new URL('/', location.href)));
  document.documentElement.classList.toggle('read-only', readOnly);
  return readOnly;
}

/**
 * Where the data folder is when reading files directly. By default `data/`
 * beside the `app/` folder, as when the whole repo is put on a static host;
 * a page can point elsewhere with <meta name="org-tree-data" content="…">.
 */
export function dataUrl() {
  const configured = document.querySelector('meta[name="org-tree-data"]')?.content;
  return new URL(configured || '../data/', document.baseURI);
}
