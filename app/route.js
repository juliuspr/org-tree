// The page's addresses, all in the hash:
//   #/                                  Scenario picker
//   #/scenario/<id>                     one Scenario on the canvas
//   #/scenario/<id>/tables              the Scenario's Tables view
//   #/scenario/<id>/tables?view=<table>&baseline=<id>
//                                       a table (ledger, load, matrix, roles: the
//                                       Sheets, with sheet=<node id>) and
//                                       the Scenario to compare with
// Pure: no DOM.

/**
 * Read a hash into { name: 'picker' } or { name: 'scenario', id, view:
 * 'canvas' | 'tables', params } where `params` holds the query as an object.
 */
export function parseRoute(hash) {
  const match = String(hash ?? '').match(/^#\/scenario\/([^/?]+)(\/tables)?(?:\?(.*))?$/);
  if (!match) return { name: 'picker' };
  return {
    name: 'scenario',
    id: decodeURIComponent(match[1]),
    view: match[2] ? 'tables' : 'canvas',
    params: Object.fromEntries(new URLSearchParams(match[3] ?? '')),
  };
}

/** The hash for Scenario `id`'s `view` ('canvas' or 'tables'); `params` with a blank value are left out. */
export function scenarioHash(id, view = 'canvas', params = {}) {
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value));
  return `#/scenario/${encodeURIComponent(id)}${view === 'tables' ? '/tables' : ''}${query.size > 0 ? `?${query}` : ''}`;
}
