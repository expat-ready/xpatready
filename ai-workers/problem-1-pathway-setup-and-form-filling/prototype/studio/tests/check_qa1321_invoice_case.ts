// QA1321-INVOICE-CASE (R1.62 client portal, R1.56 client invoices; qa QA-1321, GJ10; CP1-PORTAL-PAY #7188 Question 1): an
// invoice draft can carry its case through the firm's own routes, so an issued invoice reaches the client's portal as a
// "To pay" to-do with no SQL planting. Each case with a pass and a fail, on an isolated copy (its own database and port,
// never :4400) with the local sign-ins; CP1-STILLNEEDED's Sample family (tests/runtime/cp1-family.ts).
//   C1  the draft takes the case: POST …/money/invoices {caseId} stores it and audits it; a line, issue → Client A's
//       portal shows "Invoice INV-…" To pay with the amount due, and the door opens the no-login pay page; guard: a draft
//       without a case answers the same shape as today, stores none and makes no to-do.
//   C2  the one 404, nothing written: another firm's case, a case outside the caller's C5 scope, an unknown id (create
//       and PUT); C3 a case of the same firm whose client is not the invoice's client is 422 at `caseId`; a malformed id 422.
//   C4  PUT …/invoices/:id/case on a draft: sets, keeps (the same case again writes no second audit line), removes
//       (null); one audit line per change with before and after; through it too the issued invoice reaches the portal.
//   C5  an issued invoice: 409 ISSUED, row and audit unchanged; C6 someone else's draft without agent/invoice:edit: 403.
//   C8  a draft that holds applied credit keeps its case (the database's rule, FO-7ts B8): 409 CREDIT_APPLIED, never a 500.
//   C7  GET …/invoices/:id/cases (the picker's list): the client's own cases the caller sees, never another client's;
//       a caller who sees no case gets an empty list; another firm's invoice is 404.
// Sample people and amounts only; US$0, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh qa1321 4436 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_qa1321_invoice_case.ts 4436 xr_studio_qa1321
import type { PortalTodo } from "../contracts/portal-todos.ts";
import { recorder } from "./runtime/api.ts";
import { cp1Family, REP } from "./runtime/cp1-family.ts";
import { moneyVisible } from "./lib/money-visible.ts";

const { ok, summary } = recorder();
const PORT = Number(process.argv[2] ?? 4436), DBNAME = process.argv[3] ?? "xr_studio_qa1321";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const M = "/front-office/money/invoices", UNKNOWN = "00000000-0000-4000-8000-000000001321";

try {
  const F = await cp1Family(PORT, DBNAME, "q1321");
  const { sql, api, caseId, A, B } = F;
  const firmA = sql(`select id from platform_firm where key = 'sample-firm'`), firmB = sql(`select id from platform_firm where key = 'sample-solo'`);
  for (const f of [firmA, firmB]) sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${f}', 'seed:QA1321', now()) on conflict (firm_id) do nothing`);
  const clientOf = (k: string) => sql(`select cc.fo_person_id from case_client cc join runtime_case k on k.client_id = cc.id where k.id = '${k}'`);
  const personA = clientOf(caseId);
  const caseB = ((await api(B.token, "GET", "/portal/cases")).body as unknown as { caseId: string }[] | null)?.[0]?.caseId ?? "";
  const personB = clientOf(caseB);
  const raw = (q: string) => sql(q);
  moneyVisible(raw, firmA, "person", personA); moneyVisible(raw, firmA, "person", personB);
  const pS = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firmB}', 'Solo', 'Sample', 'qa1321.${F.run}@example.org', 'seed:QA1321', now()) returning id`);
  moneyVisible(raw, firmB, "person", pS);
  const signIn = async (firmKey: string, actorId: string) => (await api(null, "POST", "/platform/session/local", { firmKey, actorId, secondStep: true })).body?.token as string ?? "";
  // The caller outside C5: user-T as a Case Officer who is on no case's team, with the role limited to its own cases in this
  // copy only (agent/case:view.all taken from it, as check_fo7b_c5_scope.ts does); user-O, on both cases' teams, still sees them.
  const TR = await signIn("sample-firm", REP), TS = await signIn("sample-solo", "user-S");
  const staffT = sql(`select id from platform_staff where actor_id = 'user-T' and firm_id = '${firmA}'`);
  const roled = await api(TR, "PATCH", `/platform/staff/${staffT}/roles`, { roles: ["CASE_OFFICER"], reason: "QA1321 check: a person who sees no case" });
  sql(`delete from platform_role_permission where role = 'CASE_OFFICER' and permission_key = 'agent/case:view.all'`);
  const TT = await signIn("sample-firm", "user-T"), TO = await signIn("sample-firm", "user-O");
  await api(TR, "PUT", `/platform/cases/${caseId}/portal-switch`, { on: true });
  ok("Q1321 setup: the Sample family (Client A's case, Client B's case), both portals, three staff sign-ins of the firm and one of another firm",
    !!caseId && !!caseB && caseId !== caseB && !!personA && !!personB && !!A.token && !!TR && !!TS && !!TT && !!TO && roled.status < 300, { roled: [roled.status, roled.text.slice(0, 160)] });

  const stored = (id: string) => sql(`select coalesce(case_id::text, '') from money_invoice where id = '${id}'`);
  const invoices = () => Number(sql(`select count(*) from money_invoice`));
  const audits = (id: string, action: string) => Number(sql(`select count(*) from audit_event where entity_key = '${id}' and action = '${action}'`));
  const todos = async () => (((await api(A.token, "GET", "/portal/todos")).body as unknown as { todos: PortalTodo[] } | null)?.todos ?? []).filter((t) => t.kind === "payment");
  const issue = async (t: string, id: string, minor: number) => {
    const l = await api(t, "POST", `${M}/${id}/lines`, { kind: "FEE", description: "Professional fee: application review (Sample)", unitMinor: minor });
    const i = await api(t, "POST", `${M}/${id}/issue`), v = i.body?.invoice as { number?: string; dueMinor?: number } | undefined;
    return { number: String(v?.number ?? ""), dueMinor: Number(v?.dueMinor ?? 0), detail: [l.status, i.status, i.text.slice(0, 160)] };
  };
  const is404 = (r: { status: number; body: Record<string, unknown> | null }) => r.status === 404 && r.body?.code === "NOT_FOUND" && r.body?.detail === "No such case in your firm.";
  const is422 = (r: { status: number; body: Record<string, unknown> | null }) => r.status === 422 && String((r.body?.fields as Record<string, string> | undefined)?.caseId ?? "").startsWith("This case is another client's");

  // ----------------------------------------------------------------------------------------------------- C1
  const plain = await api(TR, "POST", M, { personId: personA, currency: "CAD" }), plainId = String(plain.body?.id ?? "");
  const d1 = await api(TR, "POST", M, { personId: personA, currency: "CAD", caseId: caseId.toUpperCase() }), id1 = String(d1.body?.id ?? "");
  ok("Q1321 C1 pass: a draft made with a case of the firm whose client is the invoice's person is 201 and keeps the case (an upper-case id too)",
    d1.status === 201 && stored(id1) === caseId, { status: d1.status, answer: d1.text.slice(0, 200), stored: stored(id1) });
  ok("Q1321 C1 guard: a draft without a case works as today: 201, no case stored, and both answers have the same shape (the same keys)",
    plain.status === 201 && stored(plainId) === "" && JSON.stringify(Object.keys(plain.body ?? {}).sort()) === JSON.stringify(Object.keys(d1.body ?? {}).sort()) && !("caseId" in (plain.body ?? {})),
    { status: plain.status, keys: Object.keys(d1.body ?? {}) });
  const created = sql(`select coalesce(detail->>'caseId_after', '') from audit_event where entity_key = '${id1}' and action = 'invoice.draft_created'`);
  ok("Q1321 C1 pass: the invoice.draft_created audit line carries the case", created === caseId && audits(id1, "invoice.draft_created") === 1, created);
  const I1 = await issue(TR, id1, 138500), IPLAIN = await issue(TR, plainId, 15000);
  const t1 = (await todos()).find((t) => t.id === `${caseId}~pay:${id1}`);
  ok("Q1321 C1 pass: once issued, Client A's portal shows \"Invoice INV-…\" To pay with the amount due (CAD 1,385.00), door pay: no SQL planting",
    /^INV-/.test(I1.number) && !!t1 && t1.title === `Invoice ${I1.number}` && t1.status === "to_pay" && t1.amountDueMinor === 138500 && t1.amountDueMinor === I1.dueMinor && t1.currency === "CAD" && t1.door === "pay", { I1, t1 });
  const door = await api(A.token, "POST", `/portal/todos/${encodeURIComponent(`${caseId}~pay:${id1}`)}/pay`, {}), token = String(door.body?.path ?? "").split("/money/pay/")[1] ?? "";
  const page = await api(null, "GET", `/public/pay/${token}`), shown = page.body?.invoice as { number?: string; dueMinor?: number } | undefined;
  ok("Q1321 C1 pass: Pay opens the no-login pay page for that invoice (same number and amount due)",
    door.status === 200 && String(door.body?.path).startsWith("/money/pay/") && page.status === 200 && shown?.number === I1.number && shown?.dueMinor === 138500, { door: [door.status, door.text.slice(0, 160)], page: page.status });
  ok("Q1321 C1 guard: the issued invoice without a case makes no to-do (only the one with a case shows)",
    /^INV-/.test(IPLAIN.number) && (await todos()).length === 1 && !(await todos()).some((t) => t.id.endsWith(plainId)), (await todos()).map((t) => t.id));

  // ----------------------------------------------------------------------------------------------------- C2, C3 (create)
  const n0 = invoices();
  const otherFirm = await api(TS, "POST", M, { personId: pS, currency: "CAD", caseId });   // firm B's staff name firm A's case
  const outside = await api(TT, "POST", M, { personId: personA, currency: "CAD", caseId });   // user-T sees the person, not the case
  const unknown = await api(TR, "POST", M, { personId: personA, currency: "CAD", caseId: UNKNOWN });
  const okT = await api(TT, "POST", M, { personId: personA, currency: "CAD" }), idT = String(okT.body?.id ?? "");
  ok("Q1321 C2 pass (the fixture): the person outside the case's scope can draft for the same client without a case", okT.status === 201 && stored(idT) === "", [okT.status, okT.text.slice(0, 160)]);
  ok("Q1321 C2 fail: another firm's case, a case outside the caller's C5 scope and an unknown id are the one 404 (the same words), nothing written",
    is404(otherFirm) && is404(outside) && is404(unknown) && otherFirm.text.replace(/"instance":"[^"]*"/, "") === unknown.text.replace(/"instance":"[^"]*"/, "") && invoices() === n0 + 1,
    { otherFirm: [otherFirm.status, otherFirm.text.slice(0, 200)], outside: [outside.status, outside.text.slice(0, 200)], unknown: [unknown.status, unknown.text.slice(0, 200)], made: invoices() - n0 });
  const n1 = invoices();
  const wrongClient = await api(TR, "POST", M, { personId: personB, currency: "CAD", caseId });   // Client A's case on Client B's invoice
  const malformed = await api(TR, "POST", M, { personId: personA, currency: "CAD", caseId: "not-an-id" });
  ok("Q1321 C3 fail: a case of the same firm whose client is not the invoice's client is 422 at caseId (\"This case is another client's\"), nothing written",
    is422(wrongClient) && invoices() === n1, [wrongClient.status, wrongClient.text.slice(0, 240)]);
  ok("Q1321 C3 fail: a malformed case id is 422 at caseId, nothing written", malformed.status === 422 && !!(malformed.body?.fields as Record<string, string> | undefined)?.caseId && invoices() === n1, [malformed.status, malformed.text.slice(0, 200)]);
  const rightB = await api(TR, "POST", M, { personId: personB, currency: "CAD", caseId: caseB });
  ok("Q1321 C3 pass: the same client with their own case is taken", rightB.status === 201 && stored(String(rightB.body?.id ?? "")) === caseB, [rightB.status, rightB.text.slice(0, 160)]);

  // ----------------------------------------------------------------------------------------------------- C4 (PUT on a draft)
  const d2 = await api(TR, "POST", M, { personId: personA, currency: "CAD" }), id2 = String(d2.body?.id ?? "");
  const put = (t: string, id: string, body: unknown) => api(t, "PUT", `${M}/${id}/case`, body);
  const changed = (id: string) => audits(id, "invoice.case_changed");
  const set = await put(TR, id2, { caseId });
  const line = sql(`select (actor like 'staff:%')::text || '|' || coalesce(detail->>'caseId_before', '') || '|' || coalesce(detail->>'caseId_after', '') from audit_event where entity_key = '${id2}' and action = 'invoice.case_changed'`);
  ok("Q1321 C4 pass: PUT …/case on a draft sets the case: 200, stored, the same shape as the draft's own answer, one audit line by staff with before (none) and after",
    set.status === 200 && stored(id2) === caseId && changed(id2) === 1 && line === `true||${caseId}` && JSON.stringify(Object.keys(set.body ?? {}).sort()) === JSON.stringify(Object.keys(d2.body ?? {}).sort()), { status: set.status, answer: set.text.slice(0, 200), line });
  const again = await put(TR, id2, { caseId });
  ok("Q1321 C4 guard: the same case again is 200 and writes no second audit line", again.status === 200 && stored(id2) === caseId && changed(id2) === 1, [again.status, changed(id2)]);
  const n2 = changed(id2);
  const pOther = await put(TS, id2, { caseId }), pOutside = await put(TT, idT, { caseId }), pUnknown = await put(TR, id2, { caseId: UNKNOWN }), pWrong = await put(TR, id2, { caseId: caseB });
  ok("Q1321 C4 fail: PUT with a case outside the caller's C5 scope or an unknown id is the one 404; another firm's staff do not find the invoice (404); nothing changed",
    pOther.status === 404 && is404(pOutside) && is404(pUnknown) && stored(id2) === caseId && stored(idT) === "" && changed(id2) === n2 && changed(idT) === 0,
    { pOther: [pOther.status, pOther.text.slice(0, 160)], pOutside: [pOutside.status, pOutside.text.slice(0, 160)], pUnknown: [pUnknown.status, pUnknown.text.slice(0, 160)] });
  ok("Q1321 C4 fail: PUT with another client's case is 422 at caseId, the draft keeps its case, no audit line", is422(pWrong) && stored(id2) === caseId && changed(id2) === n2, [pWrong.status, pWrong.text.slice(0, 200)]);
  const empty = await put(TR, id2, {}), extra = await put(TR, id2, { caseId, personId: personB });
  ok("Q1321 C4 fail: a body without caseId, or with a field it does not take, is 422; nothing changed", empty.status === 422 && extra.status === 422 && stored(id2) === caseId && changed(id2) === n2, [empty.status, extra.status]);
  const removed = await put(TR, id2, { caseId: null });
  const last = sql(`select coalesce(detail->>'caseId_before', '') || '|' || coalesce(detail->>'caseId_after', '') from audit_event where entity_key = '${id2}' and action = 'invoice.case_changed' order by at desc limit 1`);
  ok("Q1321 C4 pass: PUT null removes the case: 200, none stored, a second audit line with the case before and none after",
    removed.status === 200 && stored(id2) === "" && changed(id2) === n2 + 1 && last === `${caseId}|`, { status: removed.status, last });
  await put(TR, id2, { caseId });
  const I2 = await issue(TR, id2, 20000);
  ok("Q1321 C4 pass: a draft given its case by PUT, then issued, is Client A's second payment to-do",
    /^INV-/.test(I2.number) && (await todos()).some((t) => t.id === `${caseId}~pay:${id2}` && t.title === `Invoice ${I2.number}` && t.amountDueMinor === 20000), (await todos()).map((t) => t.title));

  // ----------------------------------------------------------------------------------------------------- C5 (issued), C6 (403)
  const a5 = changed(id2), a5p = changed(plainId);
  const frozenOff = await put(TR, id2, { caseId: null }), frozenOn = await put(TR, plainId, { caseId });
  ok("Q1321 C5 fail: setting or removing the case of an issued invoice is 409 ISSUED; the row and its audit lines are unchanged, and no to-do appears or goes",
    frozenOff.status === 409 && frozenOff.body?.code === "ISSUED" && frozenOn.status === 409 && frozenOn.body?.code === "ISSUED" && stored(id2) === caseId && stored(plainId) === "" && changed(id2) === a5 && changed(plainId) === a5p
    && (await todos()).length === 2, { off: [frozenOff.status, frozenOff.text.slice(0, 200)], on: [frozenOn.status, frozenOn.text.slice(0, 200)] });
  const d6 = await api(TR, "POST", M, { personId: personA, currency: "CAD" }), id6 = String(d6.body?.id ?? "");
  const notMine = await put(TO, id6, { caseId });   // user-O: sees the case and the client, holds :create, not :edit; the draft is user-R's
  const dO = await api(TO, "POST", M, { personId: personA, currency: "CAD" }), idO = String(dO.body?.id ?? ""), mine = await put(TO, idO, { caseId });
  ok("Q1321 C6 fail: someone else's draft without agent/invoice:edit is 403 MISSING_PERMISSION, nothing written", notMine.status === 403 && notMine.body?.code === "MISSING_PERMISSION" && stored(id6) === "" && changed(id6) === 0, [notMine.status, notMine.text.slice(0, 200)]);
  ok("Q1321 C6 pass: the same person sets the case of their own draft", mine.status === 200 && stored(idO) === caseId && changed(idO) === 1, [mine.status, mine.text.slice(0, 160)]);
  const noSession = await put("", id6, { caseId });
  ok("Q1321 C6 fail: no session is 401", noSession.status === 401 && stored(id6) === "", noSession.status);

  // ----------------------------------------------------------------------------------------------------- C8 (a draft holding credit)
  // Credit is held per party and case (FO-7ts B8, the database's rule). No route applies credit to a draft yet, so the
  // credit is planted as check_fo7ts_money_settings.ts plants it: 200.00 kept from an overpaid invoice, applied to a draft.
  const d8 = await api(TR, "POST", M, { personId: personA, currency: "CAD" }), over = String(d8.body?.id ?? ""); await issue(TR, over, 100000);
  const pay8 = sql(`insert into money_payment (firm_id, invoice_id, method, amount_minor, currency, received_into, received_at, idempotency_key, recorded_by) values ('${firmA}', '${over}', 'E_TRANSFER', 120000, 'CAD', 'OPERATING', now(), 'qa1321-${F.run}-over', 'seed:QA1321') returning id`);
  const credit = (kind: string, minor: number, col: string, ref: string) => sql(`insert into money_credit_entry (id, firm_id, person_id, case_id, kind, amount_minor, currency, ${col}, created_by) values (gen_random_uuid(), '${firmA}', '${personA}', null, '${kind}', ${minor}, 'CAD', '${ref}', 'seed:QA1321') returning id`);
  const dc = await api(TR, "POST", M, { personId: personA, currency: "CAD" }), idC = String(dc.body?.id ?? "");
  await api(TR, "POST", `${M}/${idC}/lines`, { kind: "FEE", description: "Professional fee: follow-up (Sample)", unitMinor: 30000 });
  const kept = credit("KEPT", 20000, "payment_id", pay8), applied = credit("APPLIED", -20000, "invoice_id", idC);
  const pinned = await put(TR, idC, { caseId });
  ok("Q1321 C8 fail: a draft that holds applied credit keeps its case: 409 CREDIT_APPLIED in words (never a 500), nothing written",
    !!kept && !!applied && pinned.status === 409 && pinned.body?.code === "CREDIT_APPLIED" && stored(idC) === "" && changed(idC) === 0, { kept, applied, pinned: [pinned.status, pinned.text.slice(0, 240)] });
  // ----------------------------------------------------------------------------------------------------- C7 (the picker's list)
  type Choices = { items?: { caseId: string; caseLabel: string | null }[] };
  const label = sql(`select case_number from runtime_case where id = '${caseId}'`);
  const cA = await api(TR, "GET", `${M}/${id6}/cases`), itemsA = (cA.body as Choices | null)?.items ?? [];
  ok("Q1321 C7 pass: the picker's list is the client's own cases with their case numbers: Client A's case, never Client B's",
    cA.status === 200 && itemsA.length === 1 && itemsA[0].caseId === caseId && itemsA[0].caseLabel === label && !!label, { status: cA.status, itemsA, label });
  const cT = await api(TT, "GET", `${M}/${idT}/cases`), cS = await api(TS, "GET", `${M}/${id6}/cases`), cBad = await api(TR, "GET", `${M}/not-an-id/cases`);
  ok("Q1321 C7 fail: a caller who sees none of the client's cases gets an empty list; another firm's invoice and a malformed id are 404",
    cT.status === 200 && ((cT.body as Choices | null)?.items ?? [{}]).length === 0 && cS.status === 404 && cBad.status === 404, [cT.status, cT.text.slice(0, 160), cS.status, cBad.status]);
  const wrote = sql(`select count(*) from audit_event where action like 'invoice.case%' and actor not like 'staff:%'`);
  ok("Q1321 guard: every case change is by a staff member", wrote === "0", wrote);
} catch (e) {
  ok("Q1321 run: no exception", false, String((e as Error)?.stack ?? e).slice(0, 600));
}
process.exit(summary() ? 1 : 0);
