import Image from "next/image";
import { CREST_SYMBOLS, getArtSrc, pickVariant, toArtSlug } from "@/lib/assets/art-slots";
import { buildClubInitials } from "@/lib/lobby/custom-clubs";
import { cn } from "@/lib/utils";

/** First crests, with a white background; a file in public/assets/crests replaces them. */
const CLUB_LOGO_BY_NAME: Record<string, string> = {
  "Apex River United": "/AprexRiverUnited.png",
  "Blackwood Athletic": "/BlackwoodAthletic.png",
  "Crimson Cape FC": "/crimsonCape.png",
  "FC Dynamo Draft": "/DynamoDraft.png",
  "Golden Meadow United": "/GoldenMeadowUnited.png",
  "Vanguard FC": "/VanguardFC.png",
};

const SIZE_CLASS = {
  sm: "h-8 w-8 text-[9px]",
  md: "h-10 w-10 text-xs",
  lg: "h-12 w-12 text-sm",
  xl: "h-16 w-16 text-lg sm:h-24 sm:w-24 sm:text-2xl",
} as const;

/** For teams without a stored colour (CPU teams in some lists). */
const NAME_COLORS = ["#b45309", "#7e22ce", "#b91c1c", "#0e7490", "#15803d", "#1d4ed8", "#be185d", "#4d7c0f"];

const SHIELDS = [
  "M32 3 58 11v20c0 15-10 25-26 30C16 56 6 46 6 31V11z",
  "M6 6h52v26c0 14-10 23-26 29C16 55 6 46 6 32z",
  "M32 2c9 6 18 8 27 8 1 24-7 42-27 51C12 52 4 34 5 10c9 0 18-2 27-8z",
];

export function getStaticClubLogoSrc(clubName: string | null | undefined) {
  if (!clubName) return null;
  return getArtSrc(`crests/${toArtSlug(clubName)}`) ?? CLUB_LOGO_BY_NAME[clubName] ?? null;
}

export function ClubBadge({
  clubName,
  clubColor,
  className,
  imageClassName,
  size = "md",
}: {
  clubName: string;
  clubColor?: string | null;
  className?: string;
  imageClassName?: string;
  size?: keyof typeof SIZE_CLASS;
}) {
  const newCrest = getArtSrc(`crests/${toArtSlug(clubName)}`);
  const logoSrc = getStaticClubLogoSrc(clubName);
  const color = clubColor && /^#[0-9a-fA-F]{6}$/.test(clubColor) ? clubColor : NAME_COLORS[pickVariant(clubName, NAME_COLORS.length)];
  const symbolSrc = getArtSrc(`crest-kit/symbol-${pickVariant(clubName, CREST_SYMBOLS.length) + 1}`);

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center font-black tracking-wide text-white",
        logoSrc && !newCrest && "overflow-hidden rounded-md border border-zinc-800 bg-zinc-900 shadow-sm",
        SIZE_CLASS[size],
        className,
      )}
      title={clubName}
    >
      {logoSrc ? (
        <Image alt="" className={cn("object-contain", !newCrest && "p-1", imageClassName)} fill sizes={size === "xl" ? "96px" : "64px"} src={logoSrc} />
      ) : (
        <>
          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 64 64" aria-hidden>
            <path d={SHIELDS[pickVariant(clubName, SHIELDS.length)]} fill={color} stroke="#f4f8f5" strokeOpacity="0.75" strokeWidth="3" />
          </svg>
          {symbolSrc ? (
            <Image alt="" className="object-contain p-[22%]" fill sizes="64px" src={symbolSrc} />
          ) : (
            <span className="relative -mt-[6%] drop-shadow-sm">{buildClubInitials(clubName)}</span>
          )}
        </>
      )}
    </div>
  );
}
