// Editing Signals, Pathways and Hops. Every function is pure: it takes a
// Scenario and returns a new one, leaving the original untouched.
//
// A Pathway's Hops always connect (each starts where the previous one ended),
// so the Hop operations think of a Pathway as the Nodes it visits in order
// (its stops) with each Hop's details (channel, note) belonging to the stop
// the Hop arrives at. Removing or moving a Hop changes the stops and keeps
// the Pathway connected.
import { idsInScenario, newId } from './ids.js';

/** Add a Signal named `name` with no Pathways. Returns { scenario, signal }. */
export function addSignal(scenario, { name }) {
  const signal = { id: newId('s', idsInScenario(scenario)), name, pathways: [] };
  return { scenario: { ...scenario, signals: [...(scenario.signals ?? []), signal] }, signal };
}

/** Change fields of the Signal `id`; a field set to blank is removed. */
export function updateSignal(scenario, id, changes) {
  return mapSignals(scenario, (signal) => (signal.id === id ? withChanges(signal, changes) : signal));
}

/** Remove the Signal `id` and its Pathways. */
export function removeSignal(scenario, id) {
  return { ...scenario, signals: (scenario.signals ?? []).filter((s) => s.id !== id) };
}

/**
 * Add a Pathway named `name` to the Signal `signalId`, with an outcome
 * (default unknown) and no Hops. Returns { scenario, pathway }.
 */
export function addPathway(scenario, signalId, { name, outcome = 'unknown' }) {
  const pathway = { id: newId('p', idsInScenario(scenario)), name, outcome, hops: [] };
  const next = mapSignals(scenario, (signal) =>
    signal.id === signalId ? { ...signal, pathways: [...(signal.pathways ?? []), pathway] } : signal,
  );
  return { scenario: next, pathway };
}

/** Change the name or outcome of the Pathway `id`. */
export function updatePathway(scenario, id, changes) {
  return mapPathway(scenario, id, (pathway) => withChanges(pathway, changes));
}

/** Remove the Pathway `id`. */
export function removePathway(scenario, id) {
  return mapSignals(scenario, (signal) => ({
    ...signal,
    pathways: (signal.pathways ?? []).filter((p) => p.id !== id),
  }));
}

/** The Pathway `id` and its Signal, as { signal, pathway }, or null. */
export function findPathway(scenario, id) {
  for (const signal of scenario?.signals ?? []) {
    const pathway = (signal.pathways ?? []).find((p) => p.id === id);
    if (pathway) return { signal, pathway };
  }
  return null;
}

/** Every Pathway with a Hop at the Node `nodeId`, as [{ signal, pathway }]. */
export function pathwaysUsingNode(scenario, nodeId) {
  return (scenario?.signals ?? []).flatMap((signal) =>
    (signal.pathways ?? [])
      .filter((p) => (p.hops ?? []).some((hop) => hop.from === nodeId || hop.to === nodeId))
      .map((pathway) => ({ signal, pathway })),
  );
}

/**
 * Add a Hop at the end of the Pathway `pathwayId`, to the Node `to`. It
 * starts at the Pathway's End point, or at `from` when the Pathway has no
 * Hops yet. Its channel is empty until set.
 */
export function addHop(scenario, pathwayId, { from, to, channel = '' }) {
  return mapPathway(scenario, pathwayId, (pathway) => {
    const hops = pathway.hops ?? [];
    const start = hops.length > 0 ? hops[hops.length - 1].to : from;
    return { ...pathway, hops: [...hops, { from: start, to, channel }] };
  });
}

/** Change the channel or note of Hop `index`; a blank note is removed. */
export function updateHop(scenario, pathwayId, index, changes) {
  return mapPathway(scenario, pathwayId, (pathway) => ({
    ...pathway,
    hops: pathway.hops.map((hop, i) => {
      if (i !== index) return hop;
      const next = withChanges(hop, changes);
      if (next.channel === undefined) next.channel = ''; // a channel is required, empty until set
      return next;
    }),
  }));
}

/**
 * Remove Hop `index`. The first or last Hop shortens the Pathway at that
 * end; a Hop in the middle is joined over: the next Hop starts where the
 * removed one started.
 */
export function removeHop(scenario, pathwayId, index) {
  return mapPathway(scenario, pathwayId, (pathway) => {
    const { stops, details } = toStops(pathway.hops ?? []);
    if (index < 0 || index >= details.length) return pathway;
    const stop = index === 0 ? 0 : index + 1; // the Node the Pathway no longer visits
    return { ...pathway, hops: fromStops(...dropStop(stops, details, stop)) };
  });
}

/**
 * Move Hop `index` up (`delta` -1) or down (+1): its Node is visited one
 * place earlier or later, keeping the Hop's details with it. Returns the
 * Scenario unchanged when the Hop cannot move that way.
 */
export function moveHop(scenario, pathwayId, index, delta) {
  const hops = findPathway(scenario, pathwayId)?.pathway.hops ?? [];
  const upper = delta < 0 ? index : index + 1; // the Hop that moves up
  if (upper < 1 || upper >= hops.length) return scenario;
  return mapPathway(scenario, pathwayId, (pathway) => {
    const { stops, details } = toStops(pathway.hops);
    // Hop k arrives at stop k + 1: swap the stops of Hops upper - 1 and upper.
    [stops[upper], stops[upper + 1]] = [stops[upper + 1], stops[upper]];
    [details[upper - 1], details[upper]] = [details[upper], details[upper - 1]];
    return { ...pathway, hops: fromStops(stops, details) };
  });
}

/** Take the Node `nodeId` out of every Pathway, keeping each one connected. */
export function removeNodeFromPathways(scenario, nodeId) {
  if (pathwaysUsingNode(scenario, nodeId).length === 0) return scenario;
  return mapSignals(scenario, (signal) => ({
    ...signal,
    pathways: (signal.pathways ?? []).map((pathway) => {
      let { stops, details } = toStops(pathway.hops ?? []);
      for (let i = stops.length - 1; i >= 0; i--) {
        if (stops[i] === nodeId) [stops, details] = dropStop(stops, details, i);
      }
      return { ...pathway, hops: fromStops(stops, details) };
    }),
  }));
}

// --- helpers ---------------------------------------------------------------

/** Hops → the Nodes visited in order, and each Hop's details (all but from/to). */
function toStops(hops) {
  if (hops.length === 0) return { stops: [], details: [] };
  return {
    stops: [hops[0].from, ...hops.map((h) => h.to)],
    details: hops.map(({ from, to, ...rest }) => rest),
  };
}

function fromStops(stops, details) {
  return details.map((rest, i) => ({ from: stops[i], to: stops[i + 1], ...rest }));
}

/**
 * Drop stop `i`. The Hop arriving at it goes; the Hop leaving it now leaves
 * from the stop before. Dropping the first stop drops the first Hop.
 */
function dropStop(stops, details, i) {
  const nextStops = stops.filter((_, k) => k !== i);
  const nextDetails = details.filter((_, k) => k !== (i === 0 ? 0 : i - 1));
  return nextStops.length < 2 ? [[], []] : [nextStops, nextDetails];
}

function mapSignals(scenario, fn) {
  return { ...scenario, signals: (scenario.signals ?? []).map(fn) };
}

function mapPathway(scenario, id, fn) {
  return mapSignals(scenario, (signal) =>
    (signal.pathways ?? []).some((p) => p.id === id)
      ? { ...signal, pathways: signal.pathways.map((p) => (p.id === id ? fn(p) : p)) }
      : signal,
  );
}

/** Apply `changes`; a field set to undefined, null or blank text is removed. */
function withChanges(item, changes) {
  const next = { ...item };
  for (const [field, value] of Object.entries(changes)) {
    if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) delete next[field];
    else next[field] = value;
  }
  return next;
}
