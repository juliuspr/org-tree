# A tiny local Node server owns all writes to data/

The page is edited in the browser and the same `data/` files are edited by Claude, so something has to write files, validate them and tell the open page when they change. We chose a single dependency-free `server.js` on Node over a purely static page: it serves the app, validates every write against the data format, rejects a write if the file changed since the page last read it, and pushes changes on disk to the page live (server-sent events) so Claude's edits appear immediately.

## Considered Options

- **Static page + File System Access API**: no server of our own, but Chromium-only, still needs a generic local server to load JSON, and cannot see Claude's edits without a manual reload.
- **Export/download JSON**: works everywhere, but every save is a manual file shuffle across several files. Rejected as the main workflow.
- **Bun instead of Node**: nicer API and faster, but none of that matters for a zero-dependency ~80-line server; Node is already installed and is the more stable long-term bet.

## Consequences

- The hosted copy (if any) is read-only: without the server there is no save endpoint, and the page must degrade to viewing.
- Validation lives in the server, so invalid hand edits by Claude surface as an error in the page rather than as a broken render.
