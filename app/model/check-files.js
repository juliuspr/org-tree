// Checking a Scenario as read from its files, which may have been edited by
// hand: the page draws what it can and lists what is wrong.
import { SCENARIO_FILES } from './constants.js';
import { scenarioFromFiles } from './files.js';
import { validateFileContent } from './file-shape.js';
import { validateScenario } from './validate.js';

/**
 * @param files  { [file]: { content, error? } } as the API reads them: content
 *               null for a missing or unreadable file; `error` set when the
 *               file is not valid JSON.
 * @returns {{ scenario, problems, fileProblems }}
 *   scenario      the Scenario to show; unreadable or wrongly shaped files
 *                 count as empty
 *   problems      readable errors { code, params, message }: the files'
 *                 problems if any, otherwise the broken rules
 *   fileProblems  true if a file could not be used at all; saving would
 *                 replace what is on disk, so the page should not save
 */
export function checkScenarioFiles(files) {
  const contents = {};
  const problems = [];
  for (const file of SCENARIO_FILES) {
    const { content = null, error } = files?.[file] ?? {};
    const shapeErrors = content === null ? [] : validateFileContent(file, content);
    if (error) problems.push(error);
    problems.push(...shapeErrors);
    contents[file] = error || shapeErrors.length > 0 ? null : content;
  }
  const scenario = scenarioFromFiles(contents);
  if (problems.length > 0) return { scenario, problems, fileProblems: true };
  return { scenario, problems: validateScenario(scenario), fileProblems: false };
}
