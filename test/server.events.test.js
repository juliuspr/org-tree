import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { startTestServer } from './helpers/server.js';

const nodesFile = {
  bodyTypes: ['Styre'],
  nodes: [
    { id: 'n-rector', kind: 'role', name: 'Rektor' },
    { id: 'n-board', kind: 'body', name: 'Styret', bodyType: 'Styre' },
  ],
};
const relationshipsFile = {
  relationships: [{ id: 'r-1', type: 'line', from: 'n-rector', to: 'n-board' }],
};

let server;
let streams;
beforeEach(async () => {
  streams = [];
  server = await startTestServer({
    scenarios: [
      {
        id: 'now',
        name: 'Nåsituasjon',
        files: { nodes: nodesFile, relationships: relationshipsFile, signals: { signals: [] } },
      },
    ],
  });
});
afterEach(async () => {
  for (const stream of streams) stream.close();
  await server.close();
});

const read = async (id = 'now') => (await (await server.get(`/api/scenarios/${id}`)).json()).files;

/**
 * Open the event stream. Resolves once the server says it is listening.
 * `next(predicate)` resolves with the next event (parsed `data`) that
 * matches, or rejects after a timeout.
 */
async function subscribe() {
  const controller = new AbortController();
  const res = await server.get('/api/events', { signal: controller.signal });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/event-stream/);
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  const events = [];
  const waiting = [];

  (async () => {
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) return;
        buffer += value;
        let end;
        while ((end = buffer.indexOf('\n\n')) !== -1) {
          const block = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          const fields = Object.fromEntries(
            block
              .split('\n')
              .filter((line) => line && !line.startsWith(':'))
              .map((line) => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1).trim()]),
          );
          if (!fields.data) continue;
          events.push({ type: fields.event ?? 'message', data: JSON.parse(fields.data) });
          for (const w of [...waiting]) w();
        }
      }
    } catch {
      // aborted
    }
  })();

  const stream = {
    events,
    next(predicate, timeout = 3000) {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('no matching event')), timeout);
        const check = () => {
          const found = events.find((e) => predicate(e) && !e.taken);
          if (!found) return;
          found.taken = true;
          clearTimeout(timer);
          waiting.splice(waiting.indexOf(check), 1);
          resolve(found);
        };
        waiting.push(check);
        check();
      });
    },
    close: () => controller.abort(),
  };
  streams.push(stream);
  await stream.next((e) => e.type === 'ready');
  return stream;
}

test('an edit made directly on disk arrives as an event with the new version token', async () => {
  const before = await read();
  const stream = await subscribe();

  const edited = { ...nodesFile, nodes: [...nodesFile.nodes, { id: 'n-x', kind: 'unit', name: 'X' }] };
  await writeFile(join(server.dataDir, 'scenarios', 'now', 'nodes.json'), JSON.stringify(edited, null, 2));

  const event = await stream.next((e) => e.type === 'change' && e.data.file === 'nodes');
  assert.equal(event.data.scenario, 'now');
  const after = await read();
  assert.notEqual(after.nodes.version, before.nodes.version);
  assert.equal(event.data.version, after.nodes.version);
});

test('a write through the server is announced with the version the write returned', async () => {
  const before = await read();
  const stream = await subscribe();

  const content = { ...nodesFile, nodes: [...nodesFile.nodes, { id: 'n-y', kind: 'unit', name: 'Y' }] };
  const res = await server.send('PUT', '/api/scenarios/now/files/nodes', { version: before.nodes.version, content });
  const { version } = await res.json();

  const event = await stream.next((e) => e.type === 'change' && e.data.file === 'nodes');
  assert.deepEqual(event.data, { scenario: 'now', file: 'nodes', version });
});

test('after an edit on disk, a write based on the old version is refused as a conflict', async () => {
  const before = await read();
  const stream = await subscribe();

  const edited = { ...relationshipsFile, relationships: [] };
  await writeFile(join(server.dataDir, 'scenarios', 'now', 'relationships.json'), JSON.stringify(edited));
  const event = await stream.next((e) => e.type === 'change' && e.data.file === 'relationships');

  const stale = await server.send('PUT', '/api/scenarios/now/files/relationships', {
    version: before.relationships.version,
    content: relationshipsFile,
  });
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).current.version, event.data.version);

  const fresh = await server.send('PUT', '/api/scenarios/now/files/relationships', {
    version: event.data.version,
    content: relationshipsFile,
  });
  assert.equal(fresh.status, 200);
});

test('a change to the Scenario index is announced', async () => {
  const stream = await subscribe();
  const res = await server.send('PATCH', '/api/scenarios/now', { name: 'I dag' });
  assert.equal(res.status, 200);
  await stream.next((e) => e.type === 'change' && e.data.index === true);
});

test('a deleted Scenario file is announced with version null', async () => {
  const stream = await subscribe();
  await rm(join(server.dataDir, 'scenarios', 'now', 'signals.json'));
  const event = await stream.next((e) => e.type === 'change' && e.data.file === 'signals');
  assert.deepEqual(event.data, { scenario: 'now', file: 'signals', version: null });
});
