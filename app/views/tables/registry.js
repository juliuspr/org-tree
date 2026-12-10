// The tables of the Tables view, in tab order. A table is { id, label (a
// strings key), render(ctx) } where `ctx` is { scenario, editable, update,
// refresh } (see cells.js) and `render` returns an element. `id` is the
// `view` in the address (#/scenario/<id>/tables?view=<id>). Adding a table
// is one more entry here.
import { renderLedger } from './ledger.js';

export const TABLES = Object.freeze([{ id: 'ledger', label: 'tables.view.ledger', render: renderLedger }]);

/** The table with id `id`, or the first one. */
export function tableFor(id) {
  return TABLES.find((table) => table.id === id) ?? TABLES[0];
}
