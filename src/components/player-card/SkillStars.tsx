import { Star } from "lucide-react";
import type { StarState } from "@/types/player-card";
import { cn } from "@/lib/utils";

const starClasses: Record<StarState, string> = {
  disabled: "fill-transparent stroke-current opacity-20",
  empty: "fill-transparent stroke-current opacity-45",
  filled: "fill-current stroke-current",
  veteran: "fill-white/25 stroke-white/50",
};

export function SkillStars({
  className,
  label,
  size = "md",
  states,
  wrap = false,
}: {
  className?: string;
  label: string;
  size?: "2xs" | "xs" | "sm" | "md";
  states: StarState[];
  wrap?: boolean;
}) {
  const iconSize = {
    md: "h-[18px] w-[18px]",
    sm: "h-[14px] w-[14px]",
    xs: "h-[11px] w-[11px]",
    "2xs": "h-[9px] w-[9px]",
  }[size];

  return (
    <div className={className}>
      <span className="sr-only">{label}</span>
      <div
        className={cn("flex items-center justify-center", size === "2xs" ? "gap-px" : "gap-0.5", wrap ? "flex-wrap" : "", size === "md" ? "min-h-5" : size === "2xs" ? "" : "min-h-4")}
        aria-label={`${label}: ${states.join(", ")}`}
      >
        {states.map((state, index) => (
          <Star className={cn("shrink-0", iconSize, starClasses[state])} key={`${state}-${index}`} strokeWidth={2.2} aria-hidden />
        ))}
      </div>
    </div>
  );
}
