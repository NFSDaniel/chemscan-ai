import React, { useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, Leaf, FlaskConical, AlertTriangle } from "lucide-react";
import SafetyGauge from "./SafetyGauge";
import IngredientAccordion, { IngredientAccordionItem } from "./IngredientAccordion";
import type { Ingredient } from "@/types/ingredient";
import { EXTRA_INGREDIENTS_DB, INGREDIENTS_DATA } from '@/data/ingredientsLibrary';
import { normalizeKey } from '@/lib/normalizeKey';
import { AnalysisEngine } from "@/services/AnalysisEngine";
import { Score } from "@/types/analysisTypes";
import { useSettings } from "@/contexts/SettingsContext";
import { ActionableVerdictCard, type VerdictSeverity } from "@/components/GreenScoreCard";
import { triggerHaptic } from "@/utils/haptics";

// Heavy modal (3Dmol / SmilesDrawer) is loaded on demand.
const MoleculeModal = React.lazy(() => import("./MoleculeModal"));

interface ResultsScreenProps {
  productName: string;
  onBack: () => void;
  ingredients: Ingredient[];
}

/* Staggered fade-in for each section */
const sectionVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 80, damping: 20, delay: 0.08 + i * 0.1 },
  }),
};

const ResultsScreen = ({ productName, onBack, ingredients }: ResultsScreenProps) => {
  const [selectedIngredient, setSelectedIngredient] = useState<Ingredient | null>(null);
  const [showExpertMode, setShowExpertMode] = useState(false);

  const { profile, expertMode } = useSettings();

  React.useEffect(() => {
    // Expert details are shown only when SettingsContext expertMode is enabled.
    setShowExpertMode(!!expertMode);
  }, [expertMode]);

  const mapSafetyToNumber = (s: any) => {
    if (typeof s === "number") return s;
    if (s === "safe") return 9;
    if (s === "moderate") return 5;
    return 3;
  };

  const getScore = (i: Ingredient) =>
    typeof i.safety_score === "number" ? i.safety_score : mapSafetyToNumber(i.safety);

  const scoreToEngine = (s: number): Score => {
    if (s >= 8) return Score.GREEN;
    if (s >= 4) return Score.YELLOW;
    return Score.RED;
  };

  const analysis = React.useMemo(() => {
    const engineInputs = ingredients.map((ing) => {
      const safetyNum = getScore(ing);
      return {
        id: ing.name,
        name: ing.name,
        score: scoreToEngine(safetyNum),
        technical: {
          name: ing.name,
          formula: ing.formula,
          // optional fields may not exist yet in current ingredient data
          molecularWeight: (ing as any).molecularWeight ?? null,
          iupacName: (ing as any).iupacName,
          logP: (ing as any).logP ?? null,
        },
      };
    });

    // profile is included to ensure instant UX refresh when user toggles flags
    return AnalysisEngine.analyze(engineInputs, profile);
  }, [ingredients, profile]);

  // Haptic feedback: short vibration when analysis results are ready.
  React.useEffect(() => {
    triggerHaptic();
  }, [analysis.productScore]);

  // Verdict comes directly from the engine (short + profile-aware with veto).
  const severity: VerdictSeverity = analysis.verdictSeverity as VerdictSeverity;

  // Use centralized scoring function
  // Always use the profile-aware productScore computed by AnalysisEngine.
  // (The legacy "score" prop comes from ingredientService and is not profile-aware.)
  const overallScore = analysis.productScore;

  const naturalCount = analysis.results.filter((r) => r.finalScore === Score.GREEN).length;
  const syntheticCount = analysis.results.filter((r) => r.finalScore === Score.YELLOW).length;
  const riskCount = analysis.results.filter((r) => r.finalScore === Score.RED).length;

  const actionableVerdictText = analysis.verdict;

  const scoreToSafetyNum = (s: Score) => (s === Score.RED ? 3 : s === Score.YELLOW ? 6 : 9);

  const normalized = (s: string) =>
    (s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9 ]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  const analysisByName = React.useMemo(() => {
    const m = new Map<string, (typeof analysis.results)[number]>();
    for (const r of analysis.results) m.set(normalized(r.name), r);
    return m;
  }, [analysis.results]);

  const displayIngredients: IngredientAccordionItem[] = React.useMemo(() => {
    const withAnalysis = ingredients.map((ing) => {
      const r = analysisByName.get(normalized(ing.name));
      if (!r) return ing as IngredientAccordionItem;
      return {
        ...ing,
        safety_score: scoreToSafetyNum(r.finalScore),
        analysisReason: r.reason,
        benefit: r.benefit,
        expertNote: r.expertNote,
      } as IngredientAccordionItem;
    });

    // Sort rule (high risk first):
    // 1) Critical veto ingredients: analysisReason (veto) first.
    // 2) Red (1-3): safety_score <= 3
    // 3) Yellow (4-7)
    // 4) Green (>=8)
    // Keep accordion animations smooth by using a stable sort and deterministic tie-breakers.
    const originalIndex = new Map<string, number>();
    withAnalysis.forEach((ing, idx) => originalIndex.set(ing.name, idx));

    const rank = (ing: IngredientAccordionItem) => {
      const s = getScore(ing);
      // Critical veto ingredients (e.g. allergy/pregnancy-driven veto) must be forced to head.
      const hasVeto = !!ing.analysisReason || !!ing.is_endocrine_disruptor;
      if (hasVeto) return 0;
      // Then by safety score bucket.
      if (s <= 3) return 1; // red
      if (s <= 7) return 2; // yellow
      return 3; // green
    };

    return [...withAnalysis].sort((a, b) => {
      const ra = rank(a);
      const rb = rank(b);
      if (ra !== rb) return ra - rb;
      // Deterministic tie-breakers
      const ia = originalIndex.get(a.name) ?? 0;
      const ib = originalIndex.get(b.name) ?? 0;
      if (ia !== ib) return ia - ib;
      return a.name.localeCompare(b.name);
    });
  }, [ingredients, analysisByName]);

  const stats = [
    // Keep semantic safety colors stable in Expert Mode.
    // Do NOT use `text-primary` here because expert-mode remaps CSS variables to blue.
    { icon: Leaf, label: "ingrediente naturale", count: naturalCount, color: "text-emerald-500" },
    { icon: FlaskConical, label: "ingrediente sintetice", count: syntheticCount, color: "text-yellow-400" },
    { icon: AlertTriangle, label: "ingrediente de risc", count: riskCount, color: "text-destructive" },
  ];

  // Fetch 3D data and description when clicked
  const handleIngredientClick = async (ingredient: Ingredient) => {
    setSelectedIngredient({ ...ingredient });
    try {
      if (!ingredient?.name) return;
      const key = normalizeKey(ingredient.name);

      // Local DB first. DB keys are underscore-separated (e.g. "salicylic_acid"),
      // while normalizeKey produces space-separated keys, so we match both ways.
      const dbKey = Object.keys(EXTRA_INGREDIENTS_DB).find(
        (k) => normalizeKey(k) === key || normalizeKey(k).includes(key) || key.includes(normalizeKey(k)),
      );
      const local =
        (dbKey ? EXTRA_INGREDIENTS_DB[dbKey] : undefined) ||
        INGREDIENTS_DATA.find((i) => normalizeKey(i.name) === key);
      if (local) {
        // Handle different types of objects in EXTRA_INGREDIENTS_DB and INGREDIENTS_DATA
        const sdf = (local as any).sdf_3d_data || "";
        const desc = (local as any).description || "";
        const score = (local as any).safety_score || null;
        setSelectedIngredient((prev) => ({ ...(prev || {}), sdf_3d_data: sdf, description: desc, safety_score: score }));
      }
    } catch (e) {
      console.warn('Ingredient fetch failed', e);
    }
  };

  // Ambient glow color tied to overall score (per design brief)
  const glowColor =
    overallScore > 70
      ? "hsla(153, 100%, 50%, 0.30)"
      : overallScore >= 40
        ? "hsla(30, 100%, 50%, 0.28)"
        : "hsla(0, 84%, 60%, 0.28)";

  return (
    <motion.div
      className="relative min-h-screen pb-28 lg:pb-8 overflow-x-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, x: -30 }}
      transition={{ type: "spring", stiffness: 100, damping: 20 }}
    >
      {/* Ambient ambient-glow blur — dynamic colour */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[640px] h-[640px] rounded-full blur-[120px] opacity-60"
        style={{ background: glowColor }}
      />

      {/* Header */}
      <motion.div
        className="relative flex items-center gap-3 px-5 lg:px-6 pt-4 lg:pt-6 pb-3 lg:pb-4"
        custom={0}
        initial="hidden"
        animate="visible"
        variants={sectionVariants}
      >
        <button
          onClick={onBack}
          className="min-w-[48px] min-h-[48px] rounded-xl glass edge-light flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-white/[0.06] active:scale-90 active:opacity-70 transition-all duration-200"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 text-center">
          <h2 className="font-display font-bold text-xl text-foreground tracking-tight">
            {productName || "Rezultat Scanare"}
          </h2>
          <p className="text-[13px] uppercase tracking-[0.18em] text-muted-foreground/70 mt-0.5">
            {ingredients.length} ingrediente analizate
          </p>
        </div>
      </motion.div>

      {/* Mobile: single-column stack. Desktop: grid with left score column + right ingredients list. */}
      <div className="relative px-5 lg:px-6 lg:max-w-5xl lg:mx-auto grid grid-cols-1 lg:grid-cols-[320px,1fr] gap-5 lg:gap-7">
        {/* Left column: fixed-ish width score + stats */}
        <div className="space-y-4">
          <motion.div
            className="glass-strong rounded-3xl p-6 lg:p-8 edge-light flex flex-col items-center"
            custom={1}
            initial="hidden"
            animate="visible"
            variants={sectionVariants}
          >
            <h3 className="label-eyebrow mb-4 lg:mb-6 text-bio-gradient">
              Scor de Siguranță
            </h3>
            <SafetyGauge score={overallScore} />
          </motion.div>

          <motion.div
            className="grid grid-cols-3 gap-2 lg:gap-3"
            custom={2}
            initial="hidden"
            animate="visible"
            variants={sectionVariants}
          >
            {stats.map((stat) => (
              <motion.div
                key={stat.label}
                whileHover={{ y: -2 }}
                transition={{ type: "spring", stiffness: 300, damping: 22 }}
                className="glass edge-light rounded-2xl p-3.5 lg:p-4 flex flex-col items-center text-center gap-1"
              >
                <stat.icon className={`w-5 h-5 ${stat.color}`} />
                <span className={`tech-num text-2xl lg:text-3xl font-display font-bold ${stat.color}`}>
                  {stat.count}
                </span>
                <span className="text-[11px] uppercase tracking-wider text-muted-foreground/80 leading-tight">
                  {stat.label}
                </span>
              </motion.div>
            ))}
          </motion.div>


          {/* Actionable verdict (dynamic, profile-aware) */}
          <div className="mt-2">
            <ActionableVerdictCard severity={severity} text={actionableVerdictText} />
          </div>

          {/* Conflicts / Negative synergies */}
          {analysis.synergies.length > 0 && (
            <motion.div
              className="glass-strong rounded-3xl p-5 lg:p-6 edge-light border border-destructive/20 bg-destructive/5"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <h3 className="label-eyebrow mb-3">
                Conflict de Active
              </h3>
              <div className="space-y-3">
                {analysis.synergies.map((s) => (
                  <div key={s.conflictId} className="p-4 rounded-2xl bg-white/[0.04] border border-white/10">
                    <p className="label-eyebrow mb-1">{s.conflictId}</p>
                    <p className="text-sm text-foreground/90 leading-relaxed">{s.conflictMessage}</p>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </div>

        {/* Right column: Ingredients */}
        <div className="min-w-0">
          <motion.h3
            className="label-eyebrow mb-3 lg:mb-4"
            custom={4}
            initial="hidden"
            animate="visible"
            variants={sectionVariants}
          >
            Detalii Ingrediente
          </motion.h3>
          <div className="space-y-3 lg:space-y-3.5">
            {displayIngredients.map((ingredient, i) => (
              <IngredientAccordion
                key={ingredient.name}
                ingredient={ingredient}
                index={i}
                expertMode={expertMode}
                showExpertMode={showExpertMode}
                onView3D={(ing) => handleIngredientClick(ing)}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Molecule modal (The new robust one) */}
      {selectedIngredient && (
        <React.Suspense fallback={null}>
          <MoleculeModal
            ingredient={selectedIngredient}
            open={!!selectedIngredient}
            onClose={() => setSelectedIngredient(null)}
            isExpertMode={!!expertMode}
          />
        </React.Suspense>
      )}
    </motion.div>
  );
};

export default ResultsScreen;
