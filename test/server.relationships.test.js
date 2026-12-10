// Writing relationships.json through the server: the Relationship rules are
// enforced on every write.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { startTestServer } from './helpers/server.js';

const nodesFile = {
  bodyTypes: ['Styre', 'Utvalg'],
  nodes: [
    { id: 'n-board', kind: 'body', name: 'Styret', bodyType: 'Styre' },
    { id: 'n-rector', kind: 'role', name: 'Rektor' },
    { id: 'n-unit', kind: 'unit', name: 'Avdeling' },
    { id: 'n-council', kind: 'body', name: 'Utvalget', bodyType: 'Utvalg' },
    { id: 'n-students', kind: 'stakeholder', name: 'Studenter' },
  ],
};
const lines = [
  { id: 'r-1', type: 'line', from: 'n-rector', to: 'n-board' },
  { id: 'r-2', type: 'line', from: 'n-unit', to: 'n-rector' },
];

let server;
beforeEach(async () => {
  server = await startTestServer({
    scenarios: [
      {
        id: 'now',
        name: 'Nåsituasjon',
        files: { nodes: nodesFile, relationships: { relationships: lines }, signals: { signals: [] } },
      },
    ],
  });
});
afterEach(() => server.close());

const version = async () =>
  (await (await server.get('/api/scenarios/now')).json()).files.relationships.version;
const onDisk = async () =>
  JSON.parse(await readFile(join(server.dataDir, 'scenarios', 'now', 'relationships.json'), 'utf8'));
const write = async (relationships) =>
  server.send('PUT', '/api/scenarios/now/files/relationships', {
    version: await version(),
    content: { relationships },
  });

test('every Relationship type, with notes and a Membership function, is saved', async () => {
  const relationships = [
    ...lines,
    { id: 'r-3', type: 'membership', from: 'n-rector', to: 'n-council', function: 'leader', note: 'Chair' },
    { id: 'r-4', type: 'appoints', from: 'n-board', to: 'n-council' },
    { id: 'r-5', type: 'advises', from: 'n-council', to: 'n-rector', note: 'Once per semester' },
    { id: 'r-6', type: 'stakeholder_of', from: 'n-students', to: 'n-unit', note: 'Via the student union' },
  ];
  const res = await write(relationships);
  assert.equal(res.status, 200);
  assert.deepEqual(await onDisk(), { relationships });
});

test('Relationship rule violations are refused with readable errors and nothing is written', async () => {
  const cases = [
    { code: 'line-cycle', message: /cycle/, add: { type: 'line', from: 'n-board', to: 'n-unit' } },
    { code: 'multiple-lines', message: /more than one Line/, add: { type: 'line', from: 'n-unit', to: 'n-board' } },
    { code: 'stakeholder-line', message: /Stakeholder/, add: { type: 'line', from: 'n-students', to: 'n-board' } },
    { code: 'invalid-membership', message: /Role to a Body or a Unit/, add: { type: 'membership', from: 'n-unit', to: 'n-council' } },
    { code: 'invalid-function', message: /chief/, add: { type: 'membership', from: 'n-rector', to: 'n-council', function: 'chief' } },
    { code: 'invalid-note', message: /note/, add: { type: 'advises', from: 'n-rector', to: 'n-council', note: ['x'] } },
    { code: 'unknown-relationship-type', message: /reports_to/, add: { type: 'reports_to', from: 'n-unit', to: 'n-board' } },
    { code: 'missing-node', message: /n-gone/, add: { type: 'advises', from: 'n-rector', to: 'n-gone' } },
  ];
  for (const { code, message, add } of cases) {
    const res = await write([...lines, { id: 'r-x', ...add }]);
    assert.equal(res.status, 422, code);
    const body = await res.json();
    assert.deepEqual(body.errors.map((e) => e.code), [code]);
    assert.match(body.errors[0].message, message);
  }
  assert.deepEqual(await onDisk(), { relationships: lines });
});
