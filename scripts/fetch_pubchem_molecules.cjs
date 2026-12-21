/**
 * fetch_pubchem_molecules.cjs
 *
 * Fetches 3D SDF, Canonical SMILES, MolecularWeight and IUPACName for a list of
 * ingredient names from PubChem and writes a clean JSON file to `out/pubchem_molecules.json`.
 *
 * The output format matches the specification required by the rest of the codebase:
 * {
 *   "normalized_key": {
 *     "sdf_3d_data": "...",
 *     "smiles": "...",
 *     "molecularWeight": "...",
 *     "iupacName": "..."
 *   },
 *   ...
 * }
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

// ---------------------------------------------------------------------------
// Helper: normalizeKey – mirrors the implementation in src/services/ingredientService.ts
// ---------------------------------------------------------------------------
function normalizeKey(name) {
  return (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip diacritics
    .toLowerCase()
    .replace(/\([^)]*\)/g, '') // remove parentheses content
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\s/g, '_'); // final key uses underscores for spaces
}

function httpGet(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, res => {
        let data = '';
        res.on('data', chunk => (data += chunk));
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve({ ok: true, text: () => data, json: () => JSON.parse(data) });
          } else {
            resolve({ ok: false, status: res.statusCode, text: () => data });
          }
        });
      })
      .on('error', err => reject(err));
  });
}

async function fetchSdf(name) {
  const url = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(
    name
  )}/SDF?record_type=3d`;
  const resp = await httpGet(url);
  if (!resp.ok) return '';
  const txt = await resp.text();
  return txt.trim();
}

async function fetchProperties(name) {
  const url = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(
    name
  )}/property/MolecularWeight,IUPACName,CanonicalSMILES/JSON`;
  const resp = await httpGet(url);
  if (!resp.ok) return {};
  const json = await resp.json();
  const props = json?.PropertyTable?.Properties?.[0] || {};
  return {
    molecularWeight: props.MolecularWeight ? String(props.MolecularWeight) : '',
    iupacName: props.IUPACName || '',
    smiles: props.CanonicalSMILES || '',
  };
}

async function main() {
  const args = process.argv.slice(2);
  const defaultIngredients = [
    'Salicylic Acid',
    'Niacinamide',
    'Glycerin',
    'Sodium Chloride',
    'Tocopherol',
    'Retinol',
    'Panthenol',
    'Limonene',
    'Ethanol',
    'Caffeine',
    'Hyaluronic Acid',
    'Ascorbic Acid',
    'Aloe Vera',
    'Citric Acid',
    'Sodium Lauryl Sulfate',
  ];
  const ingredients = args.length ? args : defaultIngredients;

  const out = {};
  for (const name of ingredients) {
    try {
      const [sdf, props] = await Promise.all([fetchSdf(name), fetchProperties(name)]);
      const key = normalizeKey(name);
      out[key] = {
        sdf_3d_data: sdf,
        smiles: props.smiles || '',
        molecularWeight: props.molecularWeight || '',
        iupacName: props.iupacName || '',
      };
      // Small delay to be polite to PubChem API
      await new Promise(r => setTimeout(r, 200));
    } catch (e) {
      console.warn(`Failed to fetch ${name}: ${e.message}`);
    }
  }

  const outDir = path.resolve(__dirname, '../out');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'pubchem_molecules.json');
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2), 'utf-8');
  console.log(`Wrote ${Object.keys(out).length} entries to ${outPath}`);
}

main().catch(err => {
  console.error('Unexpected error:', err);
  process.exit(1);
});

