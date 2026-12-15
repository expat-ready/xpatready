// SA1B-VALIDITY checks (runtime lane; CR-580; SA-1B-22, SA-1B-155, SA-1B-156; extends CS-D7, R1.70): document validity
// against the filing date and the stay. Part 1 is pure, on a fixed clock (today 10 Jan 2027): the backlog row's cases, a
// pass and a fail each. Part 2 runs on an isolated copy: the reference day through the type defaults' second-person
// approval (cited; uncited refused, also by the database), released with wp.family; the filing's target filing date set
// by staff (audited; a client refused); readiness flags a document that will have ended by then and not one that will
// not; no target date keeps today's rule; at submission the check runs again and its result is kept on the record.
// Rules only, no AI (US$0). Values Sample until the immigration expert confirms (the stay rule is not cited: "Sample").
//   zsh studio/tools/isolated.sh runtime_valid 4436 start && tsx studio/tests/check_sa1b_validity.ts 4436 xr_studio_runtime_valid
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { textPdf } from "../acceptance/lib/fixtures.ts";
import { sourceEveryNumber } from "./fixtures/source-every-number.cjs";
import { APPROVER, AUTHOR, CLIENT, PORT, REVIEWER, answer, call, fillEverything, firms, inDays, main, ok, openCase, prepare, readyToFile, sql, validateRoundTrip, yearsAgo } from "../acceptance/lib/m3.ts";
import { flagWarnings, flagWarningsOf } from "../api/src/case-document-flags.ts";
import { filingKey, filingsOfCase, STAY_RULE, stayOf, submittedValidity, validityWarnings, type ValidityAt } from "../api/src/document-validity.ts";
import type { SnapTypeDefaults } from "../engine/snapshot.ts";

const words = (r: { body: any }) => String(r.body?.detail ?? r.body?.message ?? ""); // eslint-disable-line @typescript-eslint/no-explicit-any -- responses read loosely
const TODAY = "2027-01-10";
const at = (x: Partial<ValidityAt> = {}): ValidityAt => ({ today: TODAY, filingDay: null, mode: "target", stayKind: null, requestedEnd: null, cited: false, ...x });
const police = (expiresOn: string | null) => ({ id: "doc-police", expiresOn, typeName: "Police certificate" });
const passport = (expiresOn: string | null) => ({ id: "doc-passport", expiresOn, typeName: "Passport" });
const DEF = (ref?: "SUBMISSION" | "END_OF_STAY"): SnapTypeDefaults => ({ translation_rule: null, notarisation_rule: null, has_expiry: true, max_age_days: null, ...(ref ? { expiry_reference: ref } : {}), source_quote: "Test words (fixture).", source_file: "Test source (fixture)" });
const row = (id: string, expiresOn: string | null, documentType: string, subjectId = "S1") => ({ id, subjectId, documentType, uploadedAt: new Date("2026-12-01T00:00:00Z"), current: true, language: null, translation: null, translationDetail: null, notarisation: null, notarisationDetail: null, expiresOn: expiresOn ? new Date(`${expiresOn}T00:00:00Z`) : null, flagsVersion: 0, fileName: `${id}.pdf` });

await main("SA1B-VALIDITY", "document validity against the filing date and the stay", async () => {
  // ---- Part 1: the rules, pure, fixed clock (today 10 Jan 2027) ----
  let w = validityWarnings(police("2027-02-01"), "SUBMISSION", at({ filingDay: "2027-02-15" }));
  ok("SA-1B-155 pass: a police certificate ending 1 Feb with a target filing date of 15 Feb is flagged (once, never a block)", w.length === 1 && /ends on 2027-02-01, before the target filing date 2027-02-15/.test(w[0].words) && /Nothing is blocked/.test(w[0].words), w);
  w = validityWarnings(police("2027-02-01"), "SUBMISSION", at({ filingDay: "2027-01-20" }));
  ok("SA-1B-155 fail: the same certificate with a target filing date of 20 Jan is not flagged", w.length === 0, w);
  w = validityWarnings(police("2027-02-01"), "SUBMISSION", at());
  const d = (exp: string) => ({ ...row("doc-police", exp, "police"), fileName: undefined } as never);
  ok("SA-1B-22 (no target date): today's rule, unchanged: nothing added, and CS-D7 still says nothing while it is valid today", w.length === 0 && flagWarnings(d("2027-02-01"), DEF("SUBMISSION"), TODAY).length === 0, w);
  ok("SA-1B-22 (no target date) fail: once it has ended, CS-D7's own \"Expired on\" warns, and nothing is said twice",
    flagWarnings(d("2027-02-01"), DEF("SUBMISSION"), "2027-02-05").some((x) => /^Expired on 2027-02-01/.test(x.words)) && validityWarnings(police("2027-02-01"), "SUBMISSION", at({ today: "2027-02-05", filingDay: "2027-02-15" })).length === 0);
  w = validityWarnings(police("2027-02-01"), null, at({ filingDay: "2027-02-15" }));
  ok("SA-1B-22 fail: a type with no reference day stays on today's rule (nothing against the filing date)", w.length === 0, w);
  w = validityWarnings(passport("2027-06-01"), "END_OF_STAY", at({ stayKind: "work permit", requestedEnd: "2027-09-01" }));
  ok("SA-1B-156 pass: a passport ending 1 Jun 2027 on a work-permit filing asking to stay to 1 Sep 2027 gives one warning, fixed words, Sample while uncited",
    w.length === 1 && w[0].words === "Sample: Passport ends on 2027-06-01, before the requested end of stay on 2027-09-01: a work permit is not normally given past the passport's expiry. Check whether to renew it before filing. Nothing is blocked.", w);
  w = validityWarnings(passport("2027-06-01"), "END_OF_STAY", at({ stayKind: "work permit", requestedEnd: "2027-05-01" }));
  ok("SA-1B-156 fail: asking to stay to 1 May 2027 gives none", w.length === 0, w);
  w = validityWarnings(passport("2027-06-01"), "END_OF_STAY", at({ stayKind: "visitor record", requestedEnd: null }));
  ok("SA-1B-156 fail: a visitor-record filing with no requested end gives none", w.length === 0, w);
  w = validityWarnings(passport("2027-06-01"), "END_OF_STAY", at({ stayKind: null, requestedEnd: "2027-09-01" }));
  ok("SA-1B-156 fail: a filing that is not a work permit, study permit or visitor record gives no stay warning", w.length === 0, w);
  w = validityWarnings(passport("2027-06-01"), "END_OF_STAY", at({ stayKind: "study permit", requestedEnd: "2027-09-01", cited: true }));
  ok("SA-1B-156: once the IRCC rule is cited the same words carry no \"Sample\"", w.length === 1 && /^Passport ends on/.test(w[0].words), w);
  w = validityWarnings(passport("2027-01-30"), "END_OF_STAY", at({ filingDay: "2027-02-15" }));
  ok("SA-1B-22: a passport with no stay to check is checked against the filing date like any other", w.length === 1 && /before the target filing date/.test(w[0].words), w);
  const rec = (submittedOn: string) => submittedValidity([{ ...row("doc-police", "2027-02-01", "police"), fileName: "police.pdf" }], ["S1"], [{ key: "police", name: "Police certificate", defaults: DEF("SUBMISSION") }], { submittedOn, stayKind: "work permit", requestedEnd: null, checkedOn: TODAY });
  ok("SA-1B-155 pass (at submission): submitted 15 Feb, the check runs again and keeps what it found", rec("2027-02-15").validity.warnings.length === 1 && rec("2027-02-15").validity.submitted_on === "2027-02-15" && /had ended on 2027-02-01, before the filing was submitted on 2027-02-15/.test(rec("2027-02-15").validity.warnings[0].words), rec("2027-02-15"));
  ok("SA-1B-155 fail (at submission): submitted 20 Jan, nothing found (the record still says it was checked)", rec("2027-01-20").validity.warnings.length === 0 && rec("2027-01-20").validity.checked_on === TODAY);

  // flagWarningsOf (readiness) with the filing's context, on a stand-in database (far dates: its clock is the real one).
  const docs = [row("p1", "2099-06-01", "passport"), row("o1", "2099-02-01", "other")];
  const fakeDb = { caseDocument: { findMany: async () => docs }, checklistLine: { findMany: async () => [] } } as never;
  const types = [{ key: "passport", name: "Passport", defaults: DEF("END_OF_STAY") }, { key: "other", name: "Police certificate", defaults: DEF("SUBMISSION") }];
  const fl = (id: string, target: string | null, combination = "wp.family") => ({ id, owner: "S1", subjects: ["S1"], target, combination });
  let m = await flagWarningsOf(fakeDb, ["S1"], types, { filings: [fl("F1", "2099-02-15")], stayOf: () => ({ kind: "work permit", end: "2099-09-01" }) });
  ok("SA-1B-155/156 pass (readiness): the filing's target date and requested stay reach readiness as warnings, under that filing", (m.get(filingKey("F1", "S1", "passport")) ?? []).some((x) => /before the requested end of stay/.test(x.words)) && (m.get(filingKey("F1", "S1", "other")) ?? []).some((x) => /before the target filing date/.test(x.words)) && !m.has("S1|other"), [...m]);
  m = await flagWarningsOf(fakeDb, ["S1"], types, { filings: [fl("F1", "2099-02-15"), fl("F2", "2099-01-20")], stayOf: () => ({ kind: null, end: null }) });
  ok("SA-1B-155 pass/fail (review I1): one person on two filings is checked against each filing's own date: flagged on the one filed 15 Feb, not on the one filed 20 Jan",
    (m.get(filingKey("F1", "S1", "other")) ?? []).length === 1 && !m.has(filingKey("F2", "S1", "other")), [...m]);
  m = await flagWarningsOf(fakeDb, ["S1"], types, { filings: [fl("F1", null, "vv.single")], stayOf: (x) => stayOf([], x, "C") });
  ok("SA-1B-155/156 fail (readiness): no target date and a combination not in the table: nothing beyond CS-D7's", !m.size, [...m]);
  m = await flagWarningsOf(fakeDb, ["S1"], types);
  ok("CS-D7 unchanged: without the filing's context readiness reads as before", !m.size, [...m]);
  ok("SA-1B-156 (data, P-319): the stay rule is a Sample table naming its fact and filings, with no citation yet", STAY_RULE.filings["wp.family"]?.fact === "person.intended_employment_end_date" && STAY_RULE.filings["wp.family"]?.kind === "work permit" && STAY_RULE.filings["sp.outside"]?.kind === "study permit" && STAY_RULE.citation === null);
  const ans = [{ subjectId: "S1", field: "person.intended_employment_end_date", value: "2099-09-01" }, { subjectId: "S2", field: "person.intended_employment_end_date", value: "2099-03-01" }, { subjectId: "C", field: "case.study_end_date", value: "2099-07-01" }];
  ok("SA-1B-156 (data): a person. fact is read from the filing's own owner, a case. fact from the application; a combination not in the table has none",
    stayOf(ans, { combination: "wp.family", owner: "S1" }, "C").end === "2099-09-01" && stayOf(ans, { combination: "wp.family", owner: "S2" }, "C").end === "2099-03-01" && stayOf(ans, { combination: "sp.outside", owner: "S1" }, "C").end === "2099-07-01" && stayOf(ans, { combination: "vv.single", owner: "S1" }, "C").kind === null && stayOf(ans, { combination: "__proto__", owner: "S1" }, "C").kind === null);
  // P-170: the stay table says it is Sample until cited (the compliance-trace and ASSUMPTIONS rows are proposed in the
  // PR for the tech lead, whose files they are, P-314).
  const table = JSON.parse(readFileSync(join(import.meta.dirname, "..", "samples", "stay-validity.json"), "utf8")) as { status?: string };
  ok("P-170: the citation is present or the wording says Sample (the table's status says Sample and names the missing citation)", (STAY_RULE.citation !== null || (/^Sample/.test(table.status ?? "") && /not cited/.test(table.status ?? "") && /^Sample: /.test(validityWarnings(passport("2027-06-01"), "END_OF_STAY", at({ stayKind: "work permit", requestedEnd: "2027-09-01" }))[0]?.words ?? ""))));

  // Review round 2, finding 6: each fact in the table is one its own pack asks (frozen release captures from main), so a
  // fact copied from another combination fails here; the table's released combinations are checked on the copy below.
  const CAPTURE: Record<string, string> = { "wp.family": "screen01-work-permit-release.json", "wp.lmia_inside": "bk16/other-combinations-main.json" };
  const asked = Object.entries(CAPTURE).map(([k, file]) => [k, STAY_RULE.filings[k]?.fact ?? "", readFileSync(join(import.meta.dirname, "fixtures", file), "utf8")] as const);
  ok("SA-1B-156 (data, review round 2 finding 6): each work permit filing's stay fact is the one its pack asks (wp.lmia_inside asks it once per case)", asked.every(([, fact, text]) => fact !== "" && text.includes(fact)) && STAY_RULE.filings["wp.lmia_inside"]?.fact === "case.intended_employment_end_date", asked.map(([k, fact, text]) => `${k} ${fact} ${text.includes(fact)}`));
  // Review round 2, finding 7: a person only declared on a filing (not applying) is not checked.
  const decl = await filingsOfCase({ filing: { findMany: async () => [{ id: "F1", subjectId: "S1", combinationKey: "wp.family", targetFilingOn: null, applicants: [{ subjectId: "S2", mode: "applying" }, { subjectId: "S3", mode: "declared_only" }] }] } } as never, "C");
  ok("SA-1B-155 fail (review round 2 finding 7): the owner and applying people are checked; someone only declared on the filing is not", JSON.stringify(decl[0]?.subjects) === JSON.stringify(["S1", "S2"]), decl);

  // ---- Part 2: on an isolated copy ----
  await call("POST", "/demo/reset", { confirm: "RESET" }, AUTHOR);
  const l = await call("POST", "/demo/load", {}, AUTHOR);
  ok("setup: the fixture loads", l.status > 0 && l.status < 300, words(l));
  const wp = sql(`select id from combination where combination_key='wp.family'`)!;
  const PASSPORT = "passport_or_travel_document_information_page_photocopy";
  const f = await firms();
  // A type on a principal's own checklist (read on a first case) plays the police certificate's part: SUBMISSION.
  type Line = { id: string; document: { key: string } };
  const linesOf = async (caseId: string, subject: string, actor: string) => (((await call("GET", `/runtime/cases/${caseId}/checklist`, undefined, actor)).body?.people ?? []) as { subject: string; lines: Line[] }[]).find((x) => x.subject === subject)?.lines ?? [];
  const first = await openCase(wp, [{ role: "principal", name: "Sample Client U", dob: yearsAgo(40) }], { representative: f.rep!, caseOfficers: [f.officer!] });
  const OTHER = (await linesOf(first.id, first.subjects["Sample Client U"], first.officer)).map((x) => x.document.key).filter((k) => k !== PASSPORT).sort()[0] ?? "";
  ok("setup: a principal's checklist has the passport and another document type", !!OTHER, OTHER);
  const CITED = { source_quote: "Test words (fixture): the document is valid on the day the application is submitted.", source_file: "Test source (fixture), page 1" };
  const base = { translation_rule: null, notarisation_rule: null, has_expiry: true, max_age_days: null };
  let r = await call("POST", `/library/document-types/${OTHER}/defaults`, { ...base, expiry_reference: "SUBMISSION", reason: "Test: uncited (SA1B-VALIDITY)." }, AUTHOR);
  ok("SA-1B-22 fail (P-170): a reference day without its official words is refused (400)", r.status === 400 && r.body?.code === "DEFAULTS_UNCITED", r.body);
  r = await call("POST", `/library/document-types/${OTHER}/defaults`, { ...base, expiry_reference: "TOMORROW", ...CITED, reason: "Test: bad value." }, AUTHOR);
  ok("SA-1B-22 fail: a reference day that is not SUBMISSION or END_OF_STAY is refused (400)", r.status === 400 && /SUBMISSION, END_OF_STAY/.test(words(r)), r.body);
  const approve = async (key: string, ref: string) => {
    const p = await call("POST", `/library/document-types/${key}/defaults`, { ...base, expiry_reference: ref, ...CITED, reason: "Test: reference day (SA1B-VALIDITY)." }, AUTHOR);
    const a = await call("POST", `/library/changes/${p.body?.id}/approve`, { note: "Second person (SA1B-VALIDITY setup)." }, APPROVER);
    return { p, a };
  };
  r = await call("POST", `/library/document-types/${OTHER}/defaults`, { ...base, has_expiry: false, expiry_reference: "SUBMISSION", ...CITED, reason: "Test: no expiry with a reference day." }, AUTHOR);
  ok("SA-1B-22 fail (break N1): \"no expiry date\" with a reference day is refused (400)", r.status === 400 && /no expiry date/.test(words(r)), r.body);
  const o = await approve(OTHER, "SUBMISSION"), pp = await approve(PASSPORT, "END_OF_STAY");
  ok("SA-1B-22 pass: each reference day is proposed with its words and approved by a second person", o.p.status < 300 && o.a.status < 300 && pp.p.status < 300 && pp.a.status < 300 && /expiry checked against the filing date/.test(o.p.body?.label ?? ""), [o.p.body, o.a.status, pp.p.body, pp.a.status]);
  await sourceEveryNumber(PORT, wp);
  await call("POST", `/combinations/${wp}/submit`, {}, AUTHOR);
  const review = (await call("GET", `/combinations/${wp}/review`, undefined, AUTHOR)).body;
  const sme = ((review?.submission?.changeSummary ?? []) as { needs_sme: boolean; kind: string; key: string }[]).filter((x) => x.needs_sme).map((x) => `${x.kind}|${x.key}`);
  if (sme.length) await call("POST", `/combinations/${wp}/signoff`, { items: sme, action: "signed" }, REVIEWER);
  r = await call("POST", `/combinations/${wp}/approve`, {}, APPROVER);
  ok("setup: wp.family is released with the two reference days", r.status === 201, words(r) || r.status);
  const snap = sql(`select r.snapshot::text from config_release r where r.combination_id='${wp}' order by r.version desc limit 1`) ?? "";
  ok("SA-1B-22 pass: the case's pinned release carries each type's reference day", /"expiry_reference": ?"SUBMISSION"/.test(snap) && /"expiry_reference": ?"END_OF_STAY"/.test(snap), snap.length);
  const released = Object.entries(STAY_RULE.filings).map(([k, r]) => [k, r.fact, sql(`select bool_or(r.snapshot::text like '%"${r.fact}"%') from config_release r join combination c on c.id = r.combination_id where c.combination_key = '${k}'`) ?? ""] as const).filter(([, , has]) => has !== "");
  ok("SA-1B-156 (data, review round 2 finding 6): every combination of the table released on this copy asks the table's fact", released.length > 0 && released.every(([, , has]) => has === "t"), released);
  r = await call("POST", `/library/document-types/${OTHER}/defaults`, { ...base, max_age_days: 400, ...CITED, reason: "Test: only the age changes (SA1B-VALIDITY)." }, AUTHOR);
  ok("SA-1B-22 (review nit 4, after the release): a proposal that leaves expiry_reference out keeps the approved one (its stored after says SUBMISSION)", r.status === 201 && (r.body?.change?.values?.expiry_reference ?? null) === "SUBMISSION", r.body?.change?.values);
  if (r.body?.id) await call("POST", `/library/changes/${r.body.id}/withdraw`, { note: "Test: withdrawn (SA1B-VALIDITY)." }, AUTHOR);

  const c = await openCase(wp, [{ role: "principal", name: "Sample Client V", dob: yearsAgo(40) }], { representative: f.rep!, caseOfficers: [f.officer!] });
  const A = c.subjects["Sample Client V"];
  const lines = await linesOf(c.id, A, c.officer);
  const up = async (key: string, n: string) => {
    const line = lines.find((x) => x.document.key === key);
    if (!line) return "";
    const fd = new FormData(); fd.append("file", new Blob([new Uint8Array(textPdf([`Sample synthetic document ${n}`]))]), `${n}.pdf`);
    const res = await fetch(`http://127.0.0.1:${PORT}/api/runtime/checklist-lines/${line.id}/documents`, { method: "POST", headers: { "x-actor": c.officer }, body: fd });
    return ((await res.json().catch(() => null)) as { document?: { id: string } } | null)?.document?.id ?? "";
  };
  const doc = await up(OTHER, "certificate"), pas = await up(PASSPORT, "passport");
  const expire = async (id: string, on: string) => { const g = await call("GET", `/runtime/documents/${id}/flags`, undefined, c.officer); return call("POST", `/runtime/documents/${id}/flags`, { expires_on: on, version: g.body?.flags?.version ?? 0 }, c.officer); };
  r = await expire(doc, inDays(20)); const r2 = await expire(pas, inDays(400));
  ok("setup: both files uploaded with their expiry dates", !!doc && !!pas && r.status === 200 && r2.status === 200, [doc, pas, r.status, r2.status]);
  let p = (await prepare(c.id, c.officer)).p;
  const F = p?.filings.find((x) => x.applicants.some((a) => a.subject === A))?.id ?? "";
  const warnsOf = (pp: typeof p) => JSON.stringify(pp?.readiness.find((x) => x.filing === F) ?? null);
  ok("setup: the principal has a filing", !!F, p?.filings);

  r = await call("GET", `/runtime/filings/${F}/target-filing-date`, undefined, c.officer);
  ok("SA-1B-155: a filing starts with no target filing date", r.status === 200 && r.body?.target_filing_on === null && r.body?.read_only === false, r.body);
  ok("SA-1B-155 (no target date): today's rule, unchanged: a document valid today is not flagged", !/before the target filing date/.test(warnsOf(p)), warnsOf(p));
  r = await call("POST", `/runtime/filings/${F}/target-filing-date`, { target_filing_on: inDays(35), seen: null }, CLIENT);
  ok("SA-1B-155 fail: a client cannot set the target filing date (403)", r.status === 403, r.body);
  r = await call("POST", `/runtime/filings/${F}/target-filing-date`, { target_filing_on: "2027-02-30", seen: null }, c.officer);
  ok("SA-1B-155 fail: a date that does not exist is refused (400)", r.status === 400 && /not a real date/.test(words(r)), r.body);
  r = await call("POST", `/runtime/filings/00000000-0000-4000-8000-000000000000/target-filing-date`, { target_filing_on: inDays(35), seen: null }, c.officer);
  ok("SA-1B-155 fail: an unknown filing is 404", r.status === 404, r.body);
  const audits = () => Number(sql(`select count(*) from audit_event where entity_key='${F}' and action='target filing date set'`) ?? "-1");
  // CS-W3 PROVEN (Lead 2 on #7058): the filing reads run in the door's firm. Another firm's staff (the Sample solo firm's
  // representative, duty "case") reading or setting this firm's filing get the one 404, and nothing is written.
  const otherFirm = f.soloRep ?? "user-S";
  const rOther = await call("GET", `/runtime/filings/${F}/target-filing-date`, undefined, otherFirm);
  r = await call("POST", `/runtime/filings/${F}/target-filing-date`, { target_filing_on: inDays(35), seen: null }, otherFirm);
  const after = await call("GET", `/runtime/filings/${F}/target-filing-date`, undefined, c.officer);
  ok("CS-W3 fail (another firm): the other firm's staff reading or setting this firm's filing get 404, and nothing is written",
    rOther.status === 404 && r.status === 404 && audits() === 0 && after.body?.target_filing_on === null, [rOther.status, r.status, audits(), after.body]);
  ok("CS-W3 pass (own firm): the firm's own staff read the same filing (200)", after.status === 200 && after.body?.filing === F, after.body);
  r = await call("POST", `/runtime/filings/${F}/target-filing-date`, { target_filing_on: inDays(35) }, c.officer);
  ok("SA-1B-155 fail (STANDARDS §4): a save without the date it read is refused (400)", r.status === 400 && /seen/.test(words(r)), r.body);
  r = await call("POST", `/runtime/filings/${F}/target-filing-date`, { target_filing_on: inDays(35), seen: null }, c.officer);
  p = (await prepare(c.id, c.officer)).p;
  ok("SA-1B-155 pass: staff set a target filing date 35 days ahead (one audit line); the document ending in 20 days is flagged, never a block",
    r.status === 200 && r.body?.target_filing_on === inDays(35) && audits() === 1 && new RegExp(`ends on ${inDays(20)}, before the target filing date ${inDays(35)}`).test(warnsOf(p)), [r.body, audits(), warnsOf(p)]);
  ok("SA-1B-155: the flag is a warning, not a block", !JSON.stringify(p?.readiness.find((x) => x.filing === F)?.blocks ?? []).includes("target filing date"));
  r = await call("POST", `/runtime/filings/${F}/target-filing-date`, { target_filing_on: inDays(10), seen: null }, c.officer);
  ok("SA-1B-155 fail (break I2): a second person saving over a date set after they read it gets 409 naming it; nothing changed", r.status === 409 && words(r).includes(inDays(35)) && audits() === 1, [r.status, words(r)]);
  r = await call("POST", `/runtime/filings/${F}/target-filing-date`, { target_filing_on: inDays(10), seen: inDays(35) }, c.officer);
  p = (await prepare(c.id, c.officer)).p;
  ok("SA-1B-155 fail: moved to 10 days ahead, the document is valid then: not flagged", r.status === 200 && !/before the target filing date/.test(warnsOf(p)) && audits() === 2, [warnsOf(p), audits()]);
  ok("SA-1B-156 fail (on the case): no end of intended work answered yet: the passport gives no stay warning", !/requested end of stay/.test(warnsOf(p)), warnsOf(p));
  // SA-1B-156 end to end: the pack's own question (IMM 1295 "Details of intended work: To", person.intended_employment_end_date).
  r = await answer(c.id, A, "person.intended_employment_end_date", inDays(500));
  p = (await prepare(c.id, c.officer)).p;
  ok("SA-1B-156 pass (on the case): the principal asks to work to a day after the passport ends: one Sample stay warning on their filing, never a block",
    r.status < 300 && (warnsOf(p).match(/before the requested end of stay/g) ?? []).length === 1 && new RegExp(`Sample: .*ends on ${inDays(400)}, before the requested end of stay on ${inDays(500)}`).test(warnsOf(p)) && !JSON.stringify(p?.readiness.find((x) => x.filing === F)?.blocks ?? []).includes("end of stay"), [r.status, words(r), warnsOf(p)]);
  r = await answer(c.id, A, "person.intended_employment_end_date", inDays(300));
  p = (await prepare(c.id, c.officer)).p;
  ok("SA-1B-156 fail (on the case): asking to work to a day before the passport ends: no stay warning", r.status < 300 && !/requested end of stay/.test(warnsOf(p)), [r.status, warnsOf(p)]);

  // At submission: the check runs again against the day it was submitted, and the record keeps the result.
  r = await expire(doc, inDays(-1));
  ok("setup: the document ended yesterday", r.status === 200, r.body);
  // Ready to file C7.6's own way; a form its readiness still asks to validate (the helper's expected lines may not name
  // wp.family's) is validated through the same round trip first.
  await fillEverything(c.id); // first, so the copies validated below hold today's facts
  p = (await prepare(c.id, c.officer)).p;
  for (const b of p?.readiness.find((x) => x.filing === F)?.blocks ?? []) {
    const it = p?.items.find((i) => i.id === b.item);
    if (b.code === "barcode_not_validated" && it?.form) await validateRoundTrip(c.id, it.form, it.subject);
  }
  const ready = await readyToFile(c.id, f.rep!);
  ok("setup: the filing is Ready to file (C7.6's own way)", ready.includes(F), [ready, JSON.stringify((await prepare(c.id, c.officer)).p?.readiness.find((x) => x.filing === F)?.blocks ?? [])]);
  p = (await prepare(c.id, c.officer)).p;
  const g = p?.groups[0];
  r = await call("PATCH", `/runtime/groups/${g?.id}/record`, { filings: [{ filing: F, our_reference: "SAMPLE-REF-V", submitted_on: inDays(0), application_number: "W300000101", fee_receipt: "SAMPLE-RECEIPT" }], ucis: [], version: p?.version }, c.officer);
  const kept = sql(`select e::text from filing_record r, jsonb_array_elements(r.filed_facts) e where r.filing_id='${F}' and e ? 'validity'`) ?? "";
  ok("SA-1B-155 pass (at submission): recorded today, the check ran again and the record keeps the document that had ended", r.status < 300 && new RegExp(`had ended on ${inDays(-1)}, before the filing was submitted on ${inDays(0)}`).test(kept) && kept.includes(doc), [r.status, words(r), kept]);
  ok("SA-1B-155: the forms' entries of the record are unchanged (each still names its item)", Number(sql(`select count(*) from filing_record r, jsonb_array_elements(r.filed_facts) e where r.filing_id='${F}' and not (e ? 'validity') and not (e ? 'item')`) ?? "-1") === 0);
  r = await call("POST", `/runtime/filings/${F}/target-filing-date`, { target_filing_on: inDays(40), seen: inDays(10) }, c.officer);
  ok("SA-1B-155 fail: a submitted filing's target filing date is read-only (409)", r.status === 409 && /submitted/.test(words(r)), r.body);

  // The database refuses a published reference day without its words (AGENTS rule 4), as for the other defaults.
  const refused = sql(`update document_type set defaults_source_quote = null, has_expiry = null where document_type_key = '${OTHER}' and status = 'PUBLISHED' and expiry_reference is not null returning id`);
  ok("SA-1B-22 fail (database): a published type with a reference day and no citation cannot be stored", refused === null, refused);
});
