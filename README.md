# ChemScan AI

Aplicație web care analizează etichetele produselor (alimente / cosmetice) dintr-o poză sau dintr-un nume introdus manual și oferă un verdict de siguranță.

> **English:** ChemScan AI is a React + TypeScript web app that reads a product label (from a photo or typed name), extracts the ingredients, and produces a safety score with explanations, conflict warnings and 2D/3D molecule views.

## Ce face

1. **OCR** — citește textul de pe etichetă cu un model vision OpenAI-compatible.
2. **Extragere ingrediente** — curăță și normalizează lista de ingrediente.
3. **Analiză** — fiecare ingredient primește descriere, riscuri, „fun fact" și un `safety_score` (1–10).
4. **Scor produs (0–100)** — calculat de `AnalysisEngine` (overrules, ponderare pozițională, sinergii).
5. **Rezultate** — verdict, ingrediente colorate (verde/galben/roșu), conflicte între active și molecule 2D/3D.

Pagini: **Acasă/Scan**, **Compară** (două produse), **Știai că?**. Include **Expert Mode** (temă albastră + date științifice).

## Stack

Vite · React 18 · TypeScript · Tailwind CSS · shadcn/ui (Radix) · Framer Motion · OpenAI-compatible API · 3Dmol.js + SmilesDrawer (CDN).

## Comenzi

```bash
npm install       # instalează dependențele
npm run dev       # server local (http://localhost:8080/chemscan-demo-3252026/)
npm run build     # build de producție (dist/)
npm run preview   # previzualizează build-ul
npm run lint      # ESLint
npm run test      # teste (Vitest)
```

> ⚠️ Aplicația este servită dintr-un subdirector: `base` în `vite.config.ts` și `basename` în `App.tsx` sunt `/chemscan-demo-3252026/`. Modifică-le împreună dacă schimbi path-ul.

## Structura

```
src/
├── components/     # UI (ecrane, carduri, modale, navigație)
│   └── ui/         # primitive shadcn/ui folosite efectiv
├── contexts/       # stare globală (Expert Mode)
├── data/           # biblioteci locale (ingrediente, molecule, alergeni, sinergii)
├── hooks/          # hook-uri reutilizabile
├── lib/            # utilitare (cn, normalizeKey)
├── pages/          # rute
├── services/       # logica de business (analiză, OCR, AI)
├── test/           # teste Vitest
├── types/          # tipuri TypeScript
└── utils/          # funcții ajutătoare
```

## Variabile de mediu

Creează un fișier `.env` în rădăcină (vezi `.env.example`):

```
VITE_OPENAI_API_KEY=...
# Opțional, pentru orice gateway OpenAI-compatible (ex. OpenRouter):
VITE_AI_API_KEY=...
VITE_AI_BASE_URL=...
VITE_AI_MODEL=...
VITE_AI_FALLBACK_MODELS=...
```

## Fluxul unei scanări

```
poză / text  →  OCR  →  extragere ingrediente  →  analiză AI + biblioteci locale
             →  AnalysisEngine (scor + verdicte + conflicte)  →  ResultsScreen  →  MoleculeModal (2D/3D)
```

## Note

- Molecule 3D/2D se încarcă din CDN (`defer`, non-blocant).
- `MoleculeModal` și paginile secundare sunt încărcate lazy (code-splitting).
- Cheile din `.env` au prefix `VITE_` și ajung în bundle-ul client — aplicația este gândită pentru uz local/demo, nu producție publică.

## Autori

Creat de [@NFSDaniel](https://github.com/NFSDaniel) și [@Paulentiu](https://github.com/Paulentiu).
