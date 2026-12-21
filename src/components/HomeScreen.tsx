import { motion } from "framer-motion";
import { ScanLine } from "lucide-react";
import { useState, useEffect, useRef, ChangeEvent } from "react";
import ParticleField from "./ParticleField";

interface HomeScreenProps {
  onScan: (input?: string | File) => void;
}

const placeholderTexts = [
  "Cauta zahar...",
  "Incearca Acid Citric...",
  "Clorura de Sodiu...",
  "Parabeni...",
  "Retinol...",
  "Acid Hialuronic...",
];

const TYPING_SPEED = 65;
const DELETING_SPEED = 35;
const PAUSE_AFTER_TYPING = 1800;
const PAUSE_AFTER_DELETING = 400;

const useTypewriter = (texts: string[]) => {
  const [displayText, setDisplayText] = useState("");
  const indexRef = useRef(0);
  const charRef = useRef(0);
  const deletingRef = useRef(false);

  useEffect(() => {
    const type = () => {
      const current = texts[indexRef.current];

      if (!deletingRef.current) {
        charRef.current++;
        setDisplayText(current.slice(0, charRef.current));

        if (charRef.current >= current.length) {
          deletingRef.current = true;
          return setTimeout(type, PAUSE_AFTER_TYPING);
        }
        return setTimeout(type, TYPING_SPEED);
      } else {
        charRef.current--;
        setDisplayText(current.slice(0, charRef.current));

        if (charRef.current <= 0) {
          deletingRef.current = false;
          indexRef.current = (indexRef.current + 1) % texts.length;
          return setTimeout(type, PAUSE_AFTER_DELETING);
        }
        return setTimeout(type, DELETING_SPEED);
      }
    };

    const timeout = setTimeout(type, PAUSE_AFTER_DELETING);
    return () => clearTimeout(timeout);
  }, [texts]);

  return displayText;
};

/* Staggered section animation */
const sectionVariants = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 80, damping: 20, delay: 0.1 + i * 0.12 },
  }),
};

const HomeScreen = ({ onScan }: HomeScreenProps) => {
  const [query, setQuery] = useState("");
  const typewriterText = useTypewriter(placeholderTexts);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [showMenu, setShowMenu] = useState(false);

  const handleScan = () => {
    onScan(query || "Sample Product");
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    onScan(f);
    e.currentTarget.value = "";
    setShowMenu(false);
  };

  return (
    <motion.div
      className="flex flex-col items-center justify-center min-h-[80vh] px-5 lg:px-6 pb-28 lg:pb-8"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ type: "spring", stiffness: 100, damping: 20 }}
    >
      <ParticleField />
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] lg:w-[500px] h-[300px] lg:h-[500px] rounded-full bg-primary/5 blur-[100px] lg:blur-[120px] pointer-events-none" />

      {/* Title */}
      <motion.h1
        className="font-display text-4xl lg:text-7xl font-bold text-foreground text-center tracking-tight"
        custom={0}
        initial="hidden"
        animate="visible"
        variants={sectionVariants}
      >
        Chem<span className="text-gradient">Scan</span>
      </motion.h1>

      {/* Subtitle */}
      <motion.p
        className="text-muted-foreground text-center mt-3 lg:mt-4 max-w-xs lg:max-w-md text-base lg:text-lg leading-snug"
        custom={1}
        initial="hidden"
        animate="visible"
        variants={sectionVariants}
      >
        Afla ce conține cu adevărat produsul tău!
      </motion.p>

      {/* Scan Button — pulsing glow every 2s */}
      <motion.button
        onClick={() => setShowMenu((s) => !s)}
        className="mt-10 lg:mt-12 relative w-32 h-32 lg:w-40 lg:h-40 rounded-full bg-primary/10 flex items-center justify-center cursor-pointer group pulse-glow active:scale-95 transition-transform"
        custom={2}
        initial="hidden"
        animate="visible"
        variants={sectionVariants}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.92 }}
      >
        <div className="w-22 h-22 lg:w-28 lg:h-28 rounded-full bg-primary/20 flex items-center justify-center group-hover:bg-primary/30 group-active:bg-primary/35 transition-colors">
          <div className="w-16 h-16 lg:w-20 lg:h-20 rounded-full bg-primary flex items-center justify-center">
            <ScanLine className="w-7 h-7 lg:w-8 lg:h-8 text-primary-foreground" />
          </div>
        </div>
      </motion.button>

      <motion.span
        className="mt-3 lg:mt-4 text-xs lg:text-sm text-muted-foreground font-display uppercase tracking-widest"
        custom={3}
        initial="hidden"
        animate="visible"
        variants={sectionVariants}
      >
        Atinge pentru a scana
      </motion.span>

      <input ref={fileRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />

      {/* Floating menu with backdrop to close when clicking outside */}
      {showMenu && (
        <>
          <div
            className="fixed inset-0 z-20"
            onClick={() => setShowMenu(false)}
            aria-hidden
          />
          <motion.div
            className="absolute z-30 mt-4 flex flex-col items-center w-full max-w-xs px-4"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="glass p-3 rounded-2xl shadow-md flex flex-col gap-2 w-full">
              <button
                onClick={() => { fileRef.current?.click(); setShowMenu(false); }}
                className="btn-mobile bg-primary text-primary-foreground"
              >
                Scanează
              </button>
            </div>
          </motion.div>
        </>
      )}

      {/* Manual Input */}
      <motion.div
        className="mt-8 lg:mt-10 w-full max-w-md px-1"
        custom={4}
        initial="hidden"
        animate="visible"
        variants={sectionVariants}
      >
        <div className="glass rounded-xl edge-light flex items-center overflow-hidden">
          <div className="flex-1 relative">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleScan()}
              className="w-full bg-transparent px-4 lg:px-5 py-4 text-foreground outline-none text-base font-body relative z-10"
            />
            {!query && (
              <div className="absolute inset-0 flex items-center px-4 lg:px-5 pointer-events-none">
                <span className="text-base text-muted-foreground/50">
                  {typewriterText}
                  <span className="inline-block w-[2px] h-[14px] bg-muted-foreground/40 ml-0.5 align-middle animate-pulse" />
                </span>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default HomeScreen;
