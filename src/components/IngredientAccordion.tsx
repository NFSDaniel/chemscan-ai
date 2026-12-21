import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Sparkles, ShieldAlert, Atom, FlaskConical, AlertTriangle } from "lucide-react";
import type { Ingredient } from "@/types/ingredient";
import { moleculeLibrary2D } from "@/data/moleculeLibrary2D";
import { EXTRA_INGREDIENTS_DB } from "@/data/ingredientsLibrary";
import { normalizeKey } from "@/lib/normalizeKey";
import { formatFormula } from "@/utils/formatFormula";
import { checkEuAllergen } from "@/data/eu-allergens";
import { Badge } from "@/components/ui/badge";

export interface IngredientAccordionItem extends Ingredient {
  benefit?: string;
  expertNote?: string;
}

interface Props {
  ingredient: IngredientAccordionItem;
  index: number;
  onView3D?: (ingredient: IngredientAccordionItem) => void;
  expertMode?: boolean;
  showExpertMode?: boolean;
}

function formatMaybeNumber(n: unknown): string {
  if (n == null) return "";
  const v = typeof n === "number" ? n : Number(n);
  if (!Number.isFinite(v)) return "";
  return String(v);
}

function find2DSvg(name: string): string | null {
  const key = normalizeKey(name);
  // Exact match
  for (const libKey of Object.keys(moleculeLibrary2D)) {
    if (normalizeKey(libKey) === key) return moleculeLibrary2D[libKey];
  }
  // Partial match
  for (const libKey of Object.keys(moleculeLibrary2D)) {
    const normLib = normalizeKey(libKey);
    if (normLib.includes(key) || key.includes(normLib)) return moleculeLibrary2D[libKey];
  }
  return null;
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

/* ── Helpers ─────────────────────────────────────────────── */
const getScore = (ing: IngredientAccordionItem) =>
  typeof ing.safety_score === "number"
    ? ing.safety_score
    : ing.safety === "safe"
      ? 9
      : ing.safety === "moderate"
        ? 5
        : 3;

const scoreColor = (s: number) => {
  // Safety colors must stay consistent in Expert Mode.
  // Never rely on `primary` (it shifts to blue in expert mode).
  if (s > 7)
    return {
      dot: "bg-emerald-500",
      text: "text-emerald-500",
      ring: "ring-emerald-500/30",
      btnText: "text-emerald-400",
      btnBorder: "border-emerald-500/50",
      btnBg: "bg-emerald-500/15",
      btnHoverBg: "hover:bg-emerald-500/20",
    };
  if (s >= 4)
    return {
      dot: "bg-yellow-400",
      text: "text-yellow-400",
      ring: "ring-yellow-400/30",
      btnText: "text-yellow-400",
      btnBorder: "border-yellow-500/50",
      btnBg: "bg-yellow-500/15",
      btnHoverBg: "hover:bg-yellow-500/20",
    };
  return {
    dot: "bg-destructive",
    text: "text-destructive",
    ring: "ring-destructive/30",
    btnText: "text-red-400",
    btnBorder: "border-red-500/50",
    btnBg: "bg-destructive/15",
    btnHoverBg: "hover:bg-destructive/20",
  };
};

/* ── Component ───────────────────────────────────────────── */
const IngredientAccordion = ({ ingredient, index, onView3D, expertMode, showExpertMode }: Props) => {
  const [open, setOpen] = useState(false);
  const score = getScore(ingredient);
  const colors = scoreColor(score);
  const hasBenefit = !!ingredient.benefit;
  const hasVeto = !!ingredient.analysisReason || score <= 3 || !!ingredient.is_endocrine_disruptor;

  // Safety-critical: EU allergens with mandatory declaration.
  const isMandatoryEuAllergen = !!ingredient?.name && checkEuAllergen(ingredient.name.toLowerCase());

  const effectiveExpert = !!(showExpertMode ?? expertMode);

  const formatLogP = (v: unknown) => {
    if (v == null) return null;
    const num = typeof v === "number" ? v : Number(v);
    if (!Number.isFinite(num)) return String(v);
    const label = num < 0 ? "Hidrofil" : "Lipofil";
    return `${formatMaybeNumber(num)} (${label})`;
  };

  const svg2d = ingredient?.name ? find2DSvg(ingredient.name) : null;
  const has2d = !!svg2d;

  const techData = ingredient?.name ? findTechnicalData(ingredient.name) : null;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        type: "spring",
        stiffness: 300,
        damping: 25,
        delay: 0.05 * index,
      }}
      className={`group rounded-3xl bg-white/[0.04] dark:bg-black/40 backdrop-blur-xl border border-white/10 overflow-hidden shadow-[0_1px_0_0_hsla(0,0%,100%,0.05)_inset,0_10px_36px_-14px_rgba(0,0,0,0.65)] transition-colors duration-300 hover:border-white/15 hover:bg-white/[0.055]`}
    >
      {/* HEADER (collapsed view) */}
      <motion.button
        whileTap={{ scale: 0.985 }}
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3.5 px-5 py-4 text-left min-h-[68px]"
        aria-expanded={open}
      >
        {/* Score dot */}
        <span
          className={`shrink-0 w-2.5 h-2.5 rounded-full ${colors.dot} ring-[3px] ${colors.ring} shadow-[0_0_12px_currentColor]`}
          aria-hidden
        />

        {/* Name */}
        <div className="flex-1 min-w-0">
          <h4
            className="font-display font-semibold text-[15px] tracking-tight text-foreground capitalize truncate"
            style={{ fontFamily: 'Calibri, ui-sans-serif, system-ui, -apple-system, sans-serif' }}
          >
            {ingredient.name}
          </h4>
        </div>

           {/* Smart badges */}
           <div className="flex items-center gap-1.5 shrink-0">
             {hasBenefit && (
               <span className="inline-flex items-center gap-1 rounded-full text-[10px] font-semibold px-2 py-1 bg-primary/15 text-primary border border-primary/25 shadow-[0_0_18px_-4px_hsl(var(--primary)/0.5)]">
                 <Sparkles className="w-3 h-3" />
                 <span className="hidden sm:inline">Benefic</span>
               </span>
             )}
             {hasVeto && (
               <span className="inline-flex items-center gap-1 rounded-full text-[10px] font-semibold px-2 py-1 bg-destructive/15 text-destructive border border-destructive/25">
                 <ShieldAlert className="w-3 h-3" />
                 <span className="hidden sm:inline">Atenție</span>
               </span>
             )}
             {isMandatoryEuAllergen && (
               <Badge
                 variant="outline"
                 className="inline-flex items-center gap-1.5 px-2 py-1 text-[10px] font-extrabold text-destructive border border-destructive/30 ring-1 ring-destructive/20 glass-strong edge-light shadow-[0_0_30px_rgba(239,68,68,0.35)] bg-destructive/10"
               >
                 <AlertTriangle className="w-3 h-3" />
                 <span className="leading-tight">Alergen cu declarare obligatorie (UE)</span>
               </Badge>
             )}
           </div>

        {/* Score + chevron */}
          <span
            className={`tech-num shrink-0 ml-1 inline-flex items-center justify-center min-w-[46px] h-8 rounded-full text-xs font-bold bg-white/[0.06] ${colors.text} border border-white/10`}
          >
            {Math.round(score)}/10
          </span>
        <motion.div
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 25 }}
          className="shrink-0 ml-1 text-muted-foreground/80 group-hover:text-foreground/90 transition-colors"
        >
          <ChevronDown className="w-5 h-5" />
        </motion.div>
      </motion.button>

      {/* EXPANDED CONTENT */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.section
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            className={`overflow-hidden ${has2d ? "border-t border-white/5" : ""}`}
          >
            <div className="px-5 pt-5 pb-6 space-y-4">
              {/* 2D preview (if exists) */}
              {onView3D && has2d && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                  className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 shadow-[0_8px_24px_-16px_rgba(0,0,0,0.7)]"
                >
                  <div
                    className="w-full rounded-xl overflow-hidden flex items-center justify-center"
                    style={{ height: 220, background: "#0f172a" }}
                    dangerouslySetInnerHTML={{ __html: svg2d ?? "" }}
                  />
                </motion.div>
              )}

              {/* Status / Preview message (2D is handled above) */}
              {ingredient.description && (
                <div className="space-y-2">
                  <div className="label-eyebrow">
                    Descriere
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {ingredient.description}
                  </p>
                </div>
              )}

              {/* Fun fact */}
              {ingredient.fun_fact && (
                <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4">
                  <div className="label-eyebrow mb-2">
                    💡 Curiozitate
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">{ingredient.fun_fact}</p>
                </div>
              )}

              {/* Benefit */}
              {ingredient.benefit && (
                <div className="rounded-2xl bg-primary/[0.06] border border-primary/20 p-4 flex items-start gap-2.5 shadow-[0_0_24px_-12px_hsl(var(--primary)/0.5)]">
                  <Sparkles className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <p className="text-[13px] text-foreground/90 leading-relaxed">
                    {ingredient.benefit}
                  </p>
                </div>
              )}

              {/* Profile-specific reason / VETO */}
              {ingredient.analysisReason && (
                <div className="rounded-2xl bg-destructive/[0.06] border border-destructive/20 p-4 flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="label-eyebrow text-destructive/90 mb-1">
                      Pentru profilul tău
                    </p>
                    <p className="text-[13px] text-foreground/90 leading-relaxed">
                      {ingredient.analysisReason}
                    </p>
                  </div>
                </div>
              )}

              {/* Expert Note */}
              {ingredient.expertNote && effectiveExpert && (
                <div className="rounded-2xl bg-secondary/[0.06] border border-secondary/20 p-4 flex items-start gap-2.5">
                  <FlaskConical className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
                  <p className="text-[13px] text-foreground/90 leading-relaxed">
                    {ingredient.expertNote}
                  </p>
                </div>
              )}

               {/* Expert technical table */}
               {effectiveExpert && (
                 (techData || ingredient?.iupacName || ingredient?.molecularWeight != null || ingredient?.logP != null || ingredient?.formula || ingredient?.cas || (ingredient as any)?.appearance || (ingredient as any)?.solubility || (ingredient as any)?.origin) && (
                   <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4">
                     <div className="label-eyebrow mb-3">Detalii tehnice</div>
                     <div className="overflow-x-auto -mx-1 px-1">
                       <table className="w-full text-[12px] border-separate border-spacing-y-1.5 tech-num">
                         <tbody>
                           {[
                             [
                               "IUPAC",
                               techData?.iupacName ?? ingredient?.iupacName,
                             ],
                             [
                               "Formula",
                               techData?.formula ?? ingredient?.formula,
                             ],
                             [
                               "Masa molară",
                               techData?.molecularWeight ?? ingredient?.molecularWeight,
                             ],
                             [
                               "logP",
                               techData?.logP ?? ingredient?.logP,
                             ],
                             [
                               "CAS",
                               techData?.cas ?? ingredient?.cas,
                             ],
                             [
                               "Starea de agregare",
                               techData?.appearance ?? (ingredient as any)?.appearance,
                             ],
                             [
                               "Solubilitate",
                               techData?.solubility ?? (ingredient as any)?.solubility,
                             ],
                             [
                               "Origine",
                               techData?.origin ?? (ingredient as any)?.origin,
                             ],
                           ]
                             .filter(([, v]) => {
                               if (v == null) return false;
                               const s = String(v).trim();
                               return s !== "";
                             })
                             .map(([label, value]) => {
                               const numVal = typeof value === "number" ? value : Number(value);
                               const strVal = typeof value === "string" ? value : String(value);

                               return (
                                 <tr key={label}>
                                   <td className="pr-4 py-1 align-top text-muted-foreground/70 font-semibold uppercase tracking-wider text-[10px] whitespace-nowrap">{label}</td>
                                   <td className="py-1 text-foreground/95 break-words">
                                      {label === "Formula"
                                        ? formatFormula(value)
                                        : label === "logP"
                                          ? formatLogP(value)
                                          : label === "Masa molară"
                                            ? typeof value === "number"
                                              ? `${formatMaybeNumber(value)} g/mol`
                                              : /g\/mol/i.test(strVal)
                                                ? strVal
                                                : Number.isFinite(numVal)
                                                  ? `${formatMaybeNumber(numVal)} g/mol`
                                                  : strVal
                                            : typeof value === "number"
                                              ? formatMaybeNumber(value)
                                              : strVal}
                                   </td>
                                 </tr>
                               );
                             })}
                         </tbody>
                       </table>
                     </div>
                   </div>
                 ))}

              {/* Technical row (Formula preview) intentionally removed */}

              {/* View 3D */}
              {onView3D && (
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  whileHover={{ y: -1 }}
                  onClick={() => onView3D(ingredient)}
                  className={`w-full min-h-[48px] rounded-2xl border ${colors.btnBorder} ${colors.btnText} ${colors.btnBg} ${colors.btnHoverBg} font-semibold text-sm flex items-center justify-center gap-2 transition-all duration-200 shadow-[0_8px_24px_-12px_currentColor]`}
                >
                  <Atom className="w-4 h-4" />
                  Vezi Molecula 3D
                </motion.button>
              )}
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default IngredientAccordion;
