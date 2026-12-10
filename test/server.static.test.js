import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers/server.js';

let server;
before(async () => {
  server = await startTestServer({ scenarios: [] });
});
after(() => server.close());

test('serves the app page at the root', async () => {
  const res = await server.get('/');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
  assert.match(await res.text(), /<script type="module"/);
});

test('serves the shared model module to the page', async () => {
  const res = await server.get('/model/index.js');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /javascript/);
});

test('does not serve files outside the app folder', async () => {
  const res = await server.get('/..%2Fpackage.json');
  assert.equal(res.status, 404);
});

test('an empty data folder lists no Scenarios', async () => {
  const body = await (await server.get('/api/scenarios')).json();
  assert.deepEqual(body, { scenarios: [] });
});
