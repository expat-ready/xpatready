// IR-12 BR-2 (concept screens/IR-12 §3, §6): the landing page never says more than qa proved. Every claim in
// web/src/modules/front-door/claims.ts names Release 1 rows; each must exist in qa/CAPABILITIES.md with status Works.
// A pass on the real file and a fail for a planted Partial row and a planted row that does not exist. No server (US$0).
//   tsx studio/tests/check_ir12_claims.ts
import { readFileSync } from "node:fs";
import { CLAIMS, type Claim } from "../web/src/modules/front-door/claims.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 2000)}` : ""}`); };
const caps = readFileSync(new URL("../../../product/qa/CAPABILITIES.md", import.meta.url), "utf8");

/** Row id → its status cell, from CAPABILITIES' table lines `| R1.n | name | area | Status | …`. */
export function statuses(md: string): Map<string, string> {
  const m = new Map<string, string>();
  for (const line of md.split("\n")) { const c = line.split("|").map((s) => s.trim()); if (/^R1\.\d+[a-z0-9-]*$/.test(c[1] ?? "")) m.set(c[1], c[4] ?? ""); }
  return m;
}
/** The claims that rest on a row which is missing or not Works. */
export function unproven(claims: readonly Claim[], st: Map<string, string>) {
  return claims.flatMap((c) => c.rows.filter((r) => st.get(r) !== "Works").map((r) => `${c.id}: ${r} is ${st.get(r) ?? "not in CAPABILITIES"}`));
}

const st = statuses(caps);
ok("IR-12 BR-2: CAPABILITIES has Release 1 rows to check against", st.size > 50, st.size);
ok("IR-12 BR-2 pass: every landing-page claim rests only on rows qa shows as Works", unproven(CLAIMS, st).length === 0, unproven(CLAIMS, st));
ok("IR-12 BR-2: every claim names at least one row and has words", CLAIMS.every((c) => c.rows.length > 0 && c.words.trim().length > 0));
const partial = new Map(st); partial.set("R1.80", "Partial");
ok("IR-12 BR-2 fail: a claim on a row qa shows as Partial is refused", unproven(CLAIMS, partial).some((s) => s.startsWith("hero: R1.80 is Partial")), unproven(CLAIMS, partial));
ok("IR-12 BR-2 fail: a claim on a row that does not exist is refused", unproven([{ id: "x", words: "w", rows: ["R1.9999"] }], st).length === 1);
const text = CLAIMS.map((c) => `${c.title ?? ""} ${c.words} ${c.note ?? ""}`).join(" ");
ok("IR-12 BR-2: no figures, customers, quotes or certifications (no %, no ×, no ISO/SOC, no quotation marks)", !/%|\bISO\b|\bSOC ?2\b|certified|trusted by|“|"/i.test(text), text);
ok("IR-12 §5: the H1 never says the app files forms (no row files them)", !/\bfil(e|ed|ing)\b/i.test(CLAIMS[0].title ?? ""));
ok("IR-12 §5: the security and regulator lines say Unconfirmed: no counsel", CLAIMS.filter((c) => c.id === "data" || c.id === "paid").every((c) => c.note?.includes("Unconfirmed: no counsel")));
ok("IR-12 §5: ExpatReady is one word; no two-word brand", !text.includes("Expat Ready"));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
