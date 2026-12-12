// PL-14 (R1.80; CR-831): prints the Trust page's "By the numbers" as one markdown line for the pitch. It asks the same
// open read the strip shows (GET /api/public/coverage, IR-14: the published releases), so the line and the page never
// differ; nothing here is typed by hand. Read-only, no person, US$0.
//   tsx studio/tools/proof-numbers.ts [port]        (default 4400; exit 1 when the read fails)
import { PROOF_KEYS, proofWord } from "../web/src/modules/platform/trust/proof-words.ts";

const port = Number(process.argv[2] ?? 4400);
const res = await fetch(`http://localhost:${port}/api/public/coverage`, { headers: { accept: "application/json" } }).catch((e: Error) => { console.error(`The coverage read could not be reached on :${port}: ${e.message}`); process.exit(1); });
if (!res.ok) { console.error(`GET /api/public/coverage answered ${res.status}`); process.exit(1); }
const body = (await res.json()) as Record<string, unknown>;
const parts = PROOF_KEYS.map((k) => {
  const n = body[k];
  if (typeof n !== "number" || !Number.isInteger(n) || n < 0) { console.error(`The coverage read has no whole number for ${k}`); process.exit(1); }
  const s = { programs: body.sample_programs, editions: body.sample_editions }[k as string];
  const sample = typeof s === "number" && s > 0 ? ` (Sample: ${s} without an official source)` : "";
  return `**${n}** ${proofWord(k, n)}${sample}`;
});
const day = new Date().toLocaleDateString("en-CA", { day: "numeric", month: "short", year: "numeric" });
console.log(`${parts.join(" · ")} (generated ${day}: programs and form editions from the published configuration releases, fee lines from the fee table for the published combinations; fee amounts stay Sample until the immigration expert confirms them)`);
