import { motion } from "framer-motion";

interface Props {
  count?: number;
}

const ShimmerBar = ({ width = "100%", height = 12 }: { width?: string; height?: number }) => (
  <div
    className="relative overflow-hidden rounded-full bg-white/5"
    style={{ width, height }}
  >
    <motion.div
      className="absolute inset-0"
      style={{
        background:
          "linear-gradient(90deg, transparent 0%, hsla(0,0%,100%,0.08) 50%, transparent 100%)",
      }}
      animate={{ x: ["-100%", "200%"] }}
      transition={{ duration: 1.6, repeat: Infinity, ease: "linear" }}
    />
  </div>
);

const IngredientSkeleton = ({ count = 4 }: Props) => {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Se încarcă ingredientele">
      {Array.from({ length: count }).map((_, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.08 }}
          className="rounded-3xl bg-white/5 dark:bg-black/40 backdrop-blur-xl border border-white/10 p-4 flex items-center gap-3 min-h-[72px]"
        >
          <div className="w-3 h-3 rounded-full bg-white/10" />
          <div className="flex-1 space-y-2">
            <ShimmerBar width="60%" height={14} />
            <ShimmerBar width="40%" height={10} />
          </div>
          <ShimmerBar width="48px" height={28} />
        </motion.div>
      ))}
    </div>
  );
};

export default IngredientSkeleton;
