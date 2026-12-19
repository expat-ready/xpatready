// UI-4b (UI-SHELL-POLISH concept §2.2, §7, §8 row UI-4; P-1078, P-1079): the header's firm mark when the firm has no logo:
// a tile with the firm's initials in the firm's brand colour (GET /platform/branding/header's `colour`, UI-4a). Pure rules:
// no imports from the app but the token file, so a test reads them in Node (tests/check_ui4b_header_rules.ts).
import TOKENS from "../../styles/tokens.tokens.json" with { type: "json" };

/** Words that name the kind of company, not the firm: never an initial ("Northbridge Immigration Inc." is "NI"). */
const SUFFIXES = new Set(["inc", "inc.", "ltd", "ltd.", "llp", "llc", "corp", "corp.", "co", "co.", "limited", "incorporated", "corporation"]);

/** The firm's initials for its monogram: the first letter of each of its first two words, in capitals; a one-word name
 *  gives its first letter. Symbols, numbers-only words, brackets ("(Sample)") and company suffixes are skipped. A name
 *  with no letters at all gives "" (the caller draws the plain building tile then). */
export function initialsOf(name: string): string {
  const words = name.replace(/\([^)]*\)/g, " ").split(/\s+/).filter(Boolean)
    .filter((w) => !SUFFIXES.has(w.toLowerCase()))
    .map((w) => w.match(/\p{L}/u)?.[0] ?? "").filter(Boolean);
  return words.slice(0, 2).join("").toLocaleUpperCase();
}

const channel = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
/** WCAG 2.2 relative luminance of a #rrggbb colour. */
export function luminance(hex: string): number {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) throw new Error(`not a #rrggbb colour: ${hex}`);
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => channel(parseInt(x!, 16)));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
/** WCAG contrast ratio of two #rrggbb colours (1 to 21). */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

// The colours come from the token file, never written here (PL-22c: no raw hex colour in web/src).
type Tok = { $value: { hex: string } };
const T = TOKENS as unknown as { erv2: { primary: Record<string, Tok>; neutral: Record<string, Tok> }; color: Record<string, Tok> };
/** The app's brand primary (tokens --erv2-primary-600; the read's own fallback, UI-4a HEADER_COLOUR_FALLBACK). */
export const BRAND_PRIMARY = T.erv2.primary["600"]!.$value.hex.toLowerCase();
/** The text colour of the light theme (tokens --erv2-neutral-900, --color-text), for a light firm colour. */
export const DARK_INK = T.erv2.neutral["900"]!.$value.hex.toLowerCase();
/** White letters (tokens --color-primary-contrast). */
export const WHITE_INK = T.color["primary-contrast"]!.$value.hex.toLowerCase();
const HEX = /^#[0-9a-f]{6}$/i;

/** The monogram's tile and letters: the firm's colour (else the brand primary) and white letters on it when they reach
 *  4.5:1 (WCAG 1.4.3; Branding only keeps colours of at least 4.5:1 on white, so a saved colour always takes white);
 *  otherwise whichever of white and dark letters contrasts more (review N1: a mid grey such as #7a7a7a reaches 4.5:1 with
 *  neither, so the better of the two is drawn). */
export function monogramColours(colour: string | null | undefined): { tile: string; ink: string } {
  const tile = colour && HEX.test(colour) ? colour.toLowerCase() : BRAND_PRIMARY;
  const white = contrast(tile, WHITE_INK);
  return { tile, ink: white >= 4.5 || white >= contrast(tile, DARK_INK) ? WHITE_INK : DARK_INK };
}
