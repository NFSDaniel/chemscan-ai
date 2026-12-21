const fs = require('fs');
const path = require('path');

const FILE = path.resolve(__dirname, '../src/data/moleculeLibrary2D.ts');
const content = fs.readFileSync(FILE, 'utf8');

const marker = 'export const moleculeLibraryTechnical';
const markerIdx = content.indexOf(marker);
if (markerIdx === -1) throw new Error('Could not find moleculeLibraryTechnical marker');

const openBraceIdx = content.indexOf('{', markerIdx);
if (openBraceIdx === -1) throw new Error('Could not find open brace for moleculeLibraryTechnical');

const injectEndComment = '// [INJECT_END:MOLECULE_TECHNICAL_LIBRARY]';
const injectEndIdx = content.indexOf(injectEndComment, openBraceIdx);
if (injectEndIdx === -1) throw new Error('Could not find INJECT_END comment for MOLECULE_TECHNICAL_LIBRARY');

const closeLiteralIdx = content.lastIndexOf('};', injectEndIdx);
if (closeLiteralIdx === -1) throw new Error('Could not find close "};" for moleculeLibraryTechnical');

const prefix = content.slice(0, openBraceIdx + 1); // includes '{'
const suffix = content.slice(closeLiteralIdx); // starts with '};'
const body = content.slice(openBraceIdx + 1, closeLiteralIdx);

const isStringChar = (ch) => ch === '"' || ch === "'" || ch === '`';

function findMatchingBraceEnd(startIdx) {
  let i = startIdx;
  let depth = 0;
  let currentDelim = null;
  let escaped = false;

  for (; i < body.length; i++) {
    const ch = body[i];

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

    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return i + 1; // after closing brace
    }
  }

  throw new Error('Failed to find matching brace end in moleculeLibraryTechnical');
}

// Scan for: "key": { ... }
const entryStartRe = /\"([^\"]+)\"\s*:\s*\{/g;
const blocks = [];

let m;
while ((m = entryStartRe.exec(body))) {
  const key = m[1];
  const braceStart = body.indexOf('{', m.index);
  if (braceStart === -1) continue;
  const blockEnd = findMatchingBraceEnd(braceStart);
  blocks.push({ key, start: m.index, end: blockEnd });
}

if (!blocks.length) throw new Error('No entry blocks found in moleculeLibraryTechnical');

// Keep last per key.
const lastByKey = new Map();
for (const b of blocks) lastByKey.set(b.key, b);
const kept = Array.from(lastByKey.values()).sort((a, b) => a.start - b.start);

const rebuiltEntries = kept
  .map((b) => {
    let text = body.slice(b.start, b.end).trimEnd();
    text = text.replace(/\s*,\s*$/, '');
    return `\n  ${text}`;
  })
  .join(',')
  .replace(/\n  /g, '\n  ');

// The join above uses commas; ensure no trailing comma before suffix.
// rebuiltEntries begins with '\n  ' and includes commas between blocks.

const newContent = prefix + rebuiltEntries + '\n' + suffix;
fs.writeFileSync(FILE, newContent, 'utf8');

console.log('[rebuild_moleculeLibraryTechnical] blocks:', blocks.length, 'kept:', kept.length);

