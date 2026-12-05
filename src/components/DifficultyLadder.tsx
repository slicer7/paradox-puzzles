import { Link } from "react-router-dom";
import { Brain, Clock } from "lucide-react";
import type { ShopifyProduct } from "@/lib/shopify";
import { DIFFICULTY_LABELS, getDifficulty, getSolveTime, solveTimeLabel } from "@/lib/difficulty";
import { cn } from "@/lib/utils";

/**
 * Every box placed on one 1–5 difficulty scale, so customers can compare at a glance.
 * One row per level (hardest on top); boxes at the same level sit side by side.
 */
export const DifficultyLadder = ({
  products,
  highlightHandle,
  className,
}: {
  products: ShopifyProduct[];
  highlightHandle?: string;
  className?: string;
}) => {
  const rated = products
    .map((p) => ({ p: p.node, d: getDifficulty(p.node.tags), t: getSolveTime(p.node.tags) }))
    .filter((x): x is { p: ShopifyProduct["node"]; d: number; t: number | null } => x.d !== null);

  if (rated.length === 0) return null;

  return (
    <div className={cn("rounded-2xl border border-border/60 bg-card p-4 sm:p-6", className)}>
      <div className="flex items-center gap-2 mb-4">
        <Brain className="w-5 h-5 text-primary" />
        <h3 className="font-display text-lg font-semibold text-foreground">How the puzzles compare</h3>
      </div>
      <ol className="space-y-2">
        {[5, 4, 3, 2, 1].map((level) => {
          const here = rated.filter((r) => r.d === level);
          return (
            <li key={level} className="flex items-center gap-3 min-h-[44px]">
              <div className="w-[104px] sm:w-[132px] flex-shrink-0">
                <div className="flex gap-1 mb-1" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <span
                      key={i}
                      className={cn("h-1.5 flex-1 rounded-full", i <= level ? "bg-primary" : "bg-muted-foreground/20")}
                    />
                  ))}
                </div>
                <span className={cn("font-body text-xs", here.length ? "text-foreground" : "text-muted-foreground/60")}>
                  {level} · {DIFFICULTY_LABELS[level]}
                </span>
              </div>
              <div className="flex flex-wrap gap-2 flex-1 border-l border-border/60 pl-3">
                {here.length === 0 ? (
                  <span className="font-body text-xs text-muted-foreground/40">—</span>
                ) : (
                  here.map(({ p, t }) => {
                    const img = p.images.edges[0]?.node;
                    const active = p.handle === highlightHandle;
                    return (
                      <Link
                        key={p.handle}
                        to={`/product/${p.handle}`}
                        className={cn(
                          "inline-flex items-center gap-2 rounded-full border pl-1 pr-3 py-1 transition-colors",
                          active
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border/60 hover:border-primary/60 text-foreground",
                        )}
                        aria-current={active ? "true" : undefined}
                      >
                        {img && <img src={`${img.url}${img.url.includes("?") ? "&" : "?"}width=64`} alt="" className="w-7 h-7 rounded-full object-cover" loading="lazy" />}
                        <span className="font-body text-sm font-medium">{p.title}</span>
                        {t && (
                          <span className="inline-flex items-center gap-0.5 font-body text-xs text-muted-foreground">
                            <Clock className="w-3 h-3" />
                            {solveTimeLabel(t)}
                          </span>
                        )}
                      </Link>
                    );
                  })
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
