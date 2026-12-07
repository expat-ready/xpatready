// QA-906 (Major; Lead 43's ruling on #5556): the facts a score grid reads have a kind of answer (a whole number in a
// range, yes or no, or one of the grid's own list), checked at input so an invalid answer is never stored; and the
// scoring reads an answer it cannot read as missing, never as an earned 0. Each rule a pass and a fail, on a Sample
// fixture grid (test values, never IRCC's) plus AS-1c's two Express Entry grid files as committed:
//   T1 the import: fact_types are read; a wrong fact type is refused (a list on a number, no list on a choice, min above
//      max, whole on yes or no); one naming a fact no factor reads, or refusing a value the grid's bands or "with spouse"
//      read, is a problem; a grid without them keeps its hash (the key is never written when absent);
//   T2 AS-1c's files: age a whole number from 0 to 120, marital status one of the grid's list (the codes "with spouse"
//      reads among them), every fact type Sample;
//   T3 the door: requiredFacts gives the grid's kind of answer (`checked`, whole, min, max, the list) over the library's;
//      a fact the grid does not type is not `checked`;
//   T4 the scoring's safety net: "abc", 29.5 or 200 as a whole age 0-120, a code off the list, "yes" as text for yes or
//      no: the line is missing and the fact named, never an earned 0; a grid without fact_types reads an answer as its
//      bands do (letters where a band compares numbers: missing);
//   T5 the words at input: the server's refusal and the sheet's number words say what the field takes.
// Pure: no port, no database, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_qa906_fact_types.ts
import "reflect-metadata";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { SnapGrid } from "../engine/score-grids.ts";
import { readableBy, WITH_SPOUSE } from "../engine/eligibility/scores.ts";
import { GridFile, gridProblems, gridSha } from "../api/src/library-score-grids.ts";
import { ConfiguratorEligibility, type ReleaseRow } from "../api/src/configurator/eligibility.door.ts";
import { wrongKind } from "../api/src/front-office/assessment/service.ts";
import { choiceWords, NOT_A_NUMBER, numberWords } from "../web/src/modules/front-office/assessment/contract.ts";

let pass = 0, fail = 0;
const ok = (n: string, c: unknown, d?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  QA-906: ${n}${!c && d !== undefined ? ` — ${JSON.stringify(d).slice(0, 500)}` : ""}`); };

// ---------------------------------------------------------------- Sample fixture (test values, not IRCC's)
const COMBO = "qa906.sample_combo", AGE = "person.sample_age", EDU = "person.sample_education", FLAG = "person.sample_flag", OTHER = "person.sample_other";
const band = (when: Record<string, unknown>, points: number) => ({ when, points, source_ref: "Sample" as const });
const AGE_TYPE = { value_type: "number", whole: true, min: 0, max: 120, source_ref: "Sample" };
const file = (over: Record<string, unknown> = {}) => ({
  key: "qa906.grid", label: "QA-906 grid (Sample)", selection_model: "DRAW_RANKING", pass_mark: null, maximum: 100, combinations: [COMBO], source_ref: "Sample",
  factors: [
    { key: "qa906.age", role: "PRINCIPAL", facts: [AGE], maximum: 40, source_ref: "Sample", bands: [band({ op: "and", args: [{ op: "gte", field: AGE, value: 18 }, { op: "lt", field: AGE, value: 36 }] }, 40), band({ op: "gte", field: AGE, value: 36 }, 10)] },
    { key: "qa906.education", role: "PRINCIPAL", facts: [EDU], maximum: 40, source_ref: "Sample", bands: [band({ op: "eq", field: EDU, value: "degree" }, 40), band({ op: "eq", field: EDU, value: "none" }, 0)] },
    { key: "qa906.flag", role: "PRINCIPAL", facts: [FLAG], maximum: 20, source_ref: "Sample", bands: [band({ op: "eq", field: FLAG, value: true }, 20)] },
  ],
  language_conversion: [],
  fact_types: { [AGE]: AGE_TYPE, [EDU]: { value_type: "single_choice", allowed_values: ["none", "degree", "diploma"], source_ref: "Sample" }, [FLAG]: { value_type: "yes_no", source_ref: "Sample" } },
  ...over,
});
const types = (t: Record<string, unknown>) => ({ ...file().fact_types, ...t });

// ---------------------------------------------------------------- T1. the import
{
  const g = GridFile.parse(file());
  ok("T1 pass: fact_types are read from the file", g.fact_types?.[AGE]?.whole === true && g.fact_types?.[AGE]?.max === 120 && g.fact_types?.[EDU]?.allowed_values?.length === 3, g.fact_types);
  ok("T1 pass: the fixture has no problem", gridProblems(g).length === 0, gridProblems(g));
  const refused = (what: string, t: unknown) => ok(`T1 fail: ${what} is refused`, !GridFile.safeParse(file({ fact_types: types({ [AGE]: t }) })).success);
  refused("a list on a number fact", { ...AGE_TYPE, allowed_values: ["a"] });
  refused("a single_choice without its list", { value_type: "single_choice", source_ref: "Sample" });
  refused("min above max", { ...AGE_TYPE, min: 50, max: 10 });
  refused("whole on a yes or no fact", { value_type: "yes_no", whole: true, source_ref: "Sample" });
  refused("an unknown kind (text)", { value_type: "text", source_ref: "Sample" });
  refused("a list code that is not a lowercase code", { value_type: "single_choice", allowed_values: ["Never Married"], source_ref: "Sample" });
  const problems = (t: Record<string, unknown>) => gridProblems(GridFile.parse(file({ fact_types: types(t) })));
  ok("T1 fail: a fact type naming a fact no factor reads is a problem", problems({ [OTHER]: AGE_TYPE }).some((x) => /person\.sample_other.*no factor of the grid reads/.test(x)), problems({ [OTHER]: AGE_TYPE }));
  ok("T1 fail: a list that leaves out a value a band reads is a problem", problems({ [EDU]: { value_type: "single_choice", allowed_values: ["none"], source_ref: "Sample" } }).some((x) => /does not admit "degree"/.test(x)));
  ok("T1 fail: yes or no on a fact a band compares as a number is a problem", problems({ [AGE]: { value_type: "yes_no", source_ref: "Sample" } }).some((x) => /compares it as a number/.test(x)));
  ok("T1 fail: a number on a fact a band reads as true or false is a problem", problems({ [FLAG]: AGE_TYPE }).some((x) => /does not admit true/.test(x)));
  ok("T1 fail: a fact type with neither a source nor the label Sample is a problem", problems({ [AGE]: { value_type: "number" } }).some((x) => /fact_types "person\.sample_age" has neither a source_ref/.test(x)));
  const spouse = (list: string[]) => gridProblems(GridFile.parse(file({ cap_groups: [{ key: "qa906.cap", maximum: 40, with_spouse_maximum: 30, source_ref: "Sample" }],
    factors: file().factors.map((f) => (f.key === "qa906.age" ? { ...f, cap_group: "qa906.cap" } : f)), fact_types: types({ [WITH_SPOUSE.maritalStatus]: { value_type: "single_choice", allowed_values: list, source_ref: "Sample" } }) })));
  ok("T1 pass: a marital status list with \"with spouse\"'s codes has no problem", spouse(["never_married", "married", "common_law"]).length === 0, spouse(["never_married", "married", "common_law"]));
  ok("T1 fail: a marital status list without \"married\" is a problem (\"with spouse\" could never be read)", spouse(["never_married", "common_law"]).some((x) => /does not admit "married", which "with spouse" reads/.test(x)), spouse(["never_married", "common_law"]));
  const bare = file(); delete (bare as Record<string, unknown>).fact_types;
  ok("T1 pass: a grid without fact_types parses without the key (its hash unchanged by this change)", !("fact_types" in GridFile.parse(bare)));
  ok("T1 fail: a fact type is part of the hash (one limit changes the grid)", gridSha(GridFile.parse(file())) !== gridSha(GridFile.parse(file({ fact_types: types({ [AGE]: { ...AGE_TYPE, max: 99 } }) }))));
}

// ---------------------------------------------------------------- T2. AS-1c's two Express Entry files
for (const name of ["express-entry-fsw.json", "express-entry-crs.json"]) {
  const g = GridFile.parse(JSON.parse(readFileSync(join(import.meta.dirname, "..", "samples", "score-grids", name), "utf8")));
  ok(`T2 ${name}: no import problem`, gridProblems(g).length === 0, gridProblems(g));
  const age = g.fact_types?.["person.age_years"], ms = g.fact_types?.["person.marital_status"];
  ok(`T2 ${name}: age is a whole number from 0 to 120`, age?.value_type === "number" && age.whole === true && age.min === 0 && age.max === 120, age);
  ok(`T2 ${name}: marital status is one of the grid's list, "with spouse"'s codes among them`, ms?.value_type === "single_choice" && WITH_SPOUSE.partnered.every((c) => ms.allowed_values?.includes(c)) && !!ms.allowed_values?.includes("single"), ms);
  ok(`T2 ${name}: marital status uses the library's own codes (the IMM form's list; review round 1 Important 2)`, JSON.stringify(ms?.allowed_values) === JSON.stringify(["single", "married", "common_law", "legally_separated", "divorced", "widowed", "annulled_marriage"]), ms?.allowed_values);
  ok(`T2 ${name} fail (review round 2, item 7): "unknown" marital status is never read as a known status (refused at input, missing in the scoring)`, ms?.value_type === "single_choice" && !ms.allowed_values?.includes("unknown") && !readableBy(g as unknown as SnapGrid, "person.marital_status", "unknown") && readableBy(g as unknown as SnapGrid, "person.marital_status", "single"));
  const notSample = Object.entries(g.fact_types ?? {}).filter(([, t]) => t.source_ref !== "Sample").map(([k]) => k);
  ok(`T2 ${name}: every fact type is labelled Sample (a sanity range or the grid's own codes, not an official value)`, notSample.length === 0, notSample);
}

// ---------------------------------------------------------------- T3, T4. the door and the scoring
{
  const g = { ...GridFile.parse(file()), sha256: "qa906" } as unknown as SnapGrid;
  const snap = (grid: SnapGrid) => ({ combination: { key: COMBO, label: "QA-906 sample combination" }, eligibility: { gates: [{ key: "qa906.gate", label: "A gate (Sample)", condition: { op: "eq", field: OTHER, value: "yes" }, source: { sample: true } }], judgement: [], disclaimer: "Indicative only (Sample disclaimer for this check)." },
    score_grids: [grid], canonical_fields: [{ id: AGE, meaning: "Age (Sample library words)", value_type: "text" }] });
  const doorOf = (grid: SnapGrid) => { const row: ReleaseRow = { id: "00000000-0000-4000-8000-000000000906", combinationId: "c1", version: 1, status: "RELEASED", sha256: "qa906-release", snapshot: snap(grid) }; return { row, door: new ConfiguratorEligibility({ released: async () => [row], byId: async (id) => (id === row.id ? row : null) }) }; };
  const { row, door } = doorOf(g);
  const req = (await door.requiredFacts(row.id)).facts, of = (k: string) => req.find((f) => f.key === k);
  ok("T3 pass: age takes the grid's kind of answer over the library's text (a whole number from 0 to 120, checked)", of(AGE)?.value_type === "number" && of(AGE)?.checked === true && of(AGE)?.whole === true && of(AGE)?.min === 0 && of(AGE)?.max === 120, of(AGE));
  ok("T3 pass: a choice carries the grid's own list", of(EDU)?.value_type === "single_choice" && JSON.stringify(of(EDU)?.allowed_values) === JSON.stringify(["none", "degree", "diploma"]), of(EDU));
  ok("T3 fail: a fact the grid does not type is not checked (the library's kind, as before)", !!of(OTHER) && of(OTHER)?.checked === undefined && of(OTHER)?.whole === undefined, of(OTHER));

  const line = async (known: Record<string, unknown>, factor: string, d = door) => { const r = await d.assess({ release_id: row.id, persons: [{ role: "principal", known: { [OTHER]: "yes", ...known } }] }); return { line: r.scores[0]?.lines.find((l) => l.factor === factor), r }; };
  const waits = async (what: string, known: Record<string, unknown>, factor: string, fact: string, d = door) => {
    const { line: l, r } = await line(known, factor, d);
    ok(`T4 fail: ${what} → the line is missing and the fact named, never an earned 0`, l?.points === null && r.scores[0]?.complete === false && r.reasons.some((x) => x.kind === "FACT_MISSING" && x.ref === fact), { l, reasons: r.reasons });
  };
  await waits("letters as the age (\"abc\")", { [AGE]: "abc" }, "qa906.age", AGE);
  await waits("an age that is not whole (29.5)", { [AGE]: 29.5 }, "qa906.age", AGE);
  await waits("an age out of range (200)", { [AGE]: 200 }, "qa906.age", AGE);
  await waits("the age as text (\"29\")", { [AGE]: "29" }, "qa906.age", AGE);
  await waits("a code off the grid's list (\"phd\")", { [EDU]: "phd" }, "qa906.education", EDU);
  await waits("\"yes\" as text for a yes or no fact", { [FLAG]: "yes" }, "qa906.flag", FLAG);
  const { line: age } = await line({ [AGE]: 29 }, "qa906.age");
  ok("T4 pass: a whole age in range earns its band", age?.points === 40, age);
  const { line: none } = await line({ [EDU]: "none" }, "qa906.education");
  ok("T4 pass: a listed code that no band rewards is an earned 0 (read, not missing)", none?.points === 0, none);
  const { line: flag } = await line({ [FLAG]: true }, "qa906.flag");
  ok("T4 pass: yes earns its band", flag?.points === 20, flag);
  // A grid imported before QA-906 (no fact_types): an answer is read as its bands read it.
  const bareGrid = { ...g, fact_types: undefined } as SnapGrid, bare = doorOf(bareGrid).door;
  await waits("no fact_types, letters where a band compares numbers", { [AGE]: "abc" }, "qa906.age", AGE, bare);
  await waits("no fact_types, text where a band reads true or false", { [FLAG]: "yes" }, "qa906.flag", FLAG, bare);
  const { line: old } = await line({ [AGE]: 29.5 }, "qa906.age", bare);
  ok("T4 pass: no fact_types, a number is read as before (29.5 earns its band)", old?.points === 40, old);
  ok("T4 pass: a raw language result is left to the grid's conversion rows (AG-3-18)", readableBy(g, AGE, { test: "SAMPLE", skill: "READING", score: 5 }));
  ok("T4 pass: an empty answer is unanswered, not unreadable", readableBy(g, AGE, null) && readableBy(g, AGE, ""));
}

// ---------------------------------------------------------------- T5. the words at input
{
  const age = { wording: "The person's age in years (Sample wording)", value_type: "number", allowed_values: null, whole: true as const, min: 0, max: 120 };
  ok("T5 fail: the server refuses letters as a whole age, saying what the field takes", wrongKind(age, "abc") === "The person's age in years (Sample wording): enter a whole number from 0 to 120.", wrongKind(age, "abc"));
  ok("T5 fail: and 29.5, and 121", !!wrongKind(age, 29.5) && !!wrongKind(age, 121));
  ok("T5 pass: a whole age in range is taken", wrongKind(age, 29) === null && wrongKind(age, 0) === null && wrongKind(age, 120) === null);
  const ms = { wording: "Marital status (Sample wording)", value_type: "single_choice", allowed_values: ["never_married", "married"] };
  ok("T5 fail: a code off the list is refused", wrongKind(ms, "single") === "Marital status (Sample wording): choose one of the answers listed.", wrongKind(ms, "single"));
  ok("T5 pass: a listed code is taken", wrongKind(ms, "married") === null);
  const yn = { wording: "Arranged employment (Sample wording)", value_type: "yes_no", allowed_values: null };
  ok("T5 fail: \"yes\" as text for yes or no is refused; true is taken", wrongKind(yn, "yes") === "Arranged employment (Sample wording): answer yes or no." && wrongKind(yn, true) === null);
  ok("T5 pass: the sheet says what a whole number field takes", numberWords({ whole: true, min: 0, max: 120 }) === "Enter a whole number from 0 to 120, or leave it empty.", numberWords({ whole: true, min: 0, max: 120 }));
  ok("T5 pass: a number field with no limits keeps its words", numberWords({}) === NOT_A_NUMBER);
  ok("T5 pass: a list's code is shown in words (the code stays the value)", choiceWords("never_married") === "Never married" && choiceWords("common_law") === "Common law");
}

console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
