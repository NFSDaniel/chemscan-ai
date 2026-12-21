// Inject demo molecules (3D SDF + technical fields + 2D svg keys) for zero-latency demo.
//
// Updates:
//  - src/data/ingredientsLibrary.ts => EXTRA_INGREDIENTS_DB (3D SDF + formula/MW/logP/iupacName)
//  - src/data/moleculeLibrary2D.ts => moleculeLibraryTechnical (smiles + iupacName + MW + logP)
//
// Note: 2D SVGs are hand-added in moleculeLibrary2D.ts for specific Romanian keys.

const fs = require('fs');
const path = require('path');

const ING_LIB = path.resolve(__dirname, '../src/data/ingredientsLibrary.ts');
const MOL2D_LIB = path.resolve(__dirname, '../src/data/moleculeLibrary2D.ts');

const INPUT_DIR = path.resolve(__dirname, '../Molecule');

function readText(p) {
  return fs.readFileSync(p, 'utf-8');
}

function escapeForTSString(s) {
  return String(s || '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, '\\n');
}

function escapeForTemplateLiteral(s) {
  // Keep newlines; avoid backticks.
  return String(s || '').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
}

function extractSdfTagValue(sdf, tag) {
  // Matches: > <TAG>\nVALUE\n
  // Some SDFs may have blank lines around values; keep it permissive.
  const re = new RegExp(`>\\s*<${tag}>\\s*[\\r\\n]+([^\\r\\n]*?)\\s*[\\r\\n]`, 'm');
  const m = sdf.match(re);
  if (!m) return null;
  return String(m[1] || '').trim();
}

function extractNumberTag(sdf, tag) {
  const raw = extractSdfTagValue(sdf, tag);
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function extractFirstNonNull(...vals) {
  for (const v of vals) {
    if (v !== null && v !== undefined && v !== '') return v;
  }
  return null;
}

function insertIntoObjectLiteral({ filePath, startMarker, endMarker, newEntriesText }) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const startIdx = content.indexOf(startMarker);
  const endIdx = content.indexOf(endMarker);
  if (startIdx === -1 || endIdx === -1) {
    throw new Error(`Markers not found in ${filePath}`);
  }

  // Insert before the closing `};` that corresponds to the object.
  const beforeEnd = content.slice(0, endIdx);
  const closingIdx = beforeEnd.lastIndexOf('};');
  if (closingIdx === -1 || closingIdx < startIdx) {
    throw new Error(`Could not find closing '};' for object in ${filePath}`);
  }

  const updated =
    content.slice(0, closingIdx) +
    newEntriesText +
    content.slice(closingIdx);

  fs.writeFileSync(filePath, updated, 'utf-8');
}

function buildIngredientEntry({
  key,
  sdf3d,
  formula,
  molecularWeight,
  logP,
  iupacName,
  smiles,
}) {
  // Only inject fields that exist on IngredientLibraryEntry.
  // (Known additional fields like TPSA/Complexity/HBD/HBA belong to ingredientService overrides,
  //  but this library type doesn't define them.)
  return `\n  "${key}": {\n    sdf_3d_data: \`${escapeForTemplateLiteral(sdf3d)}\`,\n    smiles: ${smiles ? `"${escapeForTSString(smiles)}"` : 'null'},\n    molecularWeight: ${molecularWeight ?? 'null'},\n    iupacName: ${iupacName ? `"${escapeForTSString(iupacName)}"` : '""'},\n    formula: ${formula ? `"${escapeForTSString(formula)}"` : '""'},\n    logP: ${logP ?? 'null'},\n    description: "Structură 3D + proprietăți tehnice (PubChem).",\n  },`;
}

function buildMoleculeTechnicalEntry({ key, smiles, molecularWeight, iupacName, logP }) {
  return `\n    "${key}": {\n        smiles: ${smiles ? `"${escapeForTSString(smiles)}"` : '""'},\n        molecularWeight: ${molecularWeight ?? 'null'},\n        iupacName: ${iupacName ? `"${escapeForTSString(iupacName)}"` : '""'},\n        logP: ${logP ?? 'null'},\n    },`;
}

function normalizeIngredientKey(raw) {
  // IMPORTANT: app expects some keys with spaces (e.g. "acesulfame potassium")
  // while others use underscores (e.g. "acesulfame_potassium").
  return String(raw || "")
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function main() {
  // Strict: only inject the 3 requested molecules.
  // Sucrose: keys sucrose + zahar
  // Acesulfame Potassium: keys acesulfame_potassium + acesulfame potassium
  // Caffeine: key caffeine
  const demo = [
    {
      name: 'Sucrose',
      sdf3dFile: '3D Sucrose.sdf',
      sdf2dFile: '2D Sucrose.sdf',
      ingredientKeys: ['sucrose', 'zahar'],
      technicalKeys: ['sucrose'],
    },
    {
      name: 'Acesulfame Potassium',
      sdf3dFile: '3D Acesulfame Potassium.sdf',
      sdf2dFile: '2D Acesulfame Potassium.sdf',
      ingredientKeys: ['acesulfame_potassium', 'acesulfame potassium'],
      technicalKeys: ['acesulfame_potassium'],
    },
    {
      name: 'Caffeine',
      sdf3dFile: '3D Caffeine.sdf',
      sdf2dFile: '2D Caffeine.sdf',
      ingredientKeys: ['caffeine'],
      technicalKeys: ['caffeine'],
    },
  ];

  let ingredientEntriesText = '';
  let technicalEntriesText = '';

  for (const item of demo) {
    const sdf3dPath = path.join(INPUT_DIR, item.sdf3dFile);
    const sdf2dPath = path.join(INPUT_DIR, item.sdf2dFile);
    if (!fs.existsSync(sdf3dPath)) throw new Error(`Missing SDF 3D file: ${sdf3dPath}`);
    if (!fs.existsSync(sdf2dPath)) throw new Error(`Missing SDF 2D file: ${sdf2dPath}`);

    const sdf3d = readText(sdf3dPath);
    const sdf2d = readText(sdf2dPath);

    // Properties/tables live in 2D SDF in this dataset.
    const formula = extractSdfTagValue(sdf2d, 'PUBCHEM_MOLECULAR_FORMULA');
    const molecularWeight = extractNumberTag(sdf2d, 'PUBCHEM_MOLECULAR_WEIGHT');
    const logP = extractFirstNonNull(
      extractNumberTag(sdf2d, 'PUBCHEM_XLOGP3'),
      extractNumberTag(sdf2d, 'PUBCHEM_XLOGP3_AA')
    );
    const iupacName = extractSdfTagValue(sdf2d, 'PUBCHEM_IUPAC_NAME');
    const smiles = extractSdfTagValue(sdf2d, 'PUBCHEM_SMILES');

    for (const keyRaw of item.ingredientKeys) {
      const key = normalizeIngredientKey(keyRaw);
      ingredientEntriesText += buildIngredientEntry({
        key,
        sdf3d,
        formula,
        molecularWeight,
        logP,
        iupacName,
        smiles,
      });
    }

    for (const keyRaw of item.technicalKeys) {
      const key = normalizeIngredientKey(keyRaw);
      technicalEntriesText += buildMoleculeTechnicalEntry({
        key,
        smiles,
        molecularWeight,
        iupacName,
        logP,
      });
    }
  }

  // 1) Update EXTRA_INGREDIENTS_DB in ingredientsLibrary.ts
  insertIntoObjectLiteral({
    filePath: ING_LIB,
    startMarker: '// [INJECT_START:EXTRA_INGREDIENTS_DB]',
    endMarker: '// [INJECT_END:EXTRA_INGREDIENTS_DB]',
    newEntriesText: ingredientEntriesText + '\n',
  });

  // 2) Update moleculeLibraryTechnical in moleculeLibrary2D.ts
  insertIntoObjectLiteral({
    filePath: MOL2D_LIB,
    startMarker: '// [INJECT_START:MOLECULE_TECHNICAL_LIBRARY]',
    endMarker: '// [INJECT_END:MOLECULE_TECHNICAL_LIBRARY]',
    newEntriesText: technicalEntriesText + '\n',
  });

  console.log('✓ Demo molecules injected into ingredientsLibrary.ts and moleculeLibrary2D.ts');
}

main();

