// The tables of the Tables view, in tab order. A table is { id, label (a
// strings key), render(ctx) } where `ctx` is { scenario, editable, update,
// refresh } (see cells.js) and `render` returns an element. `id` is the
// `view` in the address (#/scenario/<id>/tables?view=<id>). Adding a table
// is one more entry here.
import { renderLedger } from './ledger.js';
import { renderLoad } from './load.js';
import { renderMatrix } from './matrix.js';
import { renderRoles } from './roles.js';

export const TABLES = Object.freeze([
  { id: 'ledger', label: 'tables.view.ledger', render: renderLedger },
  { id: 'load', label: 'tables.view.load', render: renderLoad },
  { id: 'matrix', label: 'tables.view.matrix', render: renderMatrix },
  { id: 'roles', label: 'tables.view.roles', render: renderRoles },
]);

/** The table with id `id`, or the first one. */
export function tableFor(id) {
  return TABLES.find((table) => table.id === id) ?? TABLES[0];
}
