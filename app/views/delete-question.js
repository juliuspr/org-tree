// The question asked before deleting a Node (other than a Programme group,
// which has a dialog of its own): what goes with it (removalEffects).
import { removalEffects } from '../model/index.js';
import { t } from '../strings.js';

/** The text of the confirmation before deleting the Node `id` of `scenario`. */
export function deleteQuestion(scenario, id) {
  const node = scenario.nodes.find((n) => n.id === id);
  const { variants, relationships, pathways, areas } = removalEffects(scenario, id);
  let question = t('edit.confirmDelete', { name: node.name, count: relationships.length });
  // A Programme's Variants are deleted with it, and their Relationships and Pathway stops (#43).
  if (variants.length > 0) {
    question += `\n\n${t('variant.deleteWithProgramme', { name: node.name, variants: variants.map((v) => v.name) })}`;
  }
  if (pathways.length > 0) {
    const used = pathways.map(({ signal, pathway }) => `${signal.name}: ${pathway.name}`);
    question += `\n\n${t('edit.deleteUsedByPathways', { name: node.name, pathways: used })}`;
  }
  if (areas.length > 0) question += `\n\n${t('edit.deleteEmptiesAreas', { name: node.name, areas: areas.map((a) => a.label) })}`;
  return question;
}
