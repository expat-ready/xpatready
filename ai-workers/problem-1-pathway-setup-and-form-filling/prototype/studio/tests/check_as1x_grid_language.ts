// AS-1x checks (R1.106; Lead 18's answers Q1 and Q4 on #4946, 4 Dec; P-577, AG-3-4, BR-6 to BR-8, P-236): the grid
// language Express Entry needs, before AS-1c's cited data. Each rule a pass and a fail, on Sample fixture grids (test
// values, never IRCC's):
//   G1 grid.with_spouse: a band reads "with spouse" as worked out (AG-3-4); cannot tell → the line waits for its facts;
//   G2 grid.lowest_clb.<prefix>: the lowest CLB of the four abilities (raw results converted); one missing → named;
//   G3 SUM factors: the items met add up, capped at the factor's maximum; an item's fact missing → the line waits;
//   G4 cap groups: lines of one group (principal's and spouse's) give at most its maximum, with_spouse_maximum with spouse;
//      the lines still add up to the total;
//   G5 the import's checks: SUM items may overlap, ONE_OF bands never; a cap group is listed once, cited, used and known;
//      a grid input is one of the two forms;
//   G6 a grid made before AS-1x keeps its hash (ONE_OF is the default and never hashed);
//   G7 the door (Q4): requiredFacts lists the scores' facts per role; assess fills `scores`, names a missing score fact
//      ({role: spouse} for the spouse's), gives Not eligible below a pass mark naming the grid, and agrees with assess().
//   G8 (with a port: an isolated copy) the migration's columns store a SUM factor and a cap group: imported through the
//      routes and approved by a second person, the grid reads back byte for byte (the same hash).
// No model call (US$0). G1-G7 are pure; G8 runs only with a port and database (never :4400):
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_as1x_grid_language.ts
//   zsh studio/tools/isolated.sh runtime_as1x 4439 start && tsx --tsconfig studio/api/tsconfig.json studio/tests/check_as1x_grid_language.ts 4439 xr_studio_runtime_as1x
import "reflect-metadata";
import { assess } from "../engine/eligibility/assess.ts";
import { gridScore, WITH_SPOUSE } from "../engine/eligibility/scores.ts";
import type { SnapGrid } from "../engine/score-grids.ts";
import type { Snapshot } from "../engine/snapshot.ts";
import { kkey, type Known } from "../engine/resolver.ts";
import { GridFile, gridProblems, gridSha } from "../api/src/library-score-grids.ts";
import { ConfiguratorEligibility, type ReleaseRow } from "../api/src/configurator/eligibility.door.ts";

let pass = 0, fail = 0;
const ok = (n: string, c: unknown, d?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  AS-1x: ${n}${!c && d !== undefined ? ` — ${JSON.stringify(d).slice(0, 500)}` : ""}`); };

// ---------------------------------------------------------------- Sample fixtures (test values, not IRCC's)
const P = "principal", S = "spouse", COMBO = "as1x.sample_combo";
const EDU = "person.sample_education", L = "person.sample_lang", STUDY = "person.sample_study_ca", WORK = "person.sample_work_ca", FUNDS = "person.sample_funds";
const ab = (skill: string) => `${L}.${skill}`;
const eq = (field: string, value: unknown) => ({ op: "eq", field, value });
const and = (...args: unknown[]) => ({ op: "and", args });
const b = (when: Record<string, unknown>, points: number) => ({ when, points, source_ref: "Sample" as const });
const conv = (skill: "READING" | "WRITING" | "LISTENING" | "SPEAKING") => [
  { test: "SAMPLE_TEST", skill, score_min: 4, score_max: 5.5, clb: 6, source_ref: "Sample" as const },
  { test: "SAMPLE_TEST", skill, score_min: 6, score_max: 7.5, clb: 8, source_ref: "Sample" as const },
  { test: "SAMPLE_TEST", skill, score_min: 8, score_max: 9, clb: 10, source_ref: "Sample" as const }];
const grid = (over: Partial<SnapGrid> = {}): SnapGrid => ({
  key: "as1x.grid", label: "AS-1x grid (Sample)", selection_model: "FIXED_PASS_MARK", pass_mark: 40, maximum: 100, combinations: [COMBO], source_ref: "Sample", sha256: "as1x",
  factors: [
    // G1: education's points depend on "with spouse" (20 with, 25 without).
    { key: "education", role: "PRINCIPAL", facts: [EDU, "grid.with_spouse"], maximum: 25, source_ref: "Sample", bands: [b(and(eq(EDU, "degree"), eq("grid.with_spouse", true)), 20), b(and(eq(EDU, "degree"), eq("grid.with_spouse", false)), 25)] },
    // G2: "CLB 8 or more on all four" (10) or "CLB 6-7 on all four" (4).
    { key: "language_all_four", role: "PRINCIPAL", facts: [`grid.lowest_clb.${L}`], maximum: 10, source_ref: "Sample", bands: [b({ op: "gte", field: `grid.lowest_clb.${L}`, value: 8 }, 10), b(and({ op: "gte", field: `grid.lowest_clb.${L}`, value: 6 }, { op: "lt", field: `grid.lowest_clb.${L}`, value: 8 }), 4)] },
    // G3, G4: adaptability items (study 5, work 10), summed, capped at 10, sharing the group "adapt" with the spouse's.
    { key: "adaptability", role: "PRINCIPAL", facts: [STUDY, WORK], maximum: 10, source_ref: "Sample", combine: "SUM", cap_group: "adapt", bands: [b(eq(STUDY, true), 5), b(eq(WORK, true), 10)] },
    { key: "adaptability", role: "SPOUSE", facts: [STUDY, WORK], maximum: 10, source_ref: "Sample", combine: "SUM", cap_group: "adapt", bands: [b(eq(STUDY, true), 5), b(eq(WORK, true), 5)] },
  ],
  language_conversion: [...conv("READING"), ...conv("WRITING"), ...conv("LISTENING"), ...conv("SPEAKING")],
  cap_groups: [{ key: "adapt", maximum: 10, with_spouse_maximum: 8, source_ref: "Sample" }],
  ...over,
});
const GATE = { key: "as1x.funds", label: "Has the settlement funds (Sample)", condition: eq(FUNDS, true), source: { sample: true } };
const snap = (g: SnapGrid = grid()) => ({ combination: { key: COMBO, label: "AS-1x sample combination" }, eligibility: { gates: [GATE], judgement: [], disclaimer: "Indicative only (Sample disclaimer for this check)." }, score_grids: [g] }) as unknown as Snapshot;
type Facts = Record<string, unknown>;
const raw = (skill: string, score: number) => ({ test: "SAMPLE_TEST", skill: skill.toUpperCase(), score });
const LANG: Facts = { [ab("reading")]: raw("reading", 8.5), [ab("writing")]: raw("writing", 6.5), [ab("listening")]: raw("listening", 9), [ab("speaking")]: 10 };
const SINGLE: Facts = { [EDU]: "degree", ...LANG, [STUDY]: true, [WORK]: false, [FUNDS]: true, [WITH_SPOUSE.maritalStatus]: "single" };
const MARRIED: Facts = { ...SINGLE, [WITH_SPOUSE.maritalStatus]: "married" };
const SPOUSE: Facts = { [STUDY]: true, [WORK]: true, [WITH_SPOUSE.accompanying]: true, [WITH_SPOUSE.spouseStatus]: "foreign_national" };
const knownOf = (p: Facts, s: Facts | null = null): Known => {
  const k: Known = new Map();
  for (const [who, f] of [[P, p], ...(s ? [[S, s]] : [])] as [string, Facts][]) for (const [fact, value] of Object.entries(f)) k.set(kkey(who, fact), { value, status: "answered", source: "as1x-check" });
  return k;
};
const score = (p: Facts, s: Facts | null = null, g = grid()) => gridScore(snap(g), knownOf(p, s), g, P, s ? S : null);
const line = (r: ReturnType<typeof score>, factor: string, role = "PRINCIPAL") => r.lines.find((l) => l.factor === factor && l.role === role)!;
const without = (f: Facts, key: string) => Object.fromEntries(Object.entries(f).filter(([k]) => k !== key));

// ---------------------------------------------------------------- G1. grid.with_spouse
{
  const single = score(SINGLE), married = score(MARRIED, SPOUSE);
  ok("G1 pass: education reads \"with spouse\": 25 without a spouse, 20 with an accompanying spouse", line(single, "education").points === 25 && line(married, "education").points === 20, [line(single, "education"), line(married, "education")]);
  const unsure = score(MARRIED, without(SPOUSE, WITH_SPOUSE.accompanying));
  ok("G1 fail: \"with spouse\" cannot be told (the spouse's accompanying not answered) → the line waits for that fact, never a guessed 20 or 25",
    line(unsure, "education").state === "missing" && line(unsure, "education").missing.includes(`spouse:${WITH_SPOUSE.accompanying}`) && !unsure.complete, line(unsure, "education"));
}

// ---------------------------------------------------------------- G2. grid.lowest_clb.<prefix>
{
  // Hand count: reading 8.5 → CLB 10, writing 6.5 → CLB 8, listening 9 → CLB 10, speaking 10 (a CLB) → lowest 8 → 10 points.
  ok("G2 pass: the lowest CLB of four (10, 8, 10, 10) is 8 → 10 points; writing 5 (CLB 6) makes it 6 → 4 points",
    line(score(SINGLE), "language_all_four").points === 10 && line(score({ ...SINGLE, [ab("writing")]: raw("writing", 5) }), "language_all_four").points === 4);
  const gap = score(without(SINGLE, ab("speaking"))), off = score({ ...SINGLE, [ab("reading")]: raw("reading", 2) });
  ok("G2 fail: one ability unanswered → the line waits naming that ability; a score no row converts → named too, never 0",
    line(gap, "language_all_four").state === "missing" && JSON.stringify(line(gap, "language_all_four").missing) === JSON.stringify([ab("speaking")]) && line(off, "language_all_four").missing.includes(ab("reading")) && line(off, "language_all_four").points === null,
    [line(gap, "language_all_four"), line(off, "language_all_four")]);
}

{
  const odd = [99, 9.5, -3, 0].map((v) => line(score({ ...SINGLE, [ab("speaking")]: v }), "language_all_four"));
  ok("G2 fail (breaker minor 1): a number answered outside the whole CLB levels 1-12 (99, 9.5, -3, 0) is never read as a level: the line waits naming it",
    odd.every((l) => l.state === "missing" && l.missing.includes(ab("speaking"))), odd);
}

// ---------------------------------------------------------------- G3. SUM factors
{
  const one = score(SINGLE), both = score({ ...SINGLE, [WORK]: true }), none = score({ ...SINGLE, [STUDY]: false });
  ok("G3 pass: items add (study 5); study 5 + work 10 = 15, capped at the factor's 10; no item met → 0 earned",
    line(one, "adaptability").points === 5 && line(both, "adaptability").points === 10 && line(none, "adaptability").points === 0 && line(none, "adaptability").state === "earned", [line(one, "adaptability"), line(both, "adaptability")]);
  const gap = score(without(SINGLE, WORK));
  ok("G3 fail: one item's fact unanswered → the line waits naming it, never the 5 the other item gives",
    line(gap, "adaptability").state === "missing" && line(gap, "adaptability").points === null && line(gap, "adaptability").missing.includes(WORK), line(gap, "adaptability"));
}

// ---------------------------------------------------------------- G4. cap groups across roles
{
  // Hand count, married: principal study 5; spouse study 5 + work 5 = 10 → group 15, with spouse at most 8: the spouse's
  // line (last) gives 3. Total 20 + 10 + 5 + 3 = 38, below the 40 pass mark by 2.
  const r = score(MARRIED, SPOUSE), sp = line(r, "adaptability", "SPOUSE");
  ok("G4 pass: principal 5 + spouse 10 in the group, capped at 8 with spouse: the spouse's line gives 3; lines add up to the total 38",
    line(r, "adaptability").points === 5 && sp.points === 3 && sp.capGroup === "adapt" && /capped by adapt/.test(sp.source_ref) && r.total === 38 && r.lines.reduce((n, l) => n + (l.points ?? 0), 0) === r.total && r.gapToPass === 2, r.lines);
  const noCap = score(MARRIED, SPOUSE, grid({ cap_groups: [{ key: "adapt", maximum: 20, source_ref: "Sample" }] }));
  const single = score({ ...SINGLE, [WORK]: true });
  ok("G4 fail: with no spouse maximum the group's 20 lets 15 through; without a spouse the plain maximum (10) applies to the principal's 10",
    line(noCap, "adaptability", "SPOUSE").points === 10 && noCap.total === 45 && line(single, "adaptability").points === 10 && line(single, "adaptability", "SPOUSE").state === "not_counted", [noCap.total, line(single, "adaptability")]);
}

// ---------------------------------------------------------------- G5. the import's checks
{
  const file = (g: SnapGrid) => { const { sha256: _, ...f } = g; return GridFile.parse(JSON.parse(JSON.stringify(f))); };
  ok("G5 pass: the fixture grid imports (SUM items that one answer could both match, a cap group, both grid inputs)", gridProblems(file(grid())).length === 0, gridProblems(file(grid())));
  const g = grid();
  const oneOf = { ...g, factors: g.factors.map((f) => (f.key === "adaptability" ? { ...f, combine: undefined, bands: [b(eq(STUDY, true), 5), b({ op: "in", field: STUDY, value: [true] }, 5)] } : f)) };
  const problems = [
    gridProblems(file(oneOf)).some((x) => /overlap/.test(x)),
    gridProblems(file({ ...g, factors: g.factors.map((f) => ({ ...f, cap_group: f.cap_group ? "nope" : undefined })) })).some((x) => /cap group "nope", which the file does not list/.test(x)),
    gridProblems(GridFile.parse({ ...file(g), cap_groups: [{ key: "adapt", maximum: 10 }] })).some((x) => /Cap group "adapt" has neither a source_ref/.test(x)),
    gridProblems(file({ ...g, cap_groups: [...g.cap_groups!, { key: "unused", maximum: 5, source_ref: "Sample" }] })).some((x) => /"unused" has no factor/.test(x)),
    gridProblems(file({ ...g, cap_groups: [g.cap_groups![0], g.cap_groups![0]] })).some((x) => /listed twice/.test(x)),
    gridProblems(file({ ...g, factors: [{ ...g.factors[0], facts: [EDU, "grid.spouse_says"] }, ...g.factors.slice(1)] })).some((x) => /not a grid input/.test(x)),
    // Breaker Major 1: a band on a grid input that can never be met; minor 4: the same item twice; minor 5: a prefix that is a grid input.
    gridProblems(file({ ...g, factors: [{ ...g.factors[0], bands: [b(and(eq(EDU, "degree"), eq("grid.with_spouse", "yes")), 20)] }, ...g.factors.slice(1)] })).some((x) => /grid.with_spouse is yes or no/.test(x)),
    gridProblems(file({ ...g, factors: [g.factors[0], { ...g.factors[1], bands: [b({ op: "gte", field: `grid.lowest_clb.${L}`, value: 13 }, 10)] }, ...g.factors.slice(2)] })).some((x) => /range holds no CLB level/.test(x)),
    gridProblems(file({ ...g, factors: [g.factors[0], { ...g.factors[1], bands: [b({ op: "eq", field: `grid.lowest_clb.${L}`, value: "eight" }, 10)] }, ...g.factors.slice(2)] })).some((x) => /a CLB level, a whole number/.test(x)),
    gridProblems(file({ ...g, factors: g.factors.map((f) => (f.key === "adaptability" && f.role === "PRINCIPAL" ? { ...f, bands: [...f.bands, b(eq(STUDY, true), 5)] } : f)) })).some((x) => /are the same item/.test(x)),
    gridProblems(file({ ...g, factors: [g.factors[0], { ...g.factors[1], facts: ["grid.lowest_clb.grid.with_spouse"], bands: [b({ op: "gte", field: "grid.lowest_clb.grid.with_spouse", value: 8 }, 10)] }, ...g.factors.slice(2)] })).some((x) => /not a grid input/.test(x)),
  ];
  ok("G5 fail: overlapping ONE_OF bands, an unknown cap group, an uncited cap group, an unused one, one listed twice, an unknown grid input, with spouse said as \"yes\", a CLB range past 12 or in words, the same SUM item twice and a prefix that is a grid input are each refused in words", problems.every(Boolean), problems);
}

// ---------------------------------------------------------------- G6. a grid made before AS-1x keeps its hash
{
  const old = { key: "as1x.old", label: "Before AS-1x (Sample)", selection_model: "DRAW_RANKING", pass_mark: null, maximum: 10, combinations: [COMBO], source_ref: "Sample", factors: [{ key: "f", role: "PRINCIPAL", facts: [EDU], maximum: 10, source_ref: "Sample", bands: [b(eq(EDU, "degree"), 10)] }], language_conversion: [] };
  const spelled = { ...old, factors: [{ ...old.factors[0], combine: "ONE_OF" }] };
  ok("G6 pass: a file that spells combine ONE_OF hashes as the one that leaves it out (the default is never hashed)", gridSha(GridFile.parse(old)) === gridSha(GridFile.parse(spelled)) && !("combine" in GridFile.parse(spelled).factors[0]));
  const two = [{ key: "a", maximum: 5, source_ref: "Sample" }, { key: "b", maximum: 5, source_ref: "Sample" }];
  const withCaps = (caps: typeof two) => ({ ...old, cap_groups: caps, factors: [{ ...old.factors[0], cap_group: "a" }, { ...old.factors[0], key: "g", cap_group: "b" }] });
  ok("G6 pass (breaker minor 6): two cap groups in either order give one hash", gridSha(GridFile.parse(withCaps(two))) === gridSha(GridFile.parse(withCaps([...two].reverse()))));
  ok("G6 fail: SUM is part of the hash (one word changes the grid)", gridSha(GridFile.parse({ ...old, factors: [{ ...old.factors[0], combine: "SUM" }] })) !== gridSha(GridFile.parse(old)));
}

// ---------------------------------------------------------------- G7. the door (Q4)
{
  const s = snap(), row: ReleaseRow = { id: "00000000-0000-4000-8000-000000000a1c", combinationId: "c1", version: 1, status: "RELEASED", sha256: "as1x-release", snapshot: s };
  const door = new ConfiguratorEligibility({ released: async () => [row], byId: async (id) => (id === row.id ? row : null) });
  const facts = (await door.requiredFacts(row.id)).facts.map((f) => `${f.role}|${f.key}`);
  ok("G7 pass (requiredFacts): the gate's fact, each score fact per role, the four abilities behind the lowest CLB, and \"with spouse\"'s inputs are listed; no grid.* key",
    [`principal|${FUNDS}`, `principal|${EDU}`, `principal|${ab("speaking")}`, `principal|${WORK}`, `spouse|${STUDY}`, `principal|${WITH_SPOUSE.maritalStatus}`, `spouse|${WITH_SPOUSE.accompanying}`].every((x) => facts.includes(x)) && !facts.some((x) => x.includes("|grid.")), facts);
  const persons = (p: Facts, sp: Facts | null) => [{ role: "principal" as const, known: p }, ...(sp ? [{ role: "spouse" as const, known: sp }] : [])];
  const full = await door.assess({ release_id: row.id, persons: persons(MARRIED, SPOUSE) });
  const engine = assess(s, knownOf(MARRIED, SPOUSE), P, undefined, S)!;
  ok("G7 pass (assess): scores are filled (38 of 100, spouse line keyed spouse.adaptability), below the 40 pass mark → Not eligible naming the grid; the same outcome as assess()",
    full.scores[0]?.total === 38 && full.scores[0].lines.some((l) => l.factor === "spouse.adaptability" && l.points === 3) && full.outcome === "NOT_ELIGIBLE" && full.reasons.some((r) => r.kind === "GATE_NOT_MET" && r.ref === "as1x.grid" && /2 below the pass mark/.test(r.words)) && engine.outcome === full.outcome,
    { outcome: full.outcome, reasons: full.reasons, scores: full.scores });
  const gap = await door.assess({ release_id: row.id, persons: persons({ ...MARRIED, [WORK]: true }, without(SPOUSE, WORK)) });
  ok("G7 fail (assess): the spouse's work unanswered → Possibly eligible, the fact named as the spouse's ({role: spouse}), its line points null, never Not eligible",
    gap.outcome === "POSSIBLY_ELIGIBLE" && gap.missing_facts.some((m) => m.role === "spouse" && m.key === WORK) && gap.reasons.some((r) => r.kind === "FACT_MISSING" && r.role === "spouse") && gap.scores[0].lines.find((l) => l.factor === "spouse.adaptability")!.points === null,
    { outcome: gap.outcome, missing: gap.missing_facts });
  const noGrid = await new ConfiguratorEligibility({ released: async () => [], byId: async () => ({ ...row, snapshot: { ...s, score_grids: undefined } }) }).assess({ release_id: row.id, persons: persons(MARRIED, SPOUSE) });
  ok("G7 fail (no grid): a release with no grid answers scores [] and the gates' own outcome, as before AS-1x", noGrid.scores.length === 0 && noGrid.outcome === "LIKELY_ELIGIBLE", noGrid);
}

// ---------------------------------------------------------------- G8. stored and read back (an isolated copy)
const PORT = Number(process.argv[2] ?? 0);
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
if (PORT) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other checks
  const call = async (method: string, path: string, body?: unknown, actor = "user-A"): Promise<{ status: number; body: any }> => {
    const r = await fetch(`http://localhost:${PORT}/api${path}`, { method, headers: { "x-actor": actor, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let x: unknown = t; try { x = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: x };
  };
  const DBNAME = process.argv[3] ?? "xr_studio_runtime_as1x";
  const { execFileSync } = await import("node:child_process"), { existsSync } = await import("node:fs");
  const PSQL = ["/opt/homebrew/opt/postgresql@18/bin/psql", "/usr/local/bin/psql", "/usr/bin/psql"].find((x) => existsSync(x)) ?? "psql";
  const sql = (q: string) => execFileSync(PSQL, [`postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, "-X", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const refused = (q: string) => { try { sql(`begin; ${q}; rollback;`); return ""; } catch (e) { return String((e as { stderr?: string }).stderr ?? e); } };
  // Review nit 2: this check's own platform-wide rows (the demo reset does not touch them), cleared before and after.
  const clear = () => sql(`delete from library_change where kind = 'score_grid' and key like 'as1x.%'; delete from score_ruleset where key like 'as1x.%'`);
  clear();
  // As AS-1g's check: the demo reset and the sample load give the library its combinations (wp.family among them).
  await call("POST", "/demo/reset", { confirm: "RESET" });
  const loaded = await call("POST", "/demo/load", {});
  if (loaded.status >= 300) { console.error("STOP  the sample did not load", loaded.body); process.exit(2); }
  const combo = "wp.family";
  const { sha256: _, ...f } = grid({ key: "as1x.stored", combinations: [combo] });
  const file = GridFile.parse(JSON.parse(JSON.stringify(f)));
  const p = await call("POST", "/library/score-grids", { grid: file, reason: "AS-1x check: a SUM factor and a cap group, stored." });
  const a = p.status < 300 ? await call("POST", `/library/changes/${p.body.id}/approve`, { note: "Second person (AS-1x check)." }, "user-B") : p;
  const back = (await call("GET", "/library/score-grids", undefined, "user-B")).body?.grids?.find((x: { key: string }) => x.key === "as1x.stored");
  const { sha256: sha, imported_at: __, ...read } = back ?? {};
  ok("G8 pass: imported and approved, the grid reads back with its SUM factors, cap groups and grid inputs, byte for byte (same hash)",
    p.status < 300 && a.status < 300 && JSON.stringify(GridFile.parse(read)) === JSON.stringify(file) && sha === gridSha(file), { propose: [p.status, p.body?.detail], approve: [a.status, a.body?.detail], read });
  const bad = await call("POST", "/library/score-grids", { grid: { ...file, key: "as1x.bad", factors: file.factors.map((x) => ({ ...x, cap_group: x.cap_group ? "nope" : undefined })) }, reason: "AS-1x check: an unknown cap group." });
  // Review Important 1: the database keeps cap groups cited and whole, and a factor's cap group listed by its ruleset.
  const rid = sql(`select id from score_ruleset where key = 'as1x.stored'`);
  const db = [
    refused(`update score_ruleset set cap_groups = '[{"key":"adapt","maximum":-5,"source_ref":"Sample"}]' where id = '${rid}'`),
    refused(`update score_ruleset set cap_groups = '[{"key":"adapt","maximum":8}]' where id = '${rid}'`),
    refused(`update score_ruleset set cap_groups = '"adapt"' where id = '${rid}'`),
    refused(`update score_factor set cap_group = 'nope' where ruleset_id = '${rid}' and cap_group = 'adapt'`),
  ];
  ok("G8 pass (database): the stored grid's cap groups pass the database's own checks", rid && db.length === 4);
  ok("G8 fail (database, review Important 1): a negative maximum, an uncited group, a non-array value and a factor naming an unlisted group are each refused by the database",
    /score_ruleset_cap_groups_ok/.test(db[0]) && /score_ruleset_cap_groups_ok/.test(db[1]) && /score_ruleset_cap_groups_ok/.test(db[2]) && /score_factor_cap_group_known/.test(db[3]), db.map((x) => x.slice(0, 120)));
  ok("G8 fail: a file naming a cap group it does not list is refused (400) and nothing is proposed", bad.status === 400 && (bad.body?.problems ?? []).some((x: string) => /cap group "nope", which the file does not list/.test(x)), [bad.status, bad.body?.problems]);
}

if (PORT) { const { execFileSync } = await import("node:child_process"), { existsSync } = await import("node:fs");
  const PSQL = ["/opt/homebrew/opt/postgresql@18/bin/psql", "/usr/local/bin/psql", "/usr/bin/psql"].find((x) => existsSync(x)) ?? "psql";
  execFileSync(PSQL, [`postgresql://xr_studio@127.0.0.1:54329/${process.argv[3] ?? "xr_studio_runtime_as1x"}`, "-X", "-q", "-Atc", "delete from library_change where kind = 'score_grid' and key like 'as1x.%'; delete from score_ruleset where key like 'as1x.%'"]); }

console.log(`\nAS-1x: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
