/**
 * Deduplicate duplicate keys in src/data/moleculeLibrary2D.ts
 * and rebuild the object literal with correct separators.
 */

const fs = require('fs');
const path = require('path');

const FILE = path.resolve(__dirname, '../src/data/moleculeLibrary2D.ts');
const content = fs.readFileSync(FILE, 'utf8');

const marker = 'export const moleculeLibrary2D';
const markerIdx = content.indexOf(marker);
if (markerIdx === -1) throw new Error('Could not find moleculeLibrary2D marker');

const openBraceIdx = content.indexOf('{', markerIdx);
if (openBraceIdx === -1) throw new Error('Could not find opening brace for moleculeLibrary2D');

const isStringChar = (ch) => ch === '"' || ch === "'" || ch === '`';

function findObjectEnd(fromIdx) {
  let i = fromIdx;
  let braceDepth = 0;
  let currentDelim = null;
  let escaped = false;

  for (; i < content.length; i++) {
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

    if (isStringChar(ch)) {
      currentDelim = ch;
      continue;
    }

    if (ch === '{') braceDepth++;
    else if (ch === '}') {
      braceDepth--;
      if (braceDepth === 0) return i + 1; // after the closing brace
    }
  }

  throw new Error('Could not find moleculeLibrary2D object end');
}

const objectEndIdx = findObjectEnd(openBraceIdx);

const entryStartRe = /\"([^\"]+)\"\s*:\s*\{/g;

function findMatchingBraceEnd(braceStartIdx, objectLimitIdx) {
  let i = braceStartIdx;
  let braceDepth = 0;
  let currentDelim = null;
  let escaped = false;

  for (; i < objectLimitIdx; i++) {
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

    if (isStringChar(ch)) {
      currentDelim = ch;
      continue;
    }

    if (ch === '{') braceDepth++;
    else if (ch === '}') {
      braceDepth--;
      if (braceDepth === 0) return i + 1;
    }
  }
  throw new Error('Could not find entry brace end');
}

const blocks = [];
let match;
entryStartRe.lastIndex = openBraceIdx;
while ((match = entryStartRe.exec(content)) !== null) {
  const key = match[1];
  const entryStart = match.index;
  const braceStart = content.indexOf('{', entryStart);
  if (braceStart === -1 || braceStart >= objectEndIdx) continue;
  const entryEnd = findMatchingBraceEnd(braceStart, objectEndIdx);
  blocks.push({ key, start: entryStart, end: entryEnd });
}

if (!blocks.length) throw new Error('No entries found in moleculeLibrary2D');

const lastByKey = new Map();
for (const b of blocks) lastByKey.set(b.key, b);

const duplicates = Array.from(
  blocks.reduce((acc, b) => {
    acc[b.key] = (acc[b.key] || 0) + 1;
    return acc;
  }, {})
  ).filter(([, n]) => n > 1);

const keptBlocks = Array.from(lastByKey.values()).sort((a, b) => a.start - b.start);

const prefix = content.slice(0, openBraceIdx + 1); // includes '{'
const suffix = content.slice(objectEndIdx); // after closing brace

const rebuiltEntries = keptBlocks
  .map((b, idx) => {
    let blockText = content.slice(b.start, b.end).trimEnd();
    // Remove a trailing comma if included.
    blockText = blockText.replace(/\s*,\s*$/, '');
    return '  ' + blockText + (idx === keptBlocks.length - 1 ? '' : ',');
  })
  .join('\n');

const newContent = prefix + '\n' + rebuiltEntries + '\n' + suffix;

fs.writeFileSync(FILE, newContent, 'utf8');

console.log('[dedupe_moleculeLibrary2D_keys] kept:', keptBlocks.length, 'detected:', blocks.length, 'dups:', duplicates.length);

