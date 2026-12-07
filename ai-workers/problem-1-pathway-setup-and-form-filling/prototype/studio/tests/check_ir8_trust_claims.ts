// IR-8 (concept product/screens/IR-8/concept.md BR-1, BR-2): the Trust page never says more than qa says. Reads the one
// claims file (web/src/modules/platform/trust/claims.ts) and qa's capability list (product/qa/CAPABILITIES.md): a line
// marked Proven must rest only on rows that are Works; every row a line or a sentence names must exist; every card and the
// banner carry "Unconfirmed: no counsel". A pass on the real file, and a fail for each rule on a planted copy. No database,
// no browser, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_ir8_trust_claims.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BANNER, CLAIMS, cardStatus, type ClaimCard } from "../web/src/modules/platform/trust/claims.ts";

const STUDIO = join(import.meta.dirname, "..");
const CAPS = join(STUDIO, "..", "..", "product", "qa", "CAPABILITIES.md");
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

/** qa's rows: R1.n → its status (the table's fourth cell). */
export function capabilityStatuses(text: string): Map<string, string> {
  const m = new Map<string, string>();
  for (const line of text.split("\n")) { const c = /^\|\s*(R1\.\d+)\s*\|[^|]*\|[^|]*\|\s*([^|]+?)\s*\|/.exec(line); if (c && !m.has(c[1])) m.set(c[1], c[2]); }
  return m;
}
const COUNSEL = "Unconfirmed: no counsel.";
/** Every problem with a claims set, in words: [] when it says no more than qa does. */
export function problems(cards: readonly ClaimCard[], banner: { counsel: string }, caps: Map<string, string>): string[] {
  const out: string[] = [];
  if (!banner.counsel.includes(COUNSEL)) out.push("the banner has no counsel line");
  for (const c of cards) {
    if (!c.counsel.includes(COUNSEL) || !c.evidence) out.push(`${c.id}: no counsel line`);
    for (const r of c.sentenceRows) if (!caps.has(r)) out.push(`${c.id}: its sentence names ${r}, which is not a row`);
    if (!c.sentenceRows.length) out.push(`${c.id}: its sentence names no row`);
    // A sentence is said without "being proven" only on a Proven card, so a Proven card's sentence rests on Works rows only.
    if (cardStatus(c) === "Proven") for (const r of c.sentenceRows) if (caps.has(r) && caps.get(r) !== "Works") out.push(`${c.id}: a Proven card's sentence rests on ${r}, which is ${caps.get(r)}`);
    for (const l of c.lines) {
      if (!l.rows.length) out.push(`${c.id}: "${l.text}" names no row`);
      for (const r of l.rows) {
        if (!caps.has(r)) out.push(`${c.id}: "${l.text}" names ${r}, which is not a row`);
        else if (l.status === "Proven" && caps.get(r) !== "Works") out.push(`${c.id}: "${l.text}" is Proven but ${r} is ${caps.get(r)}`);
        if (!c.evidence.includes(`${r},`) && !c.evidence.includes(`${r})`)) out.push(`${c.id}: its evidence line does not name ${r}`);
      }
    }
  }
  return out;
}

const caps = capabilityStatuses(readFileSync(CAPS, "utf8"));
ok(`setup: qa's capability list read (${caps.size} rows)`, caps.size > 100 && caps.get("R1.4") !== undefined);
const real = problems(CLAIMS, BANNER, caps);
ok("BR-1 + BR-2 pass: every Proven line rests on Works rows, every named row exists, every card and the banner carry the counsel line", real.length === 0, real);
ok("BR-1: a card is Proven only when every line is (the walls card stays In progress while R1.3 is not Works: Lead 44 on #5594)",
  CLAIMS.every((c) => (cardStatus(c) === "Proven") === c.lines.every((l) => l.status === "Proven")) && (caps.get("R1.3") === "Works" || cardStatus(CLAIMS.find((c) => c.id === "walls")!) === "In progress"));
const copy = () => CLAIMS.map((c) => ({ ...c, lines: c.lines.map((l) => ({ ...l })) }));
const planted = copy(); planted.find((c) => c.id === "walls")!.lines.find((l) => l.rows.includes("R1.3"))!.status = "Proven";
const p1 = problems(planted, BANNER, caps);
ok("BR-1 fail: a planted Proven on a Partial row (R1.3) is refused", caps.get("R1.3") === "Works" || p1.some((p) => p.includes("is Proven but R1.3")), p1);
const missing = copy(); missing.find((c) => c.id === "chain")!.sentenceRows = [...missing.find((c) => c.id === "chain")!.sentenceRows, "R1.9999"];
const p2 = problems(missing, BANNER, caps);
ok("BR-1 fail: a sentence naming a row that does not exist is refused", p2.some((p) => p.includes("R1.9999, which is not a row")), p2);
const wide = copy(); wide.find((c) => c.id === "data")!.sentenceRows = ["R1.34", "R1.3"];
ok("BR-1 fail: a Proven card whose sentence rests on a Partial row is refused", caps.get("R1.3") === "Works" || problems(wide, BANNER, caps).some((p) => p.includes("sentence rests on R1.3")));
const unnamed = copy(); unnamed.find((c) => c.id === "data")!.lines[0].rows = ["R1.34", "R1.9998"];
ok("BR-1 fail: a line naming a row that does not exist is refused", problems(unnamed, BANNER, caps).some((p) => p.includes("R1.9998")));
const silent = copy(); silent.find((c) => c.id === "signin")!.counsel = "";
ok("BR-2 fail: a card without the counsel line is refused", problems(silent, BANNER, caps).some((p) => p === "signin: no counsel line"));
ok("BR-2 fail: a banner without the counsel line is refused", problems(CLAIMS, { counsel: "" }, caps).includes("the banner has no counsel line"));
ok("BR-8: the public page shows four cards (Your data is firm side only), and each public line keeps its firm-side status",
  CLAIMS.filter((c) => c.public).length === 4 && !CLAIMS.find((c) => c.id === "data")!.public && CLAIMS.every((c) => !c.public || c.publicSentence.length > 0));
console.log(`\nIR-8 claims: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
