import { motion, useMotionValue, useTransform, animate } from "framer-motion";
import { useEffect } from "react";

interface SafetyGaugeProps {
  score: number; // 0-100
}

const SafetyGauge = ({ score }: SafetyGaugeProps) => {
  const radius = 80;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference - (score / 100) * circumference;

  const motionScore = useMotionValue(0);
  const displayScore = useTransform(motionScore, (v) => Math.round(v));

  useEffect(() => {
    const controls = animate(motionScore, score, {
      duration: 1.2,
      ease: "easeOut",
      delay: 0.4,
    });
    return controls.stop;
  }, [score]);

  const getColor = (s: number) => {
    // Bands:
    // - < 45 => red (Risc)
    // - 45..65 => yellow/amber (Moderat)
    // - >= 65 => green (Sigur)
    if (s >= 65) return "hsl(153, 100%, 50%)";
    if (s >= 45) return "hsl(50, 100%, 50%)";
    return "hsl(0, 84%, 60%)";
  };

  const getLabel = (s: number) => {
    if (s >= 65) return "Sigur";
    if (s >= 45) return "Moderat";
    return "Risc";
  };

  return (
    <div className="flex flex-col items-center gap-3 lg:gap-4">
      <div className="relative w-44 h-44 lg:w-52 lg:h-52">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 200 200">
          <circle
            cx="100"
            cy="100"
            r={radius}
            fill="none"
            stroke="hsla(0, 0%, 100%, 0.06)"
            strokeWidth="8"
          />
          <motion.circle
            cx="100"
            cy="100"
            r={radius}
            fill="none"
            stroke={getColor(score)}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: targetOffset }}
            transition={{ duration: 1.2, ease: "easeOut", delay: 0.4 }}
            style={{ filter: `drop-shadow(0 0 12px ${getColor(score)}66)` }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.span
            className="text-4xl lg:text-5xl font-display font-bold"
            style={{ color: getColor(score) }}
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", stiffness: 100, delay: 0.5 }}
          >
            <motion.span>{displayScore}</motion.span>
          </motion.span>
          <span className="text-sm text-muted-foreground font-body mt-0.5 lg:mt-1">/ 100</span>
        </div>
      </div>
      <motion.span
        className="text-sm font-display font-semibold tracking-widest uppercase"
        style={{ color: getColor(score) }}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 100, delay: 0.7 }}
      >
        {getLabel(score)}
      </motion.span>
    </div>
  );
};

export default SafetyGauge;
