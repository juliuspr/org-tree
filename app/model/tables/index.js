// The tables model: derived figures over a Scenario, for the Tables view.
// Pure, like the rest of the model; one file per table or concern, and this
// file is the interface the model's index re-exports.

export { CONTACT_ROLE_TYPES, FAGKONTAKT, hasTeachers, PROGRAMKONTAKT, PROGRAMUTVALG, RESOURCE_ROLE_TYPES, STUDIELEDER } from './constants.js';
export { isResourceRole, partiesOf, programmes, programmesOfRole, studieledere } from './parties.js';
export { programmeLedger } from './ledger.js';
export { addProgramme, deleteProgramme, programmeGroupOfStudieleder } from './programmes.js';
export { tableGaps } from './gaps.js';
export { programutvalgBodies, setResponsible } from './responsible.js';
export { countFromText, fteFromPercentText, percentFromFte } from './values.js';
export { categoryOf, counterpartsOf } from './counterparts.js';
export { roleFigures, studiederLoad } from './load.js';
export { roleSheet } from './role-sheet.js';
export { sheetList } from './sheet-list.js';
export { bodySheet } from './body-sheet.js';
export { sheetRows } from './sheet-parts.js';
export { dependencyMatrix, toggleResponsible } from './matrix.js';
export { removeResponsibleFor } from './role-edits.js';
export { DELTA_KEYS, isNewNode, roleDelta } from './delta.js';
