import { AlertTriangle, Leaf } from "lucide-react";
import { motion } from "framer-motion";

interface GreenScoreCardProps {
  score: number;
  biodegradable?: boolean;
}

export type VerdictSeverity = 'safe' | 'warning' | 'critical';

export const ActionableVerdictCard = ({
  severity,
  text,
}: {
  severity: VerdictSeverity;
  text: string;
}) => {
  const variant =
    severity === 'critical'
      ? {
        color: 'text-destructive',
        bg: 'bg-destructive/10',
        border: 'border-destructive/30',
      }
      : severity === 'warning'
        ? {
          color: 'text-yellow-400',
          bg: 'bg-yellow-500/10',
          border: 'border-yellow-500/30',
        }
        : {
          color: 'text-green-500',
          bg: 'bg-green-500/10',
          border: 'border-green-500/30',
        };

  return (
    <motion.div
      className={`rounded-2xl p-5 lg:p-6 border ${variant.bg} ${variant.border} edge-light`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      whileHover={{ scale: 1.02 }}
    >
      <div className="flex items-start gap-3">
        <div
          className={`p-2 rounded-xl glass ${severity === 'critical' ? 'border border-destructive/20' : 'border border-white/10'} `}
        >
          <AlertTriangle className={`w-5 h-5 ${variant.color}`} />
        </div>
        <div>
          <h3 className="font-display text-sm font-semibold text-muted-foreground uppercase tracking-widest mb-2">
            VERDICT
          </h3>
          <p className={`font-display font-bold text-lg lg:text-xl ${variant.color}`}>{text}</p>
        </div>
      </div>
    </motion.div>
  );
};

const GreenScoreCard = ({ score, biodegradable }: GreenScoreCardProps) => {
  const getLeafColor = (s: number) => {
    if (s >= 9) return "text-green-800 shadow-[0_0_10px_rgba(22,101,52,0.4)]"; // Dark Green
    if (s >= 7) return "text-green-500 shadow-[0_0_10px_rgba(34,197,94,0.3)]"; // Light Green
    if (s >= 5) return "text-yellow-500 shadow-[0_0_10px_rgba(234,179,8,0.3)]"; // Yellow
    return "text-amber-900 shadow-[0_0_10px_rgba(120,53,15,0.3)]"; // Brown
  };

  const getLabel = (s: number) => {
    if (s >= 9) return "Eco-Friendly";
    if (s >= 7) return "Sustenabil";
    if (s >= 5) return "Impact Neutru";
    return "Impact Ridicat";
  };

  return (
    <motion.div
      className="flex items-center gap-2 mt-2"
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3 }}
      whileHover={{ scale: 1.02 }}
    >
      <div className={`p-1.5 rounded-full glass border border-white/10 ${getLeafColor(score)}`}>
        <Leaf className="w-4 h-4" />
      </div>
      <div className="flex flex-col">
        <span className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground/70">Eco-Scor</span>
        <div className="flex items-center gap-1.5">
          <span className={`text-xs font-bold ${getLeafColor(score).split(' ')[0]}`}>
            {getLabel(score)} ({score}/10)
          </span>
          {biodegradable && (
            <span className="px-1.5 py-0.5 rounded-full bg-green-500/10 text-green-500 text-[9px] font-bold border border-green-500/20 uppercase">
              Biodegradabil
            </span>
          )}
        </div>
      </div>
    </motion.div>
  );
};

export default GreenScoreCard;
