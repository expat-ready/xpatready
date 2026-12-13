// CP1-PORTAL-TODO (R1.62, CR-653): the signed-in client's open to-dos (GET /api/portal/todos, /todos/:id), each case with a
// pass and a fail, on an isolated copy (its own database and port, never :4400) with the local sign-ins. CP1-STILLNEEDED's
// Sample family (tests/runtime/cp1-family.ts: Client A's Visitor visa case with a spouse and a child, open lines, the child's
// sent back with the firm's reason) plus a second case of Client A's with one requested line:
//   T1  the portal is off on both cases (the firm default, CP1-PORTAL-SWITCH): no to-dos; a staff member holding the key
//       turns the first case on: its to-dos appear on the next read; then the second case's too.
//   T2  due order: earliest due first across both cases, undated last (answers carry no due date).
//   T3  each to-do: its case, title, due date, status words; the sent-back one carries the firm's reason, the others none.
//   T4  one to-do by id: the client's own is 200 and the same item; another client's session, a malformed id, an unknown
//       item and a to-do on a case switched off again are the one 404; no session is 401.
//   T4b a closed case (withdrawn through its own door) lists none, even with its portal on; its to-do id is the one 404.
//   T5  the to-do opens its case's page: the same item is on that case's Still needed read (no new flow).
//   T6  completing the item (an upload on the family link) takes it off the list at the next read.
// Sample people and synthetic files only; US$0, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh cp1td 4434 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_cp1_portal_todo.ts 4434 xr_studio_cp1td
import { TODO_STATUS, todoOrder, type PortalTodo } from "../contracts/portal-todos.ts";
import { recorder } from "./runtime/api.ts";
import { CLIENT, cp1Family, OFFICER, REP, SENT_BACK } from "./runtime/cp1-family.ts";

const { ok, summary } = recorder();

// ------------------------------------------------------------------------------------------------ part 1: pure (the order)
{
  const t = (id: string, dueOn: string | null, caseNumber = "C-1"): PortalTodo => ({ id, caseId: "c", caseNumber, caseTitle: "", kind: "document", title: id, person: "", dueOn, status: "to_send", statusWords: "", reason: null });
  const listed = new Map(["a", "b", "c", "d", "e"].map((x, n) => [x, n]));
  const sorted = [t("a", null), t("b", "2027-02-01"), t("c", "2027-01-05", "C-2"), t("d", "2027-01-05", "C-1"), t("e", null)].sort((x, y) => todoOrder(x, y, listed)).map((x) => x.id).join("");
  ok("TD P1 pass: earliest due first, a tie by case number, undated last in the list's own order", sorted === "dcbae", sorted);
  ok("TD P1 fail: an undated to-do never sorts before a dated one", todoOrder(t("a", null), t("b", "2099-12-31"), listed) > 0);
  ok("TD P1 pass: case numbers compare as numbers on the same due day (break F7)", todoOrder(t("a", "2027-01-01", "C-2026-99999"), t("b", "2027-01-01", "C-2026-100000"), listed) < 0);
}

// ------------------------------------------------------------------------------------------------ part 2: the copy
const PORT = Number(process.argv[2] ?? 4434), DBNAME = process.argv[3] ?? "xr_studio_cp1td";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
type Todos = { todos: PortalTodo[] };
const day = (n: number) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

try {
  const F = await cp1Family(PORT, DBNAME, "todo");
  const { call, sql, api, caseId, P1, P2, K1, A, B, lineNow, upload } = F;
  ok("TD setup: the Sample family and Client A's and Client B's portal", !!caseId && !!A.token && !!B.token && !!P1 && !!P2 && !!K1, [A.detail, B.detail]);

  // A second case of Client A's: the same front-office person (the portal's own cases), one line requested, due soonest.
  const VV = sql(`select id from combination where combination_key = 'vv.single'`);
  const second = await call("POST", "/runtime/cases", { combinationId: VV, reference: `TD2-${F.run}`, clientActor: CLIENT, principal: { displayName: `Sample Client TD2 ${F.run}` }, representative: REP, caseOfficers: [OFFICER] }, OFFICER);
  const case2 = second.body?.id as string, P2b = second.body?.people?.find((x: { role: string }) => x.role === "principal")?.subject_id as string;
  const personA = sql(`select cc.fo_person_id from case_client cc join runtime_case k on k.client_id = cc.id where k.id = '${caseId}'`);
  sql(`set session_replication_role = replica; update case_client set fo_person_id = '${personA}' where id = (select client_id from runtime_case where id = '${case2}'); set session_replication_role = origin;`);
  const lines2 = ((await call("GET", `/runtime/cases/${case2}/checklist`, undefined, OFFICER)).body?.people ?? []).find((p: { subject: string }) => p.subject === P2b)?.lines ?? [];
  const L2 = lines2.find((l: { state: string; set?: unknown; never_waivable?: boolean }) => l.state === "not_requested" && !l.set && !l.never_waivable);
  const req2 = L2 ? await call("POST", `/runtime/checklist-lines/${L2.id}/request`, { version: L2.version, due_on: day(5) }, OFFICER) : { status: 0 };
  // Due dates on the first case: P1 in 10 days, P2 in 30; the child's sent-back line keeps the firm's default (14 days).
  for (const [l, n] of [[P1, 10], [P2, 30]] as const) { const now = await lineNow(F.P, l.id); await call("POST", `/runtime/checklist-lines/${l.id}/request`, { version: now?.version, due_on: day(n) }, OFFICER); }
  const cases = (await api(A.token, "GET", "/portal/cases")).body as unknown as { caseId: string }[];
  ok("TD setup: Client A's portal lists both cases; the second case's line is requested with a due date", Array.isArray(cases) && cases.some((c) => c.caseId === case2) && cases.some((c) => c.caseId === caseId) && req2.status < 300, { cases: Array.isArray(cases) ? cases.length : cases, req2: req2.status });

  const staff = (await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId: REP, secondStep: true })).body?.token as string;
  const sw = (id: string, on: boolean) => api(staff, "PUT", `/platform/cases/${id}/portal-switch`, { on });
  const list = async (token = A.token) => { const r = await api(token, "GET", "/portal/todos"); return { status: r.status, todos: ((r.body as unknown as Todos | null)?.todos ?? []) }; };
  const doc = (lineId: string, k = caseId) => `${k}~document:${lineId}`;

  // ----------------------------------------------------------------------------------------------------- T1
  const off = await list();
  ok("TD T1 fail: with the portal off on both cases (the firm default), no to-dos", off.status === 200 && off.todos.length === 0, off);
  const on1 = await sw(caseId, true), l1 = await list();
  ok("TD T1 pass: a staff member turns the first case's portal on: its to-dos appear on the next read, the second case's do not",
    on1.status === 200 && l1.todos.some((t) => t.id === doc(P1.id)) && l1.todos.every((t) => t.caseId === caseId), { on1: on1.status, n: l1.todos.length });
  const on2 = await sw(case2, true), all = (await list()).todos;
  ok("TD T1 pass: the second case on: its to-do appears too", on2.status === 200 && !!L2 && all.some((t) => t.id === doc(L2.id, case2)), { on2: on2.status, n: all.length });

  // ----------------------------------------------------------------------------------------------------- T2
  const ids = all.map((t) => t.id), at = (id: string) => ids.indexOf(id);
  const dated = all.filter((t) => t.dueOn), undated = all.filter((t) => !t.dueOn);
  ok("TD T2 pass: earliest due first across both cases (5 days, then 10, 14, 30), undated last",
    !!L2 && at(doc(L2.id, case2)) === 0 && at(doc(P1.id)) < at(doc(K1.id)) && at(doc(K1.id)) < at(doc(P2.id)) && ids.slice(dated.length).every((id) => undated.some((u) => u.id === id)),
    all.map((t) => `${t.dueOn ?? "-"} ${t.kind}`));
  ok("TD T2 fail: answers carry no due date and none sorts before a dated to-do", undated.length > 0 && undated.every((t) => t.kind === "answer") && dated.every((t) => t.kind === "document"), { undated: undated.length });

  // ----------------------------------------------------------------------------------------------------- T3
  const k1 = all.find((t) => t.id === doc(K1.id)), p1 = all.find((t) => t.id === doc(P1.id));
  ok("TD T3 pass: a to-do names its case, title, due date and status; the sent-back one reads \"Sent back to you\" with the firm's reason",
    !!k1 && k1.status === "sent_back" && k1.statusWords === TODO_STATUS.sent_back && k1.reason === SENT_BACK && !!k1.caseNumber && !!k1.caseTitle && /^\d{4}-\d{2}-\d{2}$/.test(k1.dueOn ?? ""), k1);
  ok("TD T3 fail: a requested one reads \"To send\" with no reason; an answer reads \"To answer\"",
    p1?.status === "to_send" && p1.reason === null && p1.dueOn === day(10) && undated.every((t) => t.status === "to_answer" && t.reason === null), p1);

  // ----------------------------------------------------------------------------------------------------- T4
  const one = await api(A.token, "GET", `/portal/todos/${encodeURIComponent(doc(K1.id))}`);
  ok("TD T4 pass: the client's own to-do by id is the same item", one.status === 200 && (one.body as unknown as PortalTodo)?.reason === SENT_BACK, one.status);
  const asB = await api(B.token, "GET", `/portal/todos/${encodeURIComponent(doc(K1.id))}`);
  const bad = await Promise.all(["not-a-case~x", encodeURIComponent(`${caseId}~document:00000000-0000-4000-8000-000000000000`), "x"].map((p) => api(A.token, "GET", `/portal/todos/${p}`)));
  const none = await api(null, "GET", "/portal/todos");
  ok("TD T4 fail: another client's session, a malformed id and an unknown item are the one 404; no session is 401",
    asB.status === 404 && bad.every((r) => r.status === 404) && none.status === 401, { b: asB.status, bad: bad.map((r) => r.status), none: none.status });
  const off2 = await sw(case2, false), gone = await api(A.token, "GET", `/portal/todos/${encodeURIComponent(doc(L2?.id ?? "x", case2))}`), after = (await list()).todos;
  ok("TD T4 fail: a case switched off again: its to-do is the one 404 and leaves the list", off2.status === 200 && gone.status === 404 && after.every((t) => t.caseId !== case2), { off2: off2.status, gone: gone.status });

  // A closed case (withdrawn through the case's own door, CS-C1): on again, then closed: none of its to-dos, its id the one 404.
  const on3 = await sw(case2, true), back = (await list()).todos.some((t) => t.caseId === case2);
  const wd = await api(staff, "POST", `/runtime/cases/${case2}/withdraw`, { reason: "Sample: the client withdrew", withdrawnOn: day(0) });
  const closedOne = await api(A.token, "GET", `/portal/todos/${encodeURIComponent(doc(L2?.id ?? "x", case2))}`), closedList = (await list()).todos;
  ok("TD T4b pass: the second case on again: its to-do is back", on3.status === 200 && back, { on3: on3.status, back });
  ok("TD T4b fail: the case closed (withdrawn): its to-dos leave the list and its to-do id is the one 404, though its portal is on",
    wd.status === 200 && closedList.every((t) => t.caseId !== case2) && closedOne.status === 404, { wd: wd.status, wdText: wd.text.slice(0, 160), closed: closedOne.status });

  // ----------------------------------------------------------------------------------------------------- T5
  const page = (await api(A.token, "GET", `/portal/cases/${caseId}/still-needed`)).body as { items?: { id: string }[] } | null;
  ok("TD T5 pass: each to-do of the first case is an item on that case's Still needed read (its case page)",
    after.length > 0 && after.every((t) => !!page?.items?.some((i) => `${caseId}~${i.id}` === t.id)), { todos: after.length, items: page?.items?.length });
  ok("TD T5 fail: no to-do points at a case that is not its own", after.every((t) => t.id.startsWith(`${t.caseId}~`)));

  // ----------------------------------------------------------------------------------------------------- T6
  const p1now = await lineNow(F.P, P1.id), up = await upload(P1.id, CLIENT, p1now?.version ?? 0), later = (await list()).todos;
  ok("TD T6 pass: the client uploads on the family link: that to-do leaves at the next read, the others stay",
    up < 300 && !later.some((t) => t.id === doc(P1.id)) && later.some((t) => t.id === doc(K1.id)), { up, n: later.length });
} catch (e) {
  ok("TD run", false, String((e as Error)?.stack ?? e));
}
process.exit(summary() ? 1 : 0);
