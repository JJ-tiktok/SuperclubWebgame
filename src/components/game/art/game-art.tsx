import Image from "next/image";
import type { ReactNode } from "react";
import { getArtSrc, pickVariant, PORTRAITS_PER_POSITION, toArtSlug } from "@/lib/assets/art-slots";
import { cn } from "@/lib/utils";

/** A graphic from public/assets, or the drawn version while the file is missing. */
export function GameArt({
  alt = "",
  className,
  fallback,
  fit = "contain",
  id,
  preload = false,
  sizes,
}: {
  alt?: string;
  /** Sets the size; the picture fills this box. */
  className?: string;
  fallback: ReactNode;
  fit?: "contain" | "cover";
  id: string;
  preload?: boolean;
  sizes: string;
}) {
  const src = getArtSrc(id);
  return (
    <div aria-hidden={alt ? undefined : true} className={cn("relative overflow-hidden", className)}>
      {src ? <Image alt={alt} className={fit === "cover" ? "object-cover" : "object-contain"} fill preload={preload} sizes={sizes} src={src} /> : fallback}
    </div>
  );
}

export type TrophyKind = "league" | "cup" | "best-manager";

const TROPHY_LABELS: Record<TrophyKind, string> = { league: "Meisterschaft", cup: "Continental Cup", "best-manager": "Bester Manager" };

function TrophyDrawing({ kind }: { kind: TrophyKind }) {
  if (kind === "league") {
    return (
      <svg className="h-full w-full" viewBox="0 0 64 64">
        <circle cx="32" cy="32" fill="#aebbc4" r="26" />
        <circle cx="32" cy="32" fill="#dfe7ec" r="21" />
        <circle cx="32" cy="32" fill="none" r="14" stroke="#8b9aa5" strokeWidth="2" />
        <path d="m32 22 3 6.5 7 .8-5.2 4.7 1.5 7L32 37.5 25.700 41l1.5-7-5.2-4.7 7-.8z" fill="#c2f565" />
      </svg>
    );
  }
  if (kind === "cup") {
    return (
      <svg className="h-full w-full" viewBox="0 0 64 64">
        <path d="M18 12H8c0 12 5 18 13 19M46 12h10c0 12-5 18-13 19" fill="none" stroke="#d9a63a" strokeWidth="4" />
        <path d="M17 8h30v13c0 11-6 18-15 18s-15-7-15-18z" fill="#f5c26b" />
        <path d="M23 12h5v18c-3-3-5-6-5-11z" fill="#ffe3ab" />
        <path d="M29 38h6v9h-6z" fill="#d9a63a" />
        <path d="M20 47h24v9H20z" fill="#8a6420" />
      </svg>
    );
  }
  return (
    <svg className="h-full w-full" viewBox="0 0 64 64">
      <rect fill="#c98652" height="32" rx="3" width="40" x="12" y="8" />
      <rect fill="#244a38" height="24" rx="1" width="32" x="16" y="12" />
      <path d="m21 18 4 4m0-4-4 4M38 26l4 4m0-4-4 4M27 30c3-7 7-10 13-11" fill="none" stroke="#f4f8f5" strokeWidth="2" />
      <path d="M29 40h6v7h-6z" fill="#a4653a" />
      <path d="M20 47h24v9H20z" fill="#5b3a22" />
    </svg>
  );
}

export function TrophyArt({ className, kind }: { className?: string; kind: TrophyKind }) {
  return <GameArt alt={TROPHY_LABELS[kind]} className={className} fallback={<TrophyDrawing kind={kind} />} id={`trophies/${kind}`} sizes="96px" />;
}

/** The stadium grows with its level: more and higher stands, then a roof. */
function StadiumDrawing({ stage }: { stage: number }) {
  const stands = [14, 26, 38, 46][stage - 1] ?? 14;
  return (
    <svg className="h-full w-full" preserveAspectRatio="xMidYMax slice" viewBox="0 0 400 130">
      <defs>
        <linearGradient id="stadium-sky" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#0b1a26" />
          <stop offset="1" stopColor="#1f4a3c" />
        </linearGradient>
      </defs>
      <rect fill="url(#stadium-sky)" height="130" width="400" />
      {[70, 330].map((x) => (
        <g key={x}>
          <path d={`M${x} 112V${stage > 1 ? 18 : 40}`} stroke="#5d7a70" strokeWidth="3" />
          <rect fill="#f6ffd9" height="8" rx="2" width="26" x={x - 13} y={stage > 1 ? 12 : 34} />
        </g>
      ))}
      <path d={`M110 112 122 ${112 - stands}h156l12 ${stands}z`} fill="#2c5a4b" />
      <path d={`M116 ${112 - stands / 2}h168`} stroke="var(--club-color, #c2f565)" strokeWidth="5" />
      {stage >= 2 ? <path d={`M118 ${112 - stands}h164l8-9H110z`} fill="#8fb3a5" /> : null}
      {stage >= 3 ? <path d="M40 112 62 80h52l-6 32zM360 112l-22-32h-52l6 32z" fill="#254c40" /> : null}
      {stage >= 4 ? <path d="M56 80C120 34 280 34 344 80" fill="none" stroke="#c2f565" strokeWidth="5" /> : null}
      <path d="M20 112h360v18H20z" fill="#1c6b3c" />
      <path d="M200 112v18M20 121h360" stroke="#ffffff55" />
    </svg>
  );
}

export function StadiumArt({ className, level }: { className?: string; level: number }) {
  const stage = Math.min(4, Math.max(1, Math.trunc(level)));
  return <GameArt className={className} fallback={<StadiumDrawing stage={stage} />} fit="cover" id={`stadium/level-${stage}`} sizes="(min-width: 1024px) 1100px, 100vw" />;
}

/** Building of an upgrade card; level 0 shows the empty plot. */
export function BuildingArt({ action, className, level }: { action: string; className?: string; level: number }) {
  if (action === "stadium") return <StadiumArt className={className} level={level} />;
  return (
    <GameArt
      className={className}
      fallback={<span className="block h-full w-full bg-gradient-to-br from-[#0d1f19] to-[#1d4938]" />}
      fit="cover"
      id={level < 1 ? "buildings/plot" : `buildings/${toArtSlug(action)}-${Math.trunc(level)}`}
      sizes="(min-width: 1280px) 280px, (min-width: 1024px) 360px, 100vw"
    />
  );
}

const POSITION_COLORS: Record<string, string> = { GK: "#f5c26b", DEF: "#7dd3fc", MID: "#c2f565", ATT: "#fda4af" };

/** Portrait by position; the same player always gets the same variant. */
export function PlayerArt({ className, name, position, sizes = "96px" }: { className?: string; name: string; position: string | null | undefined; sizes?: string }) {
  const key = ["GK", "DEF", "MID", "ATT"].includes(position ?? "") ? (position as string) : "MID";
  const color = POSITION_COLORS[key];
  return (
    <GameArt
      className={cn("rounded-lg bg-black/30", className)}
      fallback={
        <svg className="h-full w-full" viewBox="0 0 64 80">
          <circle cx="32" cy="27" fill="#5f776e" r="13" />
          <path d="M8 80c0-22 9-34 24-34s24 12 24 34z" fill={color} opacity="0.85" />
          <path d="M26 46c1 5 11 5 12 0" fill="none" stroke="#12211d" strokeWidth="3" />
          {key === "GK" ? <path d="M8 66h9v14H7zM47 66h9l1 14H47z" fill="#f4f8f5" /> : null}
        </svg>
      }
      fit="cover"
      id={`players/${key.toLowerCase()}-${pickVariant(name, PORTRAITS_PER_POSITION) + 1}`}
      sizes={sizes}
    />
  );
}

/** Picture of a game-changer card by its name; nothing while the file is missing or for other news. */
export function CardArt({ className, name, sizes = "448px" }: { className?: string; name: string; sizes?: string }) {
  const id = `cards/${toArtSlug(name)}`;
  return getArtSrc(id) ? <GameArt className={className} fallback={null} fit="cover" id={id} sizes={sizes} /> : null;
}

export function StaffArt({ className, name, sizes = "96px" }: { className?: string; name: string; sizes?: string }) {
  const id = `staff/${toArtSlug(name)}`;
  return getArtSrc(id) ? <GameArt className={cn("[&_img]:object-top", className)} fallback={null} fit="cover" id={id} sizes={sizes} /> : null;
}

export function SponsorArt({ className, name }: { className?: string; name: string }) {
  const hue = pickVariant(name, 12) * 30;
  return (
    <GameArt
      className={cn("rounded-md", className)}
      fallback={
        <span
          className="flex h-full w-full items-center justify-center px-2 text-center text-xs font-black uppercase leading-tight tracking-wide"
          style={{ backgroundColor: `hsl(${hue} 45% 22%)`, color: `hsl(${hue} 85% 84%)` }}
        >
          {name}
        </span>
      }
      id={`sponsors/${toArtSlug(name)}`}
      sizes="160px"
    />
  );
}

/** Background of the lobby and the waiting room; needs a positioned, isolated parent. */
export function LobbyArt() {
  return (
    <>
      <GameArt className="absolute inset-0 -z-10" fallback={<StadiumDrawing stage={4} />} fit="cover" id="moods/lobby" preload sizes="(min-width: 1152px) 1152px, 100vw" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#06100d]/90 via-[#06100d]/75 to-[#06100d]/45 sm:via-[#06100d]/50 sm:to-transparent" />
    </>
  );
}

const MOOD_FALLBACK = "radial-gradient(circle at 78% 30%, rgba(194,245,101,.22), transparent 50%), linear-gradient(110deg, #0d1f19, #1d4938)";
const MOODS = {
  draft: "radial-gradient(circle at 78% 20%, rgba(194,245,101,.32), transparent 45%), linear-gradient(110deg, #0d1f19, #1d4938)",
  "deadline-day": "radial-gradient(circle at 80% 30%, rgba(245,194,107,.38), transparent 42%), linear-gradient(110deg, #12131f, #3a2a3f)",
  "season-end": "radial-gradient(circle at 76% 80%, rgba(255,203,116,.42), transparent 48%), linear-gradient(110deg, #10221b, #57431f)",
  transfer: MOOD_FALLBACK,
  squad: MOOD_FALLBACK,
  office: MOOD_FALLBACK,
  table: MOOD_FALLBACK,
  offseason: MOOD_FALLBACK,
  matchday: MOOD_FALLBACK,
  cup: MOOD_FALLBACK,
  scouting: MOOD_FALLBACK,
  lobby: MOOD_FALLBACK,
} as const;
export type Mood = keyof typeof MOODS;

/** Picture behind a block of text: calm on the left, open on the right. Needs a positioned, isolated parent. */
export function MoodBackdrop({ mood, preload }: { mood: Mood; preload?: boolean }) {
  return (
    <>
      <GameArt
        className="absolute inset-0 -z-10 [&_img]:object-[72%_22%]"
        fallback={<span className="block h-full w-full" style={{ background: MOODS[mood] }} />}
        fit="cover"
        id={`moods/${mood}`}
        preload={preload}
        sizes="(min-width: 1024px) 1200px, 100vw"
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#07120e]/90 via-[#07120e]/60 to-[#07120e]/25 sm:via-[#07120e]/45 sm:via-45% sm:to-transparent sm:to-80%" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#07120e]/85 to-transparent sm:from-[#07120e]/55 sm:to-50%" />
    </>
  );
}

/** Wide picture with a title on the calm left half. */
export function MoodBanner({ children, mood, text, title }: { children?: ReactNode; mood: Mood; text: string; title: string }) {
  return (
    <div className="relative isolate flex min-h-32 items-end overflow-hidden rounded-2xl border border-[var(--sc-line)] p-4 shadow-xl shadow-black/30 sm:min-h-48 sm:p-6">
      <MoodBackdrop mood={mood} preload />
      <div className="min-w-0">
        <h1 className="text-[26px] font-extrabold leading-none tracking-tight sm:text-4xl">{title}</h1>
        <p className="mt-2 max-w-xl text-sm text-zinc-200 sm:text-[15px]">{text}</p>
        {children}
      </div>
    </div>
  );
}
