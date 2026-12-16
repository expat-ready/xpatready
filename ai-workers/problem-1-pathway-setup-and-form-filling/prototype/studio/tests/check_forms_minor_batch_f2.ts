// MINOR-BATCH-F2 (forms lane): offline checks for the qa/BUGS.md rows this batch fixes. Each fails on main before its fix.
//   QA-202 an isolated copy's planted run lives in its own runs folder (STUDIO_VAR/runs), read first by the step runner;
//          another copy (no STUDIO_VAR, or another one) never replays it.
//   QA-203 a new edition's box with no printed caption is named in words, never by its form-field path.
//   QA-267 an approved question condition is released only once the published question carries it.
//   QA-268 "Hiding a value a condition reads" tests what the reader means, not whether its text contains the condition.
//   QA-269 Preview reads a "required when" (REQUIRE) condition as a case does.
//   QA-335 a copy's "To write by hand" list says a check-box group's question once, naming its boxes.
// No database, no server, no browser, no AI; a hand-made snapshot that names no real form or program. US$0.
//   tsx studio/tests/check_forms_minor_batch_f2.ts
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { compareBoxes, boxName, componentsView } from "../api/src/impact-ai.ts";
import { releaseCondition } from "../api/src/question-condition.ts";
import { conditionConflicts } from "../engine/held-conditions.ts";
import { kkey, render, type Known, type Person } from "../engine/render.ts";
import type { Snapshot } from "../engine/snapshot.ts";
import { copyRunsDir, StepRunner, type AiStep } from "../api/src/rounds.ts";
import { PROTOTYPE } from "../api/src/core.ts";
import { byHandLines, copyByHand } from "../api/src/form-by-hand-lines.ts";
const STUDIO = join(dirname(fileURLToPath(import.meta.url)), "..");

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };

(async () => {
  // ───────────── QA-203: a box with no printed caption
  const PATH = /\[0\]|IMM_|Page\d/;
  const rows = compareBoxes(
    [{ data_path: "F[0].Page1[0].RadioButtonList[0]", caption: "" }, { data_path: "F[0].Page1[0].SectionA[0].office[0]", caption: "" }, { data_path: "F[0].Page2[0].name[0]", caption: "Family name" }],
    [{ data_path: "F[0].Page1[0].SectionA[0].office[0]", caption: "Name of office where the application was submitted" }, { data_path: "F[0].Page3[0].Gone[0]", caption: "" }, { data_path: "F[0].Page2[0].name[0]", caption: "Family name" }],
    new Map());
  const named = (p: string) => rows.find((r) => r.dataPath === p)!;
  ok("QA-203 pass: a new choice with no printed caption reads \"Unnamed choice on page 1\"", named("F[0].Page1[0].RadioButtonList[0]").name === "Unnamed choice on page 1", rows);
  ok("QA-203 pass: a box that lost its caption keeps the old edition's words, and says the new edition prints none", named("F[0].Page1[0].SectionA[0].office[0]").name === "Name of office where the application was submitted (no printed name in this edition)", rows);
  ok("QA-203 pass: a removed box with no caption is named in words too", named("F[0].Page3[0].Gone[0]").name === "Unnamed form field on page 3", rows);
  ok("QA-203 fail: no row is named by its form-field path", rows.every((r) => !!r.name && !PATH.test(r.name)), rows.map((r) => r.name));
  ok("QA-203 control: a printed caption is used as it is", named("F[0].Page2[0].name[0]").name === "Family name" && boxName("x.CheckBox1[0]", "  Yes ") === "Yes" && boxName("x.CheckBox1[0]") === "Unnamed tick field");
  ok("QA-203 fresh review N2: the kind is read from the start of the name only (UpdateReason is no date, Adoption no choice), and a tick field never says box", boxName("x.Page1[0].UpdateReason[0]") === "Unnamed form field on page 1" && boxName("x.Page1[0].Adoption[0]") === "Unnamed form field on page 1" && boxName("x.Page2[0].DateOfBirth[0]") === "Unnamed date on page 2" && !/box/i.test(boxName("x.Page1[0].CheckBox3[0]")));
  ok("QA-203 fresh review N-1 (cda0fb8461): a name that only starts with \"sign\" (SignificantDate, SignedPlace) is no signature field; Signature1 and Sign[0] are", boxName("x.Page1[0].SignificantDate[0]") === "Unnamed form field on page 1" && boxName("x.Page1[0].SignedPlace[0]") === "Unnamed form field on page 1" && boxName("x.Page3[0].Signature1[0]") === "Unnamed signature field on page 3" && boxName("x.Page3[0].Sign[0]") === "Unnamed signature field on page 3");
  ok("QA-203 review n3: a box whose name merely contains \"sign\" (Assignment, Designation) is not called a signature box", boxName("x.Page1[0].Assignment[0]") === "Unnamed form field on page 1" && boxName("x.Page1[0].Designation[0]") === "Unnamed form field on page 1" && boxName("x.Page2[0].Signature[0]") === "Unnamed signature field on page 2");
  // Review round 1, I-2: the name is for people only; the stored caption stays the form's own words or the path, so the
  // QA-231 wording ("with no caption of its own") still reads it, through compareBoxes → componentsView.
  ok("QA-203 review I-2: the caption kept for storing is the printed words or the path, never a made-up name", named("F[0].Page1[0].RadioButtonList[0]").caption === "F[0].Page1[0].RadioButtonList[0]" && named("F[0].Page1[0].SectionA[0].office[0]").caption === "F[0].Page1[0].SectionA[0].office[0]" && named("F[0].Page2[0].name[0]").caption === "Family name", rows.map((r) => r.caption));
  const comps = componentsView([{ kind: "section", key: "k", label: "L", field: "person.office", combinationId: "c", how: "asks" }] as never,
    compareBoxes([{ data_path: "F[0].Page1[0].SectionA[0].office[0]", caption: "" }], [{ data_path: "F[0].Page1[0].SectionA[0].office[0]", caption: "Name of office" }], new Map([["F[0].Page1[0].SectionA[0].office[0]", { canonicalFieldKey: "person.office", outcome: "mapped" }]])),
    new Map(), new Map(), "11-2025");
  ok("QA-203 review I-2 (QA-231 kept): a reworded box that lost its caption still reads \"with no caption of its own\"", JSON.stringify(comps).includes("reworded in 11-2025 with no caption of its own") && !JSON.stringify(comps).includes("no printed name in this edition"), comps);

  // ───────────── QA-267: release only what the published question carries
  const before = { op: "eq", field: "person.a", value: true }, after = { op: "eq", field: "person.a", value: false };
  // `placed`: versions of the question; `since`: versions changed after the decision (its draft written, or edited by hand).
  const releaseWith = async (published: unknown, drafts = 0, placed = 1, since = 0) => {
    const updated: unknown[] = [];
    const tx = { libraryChange: { findMany: async () => [{ id: "c1", kind: "placement_condition", key: "person.q", label: "Q", action: "EDIT", status: "APPROVED", decidedAt: new Date("2026-12-13T10:00:00Z"), matches: { before, after } }], update: async (a: unknown) => { updated.push(a); return a; } },
      sectionQuestion: { count: async (a: { where: { status?: string; updatedAt?: unknown } }) => (a.where.status === "DRAFT" ? drafts : a.where.updatedAt ? since : placed), findFirst: async () => (published === undefined ? null : { predicateJson: published }) } };
    const out = await releaseCondition(tx as never, "ws", 7);
    return { out, updated };
  };
  const race = await releaseWith(before);
  ok("QA-267 fail: approved but its draft not written yet (the question still holds the old condition): not released", race.out.length === 0 && race.updated.length === 0, race);
  const handEdit = await releaseWith(before, 0, 1, 1);
  ok("QA-267 review I-1: approved, then the question changed by hand before the release: released (never left approved for good)", handEdit.out.length === 1 && JSON.stringify(handEdit.updated[0]).includes("\"RELEASED\""), handEdit);
  const gone = await releaseWith(undefined, 0, 0, 0);
  ok("QA-267 review I-1: approved, then the question was unplaced: released (nothing left to wait for)", gone.out.length === 1, gone);
  const done = await releaseWith(after);
  ok("QA-267 pass: the published question carries the approved condition: released in this pack", done.out.length === 1 && JSON.stringify(done.updated[0]).includes("\"RELEASED\""), done);
  const waiting = await releaseWith(after, 1);
  ok("QA-267 control: a draft still waiting to be published: not released (as before)", waiting.out.length === 0);

  // ───────────── QA-268: a condition that reads the hidden question
  const OWN = { op: "eq", field: "person.a", value: true }, Q = { op: "eq", field: "person.q", value: "x" };
  const snapWith = (when: object) => ({ placements: [{ lineage: "person.q", fact: "person.q", section_id: "s", condition: OWN, condition_effect: "SHOW" }, { lineage: "person.a", fact: "person.a", section_id: "s" }],
    field_maps: [], forms: [], rules: [{ id: "r1", when }], document_requirements: [], checks: [], document_types: [], derived_fields: [] } as unknown as Snapshot);
  const reads = (when: object) => conditionConflicts(snapWith(when))[0]?.conditions ?? [];
  ok("QA-268 control: a rule reading the hidden question alone is an error", reads(Q).length === 1);
  ok("QA-268 fail: \"any of\" (own condition, the question) reads it while hidden: an error", reads({ op: "or", args: [OWN, Q] }).length === 1);
  ok("QA-268 fail: \"not all of\" (own condition, the question) reads it while hidden: an error", reads({ op: "not", arg: { op: "and", args: [OWN, Q] } }).length === 1);
  ok("QA-268 fail: \"any of\" (the question, not own condition) reads it while hidden: an error", reads({ op: "or", args: [Q, { op: "not", arg: OWN }] }).length === 1);
  ok("QA-268 pass: \"all of\" (own condition, the question) reads it only while shown: no error", reads({ op: "and", args: [OWN, Q] }).length === 0);
  ok("QA-268 pass: own condition inside a nested \"all of\" still guards it: no error", reads({ op: "and", args: [{ op: "and", args: [Q, OWN] }, { op: "exists", field: "person.b" }] }).length === 0);

  // ───────────── QA-269: Preview and REQUIRE
  const JOB = "person.has_job", TITLE = "person.job_title";
  const snap269 = {
    contract_version: "combination-config/v0", combination: { key: "t", label: "t", program: "p", pathway: null, participants: [], source_basis: "SOURCE_BACKED", basis_note: null }, mode: "draft",
    canonical_fields: [{ id: JOB, meaning: "Has a job", value_type: "boolean" }, { id: TITLE, meaning: "Job title", value_type: "text" }],
    sections: [{ id: "work", title: "Work" }],
    placements: [{ lineage: JOB, fact: JOB, section_id: "work", repeats: "per_person", collected_from: "client_questionnaire" },
      { lineage: TITLE, fact: TITLE, section_id: "work", repeats: "per_person", collected_from: "client_questionnaire", condition: { subjectKind: "EACH_APPLICANT", op: "eq", field: JOB, value: true }, condition_effect: "REQUIRE", condition_plain: "the person has a job" }],
    forms: [{ form_number: "WORK", title: "WORK", who: "each_applicant", status: "always", condition: null, condition_plain: null, min_age: null }],
    field_maps: [{ form_number: "WORK", form_edition: "WORK (01-2026)", entries: [{ data_path: "a", outcome: "mapped", person: "form_subject", fact: TITLE }, { data_path: "b", outcome: "mapped", person: "form_subject", fact: JOB }] }],
    document_requirements: [], document_types: [], rules: [], derived_fields: [], checks: [], row_versions: {},
  } as unknown as Snapshot;
  const one: Person[] = [{ id: "principal", role: "principal", label: "principal", applies: true }];
  const known = (v?: boolean): Known => new Map(v === undefined ? [] : [[kkey("principal", JOB), { value: v, status: "answered" as const, source: "Sample" }]]);
  const req = (v?: boolean) => render(snap269, one, known(v)).questions.find((q) => q.about === "principal" && q.fact === TITLE)?.required;
  ok("QA-269 pass: Yes to the deciding answer: Preview says required", req(true) === true, req(true));
  ok("QA-269 fail: No to the deciding answer: Preview says not required (as a case)", req(false) === false, req(false));
  ok("QA-269 fail: deciding answer not given yet: Preview says not required (as a case)", req(undefined) === false, req(undefined));

  // ───────────── QA-202: planted runs stay in their copy
  const base = mkdtempSync(join(tmpdir(), "qa202-")), mine = join(base, "isolated-a"), other = join(base, "isolated-b");
  const TEMPLATE = "checks.v1.md", sha = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");
  const step = { kind: "test", jobBase: "qa202probe", configurationVersion: "t", template: TEMPLATE, check: TEMPLATE, schema: "x", effort: "low", max_output_tokens: 10,
    shapeOk: (o: unknown) => !!o && typeof o === "object" && (o as { planted?: boolean }).planted === true, words: { noSaved: "none saved", badSaved: "bad", nothingUsed: "nothing" } } as unknown as AiStep;
  const inputs = [{ file: "f.pdf", sha256: "0".repeat(64) }];
  const run = { caller: "live", contract_valid: true, raw_output: JSON.stringify({ planted: true }), launch_evidence: { template_sha256: sha(readFileSync(join(PROTOTYPE, "p2", "prompts", TEMPLATE))) },
    drafting_run: { status: "completed", inputs: { combination: "edition:T (01-2026)", official_files: inputs } } };
  const file = "qa202probe-edition-live-20261213t000000000z-a1.json";
  mkdirSync(join(mine, "runs"), { recursive: true }); writeFileSync(join(mine, "runs", file), JSON.stringify(run));
  const ctx = { trail: "t", contextKey: "edition:T (01-2026)", inputs, mode: "replay" as const, wanted: async () => true };
  const runner = new StepRunner({ launchOnce: async () => { throw new Error("no live call in this check"); } } as never);
  const was = process.env.STUDIO_VAR;
  try {
    process.env.STUDIO_VAR = mine;
    ok("QA-202: an isolated copy's own runs folder is STUDIO_VAR/runs", copyRunsDir() === join(mine, "runs"));
    const here = await runner.round<{ planted: boolean }>(step, false, ctx);
    ok("QA-202 pass: the copy that planted the run replays it, and its run file names the copy's folder", here.ok === true && (here as { output: { planted: boolean } }).output.planted === true && /isolated-a\/runs\/qa202probe-/.test(String((here as { runFile?: string }).runFile)), here);
    process.env.STUDIO_VAR = other;
    const there = await runner.round(step, false, ctx);
    ok("QA-202 fail: another isolated copy of the same checkout never sees it", there.ok === false, there);
    delete process.env.STUDIO_VAR;
    ok("QA-202 fail: the demo or the Mac's main copy (no STUDIO_VAR) never sees it, and reads only p2/runs", copyRunsDir() === null && (await runner.round(step, false, ctx)).ok === false);
  } finally { if (was === undefined) delete process.env.STUDIO_VAR; else process.env.STUDIO_VAR = was; rmSync(base, { recursive: true, force: true }); }

  // ───────────── QA-335: a check-box group's question once
  const why = "The product cannot work this form field out from the case's answers yet: write it by hand.";
  const kind = "The type of temporary residence application the case is for (visitor, worker, student or other)";
  const lines = byHandLines([...["Visitor", "Student", "Worker", "Other"].map((caption) => ({ label: kind, why, caption })), { label: "Date signed", why: null, caption: "Date" }]);
  ok("QA-335 fail: four boxes of one question give one line, not four", lines.filter((l) => l.label.startsWith(kind)).length === 1, lines);
  ok("QA-335 pass: the line names the group's boxes by their printed captions", lines[0]?.label === `${kind}: its form fields Visitor, Student, Worker, Other` && lines[0]?.why === why, lines[0]);
  ok("QA-335 control: a one-box question keeps its label as it was", lines[1]?.label === "Date signed" && lines.length === 2, lines);
  // Fresh review I-1 (cda0fb8461): the call sites themselves. The copy's list is built by copyByHand, which fill-case.ts's
  // copy view calls; New edition review's table shows the row's name. Each line fails if its call site goes back.
  const res = ["Visitor", "Student", "Worker", "Other"].map((c, i) => ({ box: `F.Page1.Type${i}`, fact: "application.kind", result: "by hand", why: "no rule yet" }));
  const fromCopy = copyByHand([...res, { box: "F.Page2.Sig", fact: null, result: "by hand", why: null }, { box: "F.Page1.Name", fact: "person.family_name", result: "written", why: null }], [...res.map((r, i) => ({ box: r.box, caption: ["Visitor", "Student", "Worker", "Other"][i] })), { box: "F.Page2.Sig", caption: "Signature" }], (f) => (f === "application.kind" ? kind : undefined), (w) => (w ? `(${w})` : ""));
  ok("QA-335 fresh review I-1: the copy view's list (copyByHand) says the group's question once with its form fields, a caption-only field by its caption, and nothing written", fromCopy.length === 2 && fromCopy[0].label === `${kind}: its form fields Visitor, Student, Worker, Other` && fromCopy[1].label === "Signature", fromCopy);
  const src = (f: string) => readFileSync(join(STUDIO, f), "utf8");
  ok("QA-335 fresh review I-1: fill-case.ts's copy view builds its by_hand list with copyByHand (not one line per form field)", /const byHand = copyByHand\(/.test(src("api/src/fill-case.ts")) && /by_hand: byHand\b/.test(src("api/src/fill-case.ts")));
  ok("QA-203 fresh review I-1: New edition review's comparison table shows the row's name (never the form-field path when a name is there)", /\{row\.name \?\? row\.caption\}/.test(src("web/src/pages/review-items.tsx")));
  ok("QA-335 control: the same question for two reasons stays two lines (each reason is said)", byHandLines([{ label: "A", why: "x", caption: "1" }, { label: "A", why: "y", caption: "2" }]).length === 2);

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("STOP", e); process.exit(1); });
