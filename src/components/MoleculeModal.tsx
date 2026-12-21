import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { X, Atom, AlertTriangle } from "lucide-react";
import { MOLECULE_LIBRARY_RAW, INGREDIENTS_DATA, EXTRA_INGREDIENTS_DB } from "@/data/ingredientsLibrary";
import { normalizeKey } from "@/lib/normalizeKey";
import { Switch } from "@/components/ui/switch";
import { useIsMobile } from "@/hooks/use-mobile";
import { formatFormula } from "@/utils/formatFormula";
import { checkEuAllergen } from "@/data/eu-allergens";
import { Badge } from "@/components/ui/badge";
import {
  Drawer,
  DrawerContent,
  DrawerTitle,
  DrawerDescription,
} from "@/components/ui/drawer";

import GreenScoreCard from "./GreenScoreCard";
import GreenImpactScoreWidget from "./GreenImpactScoreWidget";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

declare global {
  interface Window {
    $3Dmol: any;
    SmilesDrawer?: any;
  }
}

/* ── CPK standard colors (simplified) ───────────────────────────────────── */
const CPK_COLORS: Record<string, string> = {
  C: "#909090", // Carbon
  H: "#FFFFFF", // Hidrogen
  O: "#FF0D0D", // Oxigen
  N: "#2233FF", // Azot
  Cl: "#1FF01F", // Clor
  P: "#FF8000", // Fosfor
  S: "#FFFF30", // Sulf
  K: "#8F40D4", // Potasiu
};

function extractElementsFromFormula(formula: string | null | undefined): string[] {
  if (!formula) return [];
  const matches = formula.match(/[A-Z][a-z]?/g);
  if (!matches) return [];

  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const el of matches) {
    if (!seen.has(el)) {
      seen.add(el);
      ordered.push(el);
    }
  }
  return ordered;
}

interface MoleculeModalProps {
  ingredient: {
    name: string;
    formula?: string | null;
    molecularWeight?: number | null;
    iupacName?: string | null;
    logP?: number | string | null;
    smiles?: string | null;
    sdf_3d_data?: string;
    description?: string;
  } | null;
  open: boolean;
  onClose: () => void;
  isExpertMode?: boolean; // Ensure this is a boolean
}

/* ── Lookup helpers ─────────────────────────────────────────────────────── */
function find3DSdf(name: string): string | null {
  const key = normalizeKey(name);
  if (MOLECULE_LIBRARY_RAW[key]) return MOLECULE_LIBRARY_RAW[key];
  for (const libKey of Object.keys(MOLECULE_LIBRARY_RAW)) {
    if (libKey.includes(key) || key.includes(libKey)) return MOLECULE_LIBRARY_RAW[libKey];
  }
  return null;
}

function find3DSdfFromIngredientsLibrary(name: string): string | null {
  const key = normalizeKey(name);
  const extraSdf = EXTRA_INGREDIENTS_DB[key]?.sdf_3d_data;
  if (extraSdf && extraSdf.trim()) return extraSdf;
  const embedded = (Array.isArray(INGREDIENTS_DATA)
    ? (INGREDIENTS_DATA as any[]).find((e) => normalizeKey(e?.name) === key)
    : null);
  const embeddedSdf = embedded?.sdf_3d_data;
  if (embeddedSdf && String(embeddedSdf).trim()) return String(embeddedSdf);
  return find3DSdf(name);
}

function findTechnicalData(name: string) {
  const key = normalizeKey(name);
  if (EXTRA_INGREDIENTS_DB[key]) return EXTRA_INGREDIENTS_DB[key];
  for (const libKey of Object.keys(EXTRA_INGREDIENTS_DB)) {
    const k = normalizeKey(libKey);
    if (k.includes(key) || key.includes(k)) return EXTRA_INGREDIENTS_DB[libKey];
  }
  return null;
}

// 2D rendering is done exclusively on-the-fly using SmilesDrawer (SMILES -> SVG)

/* ── Script loader ─────────────────────────────────────────────────────── */
let scriptPromise: Promise<void> | null = null;
function load3Dmol(): Promise<void> {
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    if (typeof window !== "undefined" && window.$3Dmol) return resolve();
    const s = document.createElement("script");
    s.id = "3dmol-cdn";
    s.src = "https://3dmol.csb.pitt.edu/build/3Dmol-min.js";
    s.crossOrigin = "anonymous";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error("Failed to load 3Dmol"));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

/* ── Încărcător pentru SmilesDrawer ──────────────────────────────────────── */
export const loadSmilesDrawer = () => {
  return new Promise((resolve, reject) => {
    if ((window as any).SmilesDrawer) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    // Folosim strict versiunea 1.0.10
    script.src = "https://unpkg.com/smiles-drawer@1.0.10/dist/smiles-drawer.min.js";
    script.onload = () => resolve(true);
    script.onerror = reject;
    document.body.appendChild(script);
  });
};

/* ── Viewer3D ────────────────────────────────────────────────────────────── */
const Viewer3D = ({ sdfData, animationComplete }: { sdfData: string; animationComplete: boolean; }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const observerRef = useRef<ResizeObserver | null>(null);
  const viewerInstanceRef = useRef<any>(null);

  useEffect(() => {
    if (!animationComplete || !containerRef.current) return;
    setStatus("loading");
    let active = true;

    load3Dmol()
      .then(() => {
        if (!active || !containerRef.current) return;
        const el = containerRef.current;
        el.innerHTML = ""; // Clean container

        try {
          const cleanSdf = sdfData.replace(/\u00A0/g, " ").replace(/\\n/g, "\n").trim();
          const viewer = window.$3Dmol.createViewer(el, { backgroundColor: "0x111827", antialias: true });
          viewer.addModel(cleanSdf, "sdf");
          viewer.setStyle({}, { stick: { radius: 0.15, colorscheme: "Jmol" }, sphere: { scale: 0.25, colorscheme: "Jmol" } });
          viewer.zoomTo();
          viewer.render();
          viewerInstanceRef.current = viewer;

          // Timeout to force re-center after modal animation settles
          setTimeout(() => {
            if (active && viewerInstanceRef.current) {
              viewerInstanceRef.current.resize();
              viewerInstanceRef.current.zoomTo();
              viewerInstanceRef.current.render();
              if (typeof viewerInstanceRef.current.spin === "function") viewerInstanceRef.current.spin("y", 0.5);
            }
          }, 150);

          // Auto-resize handler
          observerRef.current = new ResizeObserver(() => {
            if (viewerInstanceRef.current) {
              viewerInstanceRef.current.resize();
              viewerInstanceRef.current.zoomTo();
              viewerInstanceRef.current.render();
            }
          });
          observerRef.current.observe(el);

          setStatus("ready");
        } catch (err) {
          console.error("3Dmol Error:", err);
          setStatus("error");
        }
      })
      .catch(() => { if (active) setStatus("error"); });

    return () => {
      active = false;
      if (observerRef.current) observerRef.current.disconnect();
      if (viewerInstanceRef.current) {
        try {
          viewerInstanceRef.current.removeAllModels();
          viewerInstanceRef.current.clear();
        } catch (e) { }
        viewerInstanceRef.current = null;
      }
    };
  }, [animationComplete, sdfData]);

  return (
    <div className="w-full h-full min-h-[300px] lg:min-h-[500px] rounded-xl relative overflow-hidden shadow-inner bg-slate-900 flex items-center justify-center">
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />
      {status === "loading" && <p className="text-xs text-muted-foreground animate-pulse z-10">Generare structură 3D…</p>}
      {status === "error" && <p className="text-xs text-destructive z-10">Eroare la randarea 3D.</p>}
    </div>
  );
};

/* ── Viewer2D ────────────────────────────────────────────────────────────── */
const Viewer2D = ({ smiles }: { smiles: string }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<"idle" | "rendered" | "error">("idle");

  useEffect(() => {
    if (!containerRef.current || !canvasRef.current) return;
    let active = true;
    setStatus("idle");

    const cleanSmiles = (smiles ?? "").toString().trim();
    if (!cleanSmiles || cleanSmiles.length < 2 || cleanSmiles.toLowerCase().includes("n/a")) {
      console.warn("SMILES invalid sau lipsă:", cleanSmiles);
      setStatus("error");
      return;
    }

    loadSmilesDrawer()
      .then(() => {
        if (!active) return;
        const SmilesDrawer = (window as any).SmilesDrawer;
        // Verificăm instanța Drawer specifică v1.0.10
        if (!SmilesDrawer || !SmilesDrawer.Drawer) {
          console.error("SmilesDrawer nu a putut fi instanțiat.");
          if (active) setStatus("error");
          return;
        }

        setTimeout(() => {
          if (!active || !containerRef.current || !canvasRef.current) return;

          const width = Math.max(240, containerRef.current.clientWidth || 300);
          const height = Math.max(300, containerRef.current.clientHeight || 300);

          canvasRef.current.width = width;
          canvasRef.current.height = height;

          const drawer = new SmilesDrawer.Drawer({
            width,
            height,
            backgroundColor: "transparent",
          });

          SmilesDrawer.parse(
            cleanSmiles,
            (tree: any) => {
              if (!active || !canvasRef.current) return;
              drawer.draw(tree, canvasRef.current, "light", false);
              setStatus("rendered");
            },
            (err: any) => {
              console.error("Eroare la parsarea SMILES-ului:", cleanSmiles, err);
              if (active) setStatus("error");
            }
          );
        }, 150);
      })
      .catch((err) => {
        console.error("Eroare la încărcarea scriptului SmilesDrawer:", err);
        if (active) setStatus("error");
      });

    return () => { active = false; };
  }, [smiles]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full min-h-[300px] lg:min-h-[500px] rounded-xl overflow-hidden flex items-center justify-center relative bg-slate-900"
    >
      <canvas
        ref={canvasRef}
        className={`z-20 ${status === "rendered" ? "block" : "hidden"}`}
      />
      {status === "idle" && <p className="text-xs text-muted-foreground animate-pulse z-10 absolute">Randare 2D…</p>}
      {status === "error" && <p className="text-xs text-destructive z-10 absolute">SMILES 2D indisponibil</p>}
    </div>
  );
};

/* ── MoleculeModal ─────────────────────────────────────────────────────── */
  const MoleculeModal = ({
   ingredient,
   open,
   onClose,
   isExpertMode = false,
  }: MoleculeModalProps) => {
  const isMobile = useIsMobile();
  // Default to 2D view so the Green Impact widget is visible initially.
  const [selectedView, setSelectedView] = useState<'2D' | '3D'>('2D');
  const [is3DReadyToMount, setIs3DReadyToMount] = useState(false);

  const techData = ingredient?.name ? findTechnicalData(ingredient.name) : null;
  const sdfData = ingredient?.name ? find3DSdfFromIngredientsLibrary(ingredient.name) : null;

  const techProps = {
    formula: techData?.formula ?? null,
    molecularWeight: techData?.molecularWeight ?? null,
    iupacName: techData?.iupacName ?? null,
    smiles: techData?.smiles ?? null,
  };

	const formattedTechFormula = formatFormula(techProps.formula);
	const formattedIngredientFormula = formatFormula(ingredient.formula);

	// Safety-critical: EU allergens with mandatory declaration.
  const isMandatoryEuAllergen = !!ingredient?.name && checkEuAllergen(ingredient.name.toLowerCase());

	// Green chemistry:
	// 1) Prefer eco_score already attached to the selected ingredient.
	// 2) Fallback to our local ingredient libraries.
	// 3) If still missing, show a neutral default (5).
	const ecoScoreFromDb = (() => {
		if (typeof (ingredient as any)?.eco_score === "number") return (ingredient as any).eco_score;
		if (!ingredient?.name) return null;
		const key = normalizeKey(ingredient.name);
		const entry = EXTRA_INGREDIENTS_DB[key] ?? (INGREDIENTS_DATA as any[]).find((e) => normalizeKey(e?.name) === key);
		const v = (entry as any)?.eco_score;
		return typeof v === "number" ? v : null;
	})();
	const ecoScore = ecoScoreFromDb ?? 5;
	const biodegradable = ecoScore >= 7;

	const safetyScore = typeof (ingredient as any)?.safety_score === "number" ? (ingredient as any).safety_score : null;
	const safetyMeta = safetyScore == null
		? { label: "Siguranță", color: "text-muted-foreground/80", bg: "bg-white/5" }
		: safetyScore >= 8
			? { label: "Sigur", color: "text-emerald-500", bg: "bg-emerald-500/10 border border-emerald-500/20" }
			: safetyScore >= 4
				? { label: "Moderat", color: "text-yellow-400", bg: "bg-yellow-500/10 border border-yellow-500/20" }
				: { label: "Risc", color: "text-destructive", bg: "bg-destructive/10 border border-destructive/20" };


  const legendElements = extractElementsFromFormula(techData?.formula)
    .filter((el) => !!CPK_COLORS[el]);

  const isValidFormula = (v: unknown) => formatFormula(v) != null;

  const has3D = !!sdfData && sdfData.trim() !== "" && !sdfData.trim().toLowerCase().includes("n/a") && !sdfData.trim().startsWith("[");
  const has2D =
    typeof techProps.smiles === "string" &&
    techProps.smiles.trim().length > 0 &&
    !techProps.smiles.trim().toLowerCase().includes("n/a");

  // Choose an initial view based on available data. Prefer 2D when present so the
  // Green Impact widget can be shown; fall back to 3D only if 2D is unavailable.
  useEffect(() => {
    if (has2D) setSelectedView("2D");
    else if (has3D) setSelectedView("3D");
  }, [has3D, has2D, ingredient?.name]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const shouldMount3D = open && has3D && selectedView === "3D";
    if (shouldMount3D) {
      timer = setTimeout(() => setIs3DReadyToMount(true), 200);
    } else {
      setIs3DReadyToMount(false);
    }
    return () => { if (timer) clearTimeout(timer); };
  }, [open, has3D, selectedView]);

  if (!ingredient) return null;
  const hasMolecule = has3D || has2D;

  const Body = (
    <>
      {/* Header */}
      <div className="p-6 pb-3">
          <div className="flex items-center justify-between mb-3">
            	<div className="flex items-center gap-2">
					<div className="p-2 rounded-lg bg-primary/10">
						<Atom className="w-5 h-5 text-primary" />
					</div>
					<div>
						<h3 className="font-display font-bold text-xl text-foreground capitalize">
							{ingredient.name}
						</h3>
                        {/* Show Green Impact widget only in non‑3D view (e.g., when the user first opens the compound details).
                            It disappears when the 3D viewer is active. */}
                        {!isExpertMode && selectedView !== '3D' && (
                            <div className="mt-2 flex items-center gap-2">
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <div className="cursor-help">
                                            <GreenImpactScoreWidget score={ecoScore} />
                                        </div>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" className="max-w-[280px]">
                                        <div className="text-[12px] leading-snug">
                                            <span className="font-bold">Green Score (Impact Mediu)</span>
                                            <br />
                                            Peste <b>7</b>: Verde (Biodegradabil/Sustenabil)
                                            <br />
                                            Sub <b>4</b>: Roșu (Persistență ridicată/Poluant)
                                        </div>
                                    </TooltipContent>
                                </Tooltip>
                            </div>
                        )}
						{isMandatoryEuAllergen && (
								<Badge
									variant="outline"
									className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-extrabold text-destructive border border-destructive/30 ring-1 ring-destructive/20 glass-strong edge-light shadow-[0_0_32px_rgba(239,68,68,0.38)] bg-destructive/10"
								>
								<AlertTriangle className="w-3.5 h-3.5" />
								<span className="leading-tight">Alergen cu declarare obligatorie (UE)</span>
							</Badge>
						)}
						{isExpertMode && formattedTechFormula && (
							<span className="px-2 py-0.5 rounded-md bg-white/5 text-xs font-mono text-primary/80">
								{formattedTechFormula}
							</span>
						)}
					</div>
				</div>
          <button
            onClick={onClose}
            className="w-11 h-11 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-white/10 hover:scale-105 active:scale-95 transition-all duration-200 min-h-[44px] min-w-[44px]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {hasMolecule && (
          <div className="w-full flex justify-center">
            <div className="flex items-center gap-2 mb-1">
              <span className={`text-[10px] leading-none font-bold uppercase tracking-widest ${selectedView === "2D" ? "text-primary" : "text-muted-foreground/80"}`}>
                2D
              </span>
              <Switch
                checked={selectedView === "3D"}
                disabled={!has3D}
                onCheckedChange={(checked) => setSelectedView(checked ? '3D' : '2D')}
                aria-label="Vizualizare 2D / 3D"
              />
              <span className={`text-[10px] leading-none font-bold uppercase tracking-widest ${selectedView === "3D" ? "text-primary" : "text-muted-foreground/80"}`}>
                3D
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Content Area - Split Grid on Desktop */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 lg:p-6 flex flex-col justify-center">
        {hasMolecule ? (
          <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Left: Molecule View */}
                <div className="w-full">
              {selectedView === "3D" ? (
                has3D && sdfData && is3DReadyToMount ? (
                  <Viewer3D sdfData={sdfData} animationComplete={true} />
                ) : (
                  <div className="w-full h-full min-h-[300px] lg:min-h-[500px] flex items-center justify-center rounded-xl bg-slate-900">
                    <p className="text-xs text-muted-foreground animate-pulse">
                      {has3D ? "Se pregătește vizualizarea 3D…" : "Structura 3D indisponibilă"}
                    </p>
                  </div>
                )
              ) : (
                techProps.smiles && techProps.smiles.trim().length > 0 ? (
                  <Viewer2D smiles={techProps.smiles} />
                ) : (
                  <div className="w-full h-full min-h-[300px] lg:min-h-[500px] flex items-center justify-center rounded-xl bg-slate-900">
                    <p className="text-xs text-muted-foreground">SMILES indisponibil</p>
                  </div>
                )
              )}

              {legendElements.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
                  {legendElements.map((el) => (
                    <div key={el} className="flex items-center gap-1">
                      <span
                        className="w-2 h-2 rounded-full inline-block"
                        style={{ backgroundColor: CPK_COLORS[el] }}
                        aria-hidden="true"
                      />
                      <span className="text-[10px] leading-none font-mono text-muted-foreground/90">
                        {el}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

          {/* Technical Data Table (visible only in expert mode) */}
          {isExpertMode && (
          <div className="w-full flex flex-col justify-center lg:col-span-1">
            <div className="glass-strong rounded-2xl p-5 lg:p-6 edge-light">
              <h4 className="label-eyebrow mb-3">
                Date tehnice
              </h4>
              <div className="h-[2px] w-full rounded-full mb-4" style={{ background: "linear-gradient(90deg, hsla(187,100%,45%,1), hsla(217,91%,60%,1))", boxShadow: "0 0 18px hsla(187,100%,45%,0.25)" }} />
              <div className="overflow-hidden rounded-xl border border-white/10">
                <table className="w-full text-left text-[12px] tech-num">
                  <tbody>
                    {techData?.formula && (
                      <tr className="bg-white/5 border-b border-white/5">
                        <th className="w-1/3 px-3 py-3 font-semibold text-muted-foreground/80">Formula</th>
                        <td className="px-3 py-3 font-mono text-foreground/90 break-all">{formatFormula(techData.formula)}</td>
                      </tr>
                    )}
                    {techData?.iupacName && (
                      <tr className="border-b border-white/5">
                        <th className="w-1/3 px-3 py-3 font-semibold text-muted-foreground/80">IUPAC</th>
                        <td className="px-3 py-3 font-mono text-foreground/90 break-words">
                          {techData.iupacName}
                        </td>
                      </tr>
                    )}
                    {techData?.molecularWeight != null && (
                      <tr className="bg-white/5 border-b border-white/5">
                        <th className="w-1/3 px-3 py-3 font-semibold text-muted-foreground/80">Masa molară</th>
                        <td className="px-3 py-3 font-mono text-foreground/90">
                          {techData.molecularWeight} g/mol
                        </td>
                      </tr>
                    )}
                    {techData?.cas && (
                      <tr className="border-b border-white/5">
                        <th className="w-1/3 px-3 py-3 font-semibold text-muted-foreground/80">CAS</th>
                        <td className="px-3 py-3 font-mono text-foreground/90">
                          {techData.cas}
                        </td>
                      </tr>
                    )}
                    {techData?.logP != null && (
                      <tr className="bg-white/5 border-b border-white/5">
                        <th className="w-1/3 px-3 py-3 font-semibold text-muted-foreground/80">logP</th>
                        <td className="px-3 py-3 font-mono text-foreground/90">
                          {techData.logP} ({Number(techData.logP) < 0 ? "Hidrofil" : "Lipofil"})
                        </td>
                      </tr>
                    )}
                    {techData?.appearance && (
                      <tr className="border-b border-white/5">
                        <th className="w-1/3 px-3 py-3 font-semibold text-muted-foreground/80">Starea de agregare</th>
                        <td className="px-3 py-3 text-foreground/90">
                          {techData.appearance}
                        </td>
                      </tr>
                    )}
                    {techData?.solubility && (
                      <tr className="bg-white/5 border-b border-white/5">
                        <th className="w-1/3 px-3 py-3 font-semibold text-muted-foreground/80">Solubilitate</th>
                        <td className="px-3 py-3 text-foreground/90">
                          {techData.solubility}
                        </td>
                      </tr>
                    )}
                    {techData?.origin && (
                      <tr className="border-b border-white/5">
                        <th className="w-1/3 px-3 py-3 font-semibold text-muted-foreground/80">Origine</th>
                        <td className="px-3 py-3 text-foreground/90">
                          {techData.origin}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          )}
          </div>
        ) : (
          <div className="w-full rounded-xl flex flex-col items-center justify-center gap-3 border border-white/10 bg-slate-900 min-h-[300px]">
            <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shadow-[0_0_30px_rgba(56,189,248,0.10)]">
              <Atom className="w-7 h-7 text-muted-foreground/40" />
            </div>
            <div className="text-center">
              <p className="font-display font-bold text-foreground/90 text-sm">No Structure Available</p>
              {isExpertMode && formattedIngredientFormula && (
                <div className="mt-2 flex items-center justify-center gap-2 px-4">
                  <span className="text-xs text-muted-foreground/70">Formula:</span>
                  <code className="font-mono text-primary/90 bg-white/5 border border-white/10 px-2 py-1 rounded-xl">
                    {formattedIngredientFormula}
                  </code>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="p-4 bg-white/[0.03] border-t border-white/10 text-center mt-auto">
        <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground/50 mt-1">
          Analiză realizată conform normelor europene (CE) privind siguranța consumatorului și standardelor de referință (PubChem, CAS).
        </p>
      </div>
    </>
  );

  return (
    <>
      {isMobile ? (
        <Drawer open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
          <DrawerContent className="bg-background/95 backdrop-blur-xl border-white/10 max-h-[90vh] flex flex-col">
            <DrawerTitle className="sr-only">{ingredient?.name ?? "Molecule"}</DrawerTitle>
            <DrawerDescription className="sr-only">Vizualizare molecule</DrawerDescription>
            {Body}
          </DrawerContent>
        </Drawer>
      ) : (
        open && (
          <motion.div
            className="fixed inset-0 z-[60] flex items-center justify-center p-4 lg:p-8 bg-background/80 backdrop-blur-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          >
            <motion.div
              className="w-full h-full max-w-6xl max-h-[92vh] overflow-hidden rounded-3xl glass-strong border border-white/10 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)] flex flex-col"
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.97, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ type: "spring", damping: 26, stiffness: 320 }}
            >
              {Body}
            </motion.div>
          </motion.div>
        )
      )}
    </>
  );
};

export default MoleculeModal;
