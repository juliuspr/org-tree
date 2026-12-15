# Checking UI in a real browser

Run this check when the change has behaviour the fake DOM (`test/helpers/fake-dom.js`) can't reach: a `<dialog>`, focus moving between elements, drag, scroll, or layout that decides whether something works (overlap, clipping, a popover's position). Tests come first; this is the check after.

For a cosmetic change (a label, a suffix, spacing, a colour), the tests are the check: list it under "not checked in a browser" in the report and leave the look to the human. During Design Feedback they are already watching the page, and their server serves `app/` from this checkout, so a reload shows them the change.

1. Start a server on a copy of the data, in the background: `node scripts/check-server.js <scratch>`. It copies `data/` to `<scratch>/data`, so the check never writes to the live `data/` the human is editing, and prints its URL (a free port).
2. Open a tab of your own in Orca's browser (the `orca-cli` skill) and click and eval there. The human's tabs stay theirs.
3. When done: close your tab and stop the server.

## Recipe

- `orca tab create --url <url>/#/scenario/<id> --json` prints pretty-printed JSON; the page ID is `result.browserPageId`. Read it with a JSON parser, not a grep for `"browserPageId":"`.
- `orca wait --page <id> --selector g.node` waits for the canvas to be drawn.
- Open a Node's panel: `orca click --page <id> --selector 'g.node[data-id="<node id>"]'` (no scrolling needed). The panel's fields are `.side-panel [name=<field>]`.
- Read values with `orca eval` rather than a screenshot; take a screenshot only to judge layout.
