// The model module: pure domain rules shared by the server and the page.
// No DOM, no filesystem. A Scenario here is the plain object
// { bodyTypes, roleTypes, nodes, relationships, signals } (see docs/data-format.md).
//
// Each concern lives in its own file; this file is the public interface.

export { MEMBERSHIP_FUNCTIONS, NODE_KINDS, PROGRAMME_TYPES, RELATIONSHIP_TYPES, SCENARIO_FILES } from './constants.js';
export { validateScenario } from './validate.js';
export { buildLineTree, findLineCycles } from './tree.js';
export { scenarioFromFiles } from './files.js';
export {
  DEFAULT_BODY_TYPES,
  DEFAULT_ROLE_TYPES,
  duplicateScenario,
  emptyScenario,
  newScenarioId,
} from './scenarios.js';
export { filesFromScenario } from './files.js';
export { newId } from './ids.js';
export { addNode, duplicateNode, updateNode, removeNode, addBodyType, addRoleType, nodeType, nodeLabel } from './nodes.js';
export { validateFileContent } from './file-shape.js';
export {
  addRelationship,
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
export { pinNode, pinNodes, unpinNode } from './positions.js';
