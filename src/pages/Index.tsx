import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import HomeScreen from "@/components/HomeScreen";
import ResultsScreen from "@/components/ResultsScreen";
import { analyzeIngredientWithAIAndSave, analyzeIngredientsWithCache, type AIIngredient } from "@/services/ingredientService";
import { scanFileForIngredientNamesWithOCR } from "@/services/visionService";
import { useToast } from "@/hooks/use-toast";
import IngredientSkeleton from "@/components/IngredientSkeleton";
import { useSettings } from "@/contexts/SettingsContext";

const Index = () => {
  const [view, setView] = useState<"home" | "results">("home");
  const [productName, setProductName] = useState("");
  const { profile } = useSettings();

  const [ingredients, setIngredients] = useState<AIIngredient[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loaderMessage, setLoaderMessage] = useState<string>("Citim eticheta produsului...");

  const { toast } = useToast();

  // Unified handler: accepts either a manual query string or an uploaded File
  const handleScan = async (input?: string | File) => {
    setIsLoading(true);
    // Only navigate to the results screen when we actually produced data.
    let hasResults = false;
    try {
      // If input is a File, run OCR first
      if (input instanceof File) {
        setProductName(input.name || "Scanned Product");
        // Phase 1
        setLoaderMessage("Citim eticheta produsului...");

        // PASUL A: OCR (text) + extrage nume de ingrediente
        const { ingredientNames: names, ocrText } = await scanFileForIngredientNamesWithOCR(input);

        if (names.length === 0) {
          toast({ title: "Nu am găsit ingrediente în această poză.", variant: "destructive" });
          setIngredients([]);
          return;
        }

        // Phase 2 (OCR-driven AI)
        setLoaderMessage("Verificăm baza de date cu AI...");
        const analyzedIngredients = await analyzeIngredientsWithCache(names, ocrText, profile);

        // Phase 3
        setLoaderMessage("Acum le punem în ordine pentru tine...");
        // PASUL C: Trimite rezultatele către starea aplicației
        setIngredients(analyzedIngredients);
        toast({ title: `Am analizat ${analyzedIngredients.length} ingrediente!`});
        hasResults = true;
      } else {
        // Treat input as a manual search query — use hybrid cache + AI flow
        const q = (typeof input === "string" && input.trim()) || "Sample Product";
        setProductName(q);
        try {
          setLoaderMessage("Analizăm ingredientul...");
          const ai = await analyzeIngredientWithAIAndSave(q, profile);
          setIngredients([ai]);
          hasResults = true;
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          console.error("Manual scan failed:", e);
          setIngredients([]);
          toast({ title: "Nu am putut analiza acest ingredient.", description: msg.slice(0, 300), variant: "destructive" });
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error("[handleScan] failed:", e);
      setIngredients([]);
      toast({
        title: "Analiza a eșuat",
        description: msg.slice(0, 300),
        variant: "destructive",
      });
    } finally {
      // keep a short delay to smooth transition
      setTimeout(() => {
        setIsLoading(false);
        // Stay on the home screen when nothing was produced.
        setView(hasResults ? "results" : "home");
        // reset loader message for next time
        setLoaderMessage("Citim eticheta produsului...");
      }, 400);
    }
  };

  // Note: file scanning is handled via the unified handleScan(File) above.

  const handleBack = () => {
    setView("home");
  };

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      {/* Loading overlay */}
      <AnimatePresence>
        {isLoading && (
          <motion.div
            className="fixed inset-0 z-[999] flex flex-col items-center justify-start pt-24 lg:pt-32 bg-background/95 backdrop-blur-2xl overflow-y-auto px-5"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <motion.p
              className="mb-6 text-primary font-display font-bold tracking-[0.3em] text-sm uppercase text-center"
              animate={{ opacity: [0.4, 1, 0.4] }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            >
              {loaderMessage}
            </motion.p>
            <div className="w-full max-w-lg">
              <IngredientSkeleton count={4} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence mode="wait">
        {view === "home" && (
          <HomeScreen onScan={handleScan} />
        )}
        {view === "results" && (
          <ResultsScreen productName={productName} onBack={handleBack} ingredients={ingredients} />
        )}
      </AnimatePresence>
    </div>
  );
};

export default Index;
