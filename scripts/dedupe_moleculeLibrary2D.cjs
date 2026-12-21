/**
 * dedupe_moleculeLibrary2D.cjs
 *
 * Deduplicates duplicate keys inside:
 *   src/data/moleculeLibrary2D.ts
 *
 * Rebuilds the object literal to guarantee correct comma placement.
 */

const fs = require('fs');
const path = require('path');

const FILE = path.resolve(__dirname, '../src/data/moleculeLibrary2D.ts');
const content = fs.readFileSync(FILE, 'utf8');

const marker = 'export const moleculeLibrary2D';
const start = content.indexOf(marker);
if (start === -1) throw new Error('Could not find moleculeLibrary2D marker');

const objStart = content.indexOf('{', start);
if (objStart === -1) throw new Error('Could not find opening brace');

// Find the matching closing brace for the object literal.
function isStringChar(ch) {
  return ch === '"' || ch === "'" || ch === '`';
}

let i = objStart;
let braceDepth = 0;
let currentDelim = null;
let escaped = false;
let endIdx = -1;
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
    if (braceDepth === 0) {
      endIdx = i; // points at '}'
      break;
    }
  }
}

if (endIdx === -1) throw new Error('Could not find closing brace for moleculeLibrary2D');

const prefix = content.slice(0, objStart + 1); // includes '{'
const suffix = content.slice(endIdx); // includes closing brace
const body = content.slice(objStart + 1, endIdx);

// Extract entries: "key": { ... }
// This file stores an object per key (smiles, molecularWeight, iupacName, logP...).
// We'll rebuild using the slice for each key.
const entryKeyRe = /\"([^\"]+)\"\s*:\s*\{/g;
const blocks = [];
let mm;
while ((mm = entryKeyRe.exec(body))) {
  const key = mm[1];
  const braceStartInBody = mm.index + mm[0].lastIndexOf('{');
  // Find matching brace end for the value object.
  let j = braceStartInBody;
  let d = 0;
  let delim = null;
  let esc = false;
  for (; j < body.length; j++) {
    const ch = body[j];
    if (delim) {
      if (esc) {
        esc = false;
        continue;
      }
      if (ch === '\\') {
        esc = true;
        continue;
      }
      if (ch === delim) delim = null;
      continue;
    }
    if (isStringChar(ch)) {
      delim = ch;
      continue;
    }
    if (ch === '{') d++;
    else if (ch === '}') {
      d--;
      if (d === 0) {
        const endInBody = j + 1;
        blocks.push({ key, start: mm.index, end: endInBody });
        break;
      }
    }
  }
}

if (!blocks.length) {
  throw new Error('No entry blocks found in moleculeLibrary2D');
}

// Keep only last per key.
const lastByKey = new Map();
for (const b of blocks) lastByKey.set(b.key, b);
const kept = Array.from(lastByKey.values()).sort((a, b) => a.start - b.start);

const rebuiltBody =
  kept
    .map((b, idx) => {
      const blockText = body.slice(b.start, b.end).trimEnd();
      const cleaned = blockText.replace(/\s*,\s*$/, '');
      return `\n  ${cleaned}${idx === kept.length - 1 ? '' : ','}`;
    })
    .join('') + '\n';

const newContent = prefix + rebuiltBody + suffix;
fs.writeFileSync(FILE, newContent, 'utf8');

console.log('[dedupe_moleculeLibrary2D] done');

