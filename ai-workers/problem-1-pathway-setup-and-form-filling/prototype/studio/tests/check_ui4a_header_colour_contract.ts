// UI-4a (UI-SHELL-POLISH concept §7 "Monogram in the firm's colour | logic | GET /platform/branding/header adds colour",
// §8 row UI-4): the staff header's read answers the firm's brand colour, and the web's read type (header-identity.ts
// HeaderFirm, parsed by header-firm.ts) takes exactly what the server sends. Pure: BrandingImages.header over an in-memory
// stand-in for the two tables it reads (platformFirm, platformFirmSetting), no database, no browser, US$0. Run from prototype/:
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_ui4a_header_colour_contract.ts
//   C1 a firm with its own colour: the read answers that colour, a valid #rrggbb, and the web type parses it.
//   C2 a firm with no colour: the read answers the brand primary, which is tokens.css --erv2-primary-600, a valid #rrggbb
//      that meets the server's own 4.5:1 rule; the web type parses it.
//   C3 a stored colour that no longer fits its rule (3:1 on white): read as not set, so the brand primary.
//   C4 the answer's fields are name, logo and colour only (no firm id, no key), for an active firm and a new one.
//   C5 the web type refuses an answer without a colour, or with one that is not #rrggbb.
//   C6 (UI-4b) another firm's colour in the same table never answers this firm's read.
// Mutation: header() without colour -> C1, C2, C3, C4 fail; the fallback NEUTRAL_COLOUR -> C2, C3 fail; the
//   fallback "" -> C2 fails; the read not scoped to the firm (the stand-in ignores firmId) -> C2, C6 fail; HeaderFirm.colour made optional -> C5 fails.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { PrismaClient } from "@prisma/client";
import { BRAND_COLOUR, contrastOnWhite, MIN_CONTRAST, NEUTRAL_COLOUR } from "../api/src/platform/branding/branding.ts";
import { BrandingImages, HEADER_COLOUR_FALLBACK } from "../api/src/platform/branding/images.ts";
import type { FilesPort } from "../ports/files.ts";
import type { StaffContext } from "../api/src/platform/identity/keys.ts";
import { HeaderFirm } from "../web/src/modules/platform/header-identity.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const HEX = /^#[0-9a-fA-F]{6}$/;
const FIRM = "0b6f3c2e-5d1a-4c8e-9f2a-7e1d3b4a5c6d", OTHER = "9c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e5f", OTHER_COLOUR = "#0f5c2e";
const prev = console.warn; const warned: string[] = []; console.warn = (m: string) => { warned.push(String(m)); };

/** The two tables header() reads, for one firm: its row and its stored settings (key -> value). */
function db(firm: { key: string; operatingName: string; status: string }, settings: Record<string, unknown>) {
  // UI-4b (round 1 Nit 2): another firm's colour sits in the same table; a read for FIRM must never answer it.
  const rows = () => [...Object.entries(settings).map(([key, value]) => ({ firmId: FIRM, key, value })), { firmId: OTHER, key: BRAND_COLOUR.key, value: OTHER_COLOUR }];
  return {
    platformFirm: { findUniqueOrThrow: async (q: { where: { id: string } }) => { if (q.where.id !== FIRM) throw new Error("no firm"); return firm; } },
    platformFirmSetting: {
      findMany: async (q: { where: { firmId: string; key?: { in: string[] } } }) => rows().filter((r) => r.firmId === q.where.firmId && (!q.where.key || q.where.key.in.includes(r.key))),
      findFirst: async (q: { where: { firmId: string; key: string } }) => rows().find((r) => r.firmId === q.where.firmId && r.key === q.where.key) ?? null,
    },
  } as unknown as PrismaClient;
}
const staff = { firmId: FIRM, staffId: "staff-1" } as unknown as StaffContext;
const header = (firm: { key: string; operatingName: string; status: string }, settings: Record<string, unknown> = {}) =>
  new BrandingImages({ db: db(firm, settings), files: {} as FilesPort, publicBase: "http://localhost:4400" }).header(staff);
const active = { key: "sample-firm", operatingName: "Sample Firm Immigration Law", status: "ACTIVE" };
const fresh = { key: "acme-1a2b3c4d", operatingName: "Acme Immigration", status: "SETTING_UP" };
const parses = (x: unknown) => HeaderFirm.safeParse(x).success;

// C1
const own = "#7a1f5c";
const c1 = await header(active, { [BRAND_COLOUR.key]: own });
ok(`UI-4a C1 pass: a firm with its own colour gets it in the header read (${c1.colour}), a valid #rrggbb the web type parses`,
  c1.colour === own && HEX.test(c1.colour) && parses(c1) && HeaderFirm.parse(c1).colour === own);

// C2
const tokens = readFileSync(join(import.meta.dirname, "..", "web", "src", "styles", "tokens.css"), "utf8");
const primary = /--erv2-primary-600:\s*(#[0-9a-fA-F]{6})\s*;/.exec(tokens)?.[1]?.toLowerCase();
const c2 = await header(active);
ok(`UI-4a C2 pass: a firm with no colour gets the brand primary (${c2.colour}), tokens.css --erv2-primary-600 (${primary}), a valid #rrggbb the web type parses`,
  !!primary && c2.colour === primary && HEADER_COLOUR_FALLBACK === primary && HEX.test(c2.colour) && parses(c2));
ok(`UI-4a C2 pass: the fallback meets the server's own colour rule (${contrastOnWhite(HEADER_COLOUR_FALLBACK).toFixed(2)}:1 on white, ${MIN_CONTRAST}:1 needed) and is not the client pages' neutral ${NEUTRAL_COLOUR}`,
  contrastOnWhite(HEADER_COLOUR_FALLBACK) >= MIN_CONTRAST && BRAND_COLOUR.schema.safeParse(HEADER_COLOUR_FALLBACK).success && HEADER_COLOUR_FALLBACK !== NEUTRAL_COLOUR);
const c2b = await header(fresh);
ok("UI-4a C2 pass: a new firm still setting up (no logo served) gets the brand primary too", c2b.colour === primary && c2b.logo === null && parses(c2b));

// C6 (UI-4b, round 1 Nit 2)
ok(`UI-4a C6 fail: another firm's colour (${OTHER_COLOUR}) never answers this firm's read: with none of its own it gets the brand primary, with its own it gets its own`,
  c2.colour === primary && c2b.colour === primary && c1.colour === own && ![c1, c2, c2b].some((r) => r.colour === OTHER_COLOUR));

// C3
const weak = "#4f9fe0";
warned.length = 0;
const c3 = await header(active, { [BRAND_COLOUR.key]: weak });
ok(`UI-4a C3 fail: a stored colour that no longer fits (${weak}, ${contrastOnWhite(weak).toFixed(2)}:1) is read as not set: the brand primary, one log line naming the key only`,
  contrastOnWhite(weak) < MIN_CONTRAST && c3.colour === primary && warned.length === 1 && warned[0].includes(BRAND_COLOUR.key) && !warned[0].includes(weak));

// C4
ok("UI-4a C4 pass: the read answers name, logo and colour only (no firm id, no key) for an active and a new firm",
  [c1, c2, c2b].every((r) => JSON.stringify(Object.keys(r).sort()) === JSON.stringify(["colour", "logo", "name"])) && !JSON.stringify([c1, c2b]).includes(FIRM) && !JSON.stringify(c2b).includes(fresh.key));

// C5
const bad: [string, unknown][] = [["no colour", { name: "A", logo: null }], ["null", { name: "A", logo: null, colour: null }], ["a word", { name: "A", logo: null, colour: "red" }],
  ["3 digits", { name: "A", logo: null, colour: "#fff" }], ["no #", { name: "A", logo: null, colour: "0862c5" }], ["8 digits", { name: "A", logo: null, colour: "#0862c5ff" }], ["css", { name: "A", logo: null, colour: "rgb(8,98,197)" }]];
for (const [why, x] of bad) ok(`UI-4a C5 fail: the web type refuses a header answer with ${why} as its colour`, !parses(x));

console.warn = prev;
process.exit(summary() ? 1 : 0);
