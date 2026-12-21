import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { FlaskConical, Droplets, Atom, Pill, SprayCan, IceCreamCone, Lightbulb, RefreshCw } from "lucide-react";

interface ChemFact {
  icon: string;
  title: string;
  frontText: string;
  backExplanation: string;
}

const fallbackFacts: ChemFact[] = [
  { icon: "ice-cream", title: "Înghețată și vopsea de păr", frontText: "Același conservant din înghețată se găsește în vopsea de păr.", backExplanation: "Propilenglicolul (E1520) este folosit ca emulsifiant în înghețată și ca solvent în vopselele de păr. Este considerat sigur în concentrații mici, dar prezența lui în ambele produse surprinde mereu consumatorii." },
  { icon: "droplet", title: "Parfumul și balena", frontText: "Parfumul tău preferat conține un compus găsit în vomă de balenă.", backExplanation: "Ambra cenușie (ambergris) a fost folosită secole în parfumerie ca fixator de aromă. Deși astăzi se folosesc variante sintetice, ambroxanul reproduce exact molecula naturală produsă în tractul digestiv al cașaloților." },
  { icon: "atom", title: "Pasta de dinți și nisipul", frontText: "Pasta de dinți conține același abraziv ca și nisipul.", backExplanation: "Silica hidratată (SiO₂) este principalul abraziv din pasta de dinți. Este aceeași substanță chimică din care e format nisipul, dar măcinată la dimensiuni microscopice pentru a curăța smalțul fără a-l deteriora." },
  { icon: "flask", title: "Rujul și solzii de pește", frontText: "Multe rujuri conțin solzi de pește pentru strălucire.", backExplanation: "Guanina, un cristal extras din solzii de pește, este folosită în cosmetice pentru efectul său sidefat. Acest compus organic creează reflexii de lumină similare perlelor naturale și este listat ca CI 75170." },
  { icon: "spray", title: "Deodorantul și rachetele", frontText: "Aluminiul din deodorant se folosește și în combustibilul pentru rachete.", backExplanation: "Clorohidratul de aluminiu blochează porii sudoripari, iar aluminiul pur în formă de pulbere este un component al combustibilului solid pentru rachete. Același element, două utilizări radical diferite." },
  { icon: "pill", title: "Aspirina și scoarța de salcie", frontText: "Aspirina este o versiune sintetică a unui remediu vechi de 3500 de ani.", backExplanation: "Acidul acetilsalicilic din aspirină este derivat din salicină, un compus natural din scoarța de salcie. Egiptenii antici foloseau infuzii de scoarță de salcie pentru durere, fără să cunoască chimia din spatele remediului." },
];

const iconMap: Record<string, React.ElementType> = {
  flask: FlaskConical, droplet: Droplets, atom: Atom, pill: Pill, spray: SprayCan, "ice-cream": IceCreamCone,
};

// Shuffle helper so the "refresh" button still rotates facts when the remote
// service is unavailable (keeps the feature useful offline).
const shuffle = <T,>(arr: T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const cardVariants = {
  hidden: { opacity: 0, y: 40 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { type: "spring" as const, stiffness: 80, damping: 20, delay: 0.08 * i },
  }),
};

function FlipCard({ fact, index }: { fact: ChemFact; index: number }) {
  const [flipped, setFlipped] = useState(false);
  const Icon = iconMap[fact.icon] || Lightbulb;

  return (
    <motion.div
      className="perspective-[800px] h-[280px] cursor-pointer"
      custom={index}
      initial="hidden"
      animate="visible"
      variants={cardVariants}
      onClick={() => setFlipped(!flipped)}
      onHoverStart={() => setFlipped(true)}
      onHoverEnd={() => setFlipped(false)}
    >
      <motion.div
        className="relative w-full h-full"
        style={{ transformStyle: "preserve-3d" }}
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ duration: 0.6, type: "spring", stiffness: 200, damping: 25 }}
      >
        {/* Front */}
        <div
          className="absolute inset-0 rounded-2xl p-5 flex flex-col items-center justify-center text-center gap-3 border border-border/50"
          style={{ backfaceVisibility: "hidden", background: "var(--glass-bg)", boxShadow: "var(--glow-green)" }}
        >
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
            <Icon className="w-6 h-6 text-primary" />
          </div>
          <h3 className="font-display font-bold text-foreground text-base tracking-wide">{fact.title}</h3>
          <p className="text-muted-foreground text-base leading-relaxed">{fact.frontText}</p>
          <span className="text-sm text-primary/50 mt-auto">Atinge pentru detalii →</span>
        </div>

        {/* Back */}
        <div
          className="absolute inset-0 rounded-2xl p-5 flex flex-col items-center justify-center text-center gap-3 border border-primary/20"
          style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)", background: "linear-gradient(135deg, hsl(var(--card)) 0%, hsl(153 30% 8%) 100%)" }}
        >
          <Atom className="w-5 h-5 text-primary/60" />
          <h4 className="font-bold text-primary text-sm uppercase tracking-[0.15em]">Explicația chimică</h4>
          <p className="text-foreground/80 text-base leading-relaxed">{fact.backExplanation}</p>
        </div>
      </motion.div>
    </motion.div>
  );
}

const DidYouKnow = () => {
  const [facts, setFacts] = useState<ChemFact[]>(fallbackFacts);

  useEffect(() => { setFacts(shuffle(fallbackFacts)); }, []);

  return (
    <div className="min-h-screen bg-background pb-28 lg:pb-8 pt-6 px-5 lg:px-6">
      <motion.div className="max-w-3xl mx-auto" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <motion.div
          className="flex items-center justify-between mb-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <div>
            <h1 className="text-2xl font-bold text-foreground font-display tracking-tight flex items-center gap-2">
              <Lightbulb className="w-6 h-6 text-primary" />
              Știai că?
            </h1>
            <p className="text-muted-foreground text-base mt-1">Chimie fascinantă în produsele de zi cu zi</p>
          </div>
          <button
            onClick={() => setFacts(shuffle(fallbackFacts))}
            className="min-w-[48px] min-h-[48px] rounded-xl bg-primary/10 text-primary hover:bg-primary/20 transition-colors flex items-center justify-center"
            aria-label="Amestecă faptele"
          >
            <RefreshCw className="w-5 h-5" />
          </button>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {facts.map((fact, i) => (
            <FlipCard key={`${fact.title}-${i}`} fact={fact} index={i} />
          ))}
        </div>
      </motion.div>
    </div>
  );
};

export default DidYouKnow;
