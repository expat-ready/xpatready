// CP1-STILLNEEDED (R1.101, CR-651; CP1-D9): the Still needed read, each case with a pass and a fail.
// Part 1, pure (engine/runtime/still-needed.ts), on a Sample family with one missing answer, one missing document and one
// document sent back: exactly three items; completing one leaves two; a staff-completed line; a withdrawn line; a private
// adult as a count; the empty line.
// Part 2, on an isolated copy (its own database and port, never :4400) with the local sign-ins, a Sample Visitor visa family
// (Client A, a spouse, a child of 10): the family link (the client's login, GET /api/runtime/cases/:id/still-needed), the
// portal (GET /api/portal/cases/:id/still-needed) and the spouse's own link (GET /api/link/still-needed) read the same record:
//   R1  a requested document and a sent-back one (Rejected with the firm's reason: AG9-REJECT's state, set here by SQL until
//       its route lands) are on the family link and the portal, the note is the firm's reason; another client's portal
//       session reads the case as the one 404.
//   R2  the client uploads on the family link: the item leaves at once on both doors; its line moved to Received once
//       (one state change); a second submit of an answer with the same seen version changes nothing (409, one answer row).
//   R3  a line the case officer completed reads "Received by your case officer on <date> ✓"; a line marked Not applicable
//       leaves and its earlier file stays on the case.
//   R4  the spouse marked private: the family reads only "<label>: n still needed"; their own link reads their items in full
//       and never the principal's or the child's; the child's items are the family's (the parent's).
//   R5  no session → 401; before "Read this first" → 403 in words.
// Sample people and synthetic files only; US$0, no model call. Run from prototype/:
//   zsh studio/tools/isolated.sh cp1sn 4471 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_cp1_stillneeded.ts 4471 xr_studio_cp1sn
import { textPdf } from "../acceptance/lib/fixtures.ts";
import { stillNeeded, dayWords, type NeedPerson, type NeedSection } from "../engine/runtime/still-needed.ts";
import { STILL_NEEDED_WORDS } from "../contracts/still-needed.ts";
import { client, recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();

// ------------------------------------------------------------------------------------------------ part 1: pure
{
  const sec = (subjectId: string, missing: string[]): NeedSection => ({ subjectId, section: "about", missing });
  const line = (id: string, state: string, extra: Partial<NeedPerson["lines"][number]> = {}) => ({ id, label: `Doc ${id}`, state, state_reason: null, documents: [], ...extra });
  const labels: Record<string, string> = { P: "Client A", S: "Spouse", K: "Child" };
  const base = { scope: "family" as const, labelOf: (s: string) => labels[s] ?? "", byClient: (by: string) => by === "link-1", hidden: [] };
  const fam = (sections: NeedSection[], people: NeedPerson[], extra = {}) => stillNeeded({ ...base, shownSections: sections, shownPeople: people, ...extra });
  const three = fam([sec("P", ["Your passport number"])], [
    { subject: "P", label: "Client A", lines: [line("d1", "requested"), line("d2", "approved", { documents: [{ current: true, uploaded_by: "link-1", uploaded_at: "2026-12-01T10:00:00Z" }] })] },
    { subject: "K", label: "Child", lines: [line("d3", "rejected", { state_reason: "Sample: the photo is blurred" })] }]);
  ok("CP1 P1 pass: one missing answer, one missing document and one sent back are exactly three items; the sent-back one carries the firm's reason",
    three.items.length === 3 && three.items.filter((i) => i.kind === "answer").length === 1 && three.items.find((i) => i.id === "document:d3")?.note === "Sample: the photo is blurred" && three.empty_words === null, three.items);
  ok("CP1 P1 fail: a line the client gave (Approved, their own file) is no item and not 'received by your case officer'",
    !three.items.some((i) => i.id === "document:d2") && three.received_by_staff.length === 0, three);
  const two = fam([sec("P", ["Your passport number"])], [{ subject: "P", label: "Client A", lines: [line("d1", "received", { documents: [{ current: true, uploaded_by: "link-1", uploaded_at: "2026-12-02T10:00:00Z" }] })] },
    { subject: "K", label: "Child", lines: [line("d3", "rejected", { state_reason: "x" })] }]);
  ok("CP1 P2 pass: completing the document (Received) leaves two items", two.items.length === 2 && !two.items.some((i) => i.id === "document:d1"), two.items.map((i) => i.id));
  const staff = fam([], [{ subject: "P", label: "Client A", lines: [line("d1", "received", { documents: [{ current: true, uploaded_by: "user-O", uploaded_at: "2029-05-09T15:00:00Z" }] })] }]);
  ok("CP1 P3 pass: a line the case officer completed reads \"Received by your case officer on 9 May 2029 ✓\"",
    staff.received_by_staff.length === 1 && staff.received_by_staff[0].words === "Received by your case officer on 9 May 2029 ✓" && dayWords("2029-05-09T15:00:00Z") === "9 May 2029", staff.received_by_staff);
  const withdrawn = fam([], [{ subject: "P", label: "Client A", lines: [line("d1", "not_applicable", { documents: [{ current: true, uploaded_by: "link-1", uploaded_at: "2026-12-01T10:00:00Z" }] }), line("d4", "waived")] }]);
  ok("CP1 P4 pass: a withdrawn line (Not applicable, Waived) is no item, even with an earlier file", withdrawn.items.length === 0, withdrawn.items);
  ok("CP1 P4 fail: Not requested (not yet asked of the client) is no item either", fam([], [{ subject: "P", label: "Client A", lines: [line("d5", "not_requested")] }]).items.length === 0);
  const priv = fam([], [], { hidden: [{ label: "Spouse", sections: [sec("S", ["A", "B"])], people: [{ subject: "S", label: "Spouse", lines: [line("d6", "requested")] }] }] });
  ok("CP1 P5 pass: a private adult reaches the family only as a count, \"Spouse: 3 still needed\"",
    priv.items.length === 0 && priv.private_counts.length === 1 && priv.private_counts[0].words === "Spouse: 3 still needed" && priv.empty_words === null, priv);
  ok("CP1 P5 fail: a private adult with nothing open is no count", fam([], [], { hidden: [{ label: "Spouse", sections: [], people: [] }] }).private_counts.length === 0);
  const empty = fam([], []);
  ok("CP1 P6 pass: with nothing open, the empty line", empty.empty_words === STILL_NEEDED_WORDS.empty && empty.empty_words === "Nothing needed from you right now.");
  ok("CP1 P6 fail: with one item open, no empty line", three.empty_words === null);
}

// ------------------------------------------------------------------------------------------------ part 2: the copy
const PORT = Number(process.argv[2] ?? 4471), DBNAME = process.argv[3] ?? "xr_studio_cp1sn";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://127.0.0.1:${PORT}`;
const { call, sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0]?.trim() ?? "";
const run = Date.now().toString(36);
const OFFICER = "user-O", REP = "user-R", CLIENT = "user-P";
const yearsAgo = (y: number) => { const d = new Date(); d.setUTCFullYear(d.getUTCFullYear() - y); return d.toISOString().slice(0, 10); };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Item = { id: string; kind: string; label: string; note: string | null; person: { subject_id: string; label: string } };
type SN = { scope: string; items: Item[]; private_counts: { label: string; count: number; words: string }[]; received_by_staff: { id: string; words: string }[]; empty_words: string | null };
type Line = { id: string; label: string; state: string; version: number; set?: unknown; never_waivable?: boolean; documents: { id: string; current: boolean }[] };

try {
  if (!sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id and r.status = 'RELEASED')`))
    await call("POST", "/demo/load", { sample: "configured" }, "user-A");
  const VV = sql(`select id from combination where combination_key = 'vv.single'`);
  const opened = await call("POST", "/runtime/cases", { combinationId: VV, reference: `CP1SN-${run}`, clientActor: CLIENT, principal: { displayName: `Sample Client CP1 ${run}` }, representative: REP, caseOfficers: [OFFICER] }, OFFICER);
  const caseId = opened.body?.id as string, P = opened.body?.people?.find((x: { role: string }) => x.role === "principal")?.subject_id as string;
  const S = (await call("POST", `/runtime/cases/${caseId}/people`, { role: "spouse_or_partner", displayName: "Sample Spouse CP1" }, OFFICER)).body?.subject_id as string;
  const K = (await call("POST", `/runtime/cases/${caseId}/people`, { role: "child", displayName: "Sample Child CP1" }, OFFICER)).body?.subject_id as string;
  for (const [s, d] of [[P, yearsAgo(40)], [S, yearsAgo(38)], [K, yearsAgo(10)]]) await call("PUT", `/runtime/cases/${caseId}/answers/${s}/person.date_of_birth`, { value: d, expectedId: null }, OFFICER);
  const linesOf = async (subject: string) => ((await call("GET", `/runtime/cases/${caseId}/checklist`, undefined, OFFICER)).body?.people ?? []).find((p: { subject: string }) => p.subject === subject)?.lines as Line[] ?? [];
  const plain = (ls: Line[]) => ls.filter((l) => !l.set && !l.never_waivable && l.state === "not_requested");
  const [pL, kL, sL] = [plain(await linesOf(P)), plain(await linesOf(K)), plain(await linesOf(S))];
  ok("CP1 setup: a Sample family (Client A, a spouse, a child of 10) with open lines for each", !!caseId && pL.length >= 3 && kL.length >= 1 && sL.length >= 1, { caseId, p: pL.length, k: kL.length, s: sL.length });
  const request = async (l: Line) => call("POST", `/runtime/checklist-lines/${l.id}/request`, { version: l.version }, OFFICER);
  const [P1, P2, P3] = pL, K1 = kL[0], S1 = sL[0];
  for (const l of [P1, P2, P3, K1, S1]) await request(l);
  // AG9-REJECT's state (a line sent back with the firm's reason), until its route lands: set on the stored row (Sample).
  sql(`update checklist_line set state = 'rejected', state_reason = 'Sample: the photo is blurred, please send a clearer one', version = version + 1 where id = '${K1.id}'`);

  // The portal: Client A's front-office person, invited and set up (PF-4pa's own doors), and a second client with no case here.
  const staffToken = async (actorId: string) => (await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId, secondStep: true }) })).json() as { token?: string }).token ?? "";
  const TR = await staffToken(REP);
  const person = sql(`select cc.fo_person_id from case_client cc join runtime_case k on k.client_id = cc.id where k.id = '${caseId}'`);
  const email = `client.cp1sn.${run}@example.com`;
  sql(`set session_replication_role = replica; update fo_person set email = '${email}' where id = '${person}'; set session_replication_role = origin;`);
  const portalApi = async (token: string | null, method: string, path: string, body?: unknown) => { const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }); const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* text */ } return { status: r.status, body: j as Record<string, unknown> | null, text }; };
  const activate = async (personId: string, address: string) => {
    const inv = await portalApi(TR, "POST", `/platform/clients/${personId}/portal/invite`, {});
    let t = "";
    for (let i = 0; i < 60 && !t; i++) { const m = (await portalApi(null, "GET", `/demo/platform-inbox?address=${encodeURIComponent(address)}`)).body as { messages?: { body?: string }[] } | null; t = /\/portal\/sample-firm\/activate\/([A-Za-z0-9_-]{20,})/.exec(String(m?.messages?.[0]?.body ?? ""))?.[1] ?? ""; if (!t) await wait(250); }
    const a = await portalApi(null, "POST", `/portal/invitations/sample-firm/${t}/activate`, { password: "a sample twelve" });
    return { token: (a.body?.token as string) ?? "", detail: [inv.status, a.status, a.text.slice(0, 160)] };
  };
  const A = await activate(person, email);
  ok("CP1 setup: Client A set up their portal through the invitation", !!A.token, A.detail);
  // Client B: a case of their own (so they may be invited), never Client A's.
  const other = await call("POST", "/runtime/cases", { combinationId: VV, reference: `CP1SN-B-${run}`, clientActor: "user-Q", principal: { displayName: `Sample Client B CP1 ${run}` }, representative: REP, caseOfficers: [OFFICER] }, OFFICER);
  const personB = sql(`select cc.fo_person_id from case_client cc join runtime_case k on k.client_id = cc.id where k.id = '${other.body?.id}'`), emailB = `clientb.cp1sn.${run}@example.com`;
  sql(`set session_replication_role = replica; update fo_person set email = '${emailB}' where id = '${personB}'; set session_replication_role = origin;`);
  const B = await activate(personB, emailB);

  const family = async () => (await call("GET", `/runtime/cases/${caseId}/still-needed`, undefined, CLIENT)).body as SN;
  const portal = async (token = A.token) => portalApi(token, "GET", `/portal/cases/${caseId}/still-needed`);
  const has = (sn: SN | null | undefined, id: string) => !!sn?.items?.some((i) => i.id === `document:${id}`);

  // ----------------------------------------------------------------------------------------------------- R1
  const f1 = await family(), p1 = await portal();
  const sentBack = f1?.items?.find((i) => i.id === `document:${K1.id}`);
  ok("CP1 R1 pass: the requested documents and the sent-back one are on the family link and on the portal, the same items",
    [P1, P2, P3, K1].every((l) => has(f1, l.id)) && JSON.stringify((p1.body as SN | null)?.items?.map((i) => i.id).sort()) === JSON.stringify(f1.items.map((i) => i.id).sort()) && f1.scope === "family", { family: f1?.items?.length, portal: p1.status });
  ok("CP1 R1 pass: the sent-back line's note is the firm's reason; the child's item is the family's (the parent's)", sentBack?.note === "Sample: the photo is blurred, please send a clearer one" && sentBack?.person.subject_id === K, sentBack);
  ok("CP1 R1 pass: the family's list holds the missing answers too (the questionnaire's own missing parts)", f1.items.some((i) => i.kind === "answer"), f1.items.filter((i) => i.kind === "answer").length);
  const pB = await portal(B.token), pNone = await portal("x".repeat(43));
  ok("CP1 R1 fail: another client's portal session reads the case as the one 404; no session is 401", pB.status === 404 && pNone.status === 401, { b: pB.status, none: pNone.status });
  ok("CP1 R1 fail: another client's login on the family link is refused", (await call("GET", `/runtime/cases/${caseId}/still-needed`, undefined, "user-Q")).status >= 403);

  // ----------------------------------------------------------------------------------------------------- R2
  const up = async (lineId: string, actor: string, version: number) => {
    const fd = new FormData(); fd.append("version", String(version)); fd.append("file", new Blob([new Uint8Array(textPdf(["SYNTHETIC SPECIMEN - MADE-UP TEST DOCUMENT - NOT VALID", `CP1 ${run} ${lineId}`]))]), "sample.pdf");
    const r = await fetch(`${BASE}/api/runtime/checklist-lines/${lineId}/documents`, { method: "POST", headers: { "x-actor": actor }, body: fd });
    return r.status;
  };
  const v1 = (await linesOf(P)).find((l) => l.id === P1.id)!.version;
  const changesBefore = sql(`select count(*) from audit_event where entity_key = '${P1.id}' or detail::text like '%${P1.id}%'`);
  const upStatus = await up(P1.id, CLIENT, v1);
  const f2 = await family(), p2 = (await portal()).body as SN;
  const l1 = (await linesOf(P)).find((l) => l.id === P1.id);
  ok("CP1 R2 pass: the client uploads on the family link: the item leaves at once on the family link and on the portal", upStatus < 300 && !has(f2, P1.id) && !has(p2, P1.id) && has(f2, P2.id), { upStatus });
  ok("CP1 R2 pass: the firm's line moved to Received once (its version moved by one, no staff action)", l1?.state === "received" && l1.version === v1 + 1, { state: l1?.state, v1, now: l1?.version, changesBefore });
  const q = f2.items.find((i) => i.kind === "answer" && i.person.subject_id === P);
  const fact = sql(`select canonical_field_key from canonical_field where canonical_field_key = 'person.family_name'`) ? "person.family_name" : null;
  if (fact) {
    const a1 = await call("PUT", `/runtime/cases/${caseId}/answers/${P}/${fact}`, { value: "Sample", expectedId: null }, CLIENT);
    const a2 = await call("PUT", `/runtime/cases/${caseId}/answers/${P}/${fact}`, { value: "Sample", expectedId: null }, CLIENT);
    const rows = sql(`select count(*) from client_canonical_answer where subject_id = '${P}' and canonical_field_key = '${fact}'`);
    ok("CP1 R2 fail: a second submit with the same seen version changes nothing (refused, one answer row)", a1.status < 300 && a2.status === 409 && rows === "1", { a1: a1.status, a2: a2.status, rows });
  } else ok("CP1 R2 fail: a second submit changes nothing (no family-name fact on this release)", false, { q });

  // ----------------------------------------------------------------------------------------------------- R3
  const v2 = (await linesOf(P)).find((l) => l.id === P2.id)!.version;
  await up(P2.id, OFFICER, v2);
  const f3 = await family(), rec = f3.received_by_staff.find((r) => r.id === `received:${P2.id}`);
  ok("CP1 R3 pass: a line the case officer completed reads \"Received by your case officer on <date> ✓\" and is no item", !has(f3, P2.id) && /^Received by your case officer on \d{1,2} [A-Z][a-z]+ \d{4} ✓$/.test(rec?.words ?? ""), rec);
  ok("CP1 R3 fail: a line the client completed is not said to be the case officer's", !f3.received_by_staff.some((r) => r.id === `received:${P1.id}`));
  const v3 = (await linesOf(P)).find((l) => l.id === P3.id)!.version;
  await up(P3.id, CLIENT, v3);
  const v3b = (await linesOf(P)).find((l) => l.id === P3.id)!.version;
  const na = await call("POST", `/runtime/checklist-lines/${P3.id}/not-applicable`, { version: v3b, reason: "Sample: not needed for this application" }, OFFICER);
  const f4 = await family(), kept = sql(`select count(*) from case_document where checklist_line_id = '${P3.id}' and current`);
  ok("CP1 R3 pass: a withdrawn line (Not applicable) leaves the list and its earlier upload stays on the case", na.status < 300 && !has(f4, P3.id) && kept === "1", { na: na.status, kept });

  // ----------------------------------------------------------------------------------------------------- R4, R5
  const A2 = `spouse.cp1sn.${run}@example.com`;
  await call("POST", `/runtime/cases/${caseId}/people/${S}/link`, { address: A2 }, CLIENT);
  const inbox = async () => ((await call("GET", `/demo/inbox?address=${encodeURIComponent(A2)}`, undefined, null)).body?.messages ?? []) as { kind: string; link?: string; body?: string }[];
  const tok = /#t=([A-Za-z0-9_-]{43})/.exec((await inbox()).find((x) => x.kind === "link")?.link ?? "")?.[1] ?? "";
  await call("POST", "/link/code/send", { token: tok }, null);
  const code = (/code is (\d{3}) (\d{3})/.exec((await inbox()).find((x) => x.kind === "code")?.body ?? "") ?? []).slice(1).join("");
  const session = ((await call("POST", "/link/code", { token: tok, code }, null)).body?.session as string) ?? "";
  const own = async (t: string | null) => { const r = await fetch(`${BASE}/api/link/still-needed`, { headers: t ? { authorization: `Bearer ${t}` } : {} }); return { status: r.status, body: await r.json().catch(() => null) as SN & { detail?: string } }; };
  const n0 = await own(null), n1 = await own(session);
  ok("CP1 R5 fail: no session → 401; before \"Read this first\" → 403 in words", n0.status === 401 && n1.status === 403 && /Read who sees your answers first/.test(n1.body?.detail ?? ""), { n0: n0.status, n1: n1.status });
  await fetch(`${BASE}/api/link/consent`, { method: "POST", headers: { authorization: `Bearer ${session}` } });
  const tick = await call("PUT", `/runtime/cases/${caseId}/people/${S}/private`, { on: true, reason: "Sample: the spouse asked for it" }, OFFICER);
  const f5 = await family(), mine = await own(session);
  const count = f5.private_counts.find((c) => c.label === "Sample Spouse CP1");
  ok("CP1 R4 pass: the spouse marked private: the family reads only \"Sample Spouse CP1: n still needed\" and none of their items",
    tick.status < 300 && !!count && count.words === `Sample Spouse CP1: ${count.count} still needed` && count.count >= 1 && !f5.items.some((i) => i.person.subject_id === S), { tick: tick.status, count });
  ok("CP1 R4 pass: their own link reads their own items in full (their requested document included)", mine.status === 200 && mine.body.scope === "own" && has(mine.body, S1.id) && mine.body.items.every((i) => i.person.subject_id === S), { status: mine.status, n: mine.body?.items?.length });
  ok("CP1 R4 fail: their own link never reads the principal's or the child's items", !mine.body.items.some((i) => i.person.subject_id === P || i.person.subject_id === K));
  ok("CP1 R4 pass: the child's items stay the family's (the parent's) while the spouse is private", f5.items.some((i) => i.person.subject_id === K));
} catch (e) {
  ok(`CP1: the check ran to its end (crashed: ${(e as Error).message})`, false);
}
process.exit(summary() ? 1 : 0);
