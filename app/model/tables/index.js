// The tables model: derived figures over a Scenario, for the Tables view.
// Pure, like the rest of the model; one file per table or concern, and this
// file is the interface the model's index re-exports. A table that comes
// later (Studieleder load, dependency matrix, Role sheet, Δ) is one more
// file and one more line here.

export { CONTACT_ROLE_TYPES, FAGKONTAKT, PROGRAMKONTAKT, PROGRAMUTVALG, RESOURCE_ROLE_TYPES, STUDIELEDER } from './constants.js';
export { isResourceRole, partiesOf, programmes, programmesOfRole, studieledere } from './parties.js';
export { programmeLedger } from './ledger.js';
export { addProgramme, deleteProgramme, programmeGroupOfStudieleder } from './programmes.js';
export { tableGaps } from './gaps.js';
export { programutvalgBodies, setResponsible } from './responsible.js';
export { countFromText, fteFromPercentText, percentFromFte } from './values.js';
export { categoryOf, counterpartsOf } from './counterparts.js';
export { roleFigures, studiederLoad } from './load.js';
export { resourceRoles, roleSheet } from './role-sheet.js';
export { dependencyMatrix, toggleResponsible } from './matrix.js';
export { removeResponsibleFor } from './role-edits.js';
export { DELTA_KEYS, roleDelta } from './delta.js';
