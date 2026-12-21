// scripts/fetch_pubchem_batch.cjs

const fs = require('fs');
const path = require('path');
const https = require('https');

const OUTPUT_PATH = path.resolve(__dirname, '../out/pubchem_molecules.json');
const PUBCHEM_SDF_URL_TEMPLATE = 'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/{NAME}/SDF?record_type=3d';
const PUBCHEM_PROPERTY_URL_TEMPLATE = 'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/{NAME}/property/MolecularWeight,IUPACName,CanonicalSMILES/JSON';

const MAX_RETRIES = 3;
const REQUEST_DELAY_MS = 500;

/**
 * Normalizes an ingredient name to a key.a
 * Matches logic in src/services/ingredientService.ts
 */
function normalizeKey(name) {
    return (name || "")
        .normalize('NFD') // Decompose combined characters
        .replace(/[\u0300-\u036f]/g, '') // Remove accents
        .toLowerCase()
        .replace(/\([^)]*\)/g, "") // Remove everything in parentheses
        .replace(/[^a-z0-9 ]/g, " ") // Keep only alphanumeric and space
        .replace(/\s+/g, " ") // Collapse multiple spaces
        .trim();
}

async function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function httpRequest(urlStr) {
    return new Promise((resolve, reject) => {
        const req = https.get(urlStr, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                resolve({
                    ok: res.statusCode >= 200 && res.statusCode < 300,
                    status: res.statusCode,
                    text: () => Promise.resolve(data),
                    json: () => {
                        try {
                            return Promise.resolve(JSON.parse(data));
                        } catch (e) {
                            return Promise.reject(e);
                        }
                    }
                });
            });
        });
        req.on('error', (error) => reject(error));
        req.end();
    });
}

async function fetchWithRetries(url, retries = MAX_RETRIES) {
    for (let i = 0; i <= retries; i++) {
        try {
            const response = await httpRequest(url);
            if (response.ok) return response;
            if (response.status === 404) return response; // Don't retry 404
            console.warn(`[Retry ${i}/${retries}] Request failed for ${url}. Status: ${response.status}`);
        } catch (error) {
            console.warn(`[Retry ${i}/${retries}] Network error for ${url}: ${error.message}`);
        }
        if (i < retries) await delay(1000 * Math.pow(2, i));
    }
    return { ok: false, status: 500 };
}

async function main() {
    const args = process.argv.slice(2);
    if (args.length === 0) {
        console.log('Usage: node fetch_pubchem_batch.cjs <ingredient1> <ingredient2> ...');
        process.exit(0);
    }

    let results = {};
    
    // Load existing results if any
    if (fs.existsSync(OUTPUT_PATH)) {
        try {
            results = JSON.parse(fs.readFileSync(OUTPUT_PATH, 'utf-8'));
            console.log(`Loaded ${Object.keys(results).length} existing entries from ${OUTPUT_PATH}`);
        } catch (e) {
            console.warn(`Could not parse existing ${OUTPUT_PATH}, starting fresh.`);
        }
    }

    for (const name of args) {
        const key = normalizeKey(name);
        if (!key) continue;

        console.log(`Processing: ${name} (key: ${key})...`);
        
        try {
            // 1. Fetch 3D SDF
            const sdfUrl = PUBCHEM_SDF_URL_TEMPLATE.replace('{NAME}', encodeURIComponent(name));
            const sdfRes = await fetchWithRetries(sdfUrl);
            let sdf_3d_data = null;
            if (sdfRes.ok) {
                sdf_3d_data = await sdfRes.text();
            }

            await delay(REQUEST_DELAY_MS);

            // 2. Fetch Properties
            const propUrl = PUBCHEM_PROPERTY_URL_TEMPLATE.replace('{NAME}', encodeURIComponent(name));
            const propRes = await fetchWithRetries(propUrl);
            let properties = {};
            if (propRes.ok) {
                const data = await propRes.json();
                if (data.PropertyTable && data.PropertyTable.Properties && data.PropertyTable.Properties[0]) {
                    const p = data.PropertyTable.Properties[0];
                    properties = {
                        molecularWeight: p.MolecularWeight ? parseFloat(p.MolecularWeight) : null,
                        iupacName: p.IUPACName || null,
                        smiles: p.CanonicalSMILES || null
                    };
                }
            }

            if (sdf_3d_data || properties.smiles) {
                results[key] = {
                    name,
                    sdf_3d_data,
                    ...properties,
                    updatedAt: new Date().toISOString()
                };
                console.log(`  ✓ Success`);
            } else {
                console.log(`  ✗ Not found on PubChem`);
            }

        } catch (error) {
            console.error(`  ✗ Error processing ${name}: ${error.message}`);
        }

        await delay(REQUEST_DELAY_MS);
    }

    // Write output
    fs.writeFileSync(OUTPUT_PATH, JSON.stringify(results, null, 2), 'utf-8');
    console.log(`\nDONE! Saved ${Object.keys(results).length} total entries to ${OUTPUT_PATH}`);
}

main().catch(err => {
    console.error("Fatal error:", err);
    process.exit(1);
});
