// EU cosmetic allergens list (normalized to lowercase)
export const EU_ALLERGENS: string[] = [
  "alpha-isomethyl ionone",
  "amyl cinnamal",
  "amylcinnamyl alcohol",
  "anise alcohol",
  "benzyl alcohol",
  "benzyl benzoate",
  "benzyl cinnamate",
  "benzyl salicylate",
  "butylphenyl methylpropional",
  "cinnamal",
  "cinnamyl alcohol",
  "citral",
  "citronellol",
  "coumarin",
  "eugenol",
  "evernia furfuracea",
  "evernia prunastri",
  "farnesol",
  "geraniol",
  "hexyl cinnamal",
  "hydroxycitronellal",
  "hydroxyisohexyl 3-cyclohexene carboxaldehyde",
  "isoeugenol",
  "limonene",
  "linalool",
  "methyl 2-octynoate",
];

// Normalizes an ingredient string and checks for partial matches against the allergens list
export function checkEuAllergen(ingredientName: string): boolean {
  if (!ingredientName) return false;
  // Lowercase, remove parenthetical content and most punctuation, collapse spaces
  const cleaned = ingredientName
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Check if any allergen string appears within the cleaned ingredient name
  return EU_ALLERGENS.some((a) => {
    // Exact match or matches with common Romanian suffixes/variations
    const romVariation = a.endsWith('e') ? a.slice(0, -1) : a;
    return cleaned === a || cleaned === romVariation || cleaned.includes(a) || cleaned.includes(romVariation);
  });
}

export default EU_ALLERGENS;

