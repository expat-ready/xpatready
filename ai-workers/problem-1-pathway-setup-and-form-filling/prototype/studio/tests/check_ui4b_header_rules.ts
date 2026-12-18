// UI-4b (UI-SHELL-POLISH, R1.80; concept product/screens/UI-SHELL-POLISH/concept.md §2.2, §7, §8 row UI-4): the header's
// monogram rules (web/src/modules/platform/header-monogram.ts), each with a failing case:
//   T1 initials: the first letters of the first two words, capitals; a one-word name gives one letter; brackets,
//      symbols and company suffixes are skipped; a name with no letters gives "";
//   T2 colours: the firm's colour is the tile; no colour, or one that is not #rrggbb, gives the brand primary (the read's
//      own fallback, UI-4a); white letters whenever they reach 4.5:1, else whichever of white and dark contrasts more (review N1);
//   T3 the brand primary here is the read's fallback in images.ts (when that file has it) and tokens.css's primary-600.
// Reads files only: no server, no model call (US$0).
//   tsx studio/tests/check_ui4b_header_rules.ts
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { recorder } from "./runtime/api.ts";
import { BRAND_PRIMARY, contrast, DARK_INK, initialsOf, monogramColours } from "../web/src/modules/platform/header-monogram.ts";

const { ok, summary } = recorder();
const STUDIO = join(import.meta.dirname, "..");

// T1
const cases: [string, string][] = [
  ["Northbridge Immigration & Visa Consultants Inc.", "NI"],
  ["Demo firm (Sample)", "DF"],
  ["Maple", "M"],
  ["maple leaf law", "ML"],
  ["  Acme   Ltd. ", "A"],
  ["Évora Conseil", "ÉC"],
  ["& 123 !!", ""],
  ["", ""],
];
for (const [name, want] of cases) ok(`T1 initials of ${JSON.stringify(name)} = ${JSON.stringify(want)}`, initialsOf(name) === want, initialsOf(name));
ok("T1 fail case: the suffix is not an initial (\"Acme Inc.\" is not \"AI\")", initialsOf("Acme Inc.") !== "AI");

// T2
const own = monogramColours("#1F6F43");
ok("T2 the firm's colour is the tile (lower case)", own.tile === "#1f6f43", own);
ok("T2 white letters on a saved colour (4.5:1 or more)", own.ink === "#ffffff" && contrast(own.tile, own.ink) >= 4.5, contrast(own.tile, own.ink));
for (const bad of [null, undefined, "", "red", "#12345", "#1234567", "1f6f43"]) ok(`T2 ${JSON.stringify(bad)} falls back to the brand primary`, monogramColours(bad).tile === BRAND_PRIMARY);
ok("T2 the brand primary takes white letters", monogramColours(null).ink === "#ffffff" && contrast(BRAND_PRIMARY, "#ffffff") >= 4.5, contrast(BRAND_PRIMARY, "#ffffff"));
const light = monogramColours("#ffe08a");
ok("T2 fail case: a light colour would fail with white letters, so the letters are dark", contrast(light.tile, "#ffffff") < 4.5 && light.ink === DARK_INK && contrast(light.tile, light.ink) >= 4.5, { white: contrast(light.tile, "#ffffff"), dark: contrast(light.tile, light.ink) });
const grey = monogramColours("#7a7a7a");   // review N1: neither reaches 4.5:1; the better one is drawn
ok("T2 a mid grey that neither letter colour lifts to 4.5:1 takes the one that contrasts more", grey.ink === (contrast("#7a7a7a", "#ffffff") >= contrast("#7a7a7a", DARK_INK) ? "#ffffff" : DARK_INK), { white: contrast("#7a7a7a", "#ffffff"), dark: contrast("#7a7a7a", DARK_INK), ink: grey.ink });
ok("T2 contrast is symmetric and black on white is 21", Math.abs(contrast("#000000", "#ffffff") - 21) < 1e-9 && contrast("#0862c5", "#ffffff") === contrast("#ffffff", "#0862c5"));

// T3
const tokens = readFileSync(join(STUDIO, "web", "src", "styles", "tokens.css"), "utf8");
const p600 = /--erv2-primary-600:\s*(#[0-9a-f]{6})/i.exec(tokens)?.[1]?.toLowerCase();
ok("T3 BRAND_PRIMARY is tokens.css --erv2-primary-600", p600 === BRAND_PRIMARY, p600);
const imagesTs = join(STUDIO, "api", "src", "platform", "branding", "images.ts");
const fallback = existsSync(imagesTs) ? /HEADER_COLOUR_FALLBACK[^=]*=\s*"(#[0-9a-f]{6})"/i.exec(readFileSync(imagesTs, "utf8"))?.[1]?.toLowerCase() : undefined;
ok("T3 the read's fallback (UI-4a), when present, is BRAND_PRIMARY", fallback === undefined || fallback === BRAND_PRIMARY, fallback ?? "not on this copy yet");

process.exit(summary() ? 1 : 0);
