// QA-274 (P-1025, R1.80): a person whose only questions are conditional is told so. The startable check's
// role_without_questions line (engine/programs.ts missingItems) reads "No questions yet for <roles> · N more may be asked
// once an answer decides" when a SHOW condition hides N of their questions, and "No questions yet for <roles>." alone when
// nothing is hidden. Pure: the real work-permit release fixture, no database, no browser, no AI.
// The expected N comes from the same release with no condition (each conditional placement once), not from the code
// under test. Mutation: count no conditional question (conditional = 0) and the first check FAILS.
//   tsx studio/tests/check_qa274_conditional_count.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { missingItems } from "../engine/programs.ts";
import { previewRender } from "../engine/coverage.ts";
import { roleOf } from "../engine/resolver.ts";
import { FILING } from "../contracts/resolver.ts";
import type { Snapshot } from "../engine/snapshot.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`); };

const c1 = JSON.parse(readFileSync(join(import.meta.dirname, "fixtures", "screen01-work-permit-release.json"), "utf8"));
const full = { ...c1 } as Snapshot;
const people = [{ role: "principal", label: "Principal applicant", min: 1, max: 1 }, { role: "spouse_or_partner", label: "Spouse or partner", min: 0, max: 1 }, { role: "child", label: "Child", min: 0, max: 4, applies: false }, { role: "representative", label: "Representative", min: 0, max: 1 }];
const line = (s: Snapshot) => missingItems(s, people, []).filter((i) => i.code === "role_without_questions");

// Every placement shown only when a fact nobody answers is true (Sample condition): each person's every question waits.
const SHOW_ONLY_IF = { subjectKind: "PERSON", op: "eq", field: "person.qa274_sample_never_answered", value: true };
const allConditional = { ...full, placements: (full.placements as object[]).map((p) => ({ ...p, condition: SHOW_ONLY_IF, condition_effect: "SHOW", condition_plain: "a Sample fact is true" })) } as Snapshot;

// Oracle: the placements the Principal or the Spouse is asked in the same release with no condition, each placement
// once (a question asked of both is one placement), read from the snapshot's placements and that render.
const { people: renderPeople, r } = previewRender(full);
const placed = new Set((full.placements as { fact: string }[]).map((p) => p.fact));
const expected = new Set(r.questions.filter((q) => q.about !== FILING && ["principal", "spouse_or_partner"].includes(roleOf(renderPeople, q.about))).map((q) => q.fact)
  .filter((f) => placed.has(f))).size;

const m = line(allConditional);
ok(`QA-274 pass: every placement with a SHOW condition reads the N-more words with N = ${expected} (each conditional placement once)`,
  expected > 0 && expected <= placed.size && m.length === 1 && m[0].text === `No questions yet for Principal applicant, Spouse or partner · ${expected} more may be asked once an answer decides. Next step: Add questions (Configuration › Questions and sections).`, m.map((x) => x.text));

// A role with none: the same release, its forms read only the Principal (tests/check_screen01_rules.ts B78 m18): the
// Spouse has no question at all, hidden or not.
const onlyPrincipalForms = { ...full, sections: [], rules: [], document_requirements: [], forms: (full.forms as object[]).map((f) => ({ ...f, who: "principal_applicant", condition: null })), field_maps: (full.field_maps as { entries: { person?: string | null }[] }[]).map((fm) => ({ ...fm, entries: fm.entries.filter((e) => e.person !== "subject_spouse_or_partner") })) } as Snapshot;
const n = line(onlyPrincipalForms);
ok("QA-274 fail side: a role with no question at all reads \"No questions yet\" alone (no N-more words)", n.length === 1 && n[0].text === "No questions yet for Spouse or partner. Next step: Add questions (Configuration › Questions and sections).", n.map((x) => x.text));

const none = line({ ...full, sections: [], placements: [] } as Snapshot);
ok("QA-274 fail side: nothing placed reads \"No questions yet\" alone", none.length === 1 && !/more may be asked/.test(none[0].text) && /^No questions yet for Principal applicant, Spouse or partner\./.test(none[0].text), none.map((x) => x.text));

ok("QA-274: the release with no condition has no \"No questions yet\" line", line(full).length === 0, line(full).map((x) => x.text));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
