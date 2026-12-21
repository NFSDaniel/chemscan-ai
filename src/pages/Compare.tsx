import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, Type, Trophy, AlertTriangle, Shield, Beaker, ArrowRight } from "lucide-react";
import { analyzeIngredientsWithCache, AIIngredient } from "@/services/ingredientService";
import { scanFileForIngredientNamesWithOCR } from "@/services/visionService";
import { normalizeKey } from "@/lib/normalizeKey";
import SafetyGauge from "@/components/SafetyGauge";
import { Score } from "@/types/analysisTypes";
import { AnalysisEngine } from "@/services/AnalysisEngine";
import { useSettings } from "@/contexts/SettingsContext";
import { useToast } from "@/hooks/use-toast";

interface ProductData {
  name: string;
  ingredients: Array<AIIngredient & { engineFinalScore?: Score; engineScoreNumber?: number }>;
  avgScore: number;
  loading: boolean;
  verdict: string;
  verdictSeverity: "safe" | "warning" | "critical";
}

const emptyProduct = (): ProductData => ({
  name: "",
  ingredients: [],
  avgScore: 0,
  loading: false,
  verdict: "",
  verdictSeverity: "warning",
});

const engineScoreNumberToUiClass = (scoreNumber: number) => {
  if (scoreNumber >= 75) return "text-primary";
  if (scoreNumber >= 45) return "text-yellow-400";
  return "text-destructive";
};

const mapSafetyScoreToEngineScore = (s: number | undefined): Score => {
  if (typeof s !== "number" || !Number.isFinite(s)) return Score.GREEN;
  if (s >= 8) return Score.GREEN;
  if (s >= 4) return Score.YELLOW;
  return Score.RED;
};

const verdictSeverityToUiBorderClass = (v: ProductData["verdictSeverity"]) => {
  if (v === "safe") return "border-primary";
  if (v === "warning") return "border-yellow-400";
  return "border-destructive";
};

const engineScoreNumberFromFinalScore = (s?: Score) => {
  if (s === Score.GREEN) return 85;
  if (s === Score.YELLOW) return 55;
  if (s === Score.RED) return 20;
  return undefined;
};

const sectionVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.1, type: "spring" as const, stiffness: 80, damping: 18 },
  }),
};

const Compare = () => {
  const { profile } = useSettings();
  const { toast } = useToast();
  const [products, setProducts] = useState<[ProductData, ProductData]>([emptyProduct(), emptyProduct()]);
  const [textInputs, setTextInputs] = useState(["", ""]);
  const [compared, setCompared] = useState(false);

  const updateProduct = (index: 0 | 1, data: Partial<ProductData>) => {
    setProducts((prev) => {
      const next = [...prev] as [ProductData, ProductData];
      next[index] = { ...next[index], ...data };
      return next;
    });
  };

  const handleFileUpload = useCallback(
    async (index: 0 | 1, file: File) => {
      updateProduct(index, { loading: true, name: file.name });

      try {
        // Scan + analyze (ingredients come first; scoring is fully delegated to AnalysisEngine)
        const { ingredientNames: names, ocrText } = await scanFileForIngredientNamesWithOCR(file);
        const analyzedIngredients = await analyzeIngredientsWithCache(names, ocrText, profile);


        const engineInputs = analyzedIngredients.map((ing) => ({
          id: normalizeKey(ing.name),
          name: ing.name,
          score: mapSafetyScoreToEngineScore(ing.safety_score),
          technical: {
            name: ing.name,
            formula: ing.formula,
            molecularWeight: ing.molecularWeight ?? null,
            iupacName: ing.iupacName,
            logP: ing.logP ?? null,
            smiles: ing.smiles ?? null,
            cas: ing.cas ?? null,
          },
        }));

        const out = AnalysisEngine.analyze(engineInputs as any, profile);

        const analysisByNormalizedName = new Map(out.results.map((r) => [normalizeKey(r.name), r] as const));
        const mergedIngredients = analyzedIngredients.map((ing) => {
          const r = analysisByNormalizedName.get(normalizeKey(ing.name));
          const engineFinalScore = r?.finalScore;
          const engineScoreNumber = engineScoreNumberFromFinalScore(engineFinalScore);
          return { ...ing, engineFinalScore, engineScoreNumber };
        });

        updateProduct(index, {
          ingredients: mergedIngredients,
          avgScore: out.productScore,
          verdict: out.verdict,
          verdictSeverity: out.verdictSeverity,
        });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error("Compare handleFileUpload failed:", e);
        toast({ title: "Analiza a eșuat", description: msg.slice(0, 300), variant: "destructive" });
        updateProduct(index, { ingredients: [], avgScore: 0, verdict: "", verdictSeverity: "warning" });
      } finally {
        updateProduct(index, { loading: false });
      }
    },
    [profile]
  );

  const handleTextAnalyze = useCallback(
    async (index: 0 | 1) => {
      const text = textInputs[index];
      if (!text.trim()) return;

      updateProduct(index, { loading: true, name: `Produs ${index + 1}` });

      try {
        const names = text
          .split(/[,;\n]+/)
          .map((s) => s.trim())
          .filter(Boolean);

        const analyzedIngredients = await analyzeIngredientsWithCache(names, undefined, profile);


        const engineInputs = analyzedIngredients.map((ing) => ({
          id: normalizeKey(ing.name),
          name: ing.name,
          score: mapSafetyScoreToEngineScore(ing.safety_score),
          technical: {
            name: ing.name,
            formula: ing.formula,
            molecularWeight: ing.molecularWeight ?? null,
            iupacName: ing.iupacName,
            logP: ing.logP ?? null,
            smiles: ing.smiles ?? null,
            cas: ing.cas ?? null,
          },
        }));

        const out = AnalysisEngine.analyze(engineInputs as any, profile);

        const analysisByNormalizedName = new Map(out.results.map((r) => [normalizeKey(r.name), r] as const));
        const mergedIngredients = analyzedIngredients.map((ing) => {
          const r = analysisByNormalizedName.get(normalizeKey(ing.name));
          const engineFinalScore = r?.finalScore;
          const engineScoreNumber = engineScoreNumberFromFinalScore(engineFinalScore);
          return { ...ing, engineFinalScore, engineScoreNumber };
        });

        updateProduct(index, {
          ingredients: mergedIngredients,
          avgScore: out.productScore,
          verdict: out.verdict,
          verdictSeverity: out.verdictSeverity,
        });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error("Compare handleTextAnalyze failed:", e);
        toast({ title: "Analiza a eșuat", description: msg.slice(0, 300), variant: "destructive" });
        updateProduct(index, { ingredients: [], avgScore: 0, verdict: "", verdictSeverity: "warning" });
      } finally {
        updateProduct(index, { loading: false });
      }
    },
    [textInputs, profile]
  );

  const bothReady = products[0].ingredients.length > 0 && products[1].ingredients.length > 0;

  const handleCompare = () => {
    if (bothReady) setCompared(true);
  };

  const winner = products[0].avgScore >= products[1].avgScore ? 0 : 1;

  // Find common ingredients
  const getCommonNames = () => {
    const namesA = new Set(products[0].ingredients.map((i) => normalizeKey(i.name)));
    const namesB = new Set(products[1].ingredients.map((i) => normalizeKey(i.name)));
    const common = new Set<string>();
    namesA.forEach((n) => { if (namesB.has(n)) common.add(n); });
    return common;
  };

  return (
    <div className="min-h-screen pb-28 lg:pb-8 lg:pt-20 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <motion.div
          className="text-center mb-8 pt-6"
          custom={0}
          variants={sectionVariants}
          initial="hidden"
          animate="visible"
        >
          <h1 className="text-2xl lg:text-3xl font-display font-bold text-foreground">
            Compară <span className="text-gradient">produse</span>
          </h1>
          <p className="text-muted-foreground text-sm mt-2">
            Analizează două produse și vezi care e mai sigur
          </p>
        </motion.div>

        {/* Two panels */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
          {([0, 1] as const).map((idx) => (
            <motion.div
              key={idx}
              custom={idx + 1}
              variants={sectionVariants}
              initial="hidden"
              animate="visible"
              className="glass rounded-2xl p-5 flex flex-col gap-4"
            >
              <h2 className="font-display font-semibold text-foreground text-lg flex items-center gap-2">
                <Beaker className="w-5 h-5 text-primary" />
                Produs {idx + 1}
                {compared && idx === winner && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 300, delay: 0.3 }}
                    className="ml-auto"
                  >
                    <Trophy className="w-5 h-5 text-yellow-400" />
                  </motion.span>
                )}
              </h2>

              {/* Upload area */}
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-border rounded-xl p-6 cursor-pointer hover:border-primary/40 transition-colors min-h-[100px]">
                <Upload className="w-8 h-8 text-muted-foreground mb-2" />
                <span className="text-sm text-muted-foreground">Încarcă fotografie</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileUpload(idx, file);
                  }}
                />
              </label>

              {/* Text input */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Type className="w-3.5 h-3.5" />
                  sau scrie ingredientele manual
                </div>
                <textarea
                  className="w-full bg-background/50 border border-border rounded-xl p-3 text-sm text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-2 focus:ring-primary/30 min-h-[80px]"
                  placeholder="ex: Water, Glycerin, Sodium Lauryl Sulfate..."
                  value={textInputs[idx]}
                  onChange={(e) => {
                    const next = [...textInputs];
                    next[idx] = e.target.value;
                    setTextInputs(next);
                  }}
                />
                <button
                  onClick={() => handleTextAnalyze(idx)}
                  disabled={products[idx].loading || !textInputs[idx].trim()}
                  className="btn-mobile bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {products[idx].loading ? (
                    <span className="flex items-center justify-center gap-2">
                      <motion.span
                        animate={{ rotate: 360 }}
                        transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                        className="inline-block w-4 h-4 border-2 border-primary border-t-transparent rounded-full"
                      />
                      Analizez...
                    </span>
                  ) : (
                    "Analizează"
                  )}
                </button>
              </div>

              {/* Ingredient count indicator */}
              {products[idx].ingredients.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-2 text-sm text-primary"
                >
                  <Shield className="w-4 h-4" />
                  {products[idx].ingredients.length} ingrediente analizate
                </motion.div>
              )}
            </motion.div>
          ))}
        </div>

        {/* Compare button */}
        <AnimatePresence>
          {bothReady && !compared && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="flex justify-center mb-8"
            >
              <button
                onClick={handleCompare}
                className="btn-mobile max-w-md bg-primary text-primary-foreground rounded-2xl text-lg glow-green flex items-center justify-center gap-3"
              >
                Compară acum
                <ArrowRight className="w-5 h-5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Results */}
        <AnimatePresence>
          {compared && (
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 60, damping: 18 }}
              className="flex flex-col gap-6"
            >
              {/* Safety scores side by side */}
              <div className="glass rounded-2xl p-6">
                <h3 className="font-display font-semibold text-foreground text-center mb-6">
                  Scor de siguranță
                </h3>
                <div className="grid grid-cols-2 gap-4 items-center">
                  {([0, 1] as const).map((idx) => (
                    <motion.div
                      key={idx}
                      className="flex flex-col items-center gap-3"
                      custom={idx}
                      variants={sectionVariants}
                      initial="hidden"
                      animate="visible"
                    >
                      <div className="relative">
                        <SafetyGauge score={products[idx].avgScore} />
                        {idx === winner && (
                          <motion.div
                            initial={{ scale: 0, rotate: -30 }}
                            animate={{ scale: 1, rotate: 0 }}
                            transition={{ type: "spring", stiffness: 200, delay: 0.8 }}
                            className="absolute -top-3 -right-3 bg-yellow-400/20 border border-yellow-400/40 rounded-full p-1.5"
                          >
                            <Trophy className="w-4 h-4 text-yellow-400" />
                          </motion.div>
                        )}
                      </div>
                      <span className="text-sm font-display font-medium text-foreground text-center truncate max-w-full px-2">
                        {products[idx].name || `Produs ${idx + 1}`}
                      </span>
                    </motion.div>
                  ))}
                </div>
              </div>

              {/* Ingredient comparison table */}
              <motion.div
                custom={3}
                variants={sectionVariants}
                initial="hidden"
                animate="visible"
                className="glass rounded-2xl p-5 overflow-hidden"
              >
                <h3 className="font-display font-semibold text-foreground mb-4 flex items-center gap-2">
                  <Beaker className="w-5 h-5 text-primary" />
                  Comparație ingrediente
                </h3>

                <div className="overflow-x-auto -mx-5 px-5">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="text-left py-2 pr-3 text-muted-foreground font-medium">Produs 1</th>
                        <th className="text-center py-2 px-2 text-muted-foreground font-medium">Scor</th>
                        <th className="text-center py-2 px-2 text-muted-foreground font-medium w-8"></th>
                        <th className="text-left py-2 pl-3 text-muted-foreground font-medium">Produs 2</th>
                        <th className="text-center py-2 px-2 text-muted-foreground font-medium">Scor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        const common = getCommonNames();
                        const maxLen = Math.max(products[0].ingredients.length, products[1].ingredients.length);
                        const rows = [];
                        for (let i = 0; i < maxLen; i++) {
                          const a = products[0].ingredients[i];
                          const b = products[1].ingredients[i];
                          const aCommon = a && common.has(normalizeKey(a.name));
                          const bCommon = b && common.has(normalizeKey(b.name));

                          rows.push(
                            <motion.tr
                              key={i}
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: i * 0.04 }}
                              className="border-b border-border/50"
                            >
                              <td className={`py-2.5 pr-3 ${aCommon ? "text-accent font-medium" : "text-foreground"}`}>
                                {a?.name || "—"}
                                {aCommon && <span className="ml-1 text-[10px] text-accent">●</span>}
                              </td>
                               <td className={`text-center py-2.5 px-2 font-mono font-semibold ${a?.engineScoreNumber != null ? engineScoreNumberToUiClass(a.engineScoreNumber) : "text-muted-foreground"}`}>
                                 {a?.engineScoreNumber != null ? a.engineScoreNumber : ""}
                               </td>
                              <td className="text-center py-2.5 px-1">
                                <span className="text-border">│</span>
                              </td>
                              <td className={`py-2.5 pl-3 ${bCommon ? "text-accent font-medium" : "text-foreground"}`}>
                                {b?.name || "—"}
                                {bCommon && <span className="ml-1 text-[10px] text-accent">●</span>}
                              </td>
                                <td className={`text-center py-2.5 px-2 font-mono font-semibold ${b?.engineScoreNumber != null ? engineScoreNumberToUiClass(b.engineScoreNumber) : "text-muted-foreground"}`}>
                                  {b?.engineScoreNumber != null ? b.engineScoreNumber : ""}
                                </td>
                            </motion.tr>
                          );
                        }
                        return rows;
                      })()}
                    </tbody>
                  </table>
                </div>

                {getCommonNames().size > 0 && (
                  <p className="text-xs text-accent mt-3 flex items-center gap-1.5">
                    <span>●</span> Ingrediente comune evidențiate
                  </p>
                )}
              </motion.div>

              {/* Verdict */}
              <motion.div
                custom={4}
                variants={sectionVariants}
                initial="hidden"
                animate="visible"
                className={`glass rounded-2xl p-5 border-l-4 ${verdictSeverityToUiBorderClass(products[winner].verdictSeverity)}`}
              >
                <h3 className="font-display font-semibold text-foreground mb-2 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-primary" />
                  Verdictul chimistului
                </h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{products[winner].verdict}</p>
              </motion.div>

              {/* Reset */}
              <motion.div custom={5} variants={sectionVariants} initial="hidden" animate="visible" className="flex justify-center pb-4">
                <button
                  onClick={() => {
                    setProducts([emptyProduct(), emptyProduct()]);
                    setTextInputs(["", ""]);
                    setCompared(false);
                  }}
                  className="btn-mobile max-w-xs bg-muted/30 text-muted-foreground border border-border rounded-2xl"
                >
                  Compară alte produse
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default Compare;
