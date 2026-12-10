// User-facing text follows GLOSSARY.md: "group" on its own is avoided, so
// every group in a string is a Programme group or a Leadership group.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../app/strings.js', import.meta.url), 'utf8');

/** The text of each string value, with keys, comments and `${…}` left out. */
function stringTexts() {
  return source
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('//'))
    .map((line) => line.replace(/^\s*'[^']*':/, ''))
    .flatMap((line) => line.match(/'[^']*'|`[^`]*`/g) ?? [])
    .map((literal) => literal.replace(/\$\{[^}]*\}/g, ''));
}

test('user-facing strings never say "group" on its own', () => {
  const bare = stringTexts().filter((text) =>
    text
      .replace(/\b(Programme|Leadership) groups?\b/gi, '')
      .replace(/\bGroup Programmes\b/g, '')
      .match(/\bgroups?\b/i),
  );
  assert.deepEqual(bare, []);
});
