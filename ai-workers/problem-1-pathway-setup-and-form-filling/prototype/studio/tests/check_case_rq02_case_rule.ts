// RQ-02 (P-952 "Same basket", P-814, P-493, P-492): the case rule as data, stated as tests. Pure checks of
// engine/runtime/case-rule.ts on the shipped data (samples/case-rule.json) and on edited copies of it: a pass and a fail
// per level (Pathway, Program basket, Category, Sub-category) and per client kind; same basket → JOIN; another basket →
// NEW_CASE "Open a linked case", advisory; the spouse's open work permit beside a PR sponsorship case → NEW_CASE with
// RELATED; two PR applications, different principal → NEW_CASE, same principal → JOIN; the data, not code, decides.
// Paths are the sample tree's (samples/wave1.json, samples/programs.json). No database, no server, no model call (US$0).
//   tsx studio/tests/check_case_rq02_case_rule.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CASE_RULE, caseRule, ruleFrom, type Application, type CaseRule } from "../engine/runtime/case-rule.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const STUDIO = join(import.meta.dirname, "..");
const RAW = readFileSync(join(STUDIO, "samples", "case-rule.json"), "utf8");
const data = (): CaseRule & { status: string; cites: { row: string; quote: string }[] } => JSON.parse(RAW);
const edited = (f: (r: CaseRule) => void): CaseRule => { const r = data(); f(r); return ruleFrom(r); };

// Applications on the sample tree: Pathway type › basket node › category › sub-category.
const TR = "retail.temporary_residence", PR = "retail.permanent_residence";
const app = (combinationKey: string, pathway: string, program: string, category: string | null, subCategory: string | null, principalPartyId = "party-1"): Application =>
  ({ combinationKey, path: { pathway, program, category, subCategory }, principalPartyId });
const WP = app("wp.lmia_inside", "INDIVIDUAL", TR, "work_permits", "work_permits.employer_specific.lmia_inside");
const SP = app("sp.outside", "INDIVIDUAL", TR, "study_permits", "study_permits.study_permit.outside");
const SP_IN = app("sp.inside", "INDIVIDUAL", TR, "study_permits", "study_permits.study_permit.inside");
const VV = app("vv.single", "INDIVIDUAL", TR, "visitors", null);
const FS = app("fs.spouse", "INDIVIDUAL", PR, "family_sponsorship", null);
const PNP = app("pnp.express_entry", "INDIVIDUAL", PR, "provincial_nominees", null);
const OWP = app("owp.spousal_sponsorship_inside", "INDIVIDUAL", TR, "work_permits", "work_permits.open.spousal_sponsorship");
const LM = app("lm.high_wage", "CORPORATE", "corporate.temporary_residence", "lmia", null, "employer-1");
const LM_OTHER = app("lm.low_wage", "CORPORATE", "corporate.temporary_residence", "lmia", null, "employer-1");
const LM_PR = app("cd.atlantic", "CORPORATE", "corporate.permanent_residence", "designation", null, "employer-1");

// (0) The data: the founder's words cited, Sample, and the engine names no key or program (P-319).
const d = data();
ok("RQ-02 pass: the data cites P-952, P-814, P-493 and P-492 with their words, and is Sample until the expert confirms",
  ["P-952", "P-814", "P-493", "P-492"].every((r) => d.cites.some((c) => c.row === r && c.quote.length > 0)) && d.cites.some((c) => c.row === "P-952" && c.quote === "Same basket") && /^Sample/.test(d.status));
ok("RQ-02 pass: the shipped rule shares a case on Pathway and Program basket only", JSON.stringify(CASE_RULE.sameCaseWhenSame) === '["pathway","program"]' && CASE_RULE.onePrincipalPerCase.join() === "PERMANENT_RESIDENCE");
const engineSrc = readFileSync(join(STUDIO, "engine", "runtime", "case-rule.ts"), "utf8");
const keysInData = [...Object.keys(d.programBasket), ...Object.values(d.programBasket), ...d.relatedPairs.flatMap((p) => [p.inCase, p.adding]), "INDIVIDUAL", "CORPORATE"];
ok("RQ-02 pass: the engine names no program, basket, pathway or combination key (data only, P-319)", keysInData.every((k) => !engineSrc.includes(`"${k}"`)), keysInData.filter((k) => engineSrc.includes(`"${k}"`)));

// (1) Per level, a pass and a fail.
let a = caseRule({ clientKind: "PERSON", existing: [WP], adding: SP });
ok("RQ-02 Pathway pass: two Individual applications → JOIN", a.verdict === "JOIN" && a.reason === "JOIN", a);
a = caseRule({ clientKind: "COMPANY", existing: [WP], adding: LM });
ok("RQ-02 Pathway fail: a Corporate application beside an Individual one → NEW_CASE OTHER_PATHWAY, advisory", a.verdict === "NEW_CASE" && a.reason === "OTHER_PATHWAY" && a.advisory && a.against === "wp.lmia_inside", a);
a = caseRule({ clientKind: "PERSON", existing: [WP], adding: VV });
ok("RQ-02 Program basket pass: work permit and visitor visa, both Temporary residence → JOIN", a.verdict === "JOIN", a);
a = caseRule({ clientKind: "PERSON", existing: [WP], adding: FS });
ok("RQ-02 Program basket fail: a Permanent residence application in a Temporary residence case → NEW_CASE \"Open a linked case\", advisory, never a refusal",
  a.verdict === "NEW_CASE" && a.reason === "OTHER_PROGRAM" && a.advisory && /Open a linked case/.test(a.words) && !a.linkKind, a);
a = caseRule({ clientKind: "PERSON", existing: [FS], adding: WP });
ok("RQ-02 Program basket fail (the other way): a Temporary residence application in a Permanent residence case → NEW_CASE, advisory", a.verdict === "NEW_CASE" && a.reason === "OTHER_PROGRAM" && a.advisory, a);
a = caseRule({ clientKind: "PERSON", existing: [WP], adding: VV });
ok("RQ-02 Category pass (shipped data): another category in the same basket → JOIN", a.verdict === "JOIN", a);
const byCategory = edited((r) => { r.sameCaseWhenSame = ["pathway", "program", "category"]; });
a = caseRule({ clientKind: "PERSON", existing: [WP], adding: VV }, byCategory);
ok("RQ-02 Category fail (data keeps categories apart): another category → NEW_CASE OTHER_LEVEL at category", a.verdict === "NEW_CASE" && a.reason === "OTHER_LEVEL" && a.level === "category" && a.advisory, a);
a = caseRule({ clientKind: "PERSON", existing: [SP], adding: SP_IN }, byCategory);
ok("RQ-02 Category pass (same data): the same category → JOIN", a.verdict === "JOIN", a);
a = caseRule({ clientKind: "PERSON", existing: [SP], adding: SP_IN });
ok("RQ-02 Sub-category pass (shipped data): another sub-category in the same basket → JOIN", a.verdict === "JOIN", a);
const bySub = edited((r) => { r.sameCaseWhenSame = ["pathway", "program", "category", "subCategory"]; });
a = caseRule({ clientKind: "PERSON", existing: [SP], adding: SP_IN }, bySub);
ok("RQ-02 Sub-category fail (data keeps sub-categories apart): another sub-category → NEW_CASE OTHER_LEVEL at subCategory", a.verdict === "NEW_CASE" && a.reason === "OTHER_LEVEL" && a.level === "subCategory", a);
a = caseRule({ clientKind: "PERSON", existing: [SP], adding: { ...SP, combinationKey: "sp.outside.again" } }, bySub);
ok("RQ-02 Sub-category pass (same data): the same sub-category → JOIN", a.verdict === "JOIN", a);

// (2) Per client kind, a pass and a fail. Kind mismatch → NEW_CASE, not advisory: RQ-04 refuses it (not this row).
a = caseRule({ clientKind: "PERSON", existing: [], adding: WP });
ok("RQ-02 client PERSON pass: a person's first Individual application → JOIN", a.verdict === "JOIN", a);
a = caseRule({ clientKind: "PERSON", existing: [], adding: LM });
ok("RQ-02 client PERSON fail: a person given a Corporate application → NEW_CASE KIND_MISMATCH (RQ-04 refuses it)", a.verdict === "NEW_CASE" && a.reason === "KIND_MISMATCH" && a.advisory === false, a);
a = caseRule({ clientKind: "COMPANY", existing: [LM], adding: LM_OTHER });
ok("RQ-02 client COMPANY pass: an employer's two Temporary residence applications → JOIN", a.verdict === "JOIN", a);
a = caseRule({ clientKind: "COMPANY", existing: [], adding: WP });
ok("RQ-02 client COMPANY fail: a company given an Individual application → NEW_CASE KIND_MISMATCH", a.verdict === "NEW_CASE" && a.reason === "KIND_MISMATCH" && !a.advisory, a);
a = caseRule({ clientKind: "COMPANY", existing: [LM], adding: LM_PR });
ok("RQ-02 client COMPANY, another basket: an employer's Permanent residence support beside its LMIA → NEW_CASE, advisory", a.verdict === "NEW_CASE" && a.reason === "OTHER_PROGRAM" && a.advisory, a);
a = caseRule({ clientKind: "PERSON", existing: [], adding: { ...WP, path: { ...WP.path, pathway: "NOT_A_PATHWAY" } } });
ok("RQ-02 fail: a pathway the rule does not know → NEW_CASE, advisory, never a JOIN by guess", a.verdict === "NEW_CASE" && a.reason === "PATHWAY_NOT_KNOWN" && a.advisory, a);
a = caseRule({ clientKind: "PERSON", existing: [WP], adding: { ...SP, path: { ...SP.path, program: "retail.not_a_basket" } } });
ok("RQ-02 fail: a program the rule gives no basket → NEW_CASE PROGRAM_NOT_KNOWN, advisory", a.verdict === "NEW_CASE" && a.reason === "PROGRAM_NOT_KNOWN" && a.advisory, a);

// (3) The spouse's open work permit beside a PR sponsorship case → NEW_CASE with RELATED, never refused (P-952).
a = caseRule({ clientKind: "PERSON", existing: [FS], adding: OWP });
ok("RQ-02 pass: the spouse's open work permit beside the PR sponsorship case → NEW_CASE with link kind RELATED, advisory",
  a.verdict === "NEW_CASE" && a.reason === "RELATED" && a.linkKind === "RELATED" && a.advisory && a.against === "fs.spouse", a);
a = caseRule({ clientKind: "PERSON", existing: [PNP], adding: OWP });
ok("RQ-02 fail: the same open work permit beside a PR case it is not paired with → plain OTHER_PROGRAM, no RELATED link", a.reason === "OTHER_PROGRAM" && !a.linkKind, a);

// (4) Two PR applications: different principal → NEW_CASE; same principal → JOIN (P-493 (3), P-952 (7)).
a = caseRule({ clientKind: "PERSON", existing: [FS], adding: { ...PNP, principalPartyId: "party-2" } });
ok("RQ-02 fail: two PR applications with different principal applicants → NEW_CASE \"Open a linked case\", advisory",
  a.verdict === "NEW_CASE" && a.reason === "OTHER_PRINCIPAL" && a.advisory && /Open a linked case/.test(a.words), a);
a = caseRule({ clientKind: "PERSON", existing: [FS], adding: PNP });
ok("RQ-02 pass: two PR applications with the same principal applicant → JOIN", a.verdict === "JOIN", a);
a = caseRule({ clientKind: "PERSON", existing: [WP], adding: { ...SP, principalPartyId: "party-2" } });
ok("RQ-02 pass: two Temporary residence applications with different principals → JOIN (one principal per case is a PR rule only)", a.verdict === "JOIN", a);
a = caseRule({ clientKind: "PERSON", existing: [WP, FS], adding: VV });
ok("RQ-02 fail: every open application is checked, not only the first → NEW_CASE against the PR one", a.verdict === "NEW_CASE" && a.against === "fs.spouse", a);

// (5) The data decides: an edited copy changes the answer with no code change.
const flipped = edited((r) => { r.programBasket[PR] = "TEMPORARY_RESIDENCE"; });
ok("RQ-02 pass: flip the PR basket to Temporary residence in the data → the same work permit and sponsorship now JOIN",
  caseRule({ clientKind: "PERSON", existing: [WP], adding: FS }, flipped).verdict === "JOIN" && caseRule({ clientKind: "PERSON", existing: [WP], adding: FS }).verdict === "NEW_CASE");
const noPair = edited((r) => { r.relatedPairs = []; });
ok("RQ-02 pass: remove the pair from the data → the open work permit is a plain linked case, no RELATED", caseRule({ clientKind: "PERSON", existing: [FS], adding: OWP }, noPair).reason === "OTHER_PROGRAM");
const anyPrincipal = edited((r) => { r.onePrincipalPerCase = []; });
ok("RQ-02 pass: empty onePrincipalPerCase in the data → two PR principals JOIN", caseRule({ clientKind: "PERSON", existing: [FS], adding: { ...PNP, principalPartyId: "party-2" } }, anyPrincipal).verdict === "JOIN");
const reworded = edited((r) => { r.words.OTHER_PROGRAM = "Reworded."; });
ok("RQ-02 pass: the words come from the data", caseRule({ clientKind: "PERSON", existing: [WP], adding: FS }, reworded).words === "Reworded.");

// (6) Broken data is refused in words, never read as a guess.
const refused = (f: (r: Record<string, unknown>) => void) => { try { const r = JSON.parse(RAW); f(r); ruleFrom(r); return false; } catch (e) { return /case rule data is broken/.test(String(e)); } };
ok("RQ-02 fail: data without the Program level in sameCaseWhenSame, an unknown level, a bad client kind or no baskets is refused",
  refused((r) => { r.sameCaseWhenSame = ["pathway"]; }) && refused((r) => { r.sameCaseWhenSame = ["pathway", "program", "stream"]; })
  && refused((r) => { (r.clientKindOfPathway as Record<string, string>).INDIVIDUAL = "HOUSEHOLD"; }) && refused((r) => { delete r.programBasket; }));

process.exit(summary() ? 1 : 0);
