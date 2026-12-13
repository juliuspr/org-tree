// Presentation mode (#5): a "Present" button in the top bar switches the page
// into a clean view for showing to others. All editing UI (class `edit-only`)
// is hidden; a panel beside the canvas lists the Signals; choosing one shows
// its Pathways, one alone or two together to compare. "Play" draws the Hops
// one by one with an animation; the presenter can also step back and forward
// (buttons or the arrow keys). The outcome appears at the End point once all
// Hops are shown. Clicking a Node opens a read-only card with its details.
//
// Works in read-only mode too: there it is how viewers see Signals.
// Which Pathways and Hops are shown is kept in app/presentation-state.js;
// drawing them is the renderer's job (view.pathways).
import { h } from '../dom.js';
import { COURSE_RELATIONSHIP_ENDS, RESPONSIBLE_TO_KINDS, membersOf, nodeType, programmeOf, programmesOf, responsibleFor, variantsOf } from '../model/index.js';
import {
  chooseSignal,
  comparePathway,
  nowShowing,
  pathwayView,
  progress,
  reconcile,
  restart,
  showPathway,
  startPresentation,
  stepBack,
  stepForward,
} from '../presentation-state.js';
import { t } from '../strings.js';
import { cancelPick } from './canvas-pick.js';

const PLAY_INTERVAL = 1600; // ms between Hops while playing
const CLICK_SLOP = 4; // px the pointer may move and still count as a click
const COURSE_SECTION_KEY = { part_of: 'partOf', placed_in: 'placedIn' }; // the strings of each COURSE_RELATIONSHIP_ENDS type

/**
 * @param {{
 *   svg: SVGSVGElement,           the canvas
 *   scenario: () => object,       the Scenario as currently shown
 *   toolbarHost: Element,         where the "Present" button goes
 *   panelHost: Element,           where the Signals panel goes
 *   cardHost: Element,            where the Node card goes (over the canvas)
 *   onChange: () => void,         what to draw changed (to redraw)
 *   onToggle?: (active) => void,  presentation mode was switched on or off
 *                                 (to switch off editing gestures such as dragging)
 * }} options
 * Returns { active, view, refresh(scenario), destroy() }; `view` is the view
 * state to draw with while presenting: { selected, pathways }.
 */
export function createPresentation({ svg, scenario, toolbarHost, panelHost, cardHost, onChange, onToggle }) {
  let active = false;
  let state = startPresentation();
  let playing = null; // interval id while playing
  let cardId = null; // the Node whose card is open

  const toggle = h(
    'button',
    { type: 'button', class: 'present-toggle', 'aria-pressed': 'false', onclick: () => setActive(!active) },
    t('present.button'),
  );
  toolbarHost.append(toggle);

  const body = h('div', { class: 'present-body' });
  const panel = h(
    'aside',
    { class: 'side-panel present-panel', 'aria-label': t('present.panel') },
    h(
      'header',
      {},
      h('h2', {}, t('signals.heading')),
      h('button', { type: 'button', class: 'close', onclick: () => setActive(false), 'aria-label': t('present.stop'), title: t('present.stop') }, '×'),
    ),
    body,
  );
  const card = h('div', { class: 'node-card', role: 'dialog', 'aria-label': t('present.card') });

  function setActive(value) {
    active = value;
    stop();
    cardId = null;
    card.remove();
    document.documentElement.classList.toggle('presenting', active);
    toggle.setAttribute('aria-pressed', String(active));
    toggle.textContent = active ? t('present.stop') : t('present.button');
    if (active) {
      cancelPick(); // a half-done Relationship pick or Pathway recording
      state = reconcile(state, scenario());
      panelHost.prepend(panel);
      render();
    } else {
      panel.remove();
    }
    onToggle?.(active);
    redraw();
  }

  function update(next, { animate = false } = {}) {
    state = next;
    render();
    redraw({ animate });
  }

  /** Redraw the canvas; `animate` draws the current Hops on (only when stepping forward). */
  function redraw({ animate = false } = {}) {
    svg.classList.toggle('present-animate', animate);
    onChange();
  }

  // Playing: one Hop every PLAY_INTERVAL; from the start again if at the end.
  function play() {
    if (progress(state, scenario()).atEnd) update(restart(state));
    const tick = () => {
      if (progress(state, scenario()).atEnd) return stop();
      update(stepForward(state, scenario()), { animate: true });
      if (progress(state, scenario()).atEnd) stop();
    };
    tick();
    if (!playing && !progress(state, scenario()).atEnd) playing = setInterval(tick, PLAY_INTERVAL);
    render();
  }
  function stop() {
    if (!playing) return;
    clearInterval(playing);
    playing = null;
    render();
  }
  const forward = () => {
    stop();
    const current = scenario();
    if (progress(state, current).atEnd) return;
    update(stepForward(state, current), { animate: true });
  };
  const back = () => {
    stop();
    update(stepBack(state, scenario()));
  };
  const fromStart = () => {
    stop();
    update(restart(state));
  };

  // The panel: Signals, the chosen Signal's Pathways, the player and what is shown.
  function render() {
    if (!active) return;
    const current = scenario();
    const signals = current.signals ?? [];
    const signal = signals.find((x) => x.id === state.signalId);
    body.replaceChildren(
      signals.length === 0
        ? h('p', { class: 'empty' }, t('signals.none'))
        : h(
            'ul',
            { class: 'choice-list' },
            ...signals.map((x) =>
              h(
                'li',
                {},
                h(
                  'button',
                  {
                    type: 'button',
                    class: `choice${x.id === state.signalId ? ' chosen' : ''}`,
                    'aria-pressed': String(x.id === state.signalId),
                    onclick: () => {
                      stop();
                      update(chooseSignal(state, current, x.id));
                    },
                  },
                  h('span', {}, x.name),
                  x.frequency && h('span', { class: 'choice-meta' }, x.frequency),
                ),
              ),
            ),
          ),
      signal ? signalSection(signal) : '',
    );
  }

  function signalSection(signal) {
    const pathways = signal.pathways ?? [];
    return h(
      'section',
      { class: 'present-signal' },
      h('h3', {}, signal.name),
      signal.description && h('p', { class: 'description' }, signal.description),
      pathways.length === 0
        ? h('p', { class: 'empty' }, t('pathways.none'))
        : h(
            'ul',
            { class: 'choice-list present-pathways' },
            ...pathways.map((p) => {
              const position = state.pathwayIds.indexOf(p.id);
              const shown = position >= 0;
              const canCompare = pathways.length > 1 && !(shown && state.pathwayIds.length === 1);
              return h(
                'li',
                { class: 'present-pathway' },
                h(
                  'button',
                  {
                    type: 'button',
                    class: `choice${shown ? ` chosen variant-${position}` : ''}`,
                    'aria-pressed': String(shown),
                    onclick: () => {
                      stop();
                      update(showPathway(state, scenario(), p.id));
                    },
                  },
                  h('span', {}, p.name),
                  h('span', { class: `outcome-tag outcome-${p.outcome}` }, t(`outcome.${p.outcome}`)),
                ),
                canCompare &&
                  h(
                    'button',
                    {
                      type: 'button',
                      class: 'compare',
                      'aria-pressed': String(shown),
                      title: shown ? t('present.uncompareHint') : t('present.compareHint'),
                      onclick: () => update(comparePathway(state, scenario(), p.id)),
                    },
                    shown ? t('present.uncompare') : t('present.compare'),
                  ),
              );
            }),
          ),
      state.pathwayIds.length > 0 && player(),
      state.pathwayIds.length > 0 && captions(),
    );
  }

  function player() {
    const { step, total, atStart, atEnd } = progress(state, scenario());
    const button = (label, title, onclick, disabled = false, extra = '') =>
      h('button', { type: 'button', class: `icon ${extra}`.trim(), title, 'aria-label': title, onclick, disabled }, label);
    return h(
      'div',
      { class: 'player', role: 'group', 'aria-label': t('present.player') },
      button('⏮', t('present.restart'), fromStart, atStart),
      button('◀', t('present.back'), back, atStart),
      playing
        ? button('⏸', t('present.pause'), stop, false, 'primary')
        : button('▶', atEnd && total > 0 ? t('present.replay') : t('present.play'), play, total === 0, 'primary'),
      button('▶|', t('present.forward'), forward, atEnd),
      h('span', { class: 'player-step', 'aria-live': 'polite' }, t('present.step', { step, total })),
    );
  }

  function captions() {
    const current = scenario();
    const nameOf = (id) => current.nodes.find((n) => n.id === id)?.name ?? id;
    return h(
      'ol',
      { class: 'present-captions' },
      ...nowShowing(state, current).map(({ pathway, hop, finished }, variant) => {
        const hasHops = pathway.hops.length > 0;
        const line = hop
          ? [
              h('strong', {}, `${t('pathway.hop', { n: hop.index + 1 })}: ${nameOf(hop.from)} → ${nameOf(hop.to)}`),
              h('span', {}, hop.channel || t('pathway.noChannel')),
              hop.offStructure && h('span', { class: 'off-tag', title: t('pathway.offStructureExplain') }, t('pathway.offStructure')),
              hop.note && h('span', { class: 'note' }, hop.note),
            ]
          : hasHops && !finished
            ? [h('span', {}, t('present.entersAt', { name: nameOf(pathway.hops[0].from) }))]
            : [];
        const ending =
          finished &&
          hasHops &&
          h(
            'span',
            { class: 'ending' },
            t('present.endsAt', { name: nameOf(pathway.hops.at(-1).to) }),
            h('span', { class: `outcome-tag outcome-${pathway.outcome}` }, t(`outcome.${pathway.outcome}`)),
          );
        return h(
          'li',
          { class: `caption variant-${variant}` },
          h('span', { class: 'caption-name' }, pathway.name),
          ...line,
          ending,
          !hasHops && h('span', {}, t('present.noHops')),
        );
      }),
    );
  }

  // The read-only Node card.
  function openCard(id, { draw = true } = {}) {
    cardId = id;
    const node = scenario().nodes.find((n) => n.id === id);
    if (!node) {
      cardId = null;
      card.remove();
    } else {
      card.replaceChildren(...cardContent(node, scenario()).filter((x) => x !== null && x !== undefined && x !== false));
      if (!card.isConnected) cardHost.append(card);
    }
    if (draw) redraw();
  }
  function closeCard() {
    if (!cardId) return;
    cardId = null;
    card.remove();
    redraw();
  }

  function cardContent(node, current) {
    const row = (label, value) => value !== undefined && value !== null && value !== '' && [h('dt', {}, label), h('dd', {}, String(value))];
    const documentSection = (name) => {
      const doc = node[name];
      if (!doc?.text && !doc?.url) return null;
      return h(
        'section',
        { class: 'card-document' },
        h('h3', {}, t(`field.${name}`)),
        doc.text && h('p', {}, doc.text),
        doc.url && h('a', { href: doc.url, target: '_blank', rel: 'noopener noreferrer' }, t('edit.openLink')),
      );
    };
    const members = node.kind === 'body' || node.kind === 'unit' ? membersOf(current, node.id) : [];
    // Responsible for: a Programme lists who is in charge of it, directly and through its group;
    // any other Node Responsible for can point to (RESPONSIBLE_TO_KINDS) who is in charge of it;
    // a Role or Body what it is in charge of.
    const byId = new Map(current.nodes.map((n) => [n.id, n]));
    const isResponsibleTarget = RESPONSIBLE_TO_KINDS.includes(node.kind);
    // "Name · Type", and for a Programme group "Name · BA, MA, VU".
    const typed = (n) => [n.name, nodeType(current, n)].filter(Boolean).join(' · ');
    // The section for a COURSE_RELATIONSHIP_ENDS type: titled "in" when this Node is at its `to` end, else "out".
    const courseSection = (type) =>
      listSection(
        t(`present.${COURSE_SECTION_KEY[type]}.${COURSE_RELATIONSHIP_ENDS[type].to.includes(node.kind) ? 'in' : 'out'}`),
        current.relationships
          .filter((r) => r.type === type && (r.from === node.id || r.to === node.id))
          .map((r) => byId.get(r.from === node.id ? r.to : r.from))
          .filter(Boolean)
          .map(typed),
      );
    const responsibilities =
      node.kind === 'programme'
        ? responsibleFor(current, node.id).map(({ node: by, group }) =>
            group ? t('present.throughGroup', { name: typed(by), group: group.name }) : typed(by))
        : current.relationships
            .filter((r) => r.type === 'responsible_for' && (isResponsibleTarget ? r.to : r.from) === node.id)
            .map((r) => byId.get(isResponsibleTarget ? r.from : r.to))
            .filter(Boolean)
            .map(typed);
    const listSection = (heading, items) =>
      items.length > 0 &&
      h('section', { class: 'card-document' }, h('h3', {}, heading), h('ul', {}, ...items.map((item) => h('li', {}, item))));
    return [
      h(
        'header',
        {},
        h(
          'span',
          { class: `card-kind node-kind-${node.kind}` },
          [t(`kind.${node.kind}`), nodeType(current, node)].filter(Boolean).join(' · '),
        ),
        h('button', { type: 'button', class: 'close', onclick: closeCard, 'aria-label': t('edit.close'), title: t('edit.close') }, '×'),
      ),
      h('h2', {}, node.name),
      node.description && h('p', { class: 'description' }, node.description),
      node.kind === 'role' &&
        (node.fte !== undefined || node.headcount !== undefined) &&
        h('dl', { class: 'card-facts' }, row(t('field.fte'), node.fte), row(t('field.headcount'), node.headcount)),
      listSection(t('present.members'), members.map(memberLabel)),
      node.kind === 'programme_group' && listSection(t('programmeGroup.programmes'), programmesOf(current, node.id).map(typed)),
      node.group && byId.has(node.group) && listSection(t('kind.programme_group'), [byId.get(node.group).name]),
      // A Variant's Programme; a Programme's Variants (#43).
      node.kind === 'variant' && programmeOf(current, node) && listSection(t('variant.programme'), [typed(programmeOf(current, node))]),
      node.kind === 'programme' && listSection(t('variant.variants'), variantsOf(current, node.id).map((v) => v.name)),
      // Part of and Placed in: each lists the Nodes at the other end, whichever end this Node is.
      ...Object.keys(COURSE_RELATIONSHIP_ENDS).map(courseSection),
      listSection(
        t(isResponsibleTarget ? 'present.inChargeOf' : 'present.responsibleFor'),
        responsibilities,
      ),
      node.kind === 'role' && documentSection('jobDescription'),
      node.kind === 'body' && documentSection('mandate'),
    ];
  }

  // Clicks on the canvas while presenting open a Node's card (or close it on
  // the background) instead of selecting the Node for editing. Panning
  // captures the pointer, so remember what was under it when it went down.
  let down = null;
  const onPointerDown = (event) => {
    if (!active) return;
    down = { id: event.target.closest?.('[data-id]')?.dataset.id ?? null, x: event.clientX, y: event.clientY };
  };
  const onClick = (event) => {
    if (!active) return;
    event.stopImmediatePropagation(); // keep the click from the Node editor
    const pressed = down;
    down = null;
    if (!pressed || Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > CLICK_SLOP) return;
    if (pressed.id) openCard(pressed.id);
    else closeCard();
  };
  const onKey = (event) => {
    if (!active || event.defaultPrevented || event.target.closest?.('input, textarea, select, dialog')) return;
    if (event.key === 'Escape') closeCard();
    else if (event.key === 'ArrowRight' && state.pathwayIds.length) forward();
    else if (event.key === 'ArrowLeft' && state.pathwayIds.length) back();
    else return;
    event.preventDefault();
  };
  svg.addEventListener('pointerdown', onPointerDown, true);
  svg.addEventListener('click', onClick, true);
  addEventListener('keydown', onKey);

  return {
    get active() {
      return active;
    },
    /** The view state to draw with while presenting. */
    get view() {
      return { selected: cardId, pathways: pathwayView(state, scenario()) };
    },
    /** The Scenario changed (a save or a live reload): keep what still exists. */
    refresh(next) {
      state = reconcile(state, next);
      if (progress(state, next).atEnd) stop();
      if (cardId) openCard(cardId, { draw: false });
      svg.classList.remove('present-animate');
      render();
    },
    destroy() {
      stop();
      svg.removeEventListener('pointerdown', onPointerDown, true);
      svg.removeEventListener('click', onClick, true);
      removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('presenting');
      panel.remove();
      card.remove();
      toggle.remove();
    },
  };
}

function memberLabel({ role, function: fn }) {
  return fn && fn !== 'member' ? `${role.name} (${t(`function.${fn}`)})` : role.name;
}
