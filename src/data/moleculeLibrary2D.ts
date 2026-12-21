/**
 * Local 2D Molecule Library — raw SVG skeletal-formula strings.
 *
 * Keys must match the ingredient name exactly (case-sensitive).
 * All SVGs use a consistent visual language:
 *   - Bonds:    #1e293b  (near-black)
 *   - Oxygen:   #dc2626  (red)
 *   - Nitrogen: #2563eb  (blue)
 *   - Carbon:   implied at vertices (no label) per skeletal-formula convention
 *   - Font:     system sans-serif, 13–14 px, bold heteroatom labels
 */

export const moleculeLibrary2D: Record<string, string> = {
  "acetyl cedrene": "",
  "alpha isomethyl ionone": "",
  "hexyl cinnamal": "",
  "linalyl acetate": "",
};

// [INJECT_START:MOLECULE_TECHNICAL_LIBRARY]
export const moleculeLibraryTechnical: Record<
  string,
  {
    smiles: string;
    molecularWeight: number | null;
    iupacName: string;
    logP?: number | null;
  }
> = {};
// [INJECT_END:MOLECULE_TECHNICAL_LIBRARY]