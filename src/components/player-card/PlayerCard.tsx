import { Circle, Square, Triangle } from "lucide-react";
import type { CSSProperties } from "react";
import { PlayerArt } from "@/components/game/art/game-art";
import { ChemistryLinks } from "@/components/player-card/ChemistryLinks";
import { MarketValues } from "@/components/player-card/MarketValues";
import { SkillStars } from "@/components/player-card/SkillStars";
import { cn } from "@/lib/utils";
import {
  getCardSkillRating,
  getPositionAccent,
  getPositionLabel,
  getSkillStarStates,
  type PlayerCardArchetype,
  type PlayerCardData,
} from "@/types/player-card";

type PlayerCardVariant = "draft" | "lineup";

type PlayerCardProps = {
  disabled?: boolean;
  player: PlayerCardData;
  selected?: boolean;
  showArchetypes?: boolean;
  variant?: PlayerCardVariant;
};

/** From this rating on a card gets the golden frame. */
const STAR_PLAYER_RATING = 5;

export function PlayerCard({ variant = "draft", ...props }: PlayerCardProps) {
  return variant === "lineup" ? <LineupPlayerCard {...props} /> : <DraftPlayerCard {...props} />;
}

/** On the pitch there is room for one name only. */
function getSurname(name: string) {
  return name.trim().split(/\s+/).slice(1).join(" ") || name;
}

function getCardStyle(player: PlayerCardData) {
  const gold = getCardSkillRating(player) >= STAR_PLAYER_RATING;
  const accent = getPositionAccent(player);
  return {
    "--pc": accent,
    background: `radial-gradient(circle at 68% 26%, color-mix(in srgb, ${accent} 58%, transparent), transparent 62%), linear-gradient(165deg, color-mix(in srgb, ${accent} 34%, #0b1713), #0a1411 70%)`,
    borderColor: gold ? "#f5c26b" : `color-mix(in srgb, ${accent} 55%, #0b1713)`,
    boxShadow: gold ? "0 0 0 1px rgb(245 194 107 / 0.45), 0 6px 22px -6px rgb(245 194 107 / 0.45)" : undefined,
  } as CSSProperties;
}

/** Collector's card: rating and position on the left, portrait on the right, name plate below. */
function DraftPlayerCard({ disabled = false, player, selected = false, showArchetypes = true }: Omit<PlayerCardProps, "variant">) {
  const role = player.role ?? getPositionLabel(player.positions);
  return (
    <article
      className={cn(
        "group/card relative isolate mx-auto flex min-h-[256px] w-full max-w-[250px] flex-col overflow-hidden rounded-xl border text-white transition duration-200",
        selected ? "ring-2 ring-[var(--sc-lime)]" : "",
        disabled ? "opacity-50 grayscale" : "hover:-translate-y-0.5",
      )}
      style={getCardStyle(player)}
    >
      <div className="pointer-events-none absolute inset-0 -z-10 opacity-[0.09]" style={{ background: "repeating-linear-gradient(115deg, #fff 0 1px, transparent 1px 14px)" }} />
      <PlayerArt
        className="pointer-events-none absolute right-0 top-3 -z-10 h-[112px] w-[90px] sm:h-[142px] sm:w-[114px] rounded-none bg-transparent transition duration-300 group-hover/card:scale-105 sm:right-3"
        name={player.name}
        position={player.position}
        sizes="128px"
      />
      <ChemistryLinks enabled={player.chemistry.left} side="left" />
      <ChemistryLinks enabled={player.chemistry.right} side="right" />

      <div className={cn("p-3 pb-0", player.chemistry.left ? "pl-7" : "")}>
        <p className="sc-num text-[40px] font-black leading-none drop-shadow-[0_2px_6px_rgb(0_0_0/0.6)]">{getCardSkillRating(player)}</p>
        <p className="mt-1 text-xs font-black tracking-wide text-[var(--pc)]">{getPositionLabel(player.positions)}</p>
        <ArchetypeBadges player={player} show={showArchetypes} />
      </div>

      <div className={cn("mt-auto bg-gradient-to-t from-[#07100d] via-[#07100d]/92 to-transparent px-3 pb-3 pt-9", player.chemistry.left ? "pl-7" : "", player.chemistry.right ? "pr-7" : "")}>
        <p className="line-clamp-2 break-words text-[15px] font-extrabold leading-tight" title={player.name}>{player.name}</p>
        <p className="mt-0.5 truncate text-xs text-zinc-300" title={role}>{role}</p>
        <SkillStars className="mt-1.5 text-[#ffd36e] [&>div]:justify-start" label="Skill" size="sm" states={getSkillStarStates(player)} />
        <MarketValues compact market={player.market} />
      </div>
    </article>
  );
}

function LineupPlayerCard({ disabled = false, player, selected = false, showArchetypes = true }: Omit<PlayerCardProps, "variant">) {
  return (
    <article
      className={cn(
        "relative isolate flex aspect-[4/5] min-h-[86px] w-full min-w-[68px] flex-col justify-between overflow-hidden rounded-lg border text-center text-white shadow-lg shadow-black/40",
        selected ? "ring-2 ring-white/80" : "",
        disabled ? "opacity-45 grayscale" : "",
      )}
      style={getCardStyle(player)}
    >
      <PlayerArt className="pointer-events-none absolute left-1/2 top-1 -z-10 h-[74%] w-[74%] -translate-x-1/2 rounded-none bg-transparent" name={player.name} position={player.position} />
      <ChemistryLinks enabled={player.chemistry.left} side="left" size="sm" />
      <ChemistryLinks enabled={player.chemistry.right} side="right" size="sm" />
      <div className="flex items-start justify-between gap-1 px-1.5 pt-1 text-[10px] font-black drop-shadow-[0_1px_3px_rgb(0_0_0/0.9)]">
        <span className="text-[var(--pc)]">{getPositionLabel(player.positions)}</span>
        <span className="sc-num text-base leading-none">{getCardSkillRating(player)}</span>
      </div>
      <div className="min-w-0 bg-gradient-to-t from-[#07100d] via-[#07100d]/85 to-transparent px-1 pb-1 pt-3">
        <ArchetypeBadges compact player={player} show={showArchetypes} />
        <p className="truncate text-[11px] font-extrabold leading-tight" title={player.name}>{getSurname(player.name)}</p>
        <SkillStars className="mt-0.5 text-[#ffd36e]" label="Skill" size="2xs" states={getSkillStarStates(player)} />
      </div>
    </article>
  );
}

function ArchetypeBadges({ compact = false, player, show }: { compact?: boolean; player: PlayerCardData; show: boolean }) {
  if (!show) return null;

  const items = [player.archetypes?.attack, player.archetypes?.defense].filter(Boolean) as PlayerCardArchetype[];

  if (items.length === 0) return null;

  return (
    <div className={cn("flex items-center gap-1", compact ? "mb-0.5 justify-center" : "mt-1.5")}>
      {items.map((archetype) => (
        <span
          className={cn(
            "inline-flex items-center justify-center rounded border border-white/45 bg-black/20 text-white shadow-sm backdrop-blur",
            compact ? "h-4 w-4" : "h-5 min-w-5 px-1",
          )}
          key={`${archetype.role}-${archetype.key}`}
          title={`${archetype.role === "attack" ? "Angriff" : "Abwehr"}: ${archetype.label}`}
        >
          <ArchetypeIcon archetype={archetype} compact={compact} />
          {!compact ? <span className="ml-0.5 text-[8px] font-black uppercase leading-none">{archetype.role === "attack" ? "A" : "D"}</span> : null}
        </span>
      ))}
    </div>
  );
}

function ArchetypeIcon({ archetype, compact }: { archetype: PlayerCardArchetype; compact: boolean }) {
  const className = compact ? "h-2.5 w-2.5" : "h-3 w-3";

  if (archetype.symbol === "triangle") {
    return <Triangle className={className} fill="currentColor" strokeWidth={2.4} />;
  }

  if (archetype.symbol === "circle") {
    return <Circle className={className} fill="currentColor" strokeWidth={2.4} />;
  }

  return <Square className={className} fill="currentColor" strokeWidth={2.4} />;
}
