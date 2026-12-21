// fetch_molecules.js

async function fetchSdfData(ingredientName) {
    // PubChem API expects ingredient names to be URL-encoded.
    // Also, some names might have spaces or special characters.
    const encodedName = encodeURIComponent(ingredientName);
    const url = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodedName}/SDF?record_type=3d`;

    try {
        const response = await fetch(url);
        if (!response.ok) {
            console.error(`Error fetching data for ${ingredientName}: ${response.status} ${response.statusText}`);
            return null;
        }
        const sdfData = await response.text();

        // Basic validation: PubChem SDFs typically start with a header like '7456' or 'V2000'/'V3000'
        // and contain atom/bond information. A simple check for non-empty and presence of common SDF markers.
        if (!sdfData || sdfData.trim().length === 0) {
            console.warn(`Received empty SDF data for ${ingredientName}.`);
            return null;
        }
        if (!sdfData.startsWith('7456') && !sdfData.startsWith('V2000') && !sdfData.startsWith('V3000')) {
            console.warn(`Potentially invalid SDF data for ${ingredientName}. Response starts with: "${sdfData.substring(0, 50)}..."`);
            // For now, let's return it but log a warning.
        }
        return sdfData;
    } catch (error) {
        console.error(`Network error fetching data for ${ingredientName}:`, error);
        return null;
    }
}

async function processBatch(ingredientNames) {
    const results = {};
    for (const name of ingredientNames) {
        console.log(`Fetching SDF for: ${name}`);
        const sdf = await fetchSdfData(name);
        if (sdf) {
            // Use a normalized key for the results object, e.g., lowercase and replace spaces with underscores
            // This will be important when mapping to ingredientsLibrary.ts keys.
            const key = name.toLowerCase().replace(/\s+/g, '_');
            results[key] = sdf;
        }
    }
    // Output the results as a JSON string to stdout
    console.log(JSON.stringify(results, null, 2));
}

// Get ingredient names from command line arguments
const args = process.argv.slice(2); // Remove 'node' and script path

if (args.length === 0) {
    console.error("Usage: node scripts/fetch_molecules.js <ingredient1> <ingredient2> ...");
    console.error("Example: node scripts/fetch_molecules.js \"Methylparaben\" \"Sodium Lauryl Sulfate\"");
    process.exit(1);
}

processBatch(args);
