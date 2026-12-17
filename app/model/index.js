// The model module: pure domain rules shared by the server and the page.
// No DOM, no filesystem. A Scenario here is the plain object
// { bodyTypes, roleTypes, programmeTypes, nodes, relationships, signals, areas } (see docs/data-format.md).
//
// Each concern lives in its own file; this file is the public interface.

export { AREA_COLOURS, COURSE_RELATIONSHIP_ENDS, MEMBERSHIP_FUNCTIONS, NODE_KINDS, OUTSIDE_TREE_KINDS, RELATIONSHIP_TYPES, ROWS_BELOW_PROGRAMMES, RESPONSIBLE_FROM_KINDS, RESPONSIBLE_TO_KINDS, SCENARIO_FILES, isOutsideTree, isShownRelationshipType } from './constants.js';
export { cardOf } from './card.js';
export { validateScenario } from './validate.js';
export { buildLineTree, findLineCycles } from './tree.js';
export { scenarioFromFiles } from './files.js';
export { DEFAULT_BODY_TYPES, DEFAULT_PROGRAMME_TYPES, DEFAULT_ROLE_TYPES, DEFAULT_UNIT_TYPES, TYPE_LISTS, nodesOfSameType, typeDocumentOf, typeIndexOf, typeListOf } from './type-lists.js';
export { duplicateScenario, emptyScenario, newScenarioId } from './scenarios.js';
export { filesFromScenario } from './files.js';
export { newId } from './ids.js';
export { addNode, duplicateNode, updateNode, removeNode, removalEffects, addBodyType, addRoleType, addProgrammeType, addUnitType, addNodeType, setTypeDocument, nodeType, nodeLabel } from './nodes.js';
export { validateFileContent } from './file-shape.js';
export {
  addRelationship,
  neighboursOf,
  relationshipsOf,
  removeRelationship,
  updateRelationship,
} from './relationships.js';
export { checkScenarioFiles } from './check-files.js';
export { HOP_CHANNELS, PATHWAY_OUTCOMES } from './constants.js';
export { classifyHops, endPoint, entryPoint } from './pathways.js';
export {
  addHop,
  addPathway,
  addSignal,
  findPathway,
  moveHop,
  pathwaysUsingNode,
  removeHop,
  removePathway,
  removeSignal,
  updateHop,
  updatePathway,
  updateSignal,
} from './signals.js';
export { isLeadershipGroup, LEADERSHIP_GROUP_TYPE, membersOf } from './groups.js';
export { arrangeNodes, moveNodes, pinNode, pinNodes, unpinNode } from './positions.js';
export * from './tables/index.js';
export { isVariantAndOwnProgramme, programmeOf, variantInitials, variantsOf } from './variants.js';
export { addArea, addAreaMember, areaById, areaColour, areasContaining, canBeInArea, membersOfArea, moveArea, removeArea, removeAreaMember, updateArea } from './areas.js';
export { groupProgrammes, isGroupAndOwnProgramme, isProgrammeOrGroup, pinEmptiedGroups, programmeGroupIds, programmeGroupTypes, programmesOf, responsibleFor } from './programme-groups.js';
