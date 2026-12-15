# Checking UI in a real browser

For what the fake DOM (`test/helpers/fake-dom.js`) can't show, such as a `<dialog>` or layout. Tests come first; this is the check after.

1. Copy the data to your scratchpad, so the app writes there and not to the live `data/` the human is editing: `cp -R data <scratch>/data`.
2. Start the server on a free port, in the background: `node server/main.js --data <scratch>/data --port <port>`.
3. Open a tab of your own in Orca's browser (the `orca-cli` skill), go to `http://localhost:<port>`, and click and eval there. The human's tabs stay theirs.
4. When done: close your tab and stop the server.
