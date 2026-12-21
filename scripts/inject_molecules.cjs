// scripts/inject_molecules.cjs

const fs = require('fs');
const path = require('path');

const PUBCHEM_DATA_PATH = path.resolve(__dirname, '../out/pubchem_molecules.json');
const INGREDIENTS_LIB_PATH = path.resolve(__dirname, '../src/data/ingredientsLibrary.ts');
const MOLECULE_2D_LIB_PATH = path.resolve(__dirname, '../src/data/moleculeLibrary2D.ts');

function inject(filePath, markerNamespace, newContent) {
    const content = fs.readFileSync(filePath, 'utf-8');
    const startMarker = `// [INJECT_START:${markerNamespace}]`;
    const endMarker = `// [INJECT_END:${markerNamespace}]`;
    
    const startIndex = content.indexOf(startMarker);
    const endIndex = content.indexOf(endMarker);
    
    if (startIndex === -1 || endIndex === -1) {
        console.error(`Markers not found for ${markerNamespace} in ${filePath}`);
        return false;
    }
    
    const updated = content.substring(0, startIndex + startMarker.length) + 
                    "\n" + newContent + "\n" + 
                    content.substring(endIndex);
    
    fs.writeFileSync(filePath, updated, 'utf-8');
    console.log(`✓ Injected ${markerNamespace} into ${path.basename(filePath)}`);
    return true;
}

async function main() {
    if (!fs.existsSync(PUBCHEM_DATA_PATH)) {
        console.error("PubChem data file not found. Run fetch_pubchem_batch.cjs first.");
        process.exit(1);
    }
    
    const pubchemData = JSON.parse(fs.readFileSync(PUBCHEM_DATA_PATH, 'utf-8'));
    const keys = Object.keys(pubchemData);
    console.log(`Processing ${keys.length} molecules for injection...`);

    // 1. Prepare EXTRA_INGREDIENTS_DB for ingredientsLibrary.ts
    // We want to preserve existing descriptions/scores but add tech data.
    // However, since we're automating, we'll generate based on what we have.
    let extraIngredientsStr = "const EXTRA_INGREDIENTS_DB: Record<string, IngredientLibraryEntry> = {\n";
    for (const key of keys) {
        const item = pubchemData[key];
        extraIngredientsStr += `    "${key}": {\n`;
        if (item.sdf_3d_data) {
            extraIngredientsStr += `        sdf_3d_data: \`${item.sdf_3d_data.replace(/`/g, '\\`').replace(/\$/g, '\\$')}\`,\n`;
        }
        extraIngredientsStr += `        iupacName: "${(item.iupacName || '').replace(/"/g, '\\"')}",\n`;
        extraIngredientsStr += `        molecularWeight: ${item.molecularWeight || 'null'},\n`;
        extraIngredientsStr += `        formula: "${(item.formula || '').replace(/"/g, '\\"')}",\n`;
        extraIngredientsStr += `        description: "Informații tehnice preluate automat din PubChem.",\n`;
        extraIngredientsStr += `        safety_score: 5,\n`;
        extraIngredientsStr += `    },\n`;
    }
    extraIngredientsStr += "};";
    
    inject(INGREDIENTS_LIB_PATH, "EXTRA_INGREDIENTS_DB", extraIngredientsStr);

    // 2. Prepare MOLECULE_TECHNICAL_LIBRARY for moleculeLibrary2D.ts
    let technicalLibraryStr = "export const moleculeLibraryTechnical: Record<string, { smiles?: string; molecularWeight?: number; iupacName?: string }> = {\n";
    for (const key of keys) {
        const item = pubchemData[key];
        technicalLibraryStr += `    "${key}": {\n`;
        technicalLibraryStr += `        smiles: "${(item.smiles || '').replace(/"/g, '\\"')}",\n`;
        technicalLibraryStr += `        molecularWeight: ${item.molecularWeight || 'null'},\n`;
        technicalLibraryStr += `        iupacName: "${(item.iupacName || '').replace(/"/g, '\\"')}",\n`;
        technicalLibraryStr += `    },\n`;
    }
    technicalLibraryStr += "};";

    inject(MOLECULE_2D_LIB_PATH, "MOLECULE_TECHNICAL_LIBRARY", technicalLibraryStr);
    
    console.log("\nInjection complete!");
}

main().catch(console.error);
