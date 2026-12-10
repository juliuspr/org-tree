// Presentation mode's step state (#5), kept pure so it can be tested without
// a page. The state says which Signal is chosen, which of its Pathways are
// shown (one, or two side by side for comparison) and how many Hops have been
// played. Two Pathways play in step: step n shows each one's first n Hops.
//
// Every function takes the state and the Scenario and returns a new state;
// nothing is mutated.
import { classifyHops } from './model/index.js';

/** No Signal chosen yet. */
export function startPresentation() {
  return { signalId: null, pathwayIds: [], step: 0 };
}

/** Choose a Signal: show its first Pathway, nothing played yet. */
export function chooseSignal(state, scenario, signalId) {
  const signal = findSignal(scenario, signalId);
  if (!signal) return startPresentation();
  const first = signal.pathways?.[0]?.id;
  return { signalId, pathwayIds: first ? [first] : [], step: 0 };
}

/** Show one Pathway of the chosen Signal on its own, nothing played yet. */
export function showPathway(state, scenario, pathwayId) {
  if (!ofSignal(state, scenario, pathwayId)) return state;
  return { ...state, pathwayIds: [pathwayId], step: 0 };
}

/**
 * Add a Pathway of the chosen Signal beside the shown one, to compare them
 * (replacing a Pathway compared before), or take it away if it is already
 * one of two shown. The play position is kept.
 */
export function comparePathway(state, scenario, pathwayId) {
  if (!ofSignal(state, scenario, pathwayId)) return state;
  const [first] = state.pathwayIds;
  let pathwayIds;
  if (state.pathwayIds.includes(pathwayId)) {
    pathwayIds = state.pathwayIds.length > 1 ? state.pathwayIds.filter((id) => id !== pathwayId) : state.pathwayIds;
  } else {
    pathwayIds = first ? [first, pathwayId] : [pathwayId];
  }
  const next = { ...state, pathwayIds };
  return { ...next, step: Math.min(state.step, totalSteps(next, scenario)) };
}

/** Play one more Hop, unless every Hop is already shown. */
export function stepForward(state, scenario) {
  return { ...state, step: Math.min(state.step + 1, totalSteps(state, scenario)) };
}

/** Take back the last Hop played, unless none is. */
export function stepBack(state) {
  return { ...state, step: Math.max(state.step - 1, 0) };
}

/** Back to before the first Hop. */
export function restart(state) {
  return { ...state, step: 0 };
}

/**
 * Bring the state in line with a changed Scenario (a save or a live reload):
 * a Signal or Pathway that no longer exists is dropped, the step stays in range.
 */
export function reconcile(state, scenario) {
  if (!findSignal(scenario, state.signalId)) return startPresentation();
  const pathwayIds = state.pathwayIds.filter((id) => ofSignal(state, scenario, id));
  const next = { ...state, pathwayIds };
  return { ...next, step: Math.min(state.step, totalSteps(next, scenario)) };
}

/**
 * Each shown Pathway with its current Hop, as classifyHops gives it (null
 * before the first Hop or once the Pathway has ended), and whether all its
 * Hops are shown so its outcome is reached: [{ pathway, hop, finished }].
 */
export function nowShowing(state, scenario) {
  return shownPathways(state, scenario).map((pathway) => {
    const hops = classifyHops(scenario, pathway);
    return {
      pathway,
      hop: state.step > 0 && state.step <= hops.length ? hops[state.step - 1] : null,
      finished: state.step >= hops.length,
    };
  });
}

/** How far playing has got: { step, total, atStart, atEnd }. */
export function progress(state, scenario) {
  const total = totalSteps(state, scenario);
  return { step: state.step, total, atStart: state.step === 0, atEnd: state.step >= total };
}

/** What renderScenario's view.pathways needs: [{ id, shown, current }]. */
export function pathwayView(state, scenario) {
  return shownPathways(state, scenario).map((p) => ({
    id: p.id,
    shown: state.step,
    current: state.step > 0 && state.step <= p.hops.length ? state.step - 1 : null,
  }));
}

/** The longest shown Pathway's Hop count: playing ends when all of it is shown. */
function totalSteps(state, scenario) {
  return Math.max(0, ...shownPathways(state, scenario).map((p) => p.hops.length));
}

function findSignal(scenario, id) {
  return (scenario.signals ?? []).find((s) => s.id === id) ?? null;
}

function ofSignal(state, scenario, pathwayId) {
  return (findSignal(scenario, state.signalId)?.pathways ?? []).some((p) => p.id === pathwayId);
}

function shownPathways(state, scenario) {
  const pathways = findSignal(scenario, state.signalId)?.pathways ?? [];
  return state.pathwayIds.map((id) => pathways.find((p) => p.id === id)).filter(Boolean);
}
