// CP1-PORTAL-Q (R1.62; CP-1-45, CP-1-103; CP1-D9; QD-21 A7): a signed-in client's "To answer" to-do opens the case's
// family-link questionnaire through the portal's own door (api/src/portal-questionnaire.ts), with no new flow, each with a
// pass and a fail, on an isolated copy (its own database and port, never :4400) with the local sign-ins. CP1-STILLNEEDED's
// Sample family (tests/runtime/cp1-family.ts: Client A's Visitor visa case with a spouse and a child) and Client B's case.
//   Q1  the portal off (the firm default): the questionnaire door is the one 404; on: 200.
//   Q2  a "To answer" to-do carries door "questions"; a document to-do none (it opens the case's page, as before).
//   Q3  the portal's view is the family link's view: the same parts (person and section), the same private people; the
//       to-do's item is one of its parts.
//   Q4  an answer saved through the portal: stored as the family link's own (the case's client login, channel
//       questionnaire), on the family link's view, and its part leaves the case's Still needed read; a stale expectedId is
//       the family link's 409.
//   Q4b a list row added and removed, and "none of these apply", through the portal (review I1); reconfirm reaches the
//       family link's own rule.
//   Q5  another client's session, a malformed and an unknown id, and no session: the one 404 / 401, on read and on save.
//   Q6  a private adult (QD-21 A7): the portal's view has none of their parts, only their progress, as the family link; a
//       save on their answers is the family link's 403; the adult's own-link session still reads only their own parts.
//   Q7  nothing minted, stored, emailed or superseded by the portal: no person_link row, no demo message, no outbox email;
//       the family link and the adult's own link still open.
//   Q8  a case switched off again, then a closed case (withdrawn): the one 404 on read and save, though its portal is on.
//   Q5 and Q8 call every one of the door's ten routes (review I1).
//   Q9  an email answer (CodeQL js/polynomial-redos, Lead 7 on #6805): a 50,000-character "!@!.!.!.…" answer is refused in
//       under 50 ms, before any pattern runs, and the old pattern is timed on it to show what this catches; through the
//       portal, the API's cap (4000 characters of JSON) refuses the 50,000 (400) and a 3998-character one reaches the check and is
//       refused (422), nothing stored; a plain address still passes and a malformed one is refused in words.
// Sample people and synthetic data only; US$0, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh cp1q 4436 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_cp1_portal_q.ts 4436 xr_studio_cp1q
import type { PortalTodo } from "../contracts/portal-todos.ts";
import { VALUE_LIMITS } from "../contracts/runtime.ts";
import { emailProblems } from "../engine/runtime/case.ts";
import { recorder } from "./runtime/api.ts";
import { CLIENT, cp1Family, OFFICER, REP } from "./runtime/cp1-family.ts";

const { ok, summary } = recorder();
const PORT = Number(process.argv[2] ?? 4436), DBNAME = process.argv[3] ?? "xr_studio_cp1q";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }

type Q = { subjectId: string; fact: string; hidden?: boolean; group?: string | null; value_type: string; options?: { key: string }[] | null; answer: { id: string; value: unknown } | null };
type Section = { subjectId: string; section: string; title?: string; missing: string[]; questions: Q[] };
type View = { case: { id: string; client: string }; sections: Section[]; private_people?: { subject_id: string; label: string; progress: unknown }[] };
const parts = (v: View | null) => (v?.sections ?? []).map((s) => `${s.subjectId}|${s.section}`).sort();
const day = (n: number) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

try {
  const F = await cp1Family(PORT, DBNAME, "portalq");
  const { call, sql, api, caseId, P, S, A, B, BASE } = F;
  ok("Q setup: the Sample family and Client A's and Client B's portal", !!caseId && !!A.token && !!B.token && !!S, [A.detail, B.detail]);
  const staff = (await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId: REP, secondStep: true })).body?.token as string;
  const sw = (on: boolean) => api(staff, "PUT", `/platform/cases/${caseId}/portal-switch`, { on });
  const portalView = async (token: string | null = A.token, id = caseId) => { const r = await api(token, "GET", `/portal/cases/${id}/questionnaire`); return { status: r.status, view: r.body as unknown as View | null }; };
  const familyView = async () => (await call("GET", `/runtime/cases/${caseId}/questionnaire`, undefined, CLIENT)).body as View;
  const counts = () => ({ links: sql(`select count(*) from person_link where case_id = '${caseId}'`), voided: sql(`select count(*) from person_link where case_id = '${caseId}' and voided_at is not null`),
    demo: sql(`select count(*) from demo_message`), mail: sql(`select count(*) from msg_email`), outbox: sql(`select count(*) from msg_outbox`) });

  // The adult's own link, sent from the family link (the existing door), before the portal does anything.
  const A2 = `spouse.portalq.${F.run}@example.com`;
  const sent = await call("POST", `/runtime/cases/${caseId}/people/${S}/link`, { address: A2 }, CLIENT);
  const inbox = async () => ((await call("GET", `/demo/inbox?address=${encodeURIComponent(A2)}`, undefined, null)).body?.messages ?? []) as { kind: string; link?: string; body?: string }[];
  const tok = /#t=([A-Za-z0-9_-]{43})/.exec((await inbox()).find((x) => x.kind === "link")?.link ?? "")?.[1] ?? "";
  await call("POST", "/link/code/send", { token: tok }, null);
  const code = (/code is (\d{3}) (\d{3})/.exec((await inbox()).find((x) => x.kind === "code")?.body ?? "") ?? []).slice(1).join("");
  const session = ((await call("POST", "/link/code", { token: tok, code }, null)).body?.session as string) ?? "";
  await fetch(`${BASE}/api/link/consent`, { method: "POST", headers: { authorization: `Bearer ${session}` } });
  ok("Q setup: the spouse's own link is sent and opened (a live own-link session)", sent.status < 300 && !!session, { sent: sent.status });
  const before = counts();

  // ----------------------------------------------------------------------------------------------------- Q1
  const off = await portalView();
  ok("Q1 fail: the portal off on the case (the firm default): the questionnaire door is the one 404", off.status === 404, off.status);
  const on = await sw(true), v1 = await portalView();
  ok("Q1 pass: the portal on: the questionnaire door answers 200 with the case", on.status === 200 && v1.status === 200 && v1.view?.case.id === caseId, { on: on.status, v1: v1.status });

  // ----------------------------------------------------------------------------------------------------- Q2
  const todos = ((await api(A.token, "GET", "/portal/todos")).body as unknown as { todos: PortalTodo[] } | null)?.todos ?? [];
  const answer = todos.find((t) => t.status === "to_answer" && t.caseId === caseId), docTodo = todos.find((t) => t.kind === "document");
  ok("Q2 pass: a \"To answer\" to-do carries door \"questions\"", !!answer && answer.door === "questions", answer);
  ok("Q2 fail: a document to-do carries no door (it opens the case's page, as before)", !!docTodo && docTodo.door === undefined, docTodo);

  // ----------------------------------------------------------------------------------------------------- Q3
  const fam = await familyView();
  ok("Q3 pass: the portal's view has the family link's parts, person by person", parts(v1.view).length > 0 && parts(v1.view).join() === parts(fam).join(), { portal: parts(v1.view).length, family: parts(fam).length });
  const itemId = answer ? answer.id.slice(answer.id.indexOf("~") + 1) : "";
  const m = /^answer:([^|]+)\|(.*)$/.exec(itemId);
  const part = m ? v1.view?.sections.find((s) => (s.subjectId === m[1] || s.subjectId.startsWith(`${m[1]}/`)) && (s.title ?? s.section) === m[2]) : undefined;
  ok("Q3 pass: the to-do's item is one of the view's parts, with questions still to answer", !!part && part.missing.length > 0, { itemId, part: part?.section });
  ok("Q3 fail: the portal's view is the client's (SQR), never the officer's Agent view", v1.view?.case.client === CLIENT && !("team" in (v1.view?.case ?? {})), v1.view?.case);

  // ----------------------------------------------------------------------------------------------------- Q4
  // A free-text, not grouped, missing question of the to-do's part (a plain string is valid for it).
  const q = part?.questions.find((x) => !x.hidden && !x.group && !x.answer && ["text", "string", "long_text"].includes(x.value_type) && !x.options) ?? part?.questions.find((x) => !x.hidden && !x.group && !x.answer && !x.options);
  const neededBefore = ((await api(A.token, "GET", `/portal/cases/${caseId}/still-needed`)).body as { items?: { id: string; questions: string[] }[] } | null)?.items?.find((i) => i.id === itemId);
  const save = q ? await api(A.token, "PUT", `/portal/cases/${caseId}/answers/${q.subjectId}/${q.fact}`, { value: "Sample answer from the portal", expectedId: null }) : { status: 0, text: "no question" };
  const row = q ? sql(`select a.id || '|' || coalesce(a.source_json->>'channel','') || '|' || coalesce(a.source_json->>'actor','') from client_canonical_answer a where a.subject_id = '${q.subjectId}' and a.canonical_field_key = '${q.fact}' and a.row_key is null and a.superseded_by_id is null`) : "";
  ok("Q4 pass: an answer saved through the portal is stored as the family link's own (the case's client login, channel questionnaire)",
    save.status === 200 && /\|questionnaire\|user-P$/.test(row), { save: save.status, text: (save as { text?: string }).text?.slice(0, 200), row, fact: q?.fact });
  const fam2 = await familyView(), onFamily = fam2.sections.flatMap((s) => s.questions).find((x) => x.subjectId === q?.subjectId && x.fact === q?.fact);
  ok("Q4 pass: the answer is on the family link's view", onFamily?.answer?.value === "Sample answer from the portal", onFamily?.answer);
  const neededAfter = ((await api(A.token, "GET", `/portal/cases/${caseId}/still-needed`)).body as { items?: { id: string; questions: string[] }[] } | null)?.items?.find((i) => i.id === itemId);
  const familyNeeded = ((await call("GET", `/runtime/cases/${caseId}/still-needed`, undefined, CLIENT)).body as { items?: { id: string; questions: string[] }[] } | null)?.items?.find((i) => i.id === itemId);
  ok("Q4 pass: the saved question leaves the case's Still needed read, on the portal and on the family link alike",
    !!neededBefore && (neededAfter?.questions.length ?? 0) < neededBefore.questions.length && JSON.stringify(neededAfter ?? null) === JSON.stringify(familyNeeded ?? null), { before: neededBefore?.questions.length, after: neededAfter?.questions.length });
  const stale = q ? await api(A.token, "PUT", `/portal/cases/${caseId}/answers/${q.subjectId}/${q.fact}`, { value: "Sample second answer", expectedId: null }) : { status: 0 };
  ok("Q4 fail: a save on an answer changed since it was read (stale expectedId) is the family link's 409, nothing saved", stale.status === 409, stale.status);

  // Review I1: every one of the door's ten routes, each aimed at a real target (a real relative, a real list and real
  // rows), so a route that lost its own check (`this.as`) would accept it and the refusals below would fail.
  const answerId = row.split("|")[0] ?? "";
  const listOf = (subject: string, section?: string) => fam.sections.find((x) => x.subjectId === subject && (!section || x.section === section) && x.questions.some((y) => !!y.group));
  const gs = listOf(P, "previous_travel") ?? listOf(P), g = gs?.section ?? "none";
  const rel = fam.sections.find((x) => x.subjectId.startsWith(`${P}/`) && !x.questions.some((y) => !!y.group));
  const relList = fam.sections.find((x) => x.subjectId.startsWith(`${P}/`) && x.questions.some((y) => !!y.group));
  const relFact = rel?.questions.find((y) => !y.hidden && !y.group && !y.options)?.fact ?? "person.present_occupation";
  const relation = (rel?.subjectId ?? `${P}/parent_1`).slice(P.length + 1), relListRelation = (relList?.subjectId ?? `${P}/sibling`).slice(P.length + 1), relG = relList?.section ?? "sibling";
  const addMain = await api(A.token, "POST", `/portal/cases/${caseId}/groups/${P}/rows`, { group: g });
  const addRel = await api(A.token, "POST", `/portal/cases/${caseId}/groups/${P}/${relListRelation}/rows`, { group: relG });
  const rowMain = (addMain.body as { row?: string } | null)?.row ?? "", rowRel = (addRel.body as { row?: string } | null)?.row ?? "";
  const doors = (): [string, string, unknown][] => [
    ["GET", "questionnaire", undefined],
    ["PUT", `answers/${P}/${q?.fact ?? "person.date_of_birth"}`, { value: "Sample", expectedId: null }],
    ["PUT", `answers/${P}/${relation}/${relFact}`, { value: "Sample", expectedId: null }],
    ["POST", `answers/${answerId}/reconfirm`, { value: "Sample answer from the portal" }],
    ["POST", `groups/${P}/rows`, { group: g }],
    ["POST", `groups/${P}/${relListRelation}/rows`, { group: relG }],
    ["DELETE", `groups/${P}/rows/${rowMain}`, undefined],
    ["DELETE", `groups/${P}/${relListRelation}/rows/${rowRel}`, undefined],
    ["PUT", `groups/${P}/${g}/none-apply`, { noneApply: true, expectedId: null }],
    ["PUT", `groups/${P}/${relListRelation}/${relG}/none-apply`, { noneApply: true, expectedId: null }],
  ];
  const every = async (token: string | null, want: number, id = caseId) => {
    const got = await Promise.all(doors().map(async ([m, path, body]) => `${m} ${path}:${(await api(token, m, `/portal/cases/${id}/${path}`, body)).status}`));
    return { all: got.every((x) => x.endsWith(`:${want}`)), got };
  };

  // ----------------------------------------------------------------------------------------------------- Q4b
  const onFam = (await familyView()).sections.find((x) => x.subjectId === P && x.section === g)?.questions.some((y) => (y as unknown as { rows?: { row: string }[] }).rows?.some((r) => r.row === rowMain));
  ok("Q4b pass: list rows added through the portal (201), the principal's and a relative's, are on the family link's view",
    !!gs && !!relList && addMain.status === 201 && addRel.status === 201 && !!rowMain && !!rowRel && !!onFam, { g, relG, main: addMain.status, rel: addRel.status, onFam });
  const relSave = await api(A.token, "PUT", `/portal/cases/${caseId}/answers/${P}/${relation}/${relFact}`, { value: "Sample occupation", expectedId: null });
  ok("Q4b pass: an answer about a relative saved through the portal", !!rel && relSave.status === 200, { relation, relFact, status: relSave.status, text: relSave.text.slice(0, 160) });
  const third = await api(A.token, "POST", `/portal/cases/${caseId}/groups/${P}/rows`, { group: g });
  const removed = await api(A.token, "DELETE", `/portal/cases/${caseId}/groups/${P}/rows/${(third.body as { row?: string } | null)?.row ?? ""}`);
  ok("Q4b pass: a row removed through the portal", third.status === 201 && removed.status === 200 && (removed.body as { removed?: boolean } | null)?.removed === true, { third: third.status, removed: removed.status });
  const emptyList = fam.sections.find((x) => x.subjectId === P && x.section !== g && x.questions.some((y) => !!y.group))?.section ?? "none";
  const noneSaved = await api(A.token, "PUT", `/portal/cases/${caseId}/groups/${P}/${emptyList}/none-apply`, { noneApply: true, expectedId: null });
  ok("Q4b pass: \"none of these apply\" saved through the portal", noneSaved.status === 200 && (noneSaved.body as { saved?: boolean } | null)?.saved === true, { emptyList, status: noneSaved.status, text: noneSaved.text.slice(0, 160) });
  const rc = await api(A.token, "POST", `/portal/cases/${caseId}/answers/${answerId}/reconfirm`, { value: "Sample answer from the portal" });
  ok("Q4b fail: reconfirm reaches the family link's own rule (nothing recorded by the officer to re-confirm: 409, not 404)", rc.status === 409, { status: rc.status, text: rc.text.slice(0, 160) });

  // ----------------------------------------------------------------------------------------------------- Q5
  const allB = await every(B.token, 404), allNone = await every(null, 401);
  ok("Q5 fail: on every one of the ten doors, another client's session is the one 404", allB.all, allB.got);
  ok("Q5 fail: on every one of the ten doors, no session is 401", allNone.all, allNone.got);
  const asB = await portalView(B.token), saveB = q ? await api(B.token, "PUT", `/portal/cases/${caseId}/answers/${q.subjectId}/${q.fact}`, { value: "Sample B", expectedId: null }) : { status: 0 };
  const bad = await Promise.all(["abc", "00000000-0000-4000-8000-000000000000"].map((id) => portalView(A.token, id)));
  const none = await portalView(null), noneSave = q ? await api(null, "PUT", `/portal/cases/${caseId}/answers/${q.subjectId}/${q.fact}`, { value: "x", expectedId: null }) : { status: 0 };
  ok("Q5 fail: another client's session is the one 404, on read and on save", asB.status === 404 && saveB.status === 404, { read: asB.status, save: saveB.status });
  ok("Q5 fail: a malformed and an unknown case id are the one 404; no session is 401", bad.every((r) => r.status === 404) && none.status === 401 && noneSave.status === 401, { bad: bad.map((r) => r.status), none: none.status, noneSave: noneSave.status });
  ok("Q5 fail: the staff persona header opens nothing on the portal door", (await fetch(`${BASE}/api/portal/cases/${caseId}/questionnaire`, { headers: { "x-actor": OFFICER } })).status === 401);

  // ----------------------------------------------------------------------------------------------------- Q6
  const tick = await call("PUT", `/runtime/cases/${caseId}/people/${S}/private`, { on: true, reason: "Sample: the spouse asked for it" }, OFFICER);
  const v6 = await portalView(), fam6 = await familyView();
  ok("Q6 pass: the spouse private: the portal's view has none of their parts, only their progress, as the family link",
    tick.status < 300 && v6.status === 200 && !(v6.view?.sections ?? []).some((s) => s.subjectId === S || s.subjectId.startsWith(`${S}/`)) && (v6.view?.private_people ?? []).some((p) => p.subject_id === S)
      && parts(v6.view).join() === parts(fam6).join() && JSON.stringify(v6.view?.private_people) === JSON.stringify(fam6.private_people), { tick: tick.status, priv: v6.view?.private_people });
  const sFact = fam.sections.find((s) => s.subjectId === S)?.questions.find((x) => !x.hidden && !x.group)?.fact ?? "person.date_of_birth";
  const savePriv = await api(A.token, "PUT", `/portal/cases/${caseId}/answers/${S}/${sFact}`, { value: "Sample", expectedId: null });
  ok("Q6 fail: a save on the private adult's answers through the portal is the family link's 403 in words", savePriv.status === 403 && /private/.test(savePriv.text), { status: savePriv.status, text: savePriv.text.slice(0, 160) });
  const privRow = await api(A.token, "POST", `/portal/cases/${caseId}/groups/${S}/rows`, { group: g });
  ok("Q6 fail: a list row on the private adult through the portal is 403 too", privRow.status === 403, { status: privRow.status, text: privRow.text.slice(0, 160) });
  const own = await fetch(`${BASE}/api/link/cases/${caseId}/people/${S}/questionnaire`, { headers: { authorization: `Bearer ${session}` } });
  const ownView = await own.json().catch(() => null) as { sections?: { subjectId: string }[]; own?: string } | null;
  const caseSubject = sql(`select subject_id from case_participant where case_id = '${caseId}' and role = 'case'`);
  ok("Q6 pass: the adult's own-link session still reads only their own parts (and the application's), not widened by the portal",
    own.status === 200 && (ownView?.sections ?? []).length > 0 && (ownView?.sections ?? []).every((s) => s.subjectId === S || s.subjectId.startsWith(`${S}/`) || s.subjectId === caseSubject), { status: own.status });
  const ownOnPortal = await portalView(session);
  ok("Q6 fail: the adult's own-link session opens nothing on the portal door", ownOnPortal.status === 401, ownOnPortal.status);
  const ownOther = await fetch(`${BASE}/api/link/cases/${caseId}/people/${P}/questionnaire`, { headers: { authorization: `Bearer ${session}` } });
  ok("Q6 fail: the adult's own link still refuses the principal's parts", ownOther.status >= 400, ownOther.status);

  // ----------------------------------------------------------------------------------------------------- Q7
  const after = counts();
  ok("Q7 pass: nothing minted, stored, emailed or superseded by the portal: no new or voided person_link, no demo message, no email",
    JSON.stringify(after) === JSON.stringify(before), { before, after });
  const famStill = await call("GET", `/runtime/cases/${caseId}/questionnaire`, undefined, CLIENT), ownStill = await fetch(`${BASE}/api/link/me`, { headers: { authorization: `Bearer ${session}` } });
  ok("Q7 pass: the family link and the adult's own link still open", famStill.status === 200 && ownStill.status === 200, { family: famStill.status, own: ownStill.status });

  // ----------------------------------------------------------------------------------------------------- Q9
  // CodeQL js/polynomial-redos (Lead 7 on #6805): this PR is the first door that lets a client's answer reach the email
  // check. The old pattern is timed on the same answer, so the line shows what it would catch.
  const timed = (f: () => unknown) => { const t = performance.now(); f(); return performance.now() - t; };
  const evil = "!@!." + "!.".repeat(24_998), OLD = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const newMs = timed(() => emailProblems(evil)), refused = emailProblems(evil), oldMs = timed(() => OLD.test(evil + " "));
  ok(`Q9 fail: a ${evil.length}-character "!@!.!.!.…" email answer is refused in under 50 ms (${newMs.toFixed(1)} ms; the old pattern took ${oldMs.toFixed(0)} ms on it)`,
    evil.length === 50_000 && newMs < 50 && refused.length === 1 && /Keep it to 254 characters/.test(refused[0]) && oldMs > 50, { newMs, oldMs, refused });
  const under = "!@!." + "!.".repeat(124), underMs = timed(() => emailProblems(under));
  ok("Q9 fail: an answer under the length limit still runs no slow pattern (250 characters of the same shape, under 5 ms, refused in words)",
    underMs < 5 && emailProblems(under)[0] === "Enter an email address like name@example.com.", { underMs, got: emailProblems(under) });
  ok("Q9 pass: plain addresses pass (name@example.com, first.last@sub.example.org); a@b, a@b..c, .a@b.c and a b@c.d are refused in words",
    emailProblems("name@example.com").length === 0 && emailProblems("first.last@sub.example.org").length === 0
      && ["a@b", "a@b..c", ".a@b.c", "a b@c.d"].every((x) => emailProblems(x)[0] === "Enter an email address like name@example.com."),
    ["a@b", "a@b..c", ".a@b.c", "a b@c.d"].map((x) => [x, emailProblems(x)]));
  const emailQ = (await portalView()).view?.sections.flatMap((x) => x.questions).find((x) => !x.hidden && !x.group && (x.value_type === "email" || /email/.test(x.fact)));
  if (emailQ) {
    const before9 = (await familyView()).sections.flatMap((x) => x.questions).find((x) => x.subjectId === emailQ.subjectId && x.fact === emailQ.fact)?.answer ?? null;
    const big9 = await api(A.token, "PUT", `/portal/cases/${caseId}/answers/${emailQ.subjectId}/${emailQ.fact}`, { value: evil, expectedId: before9?.id ?? null });
    // The API's own cap (VALUE_LIMITS.chars of the answer's JSON, its quotes included) refuses the 50,000 first; the longest
    // answer that reaches the email check is that cap less the two quotes.
    const top = VALUE_LIMITS.chars - 2, at4k = ("!@!." + "!.".repeat(top)).slice(0, top), t9 = performance.now(), put9 = await api(A.token, "PUT", `/portal/cases/${caseId}/answers/${emailQ.subjectId}/${emailQ.fact}`, { value: at4k, expectedId: before9?.id ?? null }), ms9 = performance.now() - t9;
    const old4k = timed(() => OLD.test(at4k + " "));
    const after9 = (await familyView()).sections.flatMap((x) => x.questions).find((x) => x.subjectId === emailQ.subjectId && x.fact === emailQ.fact)?.answer ?? null;
    ok(`Q9 fail: through the portal, the 50,000-character email answer is refused by the API's cap (400), and a ${at4k.length}-character one, the longest that reaches the email check (JSON ${JSON.stringify(at4k).length} = the cap), is refused (422) in words in ${ms9.toFixed(0)} ms for the whole call (the old pattern took ${old4k.toFixed(1)} ms on it alone); nothing stored`,
      big9.status === 400 && JSON.stringify(at4k).length === VALUE_LIMITS.chars && put9.status === 422 && /Keep it to/.test(put9.text) && (after9?.id ?? null) === (before9?.id ?? null),
      { big: big9.status, status: put9.status, text: put9.text.slice(0, 200), fact: emailQ.fact, old4k });
  } else ok("Q9 setup: the Sample family's questionnaire has an email question the portal can answer", false, "no email question found");
  // ----------------------------------------------------------------------------------------------------- Q8
  const off2 = await sw(false), r8 = await portalView(), s8 = q ? await api(A.token, "PUT", `/portal/cases/${caseId}/answers/${q.subjectId}/${q.fact}`, { value: "Sample off", expectedId: null }) : { status: 0 };
  ok("Q8 fail: the case switched off again: the one 404 on read and save", off2.status === 200 && r8.status === 404 && s8.status === 404, { off2: off2.status, r8: r8.status, s8: s8.status });
  const allOff = await every(A.token, 404);
  ok("Q8 fail: switched off, every one of the ten doors is the one 404", allOff.all, allOff.got);
  const on8 = await sw(true), wd = await api(staff, "POST", `/runtime/cases/${caseId}/withdraw`, { reason: "Sample: the client withdrew", withdrawnOn: day(0) });
  const c8 = await portalView(), cs8 = q ? await api(A.token, "PUT", `/portal/cases/${caseId}/answers/${q.subjectId}/${q.fact}`, { value: "Sample closed", expectedId: null }) : { status: 0 };
  ok("Q8 fail: the case closed (withdrawn), its portal on: the one 404 on read and save", on8.status === 200 && wd.status === 200 && c8.status === 404 && cs8.status === 404, { wd: wd.status, c8: c8.status, cs8: cs8.status });
  const allClosed = await every(A.token, 404);
  ok("Q8 fail: closed, every one of the ten doors is the one 404", allClosed.all, allClosed.got);
  const body404 = (await api(A.token, "GET", `/portal/cases/${caseId}/questionnaire`)).text, bodyB = (await api(B.token, "GET", `/portal/cases/${caseId}/questionnaire`)).text;
  ok("Q8 pass: a closed case's 404 reads the same as another client's (the portal's one 404)", body404 === bodyB, { body404: body404.slice(0, 120), bodyB: bodyB.slice(0, 120) });
} catch (e) {
  ok("Q run", false, String((e as Error)?.stack ?? e));
}
process.exit(summary() ? 1 : 0);
