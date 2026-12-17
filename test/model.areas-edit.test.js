// Making and editing Areas (#59), through the model's public interface.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addArea, addAreaMember, areaById, areasContaining, canBeInArea, removeArea, removeAreaMember, updateArea, validateScenario } from '../app/model/index.js';

const scenario = (areas) => ({
  nodes: [
    { id: 'a', kind: 'role', name: 'A' },
    { id: 'b', kind: 'body', name: 'B' },
    { id: 'c', kind: 'stakeholder', name: 'C' },
    { id: 'p', kind: 'programme', name: 'P' },
    { id: 'v', kind: 'variant', name: 'V', programme: 'p' },
  ],
  relationships: [],
  signals: [],
  ...(areas ? { areas } : {}),
});

test('addArea makes an Area of the given Nodes with the label, the first default colour and a fresh id', () => {
  const { scenario: next, area } = addArea(scenario(), ['a', 'b'], '  Fagkontakter ');
  assert.deepEqual(next.areas, [area]);
  assert.equal(area.label, 'Fagkontakter');
  assert.deepEqual(area.members, ['a', 'b']);
  assert.equal(area.colour, 'blue');
  assert.ok(!['a', 'b', 'c', 'p', 'v'].includes(area.id));
  assert.deepEqual(validateScenario(next).filter((problem) => /area/i.test(problem.code)), []);
});

test('addArea gives the next default colour after the Areas already there', () => {
  const before = scenario([{ id: 'x1', label: 'One', members: ['a'] }, { id: 'x2', label: 'Two', members: ['b'] }]);
  const { area } = addArea(before, ['a', 'c'], 'Three');
  assert.equal(area.colour, 'amber');
});

test('addArea leaves out Variants, unknown ids and repeats', () => {
  const { area } = addArea(scenario(), ['a', 'v', 'gone', 'a', 'p'], 'Mixed');
  assert.deepEqual(area.members, ['a', 'p']);
});

test('updateArea changes the label, description and colour; a blank description goes', () => {
  const before = scenario([{ id: 'x', label: 'Old', description: 'Why', members: ['a'] }]);
  const next = updateArea(before, 'x', { label: ' New ', colour: 'teal' });
  assert.deepEqual(next.areas, [{ id: 'x', label: 'New', description: 'Why', members: ['a'], colour: 'teal' }]);
  assert.equal(updateArea(next, 'x', { description: '  ' }).areas[0].description, undefined);
  assert.equal(updateArea(next, 'x', { description: 'Because' }).areas[0].description, 'Because');
});

test('updateArea keeps the label when the new one is blank, since an Area needs one', () => {
  const before = scenario([{ id: 'x', label: 'Old', members: ['a'] }]);
  assert.equal(updateArea(before, 'x', { label: '   ' }).areas[0].label, 'Old');
});

test('addAreaMember adds a Node once, and never a Variant', () => {
  const before = scenario([{ id: 'x', label: 'X', members: ['a'] }]);
  const next = addAreaMember(before, 'x', 'c');
  assert.deepEqual(next.areas[0].members, ['a', 'c']);
  assert.deepEqual(addAreaMember(next, 'x', 'c').areas[0].members, ['a', 'c']);
  assert.deepEqual(addAreaMember(next, 'x', 'v').areas[0].members, ['a', 'c']);
});

test('removeAreaMember takes a Node out; taking out the last member removes the Area', () => {
  const before = scenario([{ id: 'x', label: 'X', members: ['a', 'b'] }, { id: 'y', label: 'Y', members: ['a'] }]);
  const next = removeAreaMember(before, 'x', 'a');
  assert.deepEqual(next.areas, [{ id: 'x', label: 'X', members: ['b'] }, { id: 'y', label: 'Y', members: ['a'] }]);
  assert.deepEqual(removeAreaMember(next, 'y', 'a').areas.map((area) => area.id), ['x']);
});

test('removeArea removes the Area and leaves its members alone', () => {
  const before = scenario([{ id: 'x', label: 'X', members: ['a', 'b'] }]);
  const next = removeArea(before, 'x');
  assert.deepEqual(next.areas, []);
  assert.deepEqual(next.nodes, before.nodes);
});

test('areasContaining lists the Areas a Node is in, in file order', () => {
  const before = scenario([
    { id: 'x', label: 'X', members: ['a', 'b'] },
    { id: 'y', label: 'Y', members: ['b'] },
    { id: 'z', label: 'Z', members: ['b', 'a'] },
  ]);
  assert.deepEqual(areasContaining(before, 'a').map((area) => area.id), ['x', 'z']);
  assert.deepEqual(areasContaining(scenario(), 'a'), []);
});

test('areaById finds an Area by its id', () => {
  const before = scenario([{ id: 'x', label: 'X', members: ['a'] }]);
  assert.equal(areaById(before, 'x').label, 'X');
  assert.equal(areaById(before, 'gone'), undefined);
  assert.equal(areaById(scenario(), 'x'), undefined);
});

test('canBeInArea: any Node but a Variant', () => {
  const nodes = scenario().nodes;
  assert.deepEqual(nodes.filter(canBeInArea).map((n) => n.id), ['a', 'b', 'c', 'p']);
  assert.equal(canBeInArea(undefined), false);
});
