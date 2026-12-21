const OPENAI_KEY = ((import.meta as any).env.VITE_AI_API_KEY as string) || ((import.meta as any).env.VITE_OPENAI_API_KEY as string) || "";
const AI_BASE_URL = ((import.meta as any).env.VITE_AI_BASE_URL as string) || "https://api.openai.com/v1";
const AI_MODEL = ((import.meta as any).env.VITE_AI_MODEL as string) || "gpt-4o-mini";

// Optional comma-separated fallback models (OpenRouter auto-failover on 429/downtime).
const AI_FALLBACK_MODELS = (((import.meta as any).env.VITE_AI_FALLBACK_MODELS as string) || "")
  .split(",")
  .map((s: string) => s.trim())
  .filter(Boolean);

// When fallbacks are configured, send a `models` array so OpenRouter can fail
// over on rate limits; otherwise just send the single `model` field.
function modelField(): Record<string, unknown> {
  return AI_FALLBACK_MODELS.length
    ? { models: [AI_MODEL, ...AI_FALLBACK_MODELS] }
    : { model: AI_MODEL };
}

// Read any browser-decodable image, downscale it and re-encode it as JPEG.
// This guarantees an OpenAI-supported format (png/jpeg/gif/webp) no matter what the
// original file was (e.g. AVIF, BMP, HEIC/TIFF from phones) and keeps the payload small.
async function normalizeImageToJpeg(file: File): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (e) => reject(e);
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error("Format de imagine neacceptat. Folosește o poză PNG sau JPEG."));
    image.src = rawDataUrl;
  });

  const MAX_DIM = 1600;
  let width = img.naturalWidth;
  let height = img.naturalHeight;
  if (width > MAX_DIM || height > MAX_DIM) {
    const scale = Math.min(MAX_DIM / width, MAX_DIM / height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context indisponibil");
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", 0.9);
}

// OCR via a vision-capable model (default: OpenAI gpt-4o-mini; configurable
// to any OpenAI-compatible gateway via VITE_AI_BASE_URL / VITE_AI_MODEL).
export async function detectTextFromFile(file: File): Promise<string> {
  if (!OPENAI_KEY) throw new Error("AI API key not set (VITE_AI_API_KEY)");

  // Normalize to JPEG so any input format is accepted by the vision model.
  const dataUrl = await normalizeImageToJpeg(file);

  const res = await fetch(`${AI_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_KEY}`,
    },
    body: JSON.stringify({
      ...modelField(),
      temperature: 0.0,
      messages: [
        {
          role: "system",
          content: `You are a high-accuracy OCR engine specialized in product labels (food and cosmetics).
Extract ALL visible text from the image VERBATIM, preserving the original language and the line order.
European labels may contain Romanian, English, Croatian, Bosnian, Serbian, Czech, Slovak, Hungarian, Bulgarian, etc.
Return ONLY the raw extracted text — no explanations, no markdown, no extra commentary.
If no text is visible, return an empty string.`,
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Extrage tot textul vizibil din această imagine (OCR brut, fără comentarii).",
            },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
      max_tokens: 3000,
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`OpenAI vision error ${res.status}: ${text}`);
  }

  const json = await res.json();
  return (json?.choices?.[0]?.message?.content || "").trim();
}

export async function extractIngredientNamesFromOCR(rawOCR: string): Promise<string[]> {
  if (!rawOCR?.trim()) return [];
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
      messages: [
        {
          role: "system",
          content: `You are an INCI cosmetic and food ingredient extraction specialist.
You receive raw OCR text from a product label. The label may be printed in MULTIPLE LANGUAGES
(Romanian, Croatian, Bosnian, Serbian, Czech, Slovak, Hungarian, Bulgarian, etc.)
because European products list ingredients in many languages.

YOUR ONLY TASK: extract ALL ingredient names, deduplicated.

CRITICAL RULES:

Analizează fiecare etichetă INDEPENDENT și EXTRACTIV. Nu omite NICIUN ingredient, inclusiv primul din listă care de obicei este în concentrație cea mai mare. Dacă un ingredient este parțial lizibil, încearcă să-l deduci folosind contextul chimic (nomenclatorul INCI).

COMPLEX INCI NAMES — Many cosmetic ingredients have long, complex INCI names that have NO simple Romanian translation. In these cases, KEEP the original INCI name exactly as written on the label.
Examples of complex INCI names to keep as-is:
"Aluminum Zirconium Tetrachlorohydrex GLY" → keep as "Aluminum Zirconium Tetrachlorohydrex GLY"
"PPG-14 Butyl Ether" → keep as "PPG-14 Butyl Ether"
"C15-19 Alkane" → keep as "C15-19 Alkane"
"PEG-8 Distearate" → keep as "PEG-8 Distearate"
"Tetramethyl Acetyloctahydronaphthalenes" → keep as "Tetramethyl Acetyloctahydronaphthalenes"
"Helianthus Annuus Seed Oil" → keep as "Helianthus Annuus Seed Oil" (or "Ulei de semințe Helianthus Annuus")
"Juniperus Virginiana Oil" → keep as "Juniperus Virginiana Oil"

SIMPLE INCI / multilingual names — translate or map to Romanian:
"limunska kiselina" / "acid citric" / "kyselina citronová" → "Acid citric"
"glukoza" / "glucoză" → "Glucoză"
"aroma" / "arome" → "Arome"
"Aqua" / "water" / "voda" → "Apă"
"Glycerin" → "Glicerină"
"Parfum" → "Parfum"
"Stearyl Alcohol" → "Alcool stearilic"
"Paraffinum Liquidum" → "Parafină lichidă"
"Polyethylene" → "Polietilenă"
"Isopropyl Palmitate" → "Izopropil palmitat"
"Hydrogenated Castor Oil" → "Ulei de ricin hidrogenat"
"BHT" → "BHT"
"Acetyl Cedrene" → "Acetil cedren"
"Alpha-Isomethyl Ionone" → "Alfa-izometil ionone"
"Citral" → "Citral"
"Citronellol" → "Citronelol"
"Citrus Aurantium Peel Oil" → "Ulei din coajă de Citrus Aurantium"
"Coumarin" → "Cumarină"
"Hexyl Cinnamal" → "Hexil cinamal"
"Limonene" → "Limonen"
"Linalool" → "Linalool"
"Linalyl Acetate" → "Acetat de linalil"
"Pinene" → "Pinen"
"Terpineol" → "Terpineol"

RULE: If an ingredient appears in multiple languages, return it ONCE (in Romanian if simple, in INCI if complex).

NOT INGREDIENTS — ignore completely:
Addresses, postcodes, country names: "Wirral CH63 3JW", "NL", "Poland", "UK"
Company/brand names: "Unilever", "Dove", "Chipita"
Certifications: "PETA Approved", "Vegan", "Cruelty Free"
Volumes/weights: "50ml", "500g", "24M", "39g"
Websites: "www.anything.com"
Regulatory codes: "RA:", "E-number explanations", standalone 2-letter country codes
Expiry info: "A se consuma de preferinta inainte de", "Najbolje upotrijebiti", "Best before"
Instructions, slogans, barcode numbers

Return ONLY a valid JSON object in this exact format: { "ingredients": ["Ingredient1", "Ingredient2", ...] }
Maximum 40 ingredients, deduplicated. Complex INCI names stay in English; simple names go in Romanian.`,
        },
        {
          role: "user",
          content: `Extrage și deduplichează toate ingredientele din textul OCR multilingv al etichetei produsului. Returnează fiecare ingredient o singură dată ÎN ROMÂNĂ ca obiect JSON cu cheia "ingredients". Text:\n\n${rawOCR}`,
        },
      ],
      response_format: { type: "json_object" },
      max_tokens: 1500,
    }),
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`OpenAI extraction error ${res.status}: ${txt}`);
  }

  const json = await res.json();
  const content = json.choices?.[0]?.message?.content;
  if (!content) return [];

  try {
    const parsed = JSON.parse(content);
    if (Array.isArray(parsed)) return parsed.filter(Boolean);
    const arr = Object.values(parsed).find(v => Array.isArray(v));
    return ((arr as string[]) || []).filter(Boolean);
  } catch {
    return [];
  }
}

// New flow helper: OCR -> names + full OCR text.
export async function scanFileForIngredientNamesWithOCR(file: File): Promise<{ ingredientNames: string[]; ocrText: string }> {
  const rawOCR = await detectTextFromFile(file);
  const ingredientNames = await extractIngredientNamesFromOCR(rawOCR);
  return { ingredientNames, ocrText: rawOCR };
}

export async function scanFileForIngredients(file: File): Promise<string[]> {
  const { ingredientNames } = await scanFileForIngredientNamesWithOCR(file);
  return ingredientNames;
}