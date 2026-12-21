/**
 * Normalizes an ingredient name into a canonical lookup key.
 *
 * Kept in a standalone module (no imports) so that data libraries can use it
 * without creating a circular dependency with `ingredientService`.
 */
export function normalizeKey(name: string): string {
  const cleaned = (name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Alias matching (order matters)
  // Rule: use substring containment on the normalized (lowercase, no diacritics) text.
  if (cleaned.includes("zahar") || cleaned.includes("sugar") || cleaned.includes("sucroza")) return "sucrose";
  if (cleaned.includes("cafeina") || cleaned.includes("caffeine")) return "caffeine";
  if (cleaned.includes("sucraloza") || cleaned.includes("sucralose")) return "sucralose";
  if (cleaned.includes("fosforic") || cleaned.includes("phosphoric")) return "phosphoric_acid";
  if (cleaned.includes("acesulfam")) return "acesulfame_potassium";

  // Romanian <-> INCI synonyms: the extraction prompt may translate these to
  // Romanian while the analysis model echoes the INCI form (and vice-versa).
  // Unifying them prevents name-mismatch fallbacks.
  if (cleaned.includes("limonen")) return "limonene";
  if (cleaned.includes("cumarin") || cleaned.includes("coumarin")) return "coumarin";
  if (cleaned.includes("citronelol") || cleaned.includes("citronellol")) return "citronellol";
  if (cleaned.includes("pinen")) return "pinene";
  if (cleaned.includes("acetat de linalil") || cleaned.includes("linalyl acetate")) return "linalyl_acetate";
  if (cleaned.includes("hexil cinamal") || cleaned.includes("hexyl cinnamal")) return "hexyl_cinnamal";
  if (cleaned.includes("alcool stearilic") || cleaned.includes("stearyl alcohol")) return "stearyl_alcohol";
  if (cleaned.includes("parafina lichida") || cleaned.includes("paraffinum liquidum")) return "paraffinum_liquidum";
  if (cleaned.includes("polietilen") || cleaned.includes("polyethylene")) return "polyethylene";
  if (cleaned.includes("izopropil palmitat") || cleaned.includes("isopropyl palmitate")) return "isopropyl_palmitate";
  if (cleaned.includes("ulei de ricin") || cleaned.includes("hydrogenated castor oil")) return "hydrogenated_castor_oil";
  if (cleaned.includes("acetil cedren") || cleaned.includes("acetyl cedrene")) return "acetyl_cedrene";
  if (cleaned.includes("izometil ionone") || cleaned.includes("isomethyl ionone")) return "alpha_isomethyl_ionone";
  if (cleaned.includes("acid citric") || cleaned.includes("citric acid")) return "citric_acid";
  if (cleaned.includes("glucoza") || cleaned.includes("glucose")) return "glucose";
  if (cleaned.includes("glicerin") || cleaned.includes("glycerin")) return "glycerin";
  if (cleaned === "apa" || cleaned === "aqua" || cleaned === "water" || cleaned === "voda") return "water";

  return cleaned;
}

export default normalizeKey;
