import { checkEuAllergen } from "@/data/eu-allergens";
import { EXTRA_INGREDIENTS_DB } from "@/data/ingredientsLibrary";
import type { UserProfile } from "@/types/userProfile";
import { normalizeKey } from "@/lib/normalizeKey";

export interface AIIngredient {
  name: string;
  description: string;
  safety_score: number; // 1-10 (10 = safest)
  risks: string[];
  fun_fact: string;

  // Optional technical fields (filled from libraries when available)
  eco_score?: number;
  biodegradability?: boolean;
  category?: string;
  formula?: string;
  molecularWeight?: number | null;
  iupacName?: string;
  logP?: number | string | null;
  smiles?: string;
  cas?: string;
  is_endocrine_disruptor?: boolean;
  is_eu_allergen?: boolean;

  // Keep for backward compatibility
  english_name?: string;
  inci_name?: string;
  compound_class?: string;
  molecular_structure?: string;
}

export function generateSafetyAdvice(ingredient: AIIngredient, productType?: string): string {
  if (ingredient.is_eu_allergen) {
    return `Conține ${ingredient.name}. Nu este recomandat pentru pielea atopică. Este necesar un test de sensibilitate.`;
  }
  if (ingredient.is_endocrine_disruptor) {
    return `Atenție: ${ingredient.name} este un potențial perturbator endocrin. Evitați utilizarea prelungită.`;
  }
  if (ingredient.safety_score <= 3) return `Ingredient cu risc ridicat. Utilizare moderată sau evitarea este recomandată.`;
  if (ingredient.safety_score <= 6) return `Utilizare moderată recomandată pentru acest ingredient sintetic.`;
  return `Ingredient considerat sigur pentru utilizare în ${productType || "majoritatea produselor"}.`;
}

export function applyEuAllergenFlag(ingredient: AIIngredient): AIIngredient {
  return {
    ...ingredient,
    is_eu_allergen: !!checkEuAllergen(`${ingredient.name} ${ingredient.english_name || ""}`.trim()),
  };
}

function isValidAIMergedSafetyScore(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v) && v >= 1 && v <= 10;
}

// ─────────────────────────────────────────────────────────────────────────────
// Live Extraction & Research (OCR-driven, Romanian, strict JSON)

const OPENAI_KEY = (import.meta.env.VITE_AI_API_KEY as string) || (import.meta.env.VITE_OPENAI_API_KEY as string) || "";
const AI_BASE_URL = (import.meta.env.VITE_AI_BASE_URL as string) || "https://api.openai.com/v1";
const AI_MODEL = (import.meta.env.VITE_AI_MODEL as string) || "gpt-4o";

// Optional comma-separated fallback models (OpenRouter auto-failover on 429/downtime).
const AI_FALLBACK_MODELS = ((import.meta.env.VITE_AI_FALLBACK_MODELS as string) || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

// When fallbacks are configured, send a `models` array so OpenRouter can fail
// over on rate limits; otherwise just send the single `model` field.
function modelField(): Record<string, unknown> {
  return AI_FALLBACK_MODELS.length
    ? { models: [AI_MODEL, ...AI_FALLBACK_MODELS] }
    : { model: AI_MODEL };
}

type AIAnalysisIngredient = {
  name: string;
  description: string;
  safety_score: number;
  risks: string[];
  fun_fact: string;
};

function sanitizeString(v: unknown, fallback: string): string {
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s : fallback;
}

function sanitizeStringArray(v: unknown, fallback: string[]): string[] {
  if (!Array.isArray(v)) return fallback;
  const arr = v
    .map((x) => (typeof x === "string" ? x.trim() : ""))
    .filter(Boolean);
  return arr.length ? arr.slice(0, 6) : fallback;
}

function clampSafetyScore(v: unknown): number {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return 5;
  return Math.min(10, Math.max(1, n));
}

function normalizeTechnicalFromLibraries(name: string): Partial<AIIngredient> {
  const key = normalizeKey(name);

  const direct = EXTRA_INGREDIENTS_DB[key] as any | undefined;
  if (direct) {
    return {
      // identity
      formula: direct.formula ?? undefined,
      molecularWeight: direct.molecularWeight ?? undefined,
      iupacName: direct.iupacName ?? undefined,
      logP: direct.logP ?? undefined,
      smiles: direct.smiles ?? undefined,
      cas: direct.cas ?? undefined,

      // optional safety overrides from DB (if present)
      safety_score: typeof direct.safety_score === "number" ? direct.safety_score : undefined,

      // Green Chemistry
      eco_score: typeof direct.eco_score === "number" ? direct.eco_score : undefined,
      biodegradability:
        typeof direct.eco_score === "number"
          ? direct.eco_score >= 7
          : typeof direct.biodegradability === "boolean"
            ? direct.biodegradability
            : undefined,
      description: typeof direct.description === "string" ? direct.description : undefined,
      risks: Array.isArray(direct.risks) ? direct.risks.filter((x: any) => typeof x === "string") : undefined,
      fun_fact: typeof direct.fun_fact === "string" ? direct.fun_fact : undefined,
      is_endocrine_disruptor: typeof direct.is_endocrine_disruptor === "boolean" ? direct.is_endocrine_disruptor : undefined,
    };
  }

  // Partial key match for naming differences
  const partialKey = Object.keys(EXTRA_INGREDIENTS_DB).find((k) => {
    const nk = normalizeKey(k);
    return nk.includes(key) || key.includes(nk);
  });

  if (!partialKey) return {};
  const hit = (EXTRA_INGREDIENTS_DB as any)[partialKey] as any;

  return {
    formula: hit.formula ?? undefined,
    molecularWeight: hit.molecularWeight ?? undefined,
    iupacName: hit.iupacName ?? undefined,
    logP: hit.logP ?? undefined,
    smiles: hit.smiles ?? undefined,
    cas: hit.cas ?? undefined,

    safety_score: typeof hit.safety_score === "number" ? hit.safety_score : undefined,

    // Green Chemistry
    eco_score: typeof hit.eco_score === "number" ? hit.eco_score : undefined,
    biodegradability:
      typeof hit.eco_score === "number"
        ? hit.eco_score >= 7
        : typeof hit.biodegradability === "boolean"
          ? hit.biodegradability
          : undefined,
    description: typeof hit.description === "string" ? hit.description : undefined,
    risks: Array.isArray(hit.risks) ? hit.risks.filter((x: any) => typeof x === "string") : undefined,
    fun_fact: typeof hit.fun_fact === "string" ? hit.fun_fact : undefined,
    is_endocrine_disruptor: typeof hit.is_endocrine_disruptor === "boolean" ? hit.is_endocrine_disruptor : undefined,
  };
}

function buildOCRDrivenPrompt(ingredientNames: string[], ocrText: string): string {
  // Modified prompt using the strict rules and logic from Code 2
  return `You are a Senior Toxicologist and EU Cosmetics Safety Officer.
Analyze ingredients for human safety and nutritional impact.

Sarcină: pentru FIECARE ingredient din lista furnizată, folosește OCR-ul produsului pentru context și generează câmpurile cerute.

Reguli CRITICE:
- Răspunde DOAR cu un JSON valid (fără markdown, fără alte texte).
 - Output-ul trebuie să fie EXACT un JSON OBJECT de forma: {"ingredients": [ ... ]}.
 - FIECARE obiect din ingredients TREBUIE să aibă exact aceste câmpuri: name, description, safety_score, risks, fun_fact.
 - Câmpul "name" TREBUIE copiat EXACT, caracter cu caracter, din lista de ingrediente de la finalul acestui prompt.
   Nu traduce, nu schimba limba și nu adăuga paranteze. Dacă lista conține "Limonen", obiectul trebuie să aibă "name": "Limonen".

SCORING RULES (EU Regulation, EFSA, WHO):
- safety_score (1-10): 
  10 = Water/Fiber. 
  7-9 = Safe. 
  4-6 = Caution (Preservatives/Processing). 
  1-3 = Dangerous/Unhealthy (Sugars, Trans-fats, Toxins).
 - Evaluează ingredientul pur chimic/toxicologic. Zahărul și Cafeina nu trebuie depunctate extrem, evaluează-le în contextul unei formule cosmetice sau alimentare, pe o scară obiectivă 1-10.

Alte Reguli:
- Clasifică sursa corect: 'natural' sau 'sintetic'. Apa este ÎNTOTDEAUNA 'natural'.
- description: 50-70 cuvinte în română, menționează rolul.
- risks: 2 riscuri, fiecare max 12 cuvinte.
- fun_fact: 15 cuvinte, fapt neașteptat.
 - Nu folosi valori null.

IDENTITATE CHIMICĂ:
- Pentru fiecare ingredient, păstrează identitatea chimică aliniată STRICT cu denumirea din ingredientNames.
- Zahăr (Sugar / Zahăr): formula chimică este C12H22O11.
- Cafeină (Caffeine): formula chimică este C8H10N4O2.
- Nu amesteca datele!

OCR TEXT (context):
${ocrText}

INGREDIENTELE (în ROMÂNĂ), pentru care generezi output-ul (un obiect per ingredient):
${ingredientNames.join(", ")}`;
}

// Attach model results to the requested ingredient names robustly.
// The model may echo a name in a different form/language (e.g. "Limonene" for a
// requested "Limonen"); a strict equality lookup would drop it to the fallback.
function attachResultsByName(
  requested: string[],
  returned: AIAnalysisIngredient[],
  fallbackFor: (name: string) => AIAnalysisIngredient
): AIAnalysisIngredient[] {
  const pool = [...returned];
  const used = new Set<AIAnalysisIngredient>();
  const take = (pred: (r: AIAnalysisIngredient) => boolean) => {
    const found = pool.find((r) => !used.has(r) && pred(r));
    if (found) used.add(found);
    return found;
  };

  return requested.map((name) => {
    const key = normalizeKey(name);
    const hit =
      // 1) exact canonical match
      (key ? take((r) => normalizeKey(r.name) === key) : undefined) ||
      // 2) loose containment either direction (e.g. "limonen" ⊆ "limonene")
      (key
        ? take((r) => {
            const rk = normalizeKey(r.name);
            return !!rk && (rk.includes(key) || key.includes(rk));
          })
        : undefined) ||
      // 3) positional fallback, only when the model returned one item per request
      (requested.length === returned.length ? take(() => true) : undefined);

    return hit || { ...fallbackFor(name), name };
  });
}

async function callOpenAIAnalyze(ingredientNames: string[], ocrText: string): Promise<AIAnalysisIngredient[]> {
  if (!OPENAI_KEY) throw new Error("AI API key not set (VITE_AI_API_KEY)");

  const res = await fetch(`${AI_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_KEY}`,
    },
    body: JSON.stringify({
      ...modelField(),
      temperature: 0.0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: "You are a Senior Toxicologist. You must return ONLY a valid JSON object. No markdown, no extra text. Description/risks/fun_fact exclusively in ROMANIAN."
        },
        { role: "user", content: buildOCRDrivenPrompt(ingredientNames, ocrText) },
      ],
      max_tokens: 15000,
    }),
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`Response error ${res.status}: ${txt}`);
  }

  const json = await res.json();
  const content = json?.choices?.[0]?.message?.content;
  if (!content) throw new Error("Missing OpenAI content");

  const fallbackForIngredient = (name: string): AIAnalysisIngredient => ({
    name,
    description: "Informații limitate, dar ingredientul este folosit frecvent în formule; riscurile depind de concentrație, pH și de tipul pielii.",
    safety_score: 5,
    risks: ["Poate irita pielea sensibilă la concentrații mai mari."],
    fun_fact: "Multe ingrediente își schimbă efectul în funcție de diluție și de restul formulei.",
  });

  let parsed: any;
  try {
    parsed = JSON.parse(String(content).trim());
  } catch (err) {
    console.error("[OpenAI parse] invalid JSON, using fallback:", err);
    return ingredientNames.map((n) => fallbackForIngredient(n));
  }

  const ingredientsArray: unknown = parsed?.ingredients;
  if (!Array.isArray(ingredientsArray)) {
    throw new Error("OpenAI returned unexpected JSON shape (expected { ingredients: [...] })");
  }

  const normalized: AIAnalysisIngredient[] = ingredientsArray
    .filter(Boolean)
    .map((obj: any) => {
      return {
        name: sanitizeString(obj?.name, ""),
        description: sanitizeString(obj?.description, "Informații limitate, riscurile depind de concentrație."),
        safety_score: clampSafetyScore(obj?.safety_score),
        risks: sanitizeStringArray(obj?.risks, ["Poate irita pielea sensibilă."]),
        fun_fact: sanitizeString(obj?.fun_fact, "Multe ingrediente își schimbă efectul în funcție de diluție."),
      };
    })
    .filter((x) => x.name);

  return attachResultsByName(ingredientNames, normalized, fallbackForIngredient);
}

export async function analyzeIngredientsWithCache(
  names: string[],
  ocrTextOrProfile?: string | UserProfile,
  profileMaybe?: UserProfile
): Promise<AIIngredient[]> {
  const ingredientNames = Array.from(new Set((names || []).map((n) => (n || "").trim()).filter(Boolean)));
  if (!ingredientNames.length) return [];

  const ocrText = typeof ocrTextOrProfile === "string" ? ocrTextOrProfile : undefined;

  function chunkArray<T>(arr: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < arr.length; i += size) {
      chunks.push(arr.slice(i, i + size));
    }
    return chunks;
  }

  const ocrTextTrimmed = (ocrText && ocrText.trim()) || "";
  const chunks = await chunkArray(ingredientNames, 7);
  const chunkResults = await Promise.all(
    chunks.map((chunk) => {
      const sourceText = ocrTextTrimmed ? ocrTextTrimmed : `Ingrediente: ${chunk.join(", ")}`;
      return callOpenAIAnalyze(chunk, sourceText);
    })
  );
  const analyzed = chunkResults.flat();

    return analyzed.map((ai) => {
      const technical = normalizeTechnicalFromLibraries(ai.name);

    // Prevent technical DB fields from overwriting successful OpenAI outputs.
    // We treat the known OpenAI fallback content as "unsuccessful" and only
    // then allow the local technical data to overwrite.
    const AI_DESCRIPTION_FALLBACKS = new Set([
      "Informații limitate, dar ingredientul este folosit frecvent în formule; riscurile depind de concentrație, pH și de tipul pielii.",
      "Informații limitate, riscurile depind de concentrație.",
    ]);

    const AI_RISKS_FALLBACKS = new Set([
      "Poate irita pielea sensibilă la concentrații mai mari.",
      "Poate irita pielea sensibilă la concentrații mai mari.",
      "Poate irita pielea sensibilă.",
    ]);

    const AI_FUN_FACT_FALLBACKS = new Set([
      "Multe ingrediente își schimbă efectul în funcție de diluție și de restul formulei.",
      "Multe ingrediente își schimbă efectul în funcție de diluție.",
    ]);

    const isNonEmpty = (s: string | undefined | null) => !!String(s ?? "").trim();

    const aiDescriptionIsSuccessful = () => isNonEmpty(ai.description) && !AI_DESCRIPTION_FALLBACKS.has(ai.description.trim());
    const aiFunFactIsSuccessful = () => isNonEmpty(ai.fun_fact) && !AI_FUN_FACT_FALLBACKS.has(ai.fun_fact.trim());
    const aiRisksAreSuccessful = () => {
      if (!Array.isArray(ai.risks) || !ai.risks.length) return false;
      const normalized = ai.risks.map((r) => r.trim()).filter(Boolean);
      // If OpenAI is returning only its fallback warning(s), treat it as unsuccessful.
      if (normalized.length === 1 && AI_RISKS_FALLBACKS.has(normalized[0])) return false;
      // If any risk is not a known fallback string, assume it's successful.
      return normalized.some((r) => !AI_RISKS_FALLBACKS.has(r));
    };
    const aiSafetyIsSuccessful = () => {
      // If description/fun_fact/risks are all fallback-ish, treat safety_score as fallback too.
      // Otherwise keep OpenAI's safety_score.
      const descriptionFallback = !aiDescriptionIsSuccessful();
      const funFactFallback = !aiFunFactIsSuccessful();
      const risksFallback = !aiRisksAreSuccessful();
      if (ai.safety_score === 5 && descriptionFallback && funFactFallback && risksFallback) return false;
      return true;
    };

    // Prevent technical DB fields from overwriting successful OpenAI outputs.
    // Keep technical only for *non-content* identity/chemistry fields.
    const {
      description: tDescription,
      risks: tRisks,
      fun_fact: tFunFact,
      safety_score: tSafetyScore,
      ...technicalRest
    } = technical as Partial<AIIngredient>;

      const merged: AIIngredient = {
        // LLM baseline
        name: ai.name,
        description: aiDescriptionIsSuccessful() ? ai.description : ((tDescription || ai.description) as string),
        // Priority rule: AI safety_score has absolute priority IF it's a valid 1..10 number.
        // The technical DB safety score is used only as STRICT fallback when OpenAI fails
        // to provide a usable safety score.
        safety_score: (() => {
          const aiScore = ai?.safety_score;
          const aiOk = aiSafetyIsSuccessful() && isValidAIMergedSafetyScore(aiScore);
          if (aiOk) return aiScore;
          const fallback = tSafetyScore;
          return typeof fallback === "number" && Number.isFinite(fallback) && fallback >= 1 && fallback <= 10
            ? fallback
            : (ai?.safety_score ?? 5);
        })(),
        risks: aiRisksAreSuccessful() ? ai.risks : ((tRisks || ai.risks) as string[]),
        fun_fact: aiFunFactIsSuccessful() ? ai.fun_fact : ((tFunFact || ai.fun_fact) as string),
        is_endocrine_disruptor: (ai as any).is_endocrine_disruptor ?? false,
        is_eu_allergen: (ai as any).is_eu_allergen ?? false,

      // DB overrides for *non-content* technical fields (identity/chem data)
      ...technicalRest,
    };

      // EU allergen flagging can optionally influence scoring, but must not hard-block.
      // Apply a dynamic reduction instead of setting a fixed value.
      const withAllergen = applyEuAllergenFlag(merged);
      if (withAllergen.is_eu_allergen && typeof withAllergen.safety_score === "number") {
        withAllergen.safety_score = Math.max(1, Math.round(withAllergen.safety_score - 2));
      }
      return withAllergen;
    });
}

export async function fetchIngredientData(name: string): Promise<AIIngredient> {
  const [one] = await analyzeIngredientsWithCache([name]);
  return one;
}

export async function analyzeIngredientWithAIAndSave(name: string, profile?: UserProfile): Promise<AIIngredient> {
  const [one] = await analyzeIngredientsWithCache([name], `Ingrediente: ${name}`, profile);
  return one;
}
