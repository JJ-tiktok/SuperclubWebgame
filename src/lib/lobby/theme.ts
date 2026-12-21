import type { LobbyClub } from "./types";

export function getClubTheme(club: Pick<LobbyClub, "club_color"> | undefined) {
  const color = club?.club_color && isHexColor(club.club_color) ? club.club_color : "#047857";
  const rgb = hexToRgb(color);
  const soft = mixHex(color, "#050609", 0.22);
  const border = mixHex(color, "#27272a", 0.62);
  const text = getReadableTextColor(color);

  return {
    color,
    text,
    rgb: `${rgb.r} ${rgb.g} ${rgb.b}`,
    soft,
    border,
  };
}

function isHexColor(value: string) {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

function hexToRgb(hex: string) {
  const value = hex.replace("#", "");

  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
}

function mixHex(from: string, to: string, weight: number) {
  const fromRgb = hexToRgb(from);
  const toRgb = hexToRgb(to);
  const mix = (a: number, b: number) => Math.round(a * weight + b * (1 - weight));

  return `rgb(${mix(fromRgb.r, toRgb.r)}, ${mix(fromRgb.g, toRgb.g)}, ${mix(fromRgb.b, toRgb.b)})`;
}

/** Surface the club color is read on (--sc-surface). */
const TEXT_SURFACE = "#12211d";

function luminance(hex: string) {
  const { r, g, b } = hexToRgb(hex);
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function getContrastRatio(a: string, b: string) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

function toHex({ r, g, b }: { r: number; g: number; b: number }) {
  return `#${[r, g, b].map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`;
}

/**
 * The club color lightened toward white just enough for text on the dark
 * surface (contrast at least 4.5 : 1). Light club colors stay unchanged.
 */
export function getReadableTextColor(color: string) {
  const base = hexToRgb(color);
  for (let step = 0; step <= 10; step += 1) {
    const weight = step / 10;
    const candidate = toHex({
      r: base.r + (255 - base.r) * weight,
      g: base.g + (255 - base.g) * weight,
      b: base.b + (255 - base.b) * weight,
    });
    if (getContrastRatio(candidate, TEXT_SURFACE) >= 4.5) return candidate;
  }
  return "#ffffff";
}
