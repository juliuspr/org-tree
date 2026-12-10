// Validation rules about Signals, Pathways and Hops (appended to the rule
// list in validate.js). Each rule is (scenario, report) => void.
import { PATHWAY_OUTCOMES } from './constants.js';

/** A list, or an empty list for anything else (reported by signalsWellFormed). */
export const listOf = (value) => (Array.isArray(value) ? value : []);

const isText = (value) => typeof value === 'string';
const isOptionalText = (value) => value === undefined || isText(value);

function pathwaysOf(signals) {
  return signals.flatMap((signal) => listOf(signal.pathways).filter((p) => p && typeof p === 'object'));
}

/** Optional description and frequency are text; pathways and hops are lists. */
function signalsWellFormed({ signals }, report) {
  for (const signal of signals) {
    const ok =
      isOptionalText(signal.description) &&
      isOptionalText(signal.frequency) &&
      (signal.pathways === undefined || Array.isArray(signal.pathways)) &&
      listOf(signal.pathways).every(
        (p) => p !== null && typeof p === 'object' && (p.hops === undefined || Array.isArray(p.hops)),
      );
    if (!ok) report('invalid-signal', 'error.invalidSignal', { id: signal.id });
  }
}

function signalNames({ signals }, report) {
  for (const item of [...signals, ...pathwaysOf(signals)]) {
    if (!isText(item.name) || item.name.trim() === '') {
      report('missing-signal-name', 'error.missingSignalName', { id: item.id });
    }
  }
}

function pathwayOutcomes({ signals }, report) {
  for (const { id, outcome } of pathwaysOf(signals)) {
    if (!PATHWAY_OUTCOMES.includes(outcome)) report('invalid-outcome', 'error.invalidOutcome', { id, outcome });
  }
}

/** A Hop has a channel (text, may be empty until set) and an optional text note. */
function hopsWellFormed({ signals }, report) {
  for (const pathway of pathwaysOf(signals)) {
    listOf(pathway.hops).forEach((hop, i) => {
      const ok = hop !== null && typeof hop === 'object' && isText(hop.channel) && isOptionalText(hop.note);
      if (!ok) report('invalid-hop', 'error.invalidHop', { id: pathway.id, hop: i + 1 });
    });
  }
}

/** Each Hop starts where the previous one ended. */
function hopsConnect({ signals }, report) {
  for (const pathway of pathwaysOf(signals)) {
    const hops = listOf(pathway.hops);
    for (let i = 1; i < hops.length; i++) {
      if (hops[i]?.from !== hops[i - 1]?.to) {
        report('disconnected-hops', 'error.disconnectedHops', { id: pathway.id, hop: i + 1 });
      }
    }
  }
}

export const SIGNAL_RULES = [signalsWellFormed, signalNames, pathwayOutcomes, hopsWellFormed, hopsConnect];
