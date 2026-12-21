  /**
 * inject_pubchem_data.cjs
 *
 * Reads the JSON produced by `fetch_pubchem_molecules.cjs` (out/pubchem_molecules.json)
 * and updates the TypeScript source files:
 *   - src/data/ingredientsLibrary.ts (adds/updates entries in EXTRA_INGREDIENTS_DB)
 *   - src/data/moleculeLibrary2D.ts (adds SMILES strings as placeholder 2D data)
 *
 * The script is intentionally simple and runs in a Node CommonJS environment
 * (hence the .cjs extension) to avoid ESM import issues.
 */

const fs = require('fs');
const path = require('path');

const OUT_JSON = path.resolve(__dirname, '../out/pubchem_molecules.json');
const ING_LIB = path.resolve(__dirname, '../src/data/ingredientsLibrary.ts');
const MOL2D_LIB = path.resolve(__dirname, '../src/data/moleculeLibrary2D.ts');

function loadJson() {
  if (!fs.existsSync(OUT_JSON)) {
    console.error('Missing output JSON:', OUT_JSON);
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(OUT_JSON, 'utf-8'));
}

function escapeString(str) {
  // Ensure str is a string before attempting replace operations
  const safeStr = String(str || "");
  // Escape backslashes, double quotes, and newlines for safe inclusion in TS string literals
  return safeStr
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n');
}

function updateIngredientsLibrary(data) {
  let content = fs.readFileSync(ING_LIB, 'utf-8');
  const marker = 'const EXTRA_INGREDIENTS_DB: Record<string, IngredientLibraryEntry> = {';
  const idx = content.indexOf(marker);
  if (idx === -1) {
    console.error('Could not find EXTRA_INGREDIENTS_DB marker');
    process.exit(1);
  }
  const insertPos = content.indexOf('}', idx);
  if (insertPos === -1) {
    console.error('Could not find closing brace for EXTRA_INGREDIENTS_DB');
    process.exit(1);
  }
  // Build new entries string
  const entries = Object.entries(data)
    .map(([key, val]) => {
      const entryKey = key; // already normalized with underscores
      const sdf = escapeString(val.sdf_3d_data || '');
      const formula = escapeString(val.iupacName || ''); // using iupacName as placeholder for formula field
      const mw = escapeString(val.molecularWeight || '');
      const iupac = escapeString(val.iupacName || '');
      const smiles = escapeString(val.smiles || '');
      // Include smiles field for UI fallback rendering
      return `  ${entryKey}: {\n    sdf_3d_data: "${sdf}",\n    formula: "${formula}",\n    molecularWeight: ${mw ? `'${mw}'` : 'null'},\n    iupacName: "${iupac}",\n    smiles: "${smiles}"\n  },`;
    })
    .join('\n');
  const newContent =
    content.slice(0, insertPos) + '\n' + entries + '\n' + content.slice(insertPos);
  fs.writeFileSync(ING_LIB, newContent, 'utf-8');
  console.log('Updated ingredientsLibrary.ts with', Object.keys(data).length, 'entries');
}

function updateMoleculeLibrary2D(data) {
  let content = fs.readFileSync(MOL2D_LIB, 'utf-8');
  const marker = 'export const moleculeLibrary2D: Record<string, string> = {';
  const idx = content.indexOf(marker);
  if (idx === -1) {
    console.error('Could not find moleculeLibrary2D marker');
    process.exit(1);
  }
  const insertPos = content.indexOf('};', idx);
  if (insertPos === -1) {
    console.error('Could not find closing brace for moleculeLibrary2D');
    process.exit(1);
  }
  const entries = Object.entries(data)
    .map(([key, val]) => {
      const smiles = escapeString(val.smiles || '');
      // Store SMILES as a simple string placeholder – UI will treat it as 2D data.
      return `  ${key}: "${smiles}",`;
    })
    .join('\n');
  const newContent =
    content.slice(0, insertPos) + '\n' + entries + '\n' + content.slice(insertPos);
  fs.writeFileSync(MOL2D_LIB, newContent, 'utf-8');
  console.log('Updated moleculeLibrary2D.ts with', Object.keys(data).length, 'entries');
}

function main() {
  const data = loadJson();
  updateIngredientsLibrary(data);
  updateMoleculeLibrary2D(data);
}

main();
