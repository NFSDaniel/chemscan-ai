import { Leaf } from "lucide-react";

export interface GreenImpactScoreWidgetProps {
  score: number; // 1-10
}

function clampScore(v: number) {
  if (!Number.isFinite(v)) return 5;
  return Math.max(1, Math.min(10, Math.round(v)));
}

export default function GreenImpactScoreWidget({ score }: GreenImpactScoreWidgetProps) {
  const s = clampScore(score);
  const percent = (s / 10) * 100;

  const variant = s > 7
    ? {
        bar: "bg-emerald-500",
        text: "text-emerald-500",
        label: "Biodegradabil / Sustenabil",
      }
    : s < 4
      ? {
          bar: "bg-destructive",
          text: "text-destructive",
          label: "Persistență ridicată / Poluant",
        }
      : {
          bar: "bg-yellow-500",
          text: "text-yellow-400",
          label: "Impact moderat",
        };

  return (
    <div className="rounded-xl glass edge-light border border-white/10 px-3 py-2">
      <div className="flex items-center gap-2">
        <div className={`p-1.5 rounded-full glass border border-white/10 ${variant.text}`}>
          <Leaf className="w-3.5 h-3.5" />
        </div>
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80">
              Green Score (Impact Mediu)
            </span>
            <span className={`ml-auto text-[12px] font-extrabold ${variant.text}`}>{s}/10</span>
          </div>
          <div className="mt-1 h-2 w-[160px] max-w-[48vw] rounded-full bg-white/5 overflow-hidden border border-white/10">
            <div className={`h-full ${variant.bar}`} style={{ width: `${percent}%` }} />
          </div>
          <div className={`mt-1 text-[11px] font-bold ${variant.text} whitespace-nowrap overflow-hidden text-ellipsis`}>
            {variant.label}
          </div>
        </div>
      </div>
    </div>
  );
}

