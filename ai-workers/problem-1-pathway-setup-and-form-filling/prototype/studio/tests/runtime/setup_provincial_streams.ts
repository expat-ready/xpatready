// AS-2d1 (R1.107, map row 107; shape product/screens/AS-2/shape.md; P-831, P-650 (2)): loads the provincial streams of
// samples/provincial-streams/*.json on an isolated copy, through the endpoints the screens call, as the simulated people
// (scaffolding, P-33: every step is a product capability). For each stream:
//   1. a category under Permanent residence › Provincial nominees (the six's program), and its combination (no form);
//   2. each fact a gate reads that the library lacks: "Add the fact this rule needs" with the gate (the `gate` kind,
//      api/src/rule-facts.ts), carrying the gate's official quote; the author accepts it on To review, and a second person
//      approves the library change (Lead 5's second answer on #3663: never a direct insert);
//   3. the gates saved, each with its official page, section, quote and date, as assessment only;
//   4. submitted, every change signed by the content reviewer, released by a different person.
// No model call (US$0). Each file says what is quoted and what is Sample (AGENTS rule 4).
//   zsh studio/tools/isolated.sh runtime_as2d1 4438 start && tsx --tsconfig studio/api/tsconfig.json studio/tests/runtime/setup_provincial_streams.ts 4438 xr_studio_runtime_as2d1 [on bc sk]
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { statesValue } from "../../engine/source-register.ts";
import { client, type Res } from "./api.ts";

export const STREAMS_DIR = join(import.meta.dirname, "..", "..", "samples", "provincial-streams");
export const PROVINCIAL_NODE = "provincial_nominees"; // the six's Provincial nominees program (samples/wave1.json)
export type StreamFact = { key: string; label: string; meaning: string; valueType: string };
export type StreamGate = { key: string; label: string; condition: Record<string, unknown>; source: Record<string, unknown> };
export type BoundWords = { gate: string; value: number; quote: string };
export type StreamFile = { about: string; province: string; label: string; combination_key: string; facts: StreamFact[]; gates: StreamGate[]; bound_words: BoundWords[];
  profiles: { eligible: { role: string; known: Record<string, unknown> }[]; not: { role: string; known: Record<string, unknown> }[]; not_fails: string }; worked: { eligible: string; not: string } };
export const streamFiles = (only?: string[]) => readdirSync(STREAMS_DIR).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).filter((f) => !only?.length || only.includes(f)).sort()
  .map((name) => ({ name, file: JSON.parse(readFileSync(join(STREAMS_DIR, `${name}.json`), "utf8")) as StreamFile }));

/** Every fact key a condition reads. */
export const factsOf = (n: unknown): string[] => {
  if (!n || typeof n !== "object") return [];
  const o = n as { field?: unknown; args?: unknown[]; arg?: unknown };
  return [...new Set([...(typeof o.field === "string" ? [o.field] : []), ...(o.args ?? []).flatMap(factsOf), ...factsOf(o.arg)])];
};

/** Review I2 on #4568: the words of the page that state a gate's number, chosen once and never by trial: the gate's own
 *  quoted parts first, then the stream file's `bound_words` named for exactly this gate and number (a TEER bound). null
 *  when none states it, so a threshold no words of its own gate state is never registered as cited. */
export function wordsFor(s: StreamFile, gateKey: string, value: string | number): string | null {
  const g = s.gates.find((x) => x.key === gateKey);
  if (!g) return null;
  const own = String(g.source.quote).split(" / ");
  const named = s.bound_words.filter((b) => b.gate === gateKey && String(b.value) === String(value)).map((b) => b.quote);
  return [...own, ...named].find((q) => statesValue(q, String(value))) ?? null;
}

const AUTHOR = "user-A", REVIEWER = "user-C", APPROVER = "user-B";
type Call = (method: string, path: string, body?: unknown, actor?: string | null) => Promise<Res>;

/** Loads one stream; returns its combination id and each step's refusal, if any (a step a rule refuses stops the stream). */
/** AS-1c: `parentKey` puts the category under another program (Express Entry's), and `beforeSubmit` adds what the
 *  release carries besides the gates (its score grids), returning a refusal's words, if any. */
export async function loadStream(call: Call, sql: (q: string) => string, s: StreamFile, opts: { parentKey?: string; beforeSubmit?: (combination: string) => Promise<string | null> } = {}): Promise<{ combination: string; problems: string[] }> {
  const problems: string[] = [];
  const stop = (what: string, r: Res) => { problems.push(`${s.province}: ${what}: ${r.status} ${JSON.stringify(r.body?.detail ?? r.body?.message ?? r.body?.errors ?? r.body).slice(0, 300)}`); return { combination: "", problems }; };
  let node = await call("POST", "/program-nodes", { kind: "STREAM", parentKey: opts.parentKey ?? PROVINCIAL_NODE, label: s.label }, AUTHOR);
  if (node.status === 409 && node.body?.existing?.key) node = { status: 200, body: { programNodeKey: node.body.existing.key } };
  if (node.status >= 300) return stop("the sub-category", node);
  if (node.body.programNodeKey !== s.combination_key) return stop(`the sub-category's key is ${node.body.programNodeKey}, the file says ${s.combination_key}`, node);
  const made = await call("POST", "/combinations", { nodeKey: s.combination_key }, AUTHOR);
  const combo = String(made.body?.combination?.id ?? "");
  if (!combo) return stop("the combination", made);
  if (sql(`select count(*) from config_release where combination_id='${combo}' and status='RELEASED'`) !== "0") return { combination: combo, problems }; // loaded before
  // 2. the facts the library lacks, each proposed with the first gate that reads it, accepted, then approved by a second person.
  const proposed = new Set<string>();
  for (const f of s.facts) {
    if (sql(`select count(*) from canonical_field where canonical_field_key='${f.key}' and status <> 'RETIRED'`) !== "0") continue;
    const g = s.gates.find((x) => factsOf(x.condition).includes(f.key));
    if (!g) { problems.push(`${s.province}: no gate reads ${f.key}`); return { combination: combo, problems }; }
    const add = await call("POST", `/combinations/${combo}/rule-facts`, { fact: f.key, rule: g.key, label: f.label, meaning: f.meaning, valueType: f.valueType, gate: g }, AUTHOR);
    if (add.status >= 300) return stop(`"Add the fact this rule needs" for ${f.key}`, add);
    const d = await call("POST", "/review/proposals/decide", { ids: [add.body.proposalId], action: "accept", reason: `${f.key} for the gate ${g.key} (${s.province}; its official quote is the proposal's source; the fact's wording is Sample)` }, AUTHOR);
    if (d.status >= 300) return stop(`accepting ${f.key}`, d);
    proposed.add(f.key);
  }
  // Review nit 2 on #4568: only the library changes this load proposed, never another waiting change of the workspace.
  for (const c of ((await call("GET", "/library/changes?status=WAITING")).body ?? []).filter((x: { kind?: string; key?: string }) => x.kind === "field" && proposed.has(String(x.key)))) {
    const a = await call("POST", `/library/changes/${c.id}/approve`, {}, REVIEWER);
    if (a.status >= 300) return stop(`approving the library change ${c.id}`, a);
  }
  // 3. the gates, cited, as assessment only.
  const url = `/combinations/${combo}/eligibility-gates`;
  const now = (await call("GET", url, undefined, AUTHOR)).body;
  const save = await call("PUT", url, { gates: s.gates, judgement: [], assessmentOnly: true, ...(now?.version ? { version: now.version } : {}) }, AUTHOR);
  if (save.status >= 300) return stop("saving the gates", save);
  // 3b. the source register (G1): each number a gate publishes cites the words wordsFor() names, once, as the author
  // does on Review and release; a number no words of its own gate state stops the load.
  const numbers = ((await call("GET", `/combinations/${combo}/sources`, undefined, AUTHOR)).body?.numbers ?? []) as { kind: string; key: string; address: string; value: string; item: string; passes: boolean }[];
  for (const n of numbers.filter((x) => !x.passes)) {
    const g = s.gates.find((x) => x.key === n.item), q = wordsFor(s, n.item, n.value);
    if (!g || !q) { problems.push(`${s.province}: ${n.item} compares ${n.value}, which no words of its own gate (or its named bound words) state`); return { combination: combo, problems }; }
    const saved = await call("PUT", `/combinations/${combo}/sources/${n.kind}/${encodeURIComponent(n.key)}`, { address: n.address, value: n.value, version: 0, cited: { url: g.source.url, page: g.source.section, quote: q, date: g.source.date } }, AUTHOR);
    if (saved.status >= 300) return stop(`the source of ${n.item} ${n.address} (${n.value})`, saved);
  }
  if (opts.beforeSubmit) { const why = await opts.beforeSubmit(combo); if (why) { problems.push(`${s.province}: ${why}`); return { combination: combo, problems }; } }
  // 4. submit, sign every change, release by a different person.
  const sub = await call("POST", `/combinations/${combo}/submit`, { note: `AS-2d1: ${s.label}, assessment only; gates quoted from the official page (read 25 Nov 2026), fact wording Sample` }, AUTHOR);
  if (sub.status >= 300) return stop("submitting", sub);
  const lines = ((await call("GET", `/combinations/${combo}/review`, undefined, REVIEWER)).body?.submission?.changeSummary ?? []) as { kind: string; key: string }[];
  const signed = await call("POST", `/combinations/${combo}/signoff`, { items: [...new Set(lines.map((x) => `${x.kind}|${x.key}`))], action: "signed" }, REVIEWER);
  if (signed.status >= 300) return stop("signing", signed);
  const appr = await call("POST", `/combinations/${combo}/approve`, undefined, APPROVER);
  if (appr.status >= 300) return stop("releasing", appr);
  return { combination: combo, problems };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const PORT = Number(process.argv[2] ?? 4438), DB = process.argv[3] ?? "xr_studio_runtime_as2d1";
  if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
  if (!existsSync(STREAMS_DIR)) { console.log(`no ${STREAMS_DIR}`); process.exit(2); }
  const { call, sql } = client(PORT, DB);
  let bad = 0;
  for (const { name, file } of streamFiles(process.argv.slice(4))) {
    const r = await loadStream(call, sql, file);
    console.log(`${r.problems.length ? "FAIL" : "PASS"}  ${name}: ${file.label}${r.problems.length ? ` — ${r.problems.join("; ")}` : ` (combination ${r.combination})`}`);
    bad += r.problems.length ? 1 : 0;
  }
  process.exit(bad ? 1 : 0);
}
