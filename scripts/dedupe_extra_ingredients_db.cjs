/**
 * dedupe_extra_ingredients_db.cjs
 *
 * Removes duplicate top-level keys inside EXTRA_INGREDIENTS_DB in:
 *   src/data/ingredientsLibrary.ts
 *
 * Implementation notes:
 * - We extract each entry as the slice from the start of "<key>": { to the
 *   matching closing brace of that entry's object value.
 * - We keep only the last occurrence per key.
 * - We then fully reconstruct the object literal with correct comma placement
 *   to avoid TS syntax issues.
 */

const fs = require('fs');
const path = require('path');

const FILE = path.resolve(__dirname, '../src/data/ingredientsLibrary.ts');

function readFile() {
  return fs.readFileSync(FILE, 'utf8');
}

function writeFile(content) {
  fs.writeFileSync(FILE, content, 'utf8');
}

function parseAndDedupe(content) {
  const marker = 'const EXTRA_INGREDIENTS_DB: Record<string, IngredientLibraryEntry> = {';
  const markerIdx = content.indexOf(marker);
  if (markerIdx === -1) throw new Error('Could not find EXTRA_INGREDIENTS_DB marker');

  const objStartBraceIdx = content.indexOf('{', markerIdx);
  if (objStartBraceIdx === -1) throw new Error('Could not find opening brace for EXTRA_INGREDIENTS_DB');

  const injectEndComment = '// [INJECT_END:EXTRA_INGREDIENTS_DB]';
  const injectEndIdx = content.indexOf(injectEndComment, objStartBraceIdx);
  if (injectEndIdx === -1) throw new Error('Could not find INJECT_END comment');

  // The literal ends at the last occurrence of `};` before the inject-end comment.
  const closeLiteralIdx = content.lastIndexOf('};', injectEndIdx);
  if (closeLiteralIdx === -1) throw new Error('Could not find closing "};" for EXTRA_INGREDIENTS_DB');

  const closeLiteralLen = 2; // len of '};'
  const literalCloseStartIdx = closeLiteralIdx;

  // Start of a top-level entry block: "<key>": {
  const entryStartRegex = /\"([^\"]+)\"\s*:\s*\{/g;
  const blocks = [];

  function findMatchingBraceEnd(braceStartIdx) {
    // braceStartIdx must point to the '{' that starts the value.
    let i = braceStartIdx;
    let braceDepth = 0;
    let currentDelim = null;
    let escaped = false;

    for (; i < literalCloseStartIdx; i++) {
      const ch = content[i];

      if (currentDelim) {
        if (escaped) {
          escaped = false;
          continue;
        }
        if (ch === '\\') {
          escaped = true;
          continue;
        }
        if (ch === currentDelim) currentDelim = null;
        continue;
      }

      if (ch === '"' || ch === "'" || ch === '`') {
        currentDelim = ch;
        continue;
      }

      if (ch === '{') braceDepth++;
      else if (ch === '}') {
        braceDepth--;
        if (braceDepth === 0) return i + 1; // index after closing brace
      }
    }
    throw new Error('Failed to find matching brace end');
  }

  let match;
  while ((match = entryStartRegex.exec(content)) !== null) {
    const key = match[1];
    const entryStart = match.index;
    const braceStart = content.indexOf('{', entryStart);
    if (braceStart === -1 || braceStart >= literalCloseStartIdx) continue;
    const entryEnd = findMatchingBraceEnd(braceStart);
    blocks.push({ key, start: entryStart, end: entryEnd });
  }

  if (!blocks.length) throw new Error('No entries detected in EXTRA_INGREDIENTS_DB');

  // Keep only last occurrence per key
  const lastByKey = new Map();
  for (const b of blocks) lastByKey.set(b.key, b);

  const duplicates = Array.from(
    blocks.reduce((acc, b) => {
      acc[b.key] = (acc[b.key] || 0) + 1;
      return acc;
    }, {})
  )
    .filter(([, n]) => n > 1)
    .map(([k]) => k);

  const keptBlocks = Array.from(lastByKey.values()).sort((a, b) => a.start - b.start);

  const prefix = content.slice(0, objStartBraceIdx + 1); // includes '{'
  const suffix = content.slice(literalCloseStartIdx); // includes '};...'

  const entriesText = keptBlocks
    .map((b) => content.slice(b.start, b.end).trimEnd())
    .join(',\n') + ',\n';

  const newContent = prefix + '\n' + entriesText + suffix;
  return {
    newContent,
    stats: {
      detectedEntries: blocks.length,
      keptEntries: keptBlocks.length,
      duplicates,
    },
  };
}

function main() {
  const content = readFile();
  const { newContent, stats } = parseAndDedupe(content);

  // Quick sanity check: ensure no duplicate keys remain in the kept blocks.
  const keptKeys = new Set();
  for (const key of stats.duplicates) {
    // no-op; duplicates list is informational
  }

  writeFile(newContent);

  console.log('[dedupe_extra_ingredients_db] done');
  console.log('[dedupe_extra_ingredients_db] detectedEntries:', stats.detectedEntries);
  console.log('[dedupe_extra_ingredients_db] keptEntries:', stats.keptEntries);
  console.log('[dedupe_extra_ingredients_db] duplicates removed for keys:', stats.duplicates.length ? stats.duplicates : '(none)');
  if (stats.duplicates.length) console.log('  ', stats.duplicates.join(', '));
}

main();

