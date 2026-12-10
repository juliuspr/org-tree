// The tabs that choose the table. Each is a link to the table's address, so
// the choice is in the URL and survives a reload; the arrow keys move between
// the tabs. Not shown while there is only one table.
import { h } from '../../dom.js';
import { scenarioHash } from '../../route.js';
import { t } from '../../strings.js';
import { TABLES } from './registry.js';

/** The tab bar for Scenario `id` with table `current` selected; `params` are the other address parameters to keep. */
export function tabBar(id, current, params = {}) {
  if (TABLES.length < 2) return null;
  const links = TABLES.map((table) =>
    h(
      'a',
      {
        href: scenarioHash(id, 'tables', { ...params, view: table.id }),
        role: 'tab',
        'aria-selected': String(table.id === current),
        tabindex: table.id === current ? 0 : -1,
      },
      t(table.label),
    ),
  );
  return h(
    'div',
    {
      class: 'view-tabs',
      role: 'tablist',
      'aria-label': t('tables.views'),
      onkeydown: (event) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (!step) return;
        const i = TABLES.findIndex((table) => table.id === current);
        location.hash = scenarioHash(id, 'tables', { ...params, view: TABLES[(i + step + TABLES.length) % TABLES.length].id });
      },
    },
    links,
  );
}
