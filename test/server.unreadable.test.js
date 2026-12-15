import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { startTestServer } from './helpers/server.js';

const nodesFile = { bodyTypes: [], nodes: [{ id: 'n-rector', kind: 'role', name: 'Rektor' }] };

let server;
beforeEach(async () => {
  server = await startTestServer({
    scenarios: [{ id: 'now', name: 'Nåsituasjon', files: { nodes: nodesFile, signals: { signals: [] } } }],
  });
});
afterEach(() => server.close());

test('a Scenario file broken by a hand edit is read with a readable error instead of failing', async () => {
  await writeFile(join(server.dataDir, 'scenarios', 'now', 'signals.json'), '{ "signals": [ ');

  const res = await server.get('/api/scenarios/now');
  assert.equal(res.status, 200);
  const { files } = await res.json();
  assert.deepEqual(files.nodes.content, nodesFile);
  assert.equal(files.signals.content, null);
  assert.match(files.signals.version, /^[0-9a-f]{16}$/);
  assert.equal(files.signals.error.code, 'unreadable-file');
  assert.match(files.signals.error.message, /signals file is not valid JSON/);
});

test('duplicating a Scenario with a broken file names the file and creates nothing', async () => {
  const folder = join(server.dataDir, 'scenarios');
  const index = join(server.dataDir, 'scenarios.json');
  const before = await readFile(index, 'utf8');
  const signals = join(folder, 'now', 'signals.json');
  const broken = '{ "signals": [ ';
  await writeFile(signals, broken);

  const res = await server.send('POST', '/api/scenarios/now/duplicate', { name: 'Copy' });
  assert.equal(res.status, 422);
  const body = await res.json();
  assert.match(body.error, /signals file is not valid JSON/);
  assert.equal(body.errors[0].code, 'unreadable-file');
  assert.equal(await readFile(index, 'utf8'), before);
  assert.deepEqual(await readdir(folder), ['now']);
  assert.equal(await readFile(signals, 'utf8'), broken);
});

test('writing over a broken file needs its version, like any other file', async () => {
  await writeFile(join(server.dataDir, 'scenarios', 'now', 'signals.json'), '{ "signals": [ ');
  const { files } = await (await server.get('/api/scenarios/now')).json();

  const stale = await server.send('PUT', '/api/scenarios/now/files/signals', { version: null, content: { signals: [] } });
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).current.error.code, 'unreadable-file');

  const fixed = await server.send('PUT', '/api/scenarios/now/files/signals', {
    version: files.signals.version,
    content: { signals: [] },
  });
  assert.equal(fixed.status, 200);
});
