// The dependency matrix (#34) drawn into a fake DOM (test/helpers/fake-dom.js).
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from './helpers/fake-dom.js';
import { renderMatrix } from '../app/views/tables/matrix.js';
import { tableFor, TABLES } from '../app/views/tables/registry.js';

const scenario = () => ({
  bodyTypes: ['Programutvalg'],
  roleTypes: ['Studieleder', 'Fagkontakt'],
  programmeTypes: ['BA'],
  nodes: [
    { id: 'sl', kind: 'role', name: 'Studieleder A', roleType: 'Studieleder', fte: 0.5 },
    { id: 'fk', kind: 'role', name: 'Fagkontakt X', roleType: 'Fagkontakt', fte: 0.1 },
    { id: 'pu', kind: 'body', name: 'PU A', bodyType: 'Programutvalg' },
    { id: 'g', kind: 'programme_group', name: 'Komposisjon' },
    { id: 'p-ba', kind: 'programme', name: 'Komposisjon BA', programmeType: 'BA', group: 'g' },
    { id: 'p-solo', kind: 'programme', name: 'Jazz', programmeType: 'BA' },
  ],
  relationships: [
    { id: 'r1', type: 'responsible_for', from: 'sl', to: 'g' },
    { id: 'r2', type: 'responsible_for', from: 'sl', to: 'p-solo' },
    { id: 'r3', type: 'responsible_for', from: 'fk', to: 'p-solo' },
  ],
  signals: [],
});

let dom;
beforeEach(() => {
  dom = installFakeDom();
});
afterEach(() => dom.restore());

const calls = (extra = {}) => {
  const log = { edits: [] };
  const ctx = { scenario: scenario(), editable: true, edit: (change) => log.edits.push(change(scenario())), ...extra };
  return { log, ctx };
};
const cell = (root, key) => dom.find(root, (el) => el.dataset.cell === key)[0];

test('the matrix lists Programmes against parties with counts, and shows no stray text', () => {
  const { ctx } = calls();
  const table = renderMatrix(ctx);
  const text = dom.textOf(table);
  assert.doesNotMatch(text, /\[object|null|undefined/);
  for (const name of ['Studieleder A', 'Fagkontakt X', 'PU A', 'Jazz', 'Komposisjon BA']) assert.match(text, new RegExp(name));
  assert.equal(cell(table, 'p-solo:sl').attrs['aria-pressed'], 'true');
  assert.equal(cell(table, 'p-solo:pu').attrs['aria-pressed'], 'false');
  assert.equal(cell(table, 'p-ba:sl').attrs['aria-pressed'], 'true'); // through the group
});

test('a Role cell shows the FTE share when filled', () => {
  const table = renderMatrix(calls().ctx);
  assert.match(dom.textOf(cell(table, 'p-solo:fk')), /10/);
});

test('clicking a cell saves the toggled Responsible for through ctx.edit', () => {
  const { ctx, log } = calls();
  const table = renderMatrix(ctx);
  cell(table, 'p-solo:pu').listeners.click();
  assert.equal(log.edits.length, 1);
  assert.ok(log.edits[0].relationships.some((r) => r.from === 'pu' && r.to === 'p-solo'));
  cell(table, 'p-ba:fk').listeners.click();
  assert.ok(log.edits[1].relationships.some((r) => r.from === 'fk' && r.to === 'g'), 'a grouped Programme acts on its group');
});

test('read-only: cells are plain text with no buttons', () => {
  const table = renderMatrix(calls({ editable: false }).ctx);
  assert.equal(dom.find(table, (el) => el.tag === 'button').length, 0);
  assert.equal(dom.find(table, (el) => el.dataset.cell).length, 0);
});

test('the matrix is a tab of the Tables view', () => {
  assert.ok(TABLES.some((table) => table.id === 'matrix'));
  assert.equal(tableFor('matrix').id, 'matrix');
});
