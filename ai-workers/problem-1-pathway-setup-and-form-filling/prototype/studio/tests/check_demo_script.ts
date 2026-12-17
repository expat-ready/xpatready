// DEMO-SCRIPT (CR-837; R1.80 "Demo cut"; P-990 D2): every scene of product/design/demo-script-2026-12.md is backed by
// capabilities that are Works in product/qa/CAPABILITIES.md on a git ref (origin/main by default) and by journey files that
// exist (a walk tests/journeys/j_*.ts, a pack acceptance/*.test.ts or a check tests/check_*.ts|cjs, paths from studio/).
// Exactly one scene may say "Concept" in "Backed by" (the AI-worker layer as a labelled concept scene); its Scene cell says
// "Concept: not built". Then the mutations run on copies of the script, each must fail: a Partial capability (R1.5), a
// missing journey file, a second concept scene, a concept scene without its label, no concept scene, an id that is no
// capability row.
// Reads files and git only: no database, no browser, no model call (US$0).
//   tsx studio/tests/check_demo_script.ts [ref] [script.md]      exit 0 when the script passes and every mutation fails
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const STUDIO = join(dirname(fileURLToPath(import.meta.url)), "..");
const PRODUCT = join(STUDIO, "..", "..", "product");
const CAPS = "ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/CAPABILITIES.md";
const STATUSES = ["Works", "Partial", "Broken", "Not built", "Not tested"];
const ID = /^(R1\.[0-9]+|C[0-9]+\.[0-9]+)$/;
const JOURNEY = /^(tests\/journeys\/j_[0-9]+\.ts|acceptance\/[A-Za-z0-9.-]+\.test\.ts|tests\/check_[a-z0-9_]+\.(ts|cjs))$/;
const NEED = ["#", "Scene", "URL on the golden copy", "What to click", "What the viewer sees", "Words (voice-over)", "Backed by", "Journey"];

const ref = process.argv[2] ?? "origin/main";
const scriptPath = process.argv[3] ?? join(PRODUCT, "design", "demo-script-2026-12.md");

const cells = (line: string): string[] => line.trimStart().startsWith("|") ? line.trim().replace(/^\||\|$/g, "").split("|").map((x) => x.trim()) : [];

/** capability id -> status: R1 rows carry it one cell earlier than C rows, so take the first status word after the text. */
export function readCaps(text: string): Map<string, string> {
  const caps = new Map<string, string>();
  for (const line of text.split("\n")) {
    const c = cells(line);
    if (c.length > 4 && ID.test(c[0])) caps.set(c[0], c.slice(2, 6).find((x) => STATUSES.includes(x)) ?? "unknown");
  }
  return caps;
}

function readScenes(text: string): { header: string[]; rows: Record<string, string>[] } {
  let header: string[] | null = null, inScenes = false;
  const rows: Record<string, string>[] = [];
  for (const line of text.split("\n")) {
    if (line.startsWith("## ")) { inScenes = line.trim() === "## Scenes"; continue; }
    const c = cells(line);
    if (!inScenes || !c.length) continue;
    if (!header) { header = c; continue; }
    if (/^[-:\s]*$/.test(c.join(""))) continue;
    rows.push(Object.fromEntries(header.map((h, i) => [h, c[i] ?? ""])));
  }
  return { header: header ?? [], rows };
}

/** The failures of one script against the capabilities; an empty list passes. */
export function judge(text: string, caps: Map<string, string>, log: (s: string) => void = () => {}): string[] {
  const { header, rows } = readScenes(text);
  const missing = NEED.filter((h) => !header.includes(h));
  if (missing.length || !rows.length) return [`the Scenes table lacks ${missing.length ? missing.join(", ") : "rows"}`];
  const fails: string[] = [], concepts: string[] = [];
  for (const s of rows) {
    const n = s["#"], name = s.Scene;
    for (const h of NEED.slice(1, 6)) if (!s[h]) fails.push(`scene ${n} (${name}): empty "${h}"`);
    const backed = s["Backed by"].split(",").map((x) => x.trim()).filter(Boolean);
    if (backed.length === 1 && backed[0] === "Concept") {
      concepts.push(n);
      if (!name.includes("Concept: not built")) fails.push(`scene ${n} (${name}): a concept scene must say "Concept: not built" in its Scene cell`);
      else log(`PASS  scene ${n} ${name}: the one labelled concept scene`);
      continue;
    }
    const bad: string[] = [];
    if (!backed.length) bad.push("no capability in Backed by");
    for (const cap of backed) { const st = ID.test(cap) ? caps.get(cap) : undefined; if (st !== "Works") bad.push(`${cap} is ${st ?? "not a capability row"} on ${ref}`); }
    const journeys = s.Journey.split(",").map((x) => x.trim().replace(/`/g, "")).filter(Boolean);
    if (!journeys.length) bad.push("no journey");
    for (const j of journeys) {
      if (!JOURNEY.test(j)) bad.push(`${j} is not a walk, pack or check path`);
      else if (!existsSync(join(STUDIO, j))) bad.push(`${j} does not exist`);
    }
    if (bad.length) fails.push(`scene ${n} (${name}): ${bad.join("; ")}`);
    else log(`PASS  scene ${n} ${name}: ${backed.join(", ")} Works; ${journeys.length} journey file(s)`);
  }
  if (concepts.length !== 1) fails.push(concepts.length ? `more than one concept scene: ${concepts.join(", ")} (P-990 D2 allows one)` : "no concept scene: P-990 D2 tells the AI-worker layer in exactly one labelled scene");
  return fails;
}

let capsText: string, script: string;
try { capsText = execFileSync("git", ["-C", STUDIO, "show", `${ref}:${CAPS}`], { encoding: "utf8", maxBuffer: 64 << 20 }); }
catch (e) { console.log(`usage: cannot read ${CAPS} on ${ref}: ${(e as Error).message.split("\n")[0]}`); process.exit(2); }
try { script = readFileSync(scriptPath, "utf8"); }
catch (e) { console.log(`usage: cannot read the script ${scriptPath}: ${(e as Error).message}`); process.exit(2); }
const caps = readCaps(capsText);

let passed = 0, failed = 0;
const ok = (label: string, good: boolean, why = "") => { if (good) { passed++; console.log(`PASS  ${label}`); } else { failed++; console.log(`FAIL  ${label}${why ? ` — ${why}` : ""}`); } };

const real = judge(script, caps, (s) => console.log(s));
for (const f of real) console.log(`FAIL  ${f}`);
ok(`DEMO-SCRIPT: the script's scenes all pass on ${ref} (${readScenes(script).rows.length} scenes, ${real.length} failing)`, real.length === 0);

// Mutations (on copies; the script on disk is never changed): each must fail, naming what it broke.
// DEMO-PARTIAL (14 Dec): R1.5 became Works on main (#6852), so the Partial mutation marks it Partial on a copy of the
// statuses; it never depends on any capability's status today.
const partial = new Map(caps).set("R1.5", "Partial");
const mutations: [string, RegExp, string, string, Map<string, string>?][] = [
  ["a Partial capability (R1.5) on scene 6", /\| R1\.72 \| tests\/journeys\/j_72\.ts \|/, "| R1.72, R1.5 | tests/journeys/j_72.ts |", "scene 6 (The case opens itself): R1.5 is Partial", partial],
  // (RECORDER-ON-STAGING line 29: the rows end with the Recorded column, so the two anchors below name it)
  ["a journey file that does not exist", /tests\/journeys\/j_53\.ts \| golden copy and staging \|$/m, "tests/journeys/j_9999.ts | golden copy and staging |", "j_9999.ts does not exist"],
  ["a second concept scene", /\| R1\.97, R1\.3 \| [^|\n]+ \| golden copy and staging \|$/m, "| Concept | none | golden copy and staging |", "more than one concept scene"],
  ["a concept scene without its label", /Next: AI workers \(Concept: not built\)/, "Next: AI workers", 'must say "Concept: not built"'],
  ["no concept scene", /^\| 12 \|[^\n]*\n/m, "", "no concept scene"],
  ["an id that is no capability row", /\| R1\.53 \| tests\/journeys\/j_53\.ts \|/, "| R1.9999 | tests/journeys/j_53.ts |", "R1.9999 is not a capability row"],
];
for (const [label, from, to, want, statuses] of mutations) {
  if (!from.test(script)) { ok(`DEMO-SCRIPT mutation: ${label}`, false, "the mutation did not apply (the script changed: update the mutation)"); continue; }
  const f = judge(script.replace(from, to), statuses ?? caps);
  ok(`DEMO-SCRIPT mutation: ${label} fails the check`, f.some((x) => x.includes(want)), f.length ? f.join(" | ") : "it passed");
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
