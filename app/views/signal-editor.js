// Editing Signals and Pathways: a "Signals" button in the top bar opens a
// side panel listing the Scenario's Signals. Choose a Signal to edit its
// name, description and frequency and its Pathways; choose a Pathway to edit
// its name and outcome, record it by clicking Nodes on the canvas ("Record
// Pathway", each click adds a Hop), and edit, reorder and remove its Hops.
// The chosen Pathway is drawn on the canvas. Every change goes through the
// Scenario session, which saves it at once. Only wired when not read-only.
import { h } from '../dom.js';
import {
  HOP_CHANNELS,
  PATHWAY_OUTCOMES,
  addHop,
  addPathway,
  addSignal,
  classifyHops,
  endPoint,
  entryPoint,
  findPathway,
  moveHop,
  removeHop,
  removePathway,
  removeSignal,
  updateHop,
  updatePathway,
  updateSignal,
} from '../model/index.js';
import { t } from '../strings.js';
import { pickNode } from './canvas-pick.js';

let nextEditor = 0;

/**
 * @param {{
 *   session: ReturnType<import('../scenario-session.js').createScenarioSession>,
 *   svg: SVGSVGElement,     the canvas, to record Pathways on
 *   toolbarHost: Element,   where the "Signals" button goes
 *   panelHost: Element,     where the side panel goes
 *   onShow: () => void,     the Pathway to draw changed (to redraw)
 * }} options
 * Returns { refresh(scenario), pathways, destroy() }.
 */
export function createSignalEditor({ session, svg, toolbarHost, panelHost, onShow }) {
  const n = ++nextEditor;
  let open = false;
  let signalId = null;
  let pathwayId = null;
  let recording = null; // { pick, from } while recording a Pathway

  const toggle = h(
    'button',
    { type: 'button', class: 'signals-toggle edit-only', 'aria-expanded': 'false', onclick: () => setOpen(!open) },
    t('signals.button'),
  );
  toolbarHost.append(toggle);

  const body = h('div', { class: 'signal-body' });
  const panel = h(
    'aside',
    { class: 'side-panel signal-panel edit-only', 'aria-label': t('signals.panel') },
    h(
      'header',
      {},
      h('h2', {}, t('signals.heading')),
      h('button', { type: 'button', class: 'close', onclick: () => setOpen(false), 'aria-label': t('edit.close'), title: t('edit.close') }, '×'),
    ),
    body,
  );

  const scenario = () => session.scenario;
  const nameOf = (id) => scenario().nodes.find((x) => x.id === id)?.name ?? id;
  const signal = () => scenario().signals.find((s) => s.id === signalId) ?? null;
  const pathway = () => (pathwayId && findPathway(scenario(), pathwayId)?.pathway) || null;
  const commit = (next) => session.commit(next);

  function setOpen(value) {
    open = value;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.classList.toggle('active', open);
    if (open) {
      panelHost.prepend(panel);
      render();
    } else {
      stopRecording();
      panel.remove();
    }
    onShow();
  }

  function chooseSignal(id) {
    stopRecording();
    signalId = id;
    pathwayId = signal()?.pathways?.[0]?.id ?? null;
    render();
    onShow();
  }

  function choosePathway(id) {
    stopRecording();
    pathwayId = id;
    render();
    onShow();
  }

  function newSignal() {
    const added = addSignal(scenario(), { name: t('signals.newName') });
    signalId = added.signal.id;
    pathwayId = null;
    focusKey('signal-name');
    commit(added.scenario);
  }

  function newPathway() {
    const count = signal()?.pathways?.length ?? 0;
    const added = addPathway(scenario(), signalId, { name: t(count === 0 ? 'pathways.firstName' : 'pathways.newName') });
    pathwayId = added.pathway.id;
    commit(added.scenario);
    onShow();
  }

  function deleteSignal() {
    const current = signal();
    if (!current || !confirm(t('signals.confirmDelete', { name: current.name, count: current.pathways?.length ?? 0 }))) return;
    stopRecording();
    signalId = null;
    pathwayId = null;
    commit(removeSignal(scenario(), current.id));
    onShow();
  }

  function deletePathway() {
    const current = pathway();
    if (!current || !confirm(t('pathways.confirmDelete', { name: current.name }))) return;
    stopRecording();
    pathwayId = null;
    commit(removePathway(scenario(), current.id));
    onShow();
  }

  // Recording: each click on a Node adds a Hop from the Pathway's End point.
  // A Pathway without Hops needs two clicks: its Entry point, then the next Node.
  function startRecording() {
    const current = pathway();
    if (!current) return;
    stopRecording();
    const pick = pickNode(svg, {
      repeat: true,
      message: recordMessage(),
      accept: (id) => id !== (endPoint(pathway()) ?? recording?.from),
      onPick: (id) => {
        const from = endPoint(pathway()) ?? recording.from;
        if (!from) recording.from = id;
        else commit(addHop(scenario(), pathwayId, { from, to: id }));
        pick.setMessage(recordMessage());
        render();
      },
      onEnd: () => {
        recording = null;
        render();
      },
    });
    recording = { pick, from: null };
    render();
  }

  function recordMessage() {
    const at = endPoint(pathway()) ?? recording?.from;
    return at ? t('pathways.recordNext', { name: nameOf(at) }) : t('pathways.recordFirst');
  }

  function stopRecording() {
    recording?.pick.stop('done');
    recording = null;
  }

  /** After a rebuild, focus the element carrying data-key `key`. */
  let wantFocus = null;
  function focusKey(key) {
    wantFocus = key;
  }

  // --- rendering -------------------------------------------------------------
  // The panel is rebuilt from the Scenario on every change. The field being
  // edited keeps its focus, text and cursor across a rebuild.

  function render() {
    if (!open) return;
    if (signalId && !signal()) signalId = null;
    if (pathwayId && (!pathway() || !signal()?.pathways?.some((p) => p.id === pathwayId))) pathwayId = null;

    const active = document.activeElement;
    const kept = body.contains(active) && active.dataset.key
      ? { key: active.dataset.key, value: active.value, start: active.selectionStart, end: active.selectionEnd }
      : null;

    body.replaceChildren(signalList(), ...(signal() ? [signalFields(signal())] : []));

    const key = wantFocus ?? kept?.key;
    const target = key && body.querySelector(`[data-key="${CSS.escape(key)}"]`);
    if (target) {
      if (kept && !wantFocus) {
        target.value = kept.value;
        try {
          target.setSelectionRange?.(kept.start, kept.end);
        } catch {
          // not a text field
        }
      }
      target.focus();
      if (wantFocus) target.select?.();
    }
    wantFocus = null;
  }

  function signalList() {
    const signals = scenario().signals ?? [];
    return h(
      'section',
      { class: 'signal-list' },
      h(
        'ul',
        { class: 'choice-list' },
        ...(signals.length === 0
          ? [h('li', { class: 'empty' }, t('signals.none'))]
          : signals.map((s) =>
              h(
                'li',
                {},
                h(
                  'button',
                  {
                    type: 'button',
                    class: s.id === signalId ? 'choice chosen' : 'choice',
                    'aria-pressed': String(s.id === signalId),
                    onclick: () => chooseSignal(s.id === signalId ? null : s.id),
                  },
                  h('span', { class: 'choice-name' }, s.name),
                  s.frequency && h('span', { class: 'choice-meta' }, s.frequency),
                ),
              ),
            )),
      ),
      h('button', { type: 'button', onclick: newSignal }, t('signals.add')),
    );
  }

  /** A labelled input saved on change. `save(value)` commits. */
  function input(key, label, value, save, { multiline = false, list } = {}) {
    const id = `sig-${n}-${key}`;
    const element = multiline
      ? h('textarea', { id, rows: 3, 'data-key': key })
      : h('input', { id, type: 'text', autocomplete: 'off', 'data-key': key, list });
    element.value = value ?? '';
    element.addEventListener('change', () => save(element.value));
    return h('div', { class: 'field' }, h('label', { for: id }, label), element);
  }

  function signalFields(current) {
    return h(
      'section',
      { class: 'signal-fields' },
      h('h3', {}, t('signals.signal')),
      input('signal-name', t('field.name'), current.name, (value) => {
        if (value.trim()) commit(updateSignal(scenario(), current.id, { name: value }));
        else render();
      }),
      input('signal-description', t('field.description'), current.description, (value) =>
        commit(updateSignal(scenario(), current.id, { description: value })), { multiline: true }),
      input('signal-frequency', t('signals.frequency'), current.frequency, (value) =>
        commit(updateSignal(scenario(), current.id, { frequency: value }))),
      h('p', { class: 'hint' }, t('signals.frequencyHint')),
      h('h3', {}, t('pathways.heading')),
      h(
        'ul',
        { class: 'choice-list' },
        ...((current.pathways ?? []).length === 0
          ? [h('li', { class: 'empty' }, t('pathways.none'))]
          : current.pathways.map((p) =>
              h(
                'li',
                {},
                h(
                  'button',
                  {
                    type: 'button',
                    class: p.id === pathwayId ? 'choice chosen' : 'choice',
                    'aria-pressed': String(p.id === pathwayId),
                    onclick: () => choosePathway(p.id === pathwayId ? null : p.id),
                  },
                  h('span', { class: 'choice-name' }, p.name),
                  h('span', { class: `outcome-tag outcome-${p.outcome}` }, t(`outcome.${p.outcome}`)),
                ),
              ),
            )),
      ),
      h('button', { type: 'button', onclick: newPathway }, t('pathways.add')),
      ...(pathway() ? [pathwayFields(pathway())] : []),
      h('button', { type: 'button', class: 'danger', onclick: deleteSignal }, t('signals.delete')),
    );
  }

  function pathwayFields(current) {
    const outcomeId = `sig-${n}-outcome`;
    const outcome = h(
      'select',
      { id: outcomeId, 'data-key': 'pathway-outcome' },
      ...PATHWAY_OUTCOMES.map((o) => h('option', { value: o }, t(`outcome.${o}`))),
    );
    outcome.value = current.outcome;
    outcome.addEventListener('change', () => commit(updatePathway(scenario(), current.id, { outcome: outcome.value })));

    const entry = entryPoint(current);
    const end = endPoint(current);
    const record = recording
      ? h('button', { type: 'button', class: 'primary', onclick: stopRecording }, t('pathways.stopRecording'))
      : h('button', { type: 'button', class: 'primary', onclick: startRecording }, t('pathways.record'));

    return h(
      'section',
      { class: 'pathway-fields' },
      input('pathway-name', t('field.name'), current.name, (value) => {
        if (value.trim()) commit(updatePathway(scenario(), current.id, { name: value }));
        else render();
      }),
      h('div', { class: 'field' }, h('label', { for: outcomeId }, t('pathways.outcome')), outcome),
      h(
        'dl',
        { class: 'pathway-points' },
        h('dt', {}, t('pathway.entry')),
        h('dd', {}, entry ? nameOf(entry) : '—'),
        h('dt', {}, t('pathway.end')),
        h('dd', {}, end ? nameOf(end) : '—'),
      ),
      h('div', { class: 'rel-actions' }, record),
      recording && h('p', { class: 'hint' }, t('pathways.recordHint')),
      hopList(current),
      h('datalist', { id: `sig-${n}-channels` }, ...HOP_CHANNELS.map((c) => h('option', { value: c }))),
      h('button', { type: 'button', class: 'danger', onclick: deletePathway }, t('pathways.delete')),
    );
  }

  function hopList(current) {
    const hops = classifyHops(scenario(), current);
    if (hops.length === 0) return h('p', { class: 'empty' }, t('pathways.noHops'));
    const last = hops.length - 1;
    const button = (label, title, onclick, disabled = false) =>
      h('button', { type: 'button', class: 'icon', title, 'aria-label': title, onclick, disabled }, label);
    return h(
      'ol',
      { class: 'hop-list' },
      ...hops.map((hop) =>
        h(
          'li',
          { class: `hop-item ${hop.offStructure ? 'hop-off' : 'hop-on'}` },
          h(
            'div',
            { class: 'hop-summary' },
            h(
              'span',
              {},
              `${hop.index + 1}. ${nameOf(hop.from)} → ${nameOf(hop.to)}`,
              hop.offStructure && h('span', { class: 'off-tag', title: t('pathway.offStructureExplain') }, t('pathway.offStructure')),
            ),
            button('↑', t('pathways.hopUp'), () => commit(moveHop(scenario(), current.id, hop.index, -1)), hop.index === 0),
            button('↓', t('pathways.hopDown'), () => commit(moveHop(scenario(), current.id, hop.index, 1)), hop.index === last),
            button('×', t('pathways.hopRemove'), () => commit(removeHop(scenario(), current.id, hop.index))),
          ),
          input(`hop-${hop.index}-channel`, t('pathways.channel'), hop.channel, (value) =>
            commit(updateHop(scenario(), current.id, hop.index, { channel: value.trim() })), { list: `sig-${n}-channels` }),
          input(`hop-${hop.index}-note`, t('pathways.note'), hop.note, (value) =>
            commit(updateHop(scenario(), current.id, hop.index, { note: value }))),
        ),
      ),
    );
  }

  return {
    /** Bring the panel up to date with `scenario`. */
    refresh() {
      render();
    },
    /** The Pathways to draw, for renderScenario's view.pathways. */
    get pathways() {
      return open && pathway() ? [{ id: pathwayId }] : [];
    },
    destroy() {
      stopRecording();
      panel.remove();
      toggle.remove();
    },
  };
}
