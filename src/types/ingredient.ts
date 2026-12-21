// Shared ingredient model used across results, accordion and analysis UIs.
export interface Ingredient {
  name: string;
  formula?: string;
  molecularWeight?: number | null;
  iupacName?: string;
  logP?: number | string | null;

  // Expert-mode technical properties (string placeholders until pasted)
  mw?: string;
  tpsa?: string;
  complexity?: string;
  hbd?: string;
  hba?: string;
  safety?: "safe" | "moderate" | "caution";
  safety_score?: number;
  eco_score?: number;
  biodegradability?: boolean;
  category?: string;
  description?: string;
  cas?: string;
  smiles?: string;
  is_endocrine_disruptor?: boolean;
  is_eu_allergen?: boolean;
  fun_fact?: string;
  // Computed by AnalysisEngine for profile-aware explainability.
  analysisReason?: string;
}
