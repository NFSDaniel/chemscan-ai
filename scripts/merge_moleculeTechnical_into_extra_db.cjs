/**
 * merge_moleculeTechnical_into_extra_db.cjs
 *
 * Single Source of Truth:
 * - Reads moleculeLibraryTechnical from src/data/moleculeLibrary2D.ts
 * - Merges technical fields into EXTRA_INGREDIENTS_DB inside src/data/ingredientsLibrary.ts
 * - Keeps the most complete value when the field already exists.
 * - Prunes entries that are completely empty (no SDF, no technical identity).
 *
 * IMPORTANT: This script rewrites ONLY the EXTRA_INGREDIENTS_DB object literal.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const FILE_MOL_2D = path.resolve(__dirname, '../src/data/moleculeLibrary2D.ts');
const FILE_ING = path.resolve(__dirname, '../src/data/ingredientsLibrary.ts');

function read(file) {
  return fs.readFileSync(file, 'utf8');
}

function write(file, content) {
  fs.writeFileSync(file, content, 'utf8');
}

function findBetweenBracesWithStringAwareness(content, startIdx) {
  // startIdx must point to the opening '{'
  let i = startIdx;
  let depth = 0;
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

    if (ch === '"' || ch === "'" || ch === '`') {
      currentDelim = ch;
      continue;
    }

    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return { endExclusive: i + 1 };
    }
  }
  throw new Error('Failed to find matching closing brace');
}

function extractObjectLiteral(content, marker) {
  const markerIdx = content.indexOf(marker);
  if (markerIdx === -1) throw new Error(`Marker not found: ${marker}`);

  const equalsIdx = content.indexOf('=', markerIdx);
  if (equalsIdx === -1) throw new Error(`No '=' after marker: ${marker}`);

  const objStart = content.indexOf('{', equalsIdx);
  if (objStart === -1) throw new Error(`No '{' after marker: ${marker}`);

  const { endExclusive } = findBetweenBracesWithStringAwareness(content, objStart);
  const objLiteralText = content.slice(objStart, endExclusive);
  return objLiteralText;
}

function evalObjectLiteral(objLiteralText) {
  // objLiteralText is like: { "a": { ... }, ... }
  // Wrap in parentheses for correct eval.
  const wrapped = `(${objLiteralText})`;
  return vm.runInNewContext(wrapped, { });
}

function isBlankString(v) {
  return v == null || (typeof v === 'string' && v.trim() === '');
}

function isEmptyEntry(e) {
  const sdf = (e?.sdf_3d_data ?? '').toString().trim();
  const smiles = e?.smiles;
  const iupacName = e?.iupacName;
  const mw = e?.molecularWeight;
  const formula = e?.formula;
  const logP = e?.logP;

  const smilesBlank = isBlankString(smiles);
  const iupacBlank = isBlankString(iupacName);
  const formulaBlank = isBlankString(formula);
  const mwBlank = mw == null;
  const logPBlank = logP == null;

  return sdf === '' && smilesBlank && iupacBlank && mwBlank && formulaBlank && logPBlank;
}

function pickMoreComplete(existing, incoming) {
  // Treat empty string / null / undefined as missing.
  const exBlank = isBlankString(existing);
  const inBlank = isBlankString(incoming);

  if (existing == null || exBlank) return incoming;
  if (inBlank) return existing; // don't replace with blank
  return existing;
}

function main() {
  const mol2d = read(FILE_MOL_2D);
  const ing = read(FILE_ING);

  // Extract moleculeLibraryTechnical object literal
  const technicalMarker = 'export const moleculeLibraryTechnical';
  const technicalObjText = extractObjectLiteral(mol2d, technicalMarker);
  const technical = evalObjectLiteral(technicalObjText);

  // Extract EXTRA_INGREDIENTS_DB object literal
  const extraMarker = 'const EXTRA_INGREDIENTS_DB';
  const extraObjText = extractObjectLiteral(ing, extraMarker);
  const extra = evalObjectLiteral(extraObjText);

  const fields = ['smiles', 'molecularWeight', 'iupacName', 'formula', 'logP'];

  for (const [key, incoming] of Object.entries(technical)) {
    if (!extra[key]) extra[key] = { sdf_3d_data: '', description: '' };

    for (const field of fields) {
      const incomingVal = incoming[field];

      // moleculeLibraryTechnical doesn't have formula currently; keep existing formula.
      if (field === 'formula' && incomingVal === undefined) continue;

      const existingVal = extra[key]?.[field];
      // Only set if missing or blank.
      if (existingVal === undefined || existingVal === null || (typeof existingVal === 'string' && existingVal.trim() === '')) {
        extra[key][field] = incomingVal;
      } else {
        // Keep most complete value.
        extra[key][field] = pickMoreComplete(existingVal, incomingVal);
      }
    }

    // Preserve any existing SDF/description unless they are missing.
    if (extra[key].sdf_3d_data === undefined) extra[key].sdf_3d_data = '';
    if (extra[key].description === undefined) extra[key].description = '';
  }

  // Prune completely empty entries.
  for (const key of Object.keys(extra)) {
    if (isEmptyEntry(extra[key])) delete extra[key];
  }

  const mergedJson = JSON.stringify(extra, null, 2);

  // Replace the object literal text only (keep surrounding TS declaration).
  const extraObjStart = ing.indexOf(extraObjText);
  if (extraObjStart === -1) throw new Error('Failed to locate EXTRA_INGREDIENTS_DB object in ingredientsLibrary.ts');
  const extraObjEnd = extraObjStart + extraObjText.length;

  const newIng = ing.slice(0, extraObjStart) + mergedJson + ing.slice(extraObjEnd);
  write(FILE_ING, newIng);

  console.log('[merge_moleculeTechnical_into_extra_db] done');
}

main();

