// Live updates (ADR-0001): a recursive watch on the data folder, announced to
// pages over a server-sent event stream at GET /api/events.
//
// Events, each a JSON `data` line:
//   event: ready    { }                                  the stream is listening
//   event: change   { scenario, file, version }          a Scenario file changed;
//                                                        version null if it is gone
//   event: change   { index: true }                      scenarios.json changed
//
// Every change is announced, including the server's own writes: a page
// compares `version` with the one it holds to tell its own saves from edits
// made elsewhere (e.g. by Claude).
import { watch } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { SCENARIO_FILES } from '../app/model/index.js';
import { INDEX_FILE, SCENARIOS_DIR, versionOf } from './store.js';

// Editors and atomic writes touch a file several times in a row; wait this
// long after the last touch before reading it.
const SETTLE_MS = 40;
const HEARTBEAT_MS = 25_000;

/**
 * Watch `dataDir` and keep a list of open event streams.
 * Returns { subscribe(req, res), close() }.
 */
export function createEvents(dataDir) {
  const clients = new Set();
  const timers = new Map(); // path -> pending announce
  let watcher = null;

  function broadcast(event, data) {
    const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of clients) res.write(message);
  }

  /** What a changed path (relative to dataDir) means, or null to ignore it. */
  function describe(relative) {
    const parts = relative.split(sep);
    if (parts.length === 1 && parts[0] === INDEX_FILE) return { index: true };
    if (parts.length === 3 && parts[0] === SCENARIOS_DIR) {
      const file = parts[2].replace(/\.json$/, '');
      if (`${file}.json` === parts[2] && SCENARIO_FILES.includes(file)) return { scenario: parts[1], file };
    }
    return null;
  }

  async function announce(relative, change) {
    if (change.index) return broadcast('change', change);
    const version = await readFile(join(dataDir, relative)).then(versionOf, () => null);
    broadcast('change', { ...change, version });
  }

  function onFsEvent(_type, filename) {
    if (!filename) return;
    const relative = filename.toString();
    const change = describe(relative);
    if (!change) return;
    clearTimeout(timers.get(relative));
    timers.set(
      relative,
      setTimeout(() => {
        timers.delete(relative);
        announce(relative, change).catch(() => {});
      }, SETTLE_MS),
    );
  }

  function startWatching() {
    try {
      watcher = watch(dataDir, { recursive: true }, onFsEvent);
      watcher.on('error', () => {});
    } catch {
      watcher = null; // no data folder (yet): nothing to announce
    }
  }

  const heartbeat = setInterval(() => {
    for (const res of clients) res.write(': keep-alive\n\n');
  }, HEARTBEAT_MS);
  heartbeat.unref();

  startWatching();

  return {
    /** Turn the response into an event stream until the page goes away. */
    subscribe(req, res) {
      res.writeHead(200, {
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-cache',
        connection: 'keep-alive',
      });
      clients.add(res);
      req.on('close', () => clients.delete(res));
      res.write('event: ready\ndata: {}\n\n');
    },
    close() {
      clearInterval(heartbeat);
      for (const timer of timers.values()) clearTimeout(timer);
      watcher?.close();
      for (const res of clients) res.end();
      clients.clear();
    },
  };
}
