// C6.14 checks (row B136, runtime lane; concept product/screens/B136/concept.md BR-2 to BR-6): engine/runtime/case-checklist.ts
// gives a line asked once for the couple ("couple_once") or once for the application ("case") its providers: the document
// type's default roles matched among everyone on the case, nobody under 18 or of unknown age, else the principal applicant
// (P-1025, QA-332; never a person under 18); per-person lines never get providers. Each rule has a passing and a failing case. A synthetic release with a
// made-up combination key (no combination key is read by the rule, P-425). No database, no server, no model call (US$0).
// Roles are Sample until the immigration expert confirms.
//   tsx studio/tests/check_c614_providers.ts
import { candidatesOf, caseChecklist, chosenProviders, mayProvide, NEVER_PROVIDES, providersFor, SHARED_WHO, type CaseChecklist } from "../engine/runtime/case-checklist.ts";
import type { Known } from "../engine/render.ts";
import type { Snapshot } from "../engine/snapshot.ts";
import type { Participant } from "../engine/runtime/case.ts";
import { FEE_TABLE } from "../engine/runtime/filings.ts";
import { recorder } from "./runtime/api.ts";
import { diff } from "../engine/validate.ts";
import { ChangeProviders } from "../contracts/documents.ts";

const { ok, summary } = recorder();
const TODAY = new Date("2026-11-09T12:00:00Z"), ON = "2026-11-09";
// Any combination in the fee table, whichever it is: the rule never reads its key (M3-S4: every checklist is worked out).
const COMBO = Object.keys(FEE_TABLE.combinations)[0] ?? "";
const req = (lineage: string, type: string, who: string) => ({ lineage, document_type: type, document_type_key: type, who, provided_by: "client", base_or_conditional: "base", condition: null, condition_plain: null, source_quote: null });
const snap = (roles: Record<string, string[]>) => ({
  combination: { key: COMBO }, canonical_fields: [{ id: "person.date_of_birth", value_type: "date" }], field_maps: [], derived_fields: [], placements: [], checks: [],
  document_types: [{ key: "marriage", name: "Marriage certificate" }, { key: "funds", name: "Proof of funds" }, { key: "passport", name: "Passport" }].map((t) => (roles[t.key] ? { ...t, default_provider_roles: roles[t.key] } : t)),
  document_requirements: [req("marriage:couple", "marriage", "couple_once"), req("funds:case", "funds", "case"), req("passport:each", "passport", "each_applicant")],
}) as unknown as Snapshot;
const P = (id: string, role: Participant["role"], applies = true): Participant => ({ subjectId: id, role, label: `Client ${id}`, applies });
const known = (pairs: Record<string, unknown>): Known => new Map(Object.entries(pairs).map(([k, value]) => [k, { value, status: "answered" as const, source: "test" }]));
type D = Extract<CaseChecklist, { derived: true }>;
const lines = (r: D, doc: string) => r.people.flatMap((p) => p.lines.filter((l) => l.document.key === doc).map((l) => ({ ...l, on: p.subject })));
const ids = (xs: { subject: string }[] | undefined) => (xs ?? []).map((x) => x.subject).join(",");
const ADULT_DOBS = { "A|person.date_of_birth": "1985-01-01", "B|person.date_of_birth": "1987-01-01", "C|person.date_of_birth": "2016-01-01", "D|person.date_of_birth": "1960-05-05" };
const adults = known(ADULT_DOBS);
const family = [P("case", "case"), P("A", "principal"), P("B", "spouse_or_partner"), P("C", "child"), P("D", "sponsor", false)];
const run = (roles: Record<string, string[]>, ps = family, k = adults) => caseChecklist(snap(roles), COMBO, ps, k, TODAY) as D;

ok("setup: a combination whose checklist is derived exists in the fee table (data)", !!COMBO, COMBO);
// BR-2: shared lines are once; per-person lines get no providers.
let r = run({ marriage: ["principal", "spouse_or_partner"], passport: ["principal"] });
let m = lines(r, "marriage"), f = lines(r, "funds"), pp = lines(r, "passport");
ok("BR-2 pass: \"once for the couple\" is one item (on the spouse) and \"once for the application\" one item (on the principal), each marked shared", m.length === 1 && m[0].on === "B" && m[0].shared === "couple" && f.length === 1 && f[0].on === "A" && f[0].shared === "application", [m.map((x) => x.on), f.map((x) => x.on)]);
ok("BR-2 fail: a per-person line keeps one line per applicant (three: the sponsor is not applying) and no providers, even when its type has roles", pp.length === 3 && pp.every((x) => x.shared === null && x.providers.length === 0 && x.providers_rule === null), pp.map((x) => [x.on, x.providers.length]));
ok("BR-2: the shared kinds are the two \"once\" choices only (data of the rule, no combination key)", Object.keys(SHARED_WHO).sort().join() === "case,couple_once");
// BR-3: matching by role among everyone on the case, in the type's order.
ok("BR-3 pass: roles in order: principal then spouse", ids(m[0].providers) === "A,B" && m[0].providers_rule === "type_roles", ids(m[0].providers));
r = run({ marriage: ["spouse_or_partner", "principal"] });
ok("BR-3 pass: the type's order decides who is named first", ids(lines(r, "marriage")[0].providers) === "B,A");
r = run({ funds: ["sponsor"] });
ok("BR-3 pass (SA1B-D73(a)): a person not applying (the sponsor) is matched and named as such", ids(lines(r, "funds")[0].providers) === "D" && /not applying, still on the case/.test(lines(r, "funds")[0].providers[0].why));
r = run({ funds: ["sponsor"] }, family.filter((p) => p.role !== "sponsor"));
ok("BR-3 fail → BR-5: a role nobody on the case holds matches nobody; the principal applicant provides it", ids(lines(r, "funds")[0].providers) === "A" && lines(r, "funds")[0].providers_rule === "principal" && /can provide it by the document type's roles/.test(lines(r, "funds")[0].providers_words ?? ""), lines(r, "funds")[0].providers_words);
// BR-4: nobody under 18, nobody of unknown age.
r = run({ marriage: ["child", "spouse_or_partner"] });
ok("BR-4 fail: a child of 10 listed first is skipped, with why; the spouse is named", ids(lines(r, "marriage")[0].providers) === "B" && /is 10 on 2026-11-09/.test(lines(r, "marriage")[0].providers_words ?? ""), lines(r, "marriage")[0].providers_words);
r = run({ marriage: ["child"] }, family, known({ "A|person.date_of_birth": "1985-01-01", "B|person.date_of_birth": "1987-01-01", "C|person.date_of_birth": "2008-11-09" }));
ok("BR-4 pass: a child who is 18 today is named", ids(lines(r, "marriage")[0].providers) === "C");
r = run({ marriage: ["child"] }, family, known({ "A|person.date_of_birth": "1985-01-01", "B|person.date_of_birth": "1987-01-01", "C|person.date_of_birth": "2008-11-10" }));
ok("BR-4 fail: a child who turns 18 tomorrow is not named (age on the day it is read, not the application date)", ids(lines(r, "marriage")[0].providers) === "A" && lines(r, "marriage")[0].providers_rule === "principal");
r = run({ marriage: ["principal", "spouse_or_partner"] }, family, known({ "B|person.date_of_birth": "1987-01-01" }));
ok("BR-4 fail (AG-7-15 r6): a principal with no date of birth cannot be checked, so is not named", ids(lines(r, "marriage")[0].providers) === "B" && /cannot be checked/.test(lines(r, "marriage")[0].providers_words ?? ""));
ok("BR-4: mayProvide refuses unknown age and under 18, accepts 18", !mayProvide({ id: "x", role: "principal", label: "X", applies: true, age: null }, ON).ok && !mayProvide({ id: "x", role: "principal", label: "X", applies: true, age: 17 }, ON).ok && mayProvide({ id: "x", role: "child", label: "X", applies: true, age: 18 }, ON).ok);
// BR-5: fallback.
r = run({});
ok("BR-5 pass (P-1025): no roles on the type: the principal applicant provides it, though the item is on the spouse's list, and the words say the type names none", ids(lines(r, "marriage")[0].providers) === "A" && lines(r, "marriage")[0].providers_rule === "principal" && /names no provider/.test(lines(r, "marriage")[0].providers_words ?? ""));
ok("BR-5 fail: an adult principal is there, so a shared item with no role match is never left without a provider", providersFor(["sponsor"], candidatesOf(family.filter((p) => p.role !== "sponsor"), adults, ON), ON).providers.length === 1);
// QA332-NO-MINOR-PROVIDER (P-1025, QA-332; F18 question 3): when nobody can provide by the type's roles, the principal
// applicant provides, never the filing's first applicant or the item's holder; nobody under 18 is ever named. The C6.14
// case: a principal of unknown age and a spouse of 17; the couple's item is on the spouse's list.
{
  const couple = [P("case", "case"), P("A", "principal"), P("B", "spouse_or_partner")];
  const it = (k: Known, roles: string[] = ["principal", "spouse_or_partner"]) => lines(run({ marriage: roles }, couple, k), "marriage")[0];
  let x = it(known({ "B|person.date_of_birth": "2009-06-01" }));
  ok("QA-332 pass: nobody can provide (principal's age unknown, spouse 17): the principal applicant is named, never the 17-year-old whose list it is on",
    x?.on === "B" && ids(x.providers) === "A" && x.providers_rule === "principal" && /the principal applicant provides it once their birth date shows 18 or older/.test(x.providers_words ?? "") && /is 17 on/.test(x.providers_words ?? ""), [x?.on, ids(x?.providers), x?.providers_words]);
  x = it(known({ "A|person.date_of_birth": "2009-06-01", "B|person.date_of_birth": "2009-07-01" }));
  ok("QA-332 fail: a principal who is 17 is not named either: nobody is, and the words say the case officer chooses",
    x?.providers.length === 0 && x.providers_rule === "principal" && /nobody on the case can provide it yet/.test(x.providers_words ?? ""), [ids(x?.providers), x?.providers_words]);
  x = it(known({ "B|person.date_of_birth": "2009-06-01" }), []);
  ok("QA-332 pass: no roles on the type, spouse 17: the principal applicant is named", ids(x?.providers) === "A" && x?.providers_rule === "principal", ids(x?.providers));
  // Review I-1: with nobody named, the Documents line says so (never "the principal applicant"), as the API's words do.
  const { providedBy, providersRuleWords } = await import("../web/src/runtime/providers-words.ts");
  x = it(known({ "A|person.date_of_birth": "2009-06-01", "B|person.date_of_birth": "2009-07-01" }));
  ok("QA-332 fail (review I-1): a shared line with nobody named reads \"Provided by nobody yet\" and that the case officer chooses, as the API says; never the principal",
    providedBy(x) === "nobody yet" && /case officer chooses/.test(providersRuleWords(x)) && !/principal/.test(providersRuleWords(x)) && /case officer chooses/.test(x?.providers_words ?? ""), [providedBy(x), providersRuleWords(x)]);
  x = it(known({ "B|person.date_of_birth": "2009-06-01" }));
  // QA-1212 (the Lead's wording, #7119): a principal of unknown age is named by the condition, not by name.
  ok("QA-332 pass (review I-1, QA-1212): with the principal of unknown age named by the fallback, the line reads \"the principal applicant, once their birth date shows 18\" and \"The principal applicant, once their birth date shows 18, as no one else can provide it\"",
    providedBy(x) === "the principal applicant, once their birth date shows 18" && /^The principal applicant, once their birth date shows 18, as no one else can provide it/.test(providersRuleWords(x)), [providedBy(x), providersRuleWords(x)]);
  // The dialog's words and the API's agree: both name the principal applicant as the fallback, and nobody under 18.
  const { readFileSync } = await import("node:fs");
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
  const dialog = read("../web/src/runtime/checklist.tsx"), help = read("../api/src/document-providers.ts");
  ok("QA-332: the Who provides dialog, the library help and the API's words all say the principal applicant provides it when no one else can, and nobody under 18 provides",
    /Nobody under 18 provides a document; when no one else can, the principal applicant provides it\./.test(dialog) && /if no one on the case matches, the principal applicant provides it/.test(help)
      && /the principal applicant provides it once their birth date shows 18/.test(it(known({}), ["sponsor"])?.providers_words ?? "") && !/person the item is for/.test(dialog + help));
}
// BR-1 (the representative never provides) at the case's side too.
ok("BR-1: the representative is never a candidate on the case", NEVER_PROVIDES.has("representative") && !candidatesOf([...family, P("R", "representative")], adults, ON).some((c) => c.id === "R"));
// Devin on #1392: a needed per-person line merged with a shared requirement that does not apply stays per person, in
// either order of the requirements; when both apply, the one line is shared (a shared item is never lost).
const mergeSnap = (sharedFirst: boolean, sharedApplies: boolean) => {
  const own = req("funds:own", "funds", "principal_applicant");
  const shared = { ...req("funds:case", "funds", "case"), base_or_conditional: "conditional", condition: { subjectKind: "CASE", op: "eq", field: "case.has_sponsor", value: true }, condition_plain: "there is a sponsor" };
  return { ...snap({ funds: ["principal"] }), canonical_fields: [{ id: "person.date_of_birth", value_type: "date" }, { id: "case.has_sponsor", value_type: "yes_no" }], document_requirements: sharedFirst ? [shared, own] : [own, shared] } as unknown as Snapshot;
};
for (const first of [true, false]) {
  const no = (caseChecklist(mergeSnap(first, false), COMBO, family, known({ ...ADULT_DOBS, "case|case.has_sponsor": false }), TODAY) as D);
  const yes = (caseChecklist(mergeSnap(first, true), COMBO, family, known({ ...ADULT_DOBS, "case|case.has_sponsor": true }), TODAY) as D);
  const n = lines(no, "funds"), y = lines(yes, "funds");
  ok(`Devin fail (${first ? "shared first" : "own first"}): the shared requirement does not apply, so the needed line stays per person (no providers)`, n.length === 1 && n[0].shared === null && n[0].providers.length === 0, n.map((x) => [x.shared, x.need]));
  ok(`Devin pass (${first ? "shared first" : "own first"}): both apply, so the one line is shared with its providers`, y.length === 1 && y[0].shared === "application" && ids(y[0].providers) === "A" && y[0].providers_rule === "type_roles", y.map((x) => [x.shared, ids(x.providers)]));
}
// BR-6: the officer's choice, checked again on every read.
const cands = candidatesOf(family, adults, ON);
let ch = chosenProviders(["A"], cands, ON);
ok("BR-6 pass: a chosen adult on the case is kept", ids(ch.providers) === "A" && ch.dropped.length === 0 && ch.providers[0].why === "Chosen by the case officer.");
ch = chosenProviders(["C", "Z", "A", "A"], cands, ON);
ok("BR-6 fail: a chosen child and a person no longer on the case are dropped (named), the same person counts once", ids(ch.providers) === "A" && ch.dropped.length === 2 && ch.dropped.some((x) => /is 10/.test(x)) && ch.dropped.includes("A person chosen is no longer on the case."), ch);
// Break M2: a release that adds or changes the roles names them, in words, on the line the expert signs.
const withRoles = snap({ marriage: ["principal", "spouse_or_partner"] }), without = snap({});
const lineOf = (prev: Snapshot, next: Snapshot) => diff(prev, next).find((c) => c.kind === "Document type" && c.key === "marriage");
ok("break M2 pass: the expert's line names \"provided by (when shared): principal applicant, then spouse or partner\" and needs sign-off", /provided by \(when shared\): principal applicant, then spouse or partner/.test(lineOf(without, withRoles)?.label ?? "") && lineOf(without, withRoles)?.needs_sme === true, lineOf(without, withRoles));
ok("break M2 fail: clearing the roles is named too (\"not set\"), never a silent change", /provided by \(when shared\): not set/.test(lineOf(withRoles, without)?.label ?? ""), lineOf(withRoles, without));
ok("break M2: a type with no roles before or after has no such words (unchanged releases read as before)", !diff(without, without).some((c) => /provided by/.test(c.label ?? "")));
// Break M1: a reason that cannot be stored is refused before anything is written.
ok("break M1 fail: a reason with half an emoji or a NUL is refused (400 in the route)", !ChangeProviders.safeParse({ providers: null, reason: "Spouse \ud83d only" }).success && !ChangeProviders.safeParse({ providers: null, reason: "Spouse \u0000 only" }).success);
ok("break M1 pass: a whole emoji and ordinary words are kept", ChangeProviders.safeParse({ providers: null, reason: "Spouse \ud83d\ude00 only" }).success);
process.exitCode = summary() ? 1 : 0;
