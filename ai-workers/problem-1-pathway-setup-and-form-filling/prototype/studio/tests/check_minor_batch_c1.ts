// MINOR-BATCH-C1 (bulk Minor lane C, forms and packs; the Lead's brief of 16 Dec): one step per qa/BUGS.md row this PR
// fixes; each step fails on main 4cb1d34531 and passes once its row is fixed. Run a part alone with --only QA-<n>.
// Isolated copy only, never :4400; Visitor visa is configured on the copy as the runtime lane does it when it is missing
// (tests/runtime/setup_visitor_visa.ts, then acceptance/lib/setup_vv_m3.ts; US$0, no AI call). Run:
//   zsh studio/tools/isolated.sh minor_batch_c1 4493 start && tsx studio/tests/check_minor_batch_c1.ts 4493 xr_studio_minor_batch_c1
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { openCase, needVisitorVisa, yearsAgo, call, sql, CLIENT, DB, PORT } from "../acceptance/lib/m3.ts";
import { buildSnapshot } from "../engine/snapshot.ts";
import { pqrPicksFromRounds, type PqrAnswer } from "../engine/pqr-picks.ts";
import { namesOf } from "../engine/fact-words.ts";

let fails = 0, ran = 0;
const ok = (l: string, c: boolean, info?: unknown) => { ran++; if (!c) fails++; console.log(`${c ? "PASS" : "FAIL"}  ${l}${c ? "" : "  " + JSON.stringify(info ?? "").slice(0, 400)}`); };
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;
const part = (row: string) => !only || only === row;
type Q = { subjectId: string; fact: string; options: { key: string; label: string }[] | null };

// Setup: Visitor visa on this copy, unless it has it already (a fresh copy from run-suites.sh does not).
const hasVv = () => { try { return !!sql(`select id from combination where combination_key='vv.single'`); } catch { return false; } };
if (!hasVv()) {
  const tsx = join(import.meta.dirname, "..", "node_modules", ".bin", "tsx"), cfg = join(import.meta.dirname, "..", "api", "tsconfig.json");
  const step = (f: string) => execFileSync(tsx, ["--tsconfig", cfg, f, String(PORT), DB], { stdio: ["ignore", "ignore", "inherit"], timeout: 900_000 });
  try { step(join(import.meta.dirname, "runtime", "setup_visitor_visa.ts")); }
  catch { console.error("STOP  setup_visitor_visa.ts did not configure Visitor visa on this copy"); process.exit(2); }
  // setup_vv_m3.ts exits 1 by design while its not-built lines (M3-0, M3-8) fail; the steps below check what they need.
  try { step(join(import.meta.dirname, "..", "acceptance", "lib", "setup_vv_m3.ts")); } catch (e) { console.log(`NOTE  setup_vv_m3.ts exited non-zero (expected while M3-0, M3-8 are not built): ${String((e as Error).message).split("\n")[0].slice(0, 200)}`); }
  if (!hasVv()) { console.error("STOP  Visitor visa is not on this copy after its setup"); process.exit(2); }
}

const c = await openCase(needVisitorVisa(), [{ role: "principal", name: "Sample Client A", dob: yearsAgo(40) }] as Parameters<typeof openCase>[1]);
const A = c.subjects["Sample Client A"];
const view = async () => (await call("GET", `/runtime/cases/${c.id}/questionnaire`, undefined, CLIENT)).body;
const qs = async (): Promise<Q[]> => ((await view())?.sections ?? []).flatMap((s: { questions: Q[] }) => s.questions);

if (part("QA-1143")) {
  // QA-1143: "Province or territory, if in Canada" offers the names, while the stored answer keeps the form's code.
  const all = await qs();
  for (const fact of ["person.education_province_state", "person.occupation_province_state"]) {
    const q = all.find((x) => x.subjectId === A && x.fact === fact);
    const labels = (q?.options ?? []).map((o) => o.label);
    ok(`QA-1143: ${fact} offers names (Ontario, Yukon), no two-letter code`, labels.includes("Ontario") && labels.includes("Yukon") && !labels.some((l) => /^[A-Z]{2}$/.test(l)), q?.options?.slice(0, 4));
    ok(`QA-1143: ${fact} keeps the form's code as the answer's key`, !!q?.options?.length && q.options.some((o) => o.label === "Alberta" && o.key.toUpperCase() === "AB"), q?.options?.slice(0, 2));
  }
}

if (part("QA-1142")) {
  // QA-1142: a period that ends before it starts is flagged on its end, as the visit's dates are; a right one is not.
  type S = { subjectId: string; section: string; problems?: { field: string; row: string | null; message: string }[] };
  const put = (fact: string, value: unknown) => call("PUT", `/runtime/cases/${c.id}/answers/${A}/${fact}`, { value, expectedId: null }, CLIENT);
  const flagged = async (fact: string) => ((await view())?.sections ?? []).filter((x: S) => x.subjectId === A).flatMap((x: S) => x.problems ?? []).filter((p: { field: string; message: string }) => p.field === fact && /ends before it starts/.test(p.message));
  await put("person.current_residence_status_from", "2015-01-01"); await put("person.current_residence_status_to", "2001-01-01");
  ok("QA-1142: a residence status from 2015-01-01 to 2001-01-01 is flagged on its end", (await flagged("person.current_residence_status_to")).length === 1, await flagged("person.current_residence_status_to"));
  const q = (await qs()).find((x) => x.subjectId === A && x.fact === "person.current_residence_status_to") as unknown as { answer: { problems: string[] } | null };
  ok("QA-1142: the end's own answer carries the words, so the question shows them", !!q?.answer?.problems.some((p) => /ends before it starts/.test(p)), q?.answer);
  const fix = await call("PUT", `/runtime/cases/${c.id}/answers/${A}/person.current_residence_status_to`, { value: "2020-01-01", expectedId: q?.answer && (q.answer as unknown as { id: string }).id }, CLIENT);
  ok("QA-1142 control: the end is changed to 2020-01-01", fix.status < 300, fix.body);
  ok("QA-1142 control: a residence status from 2015 to 2020 is not flagged", (await flagged("person.current_residence_status_to")).length === 0, await flagged("person.current_residence_status_to"));
  const app = (await qs()).find((x) => x.fact === "case.funds_available_cad")!.subjectId;
  await call("PUT", `/runtime/cases/${c.id}/answers/${app}/case.intended_stay_from`, { value: "2027-02-10", expectedId: null }, CLIENT);
  await call("PUT", `/runtime/cases/${c.id}/answers/${app}/case.intended_stay_to`, { value: "2027-02-01", expectedId: null }, CLIENT);
  const stay = ((await view())?.sections ?? []).flatMap((x: S) => x.problems ?? []).filter((p: { field: string; message: string }) => p.field === "case.intended_stay_to" && /ends before it starts/i.test(p.message));
  ok("QA-1142: the visit that ends before it starts keeps its own check only (one note on its end, not two)", stay.length === 1, stay);
}

if (part("QA-238")) {
  // QA-238 (P-121): a pick both readings make is Ready only while no reading lists its own sentence as unresolved. The
  // saved real PQR runs of Visitor visa (#530, US$0), with the second reading's unresolved list naming the sentence the
  // security pick quotes, as qa saw it on #1040.
  const SOLUTION = join(import.meta.dirname, "..", "..", ".."), RUNS = join(SOLUTION, "prototype", "p2", "runs");
  const saved = (f: string) => ({ output: JSON.parse(String(JSON.parse(readFileSync(join(RUNS, f), "utf8")).raw_output)) as PqrAnswer, from: "replay" as const, runFile: `prototype/p2/runs/${f}`, costUsd: 0 });
  const draft = saved("studio-pqr-picks-temporary-residence-visitors-visitor-vis-477759eb-live-20261102t130120961z-f7bbaa.json");
  const check = saved("studio-pqr-picks-check-temporary-residence-visitors-visitor-vis-477759eb-live-20261102t130134336z-f5e99a.json");
  const GUIDE = "prototype/p1/inventory/guide-5256.text.inventory.json";
  const guide = { file: GUIDE, sha256: "0".repeat(64), text: String(JSON.parse(readFileSync(join(SOLUTION, GUIDE), "utf8")).text), code: "Guide 5256" };
  const vv = sql(`select id from combination where combination_key='vv.single'`)!;
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DB}` }) } as never);
  const s = (await buildSnapshot(db as never, sql(`select workspace_id from combination where id='${vv}'`)!, vv, "draft")).snapshot;
  await db.$disconnect();
  const names = namesOf(s.placements as { fact: string; question_text?: string | null }[]);
  const at = { runId: "00000000-0000-4000-8000-000000000000", combinationId: vv };
  // Both readings pick the criminal-record question by its key (an exact match), quoting the guide's own sentence.
  const quote = draft.output.picks.find((p) => /no record of criminal activity/.test(p.quote))!.quote;
  const pick = { role: "principal", asks: "person.criminal_history", quote, why: "The officer checks that the person is law abiding." };
  const both = (unresolved: PqrAnswer["unresolved"]) => ({ draft: { ...draft, output: { picks: [pick], unresolved: [] } }, check: { ...check, output: { picks: [pick], unresolved } } });
  const plain = pqrPicksFromRounds(s, both([]), guide, at, names).items;
  const after = pqrPicksFromRounds(s, both([{ passage: quote, reason: "Military service and a government position could also bear on it." }]), guide, at, names).items;
  const other = pqrPicksFromRounds(s, both([{ passage: draft.output.unresolved[0].passage, reason: "Another sentence." }]), guide, at, names).items;
  const of = (items: typeof plain) => items.find((i) => (i.payload as { factKey?: string }).factKey === "person.criminal_history");
  ok("QA-238 control: with no note on its sentence, a pick both readings make by the question's key is Ready", of(plain)?.confidence === "ready" && of(plain)?.agreement === "agreed", of(plain) && { c: of(plain)!.confidence, a: of(plain)!.agreement, items: plain.length });
  ok("QA-238: a reading that lists the pick's own sentence as unresolved makes it Check (never Ready), with that note", of(after)?.confidence === "check" && /unresolved/.test(of(after)?.reason ?? "") && /Military service/.test(of(after)?.reason ?? ""), of(after) && { c: of(after)!.confidence, r: of(after)!.reason });
  ok("QA-238: a note on another sentence leaves it Ready", of(other)?.confidence === "ready", of(other) && { c: of(other)!.confidence });
}

console.log(`${ran - fails}/${ran} passed`);
process.exit(fails ? 1 : 0);
