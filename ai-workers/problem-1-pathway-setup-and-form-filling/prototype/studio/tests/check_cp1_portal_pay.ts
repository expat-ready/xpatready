// CP1-PORTAL-PAY (R1.62 client portal, R1.57 card payment; CP-1-20, CP-1-60, MS-D6(3), MS-D22(1), AG10-D4): a signed-in
// client's payment to-do opens the same no-login pay page as the emailed link, and the emailed link keeps working. Each
// case with a pass and a fail, on an isolated copy (its own database and port, never :4400) with the local sign-ins.
// CP1-STILLNEEDED's Sample family (tests/runtime/cp1-family.ts: Client A's case, Client B's case, both portals) plus
// Sample invoices made and issued through FO-7b's routes by the representative; each draft is given its case by SQL first
// (no route puts a case on an invoice yet: the PR's Question 1).
//   Y1  the payment to-do: on the case's to-dos (portal on) with its invoice number, "To pay", the amount due, the
//       invoice's due date and door "pay"; a paid, a credited, a case-less or another client's invoice, or a trust request: none.
//   Y2  the door: POST /api/portal/todos/:id/pay answers the pay page's path; the public door on it shows the same invoice,
//       amount and currency as the emailed link's; one audit line as the client; only a SHA-256 stored, no raw token.
//   Y3  the emailed link still opens the same invoice after the portal issue (and after a second one, which ends only
//       the portal's own earlier link); staff makeLink still needs agent/payment:online and ends every earlier link
//       (break m1); a fresh portal issue then works beside the new emailed link.
//   Y4  the one 404: another client's invoice, another firm's invoice, a paid one, a credited one, a trust request, a
//       malformed id, another client's session; a portal-off case (and no to-do); no session is 401, a staff token too.
//   Y6  two live links (break M1): alternating sessions always answer a live card page; a repeat, the same page.
//   Y7  the portal Pay door's limit (break m2): a burst gets 429 past Sample 10 a minute per account and to-do.
//   Y5  paid in full by hand: the to-do goes, and both links answer the one not-found (LINK_NOT_WORKING).
// Sample people and amounts only; the fake card rail; US$0, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh cp1pay 4435 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_cp1_portal_pay.ts 4435 xr_studio_cp1pay
import { createHash } from "node:crypto";
import { TODO_STATUS, type PortalTodo } from "../contracts/portal-todos.ts";
import { recorder } from "./runtime/api.ts";
import { cp1Family, REP } from "./runtime/cp1-family.ts";
import { moneyVisible } from "./lib/money-visible.ts";

const { ok, summary } = recorder();
const PORT = Number(process.argv[2] ?? 4435), DBNAME = process.argv[3] ?? "xr_studio_cp1pay";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const sha = (t: string) => createHash("sha256").update(t, "utf8").digest("hex");
const tokenOf = (path: unknown) => String(path ?? "").split("/money/pay/")[1] ?? "";

try {
  const F = await cp1Family(PORT, DBNAME, "pay");
  const { sql, api, caseId, A, B } = F;
  ok("PAY setup: the Sample family and Client A's and Client B's portal", !!caseId && !!A.token && !!B.token, [A.detail, B.detail]);
  const firmA = sql(`select id from platform_firm where key = 'sample-firm'`), firmB = sql(`select id from platform_firm where key = 'sample-solo'`);
  for (const f of [firmA, firmB]) sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${f}', 'seed:CP1-PORTAL-PAY', now()) on conflict (firm_id) do nothing`);
  const personA = sql(`select cc.fo_person_id from case_client cc join runtime_case k on k.client_id = cc.id where k.id = '${caseId}'`);
  const caseB = ((await api(B.token, "GET", "/portal/cases")).body as unknown as { caseId: string }[] | null)?.[0]?.caseId ?? "";
  const personB = sql(`select cc.fo_person_id from case_client cc join runtime_case k on k.client_id = cc.id where k.id = '${caseB}'`);
  const raw = (q: string) => sql(q);
  moneyVisible(raw, firmA, "person", personA); moneyVisible(raw, firmA, "person", personB);

  const signIn = async (firmKey: string, actorId: string) => (await api(null, "POST", "/platform/session/local", { firmKey, actorId, secondStep: true })).body?.token as string ?? "";
  const TR = await signIn("sample-firm", REP), TO = await signIn("sample-firm", "user-O"), TS = await signIn("sample-solo", "user-S");
  /** An issued invoice of one fee line (Sample) on `caseOf` (set on the draft by SQL), through FO-7b's routes. */
  const issued = async (t: string, party: string, minor: number, caseOf: string | null, what: string, kind: "personId" | "companyId" = "personId") => {
    const d = await api(t, "POST", "/front-office/money/invoices", { [kind]: party, currency: "CAD" });
    const id = String(d.body?.id ?? "");
    if (caseOf && id) sql(`update money_invoice set case_id = '${caseOf}' where id = '${id}'`);
    await api(t, "POST", `/front-office/money/invoices/${id}/lines`, { kind: "FEE", description: `${what} (Sample)`, unitMinor: minor });
    const i = await api(t, "POST", `/front-office/money/invoices/${id}/issue`);
    const v = i.body?.invoice as { number?: string; dueMinor?: number; currency?: string } | undefined;
    return { id, number: String(v?.number ?? ""), dueMinor: Number(v?.dueMinor ?? 0), currency: String(v?.currency ?? ""), detail: [d.status, i.status, i.text?.slice(0, 160)] };
  };
  const I1 = await issued(TR, personA, 138500, caseId, "Professional fee: application review");
  const IPAID = await issued(TR, personA, 20000, caseId, "Professional fee: travel history");
  const ICRED = await issued(TR, personA, 30000, caseId, "Professional fee: cancelled work");
  const IBC = await issued(TR, personB, 40000, caseB, "Professional fee: Client B");
  const INOCASE = await issued(TR, personA, 15000, null, "Professional fee: no case");
  // Review I2 (#7188): on Client A's own case, an invoice billed to another person (Client B) and one to a company.
  const IOTHER = await issued(TR, personB, 25000, caseId, "Professional fee: another person on A's case");
  const co = moneyVisible(raw, firmA, "company", sql(`insert into fo_company (id, firm_id, operating_name, normalised_name, created_by, updated_at) values (gen_random_uuid(), '${firmA}', 'Sample Employer ${F.run}', 'sample employer ${F.run}', 'seed:CP1-PORTAL-PAY', now()) returning id`));
  const ICO = await issued(TR, co, 35000, caseId, "Professional fee: billed to the employer", "companyId");
  const paid = await api(TR, "POST", `/front-office/money/invoices/${IPAID.id}/payments`, { method: "E_TRANSFER", amountMinor: IPAID.dueMinor, idempotencyKey: `cp1pay-${F.run}-paid` });
  const cred = await api(TR, "POST", `/front-office/money/invoices/${ICRED.id}/credit-notes`, { full: true, reason: "Sample: work cancelled" });
  // Another firm's invoice (sample-solo), on a person of that firm.
  const pS = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firmB}', 'Solo', 'Sample', 'cp1pay.${F.run}@example.org', 'seed:CP1-PORTAL-PAY', now()) returning id`);
  moneyVisible(raw, firmB, "person", pS);
  const IFIRM = await issued(TS, pS, 50000, null, "Professional fee: other firm");
  sql(`update money_payment_settings set trust_answer = 'YES', trust_answered_by = 'seed:CP1-PORTAL-PAY' where firm_id = '${firmA}'`);   // a trust request needs trust on
  const TRUST = sql(`insert into money_trust_request (firm_id, person_id, case_id, currency, amount_minor, purpose, created_by, updated_at) values ('${firmA}', '${personA}', '${caseId}', 'CAD', 50000, 'Deposit for the application (Sample)', 'seed:CP1-PORTAL-PAY', now()) returning id`);
  ok("PAY setup: five issued invoices of firm A (Client A's on the case, paid, credited, no case; Client B's), one of firm B, a trust request",
    [I1, IPAID, ICRED, IBC, INOCASE, IOTHER, ICO, IFIRM].every((x) => /^INV-/.test(x.number)) && paid.status < 300 && cred.status < 300 && !!TRUST,
    { I1: I1.detail, IFIRM: IFIRM.detail, paid: [paid.status, paid.text.slice(0, 160)], cred: [cred.status, cred.text.slice(0, 160)] });

  const staffSw = (id: string, on: boolean) => api(TR, "PUT", `/platform/cases/${id}/portal-switch`, { on });
  const list = async (token = A.token) => ((await api(token, "GET", "/portal/todos")).body as unknown as { todos: PortalTodo[] } | null)?.todos ?? [];
  const pid = (inv: string, k = caseId) => `${k}~pay:${inv}`;
  const door = (id: string, token: string | null = A.token) => api(token, "POST", `/portal/todos/${encodeURIComponent(id)}/pay`, {});
  const lines = () => Number(sql(`select count(*) from audit_event where firm_id = '${firmA}' and entity_key = '${I1.id}' and action = 'invoice.portal_pay_link_made'`));

  // ----------------------------------------------------------------------------------------------------- Y1
  const off = await list();
  ok("PAY Y1 fail: with the portal off (the firm default), no payment to-do", !off.some((t) => t.kind === "payment"), off.length);
  await staffSw(caseId, true); await staffSw(caseB, true);
  const todos = await list(), pays = todos.filter((t) => t.kind === "payment"), t1 = pays.find((t) => t.id === pid(I1.id));
  ok("PAY Y1 pass: the case's payment to-do: \"Invoice <number>\", To pay, the amount due and currency, the invoice's due date, door pay",
    !!t1 && t1.title === `Invoice ${I1.number}` && t1.status === "to_pay" && t1.statusWords === TODO_STATUS.to_pay && t1.amountDueMinor === I1.dueMinor && t1.currency === "CAD" && t1.door === "pay" && /^\d{4}-\d{2}-\d{2}$/.test(t1.dueOn ?? "") && t1.caseId === caseId, t1);
  ok("PAY Y1 fail: no to-do for a paid, a credited, a case-less or another client's invoice, nor for a trust request (only I1)",
    pays.length === 1, pays.map((t) => t.title));
  ok("PAY Y1 fail (review I2): on Client A's own case, an invoice billed to another person or to a company is not Client A's to-do",
    !!IOTHER.number && !!ICO.number && !pays.some((t) => t.id === pid(IOTHER.id) || t.id === pid(ICO.id)), pays.map((t) => t.id));
  const bPays = (await list(B.token)).filter((t) => t.kind === "payment");
  ok("PAY Y1 pass: Client B sees their own invoice only", bPays.length === 1 && bPays[0].id === pid(IBC.id, caseB), bPays.map((t) => t.id));

  // ----------------------------------------------------------------------------------------------------- Y2 (and the email)
  const emailed = await api(TR, "POST", `/front-office/money/invoices/${I1.id}/pay-link`), TE = tokenOf(emailed.body?.url);
  const before = lines(), d1 = await door(pid(I1.id)), TP = tokenOf(d1.body?.path);
  const viaPortal = await api(null, "GET", `/public/pay/${TP}`), viaEmail = await api(null, "GET", `/public/pay/${TE}`);
  const inv = (r: typeof viaPortal) => r.body?.invoice as { number?: string; currency?: string; dueMinor?: number } | undefined;
  ok("PAY Y2 pass: the to-do's door answers the pay page's path; that page shows the same invoice, amount and currency as the emailed link's",
    d1.status === 200 && /^\/money\/pay\/[0-9a-f]{32}\.[A-Za-z0-9_-]{43}$/.test(String(d1.body?.path)) && TP !== TE && viaPortal.status === 200 && viaEmail.status === 200
    && inv(viaPortal)?.number === I1.number && inv(viaPortal)?.currency === inv(viaEmail)?.currency && inv(viaPortal)?.dueMinor === inv(viaEmail)?.dueMinor && inv(viaPortal)?.dueMinor === I1.dueMinor
    && JSON.stringify(viaPortal.body) === JSON.stringify(viaEmail.body), { d1: [d1.status, d1.text.slice(0, 200)], emailed: emailed.status, p: viaPortal.status, e: viaEmail.status });
  const line = sql(`select actor || '|' || summary from audit_event where firm_id = '${firmA}' and entity_key = '${I1.id}' and action = 'invoice.portal_pay_link_made' order by at desc limit 1`);
  ok("PAY Y2 pass: the portal issue writes one audit line, as the client (person:<id>)", lines() === before + 1 && line.startsWith(`person:${personA}|`) && line.includes(I1.number), { before, after: lines(), line });
  const stored = sql(`select coalesce(portal_pay_token_hash, '') || '|' || coalesce(pay_link_token_hash, '') from money_invoice where id = '${I1.id}'`), secret = TP.split(".")[1] ?? "x";
  const leaks = Number(sql(`select (select count(*) from audit_event a where a::text like '%${secret}%') + (select count(*) from money_invoice where portal_pay_token_hash = '${TP}' or pay_link_token_hash = '${TP}')`));
  ok("PAY Y2 fail: no raw token stored: the portal's hash is the SHA-256, beside the email's untouched one; the token is in no audit line",
    stored === `${sha(TP)}|${sha(TE)}` && leaks === 0, { stored, leaks });

  // ----------------------------------------------------------------------------------------------------- Y3
  const d2 = await door(pid(I1.id)), TP2 = tokenOf(d2.body?.path);
  const [e2, p1, p2] = await Promise.all([TE, TP, TP2].map((t) => api(null, "GET", `/public/pay/${t}`)));
  ok("PAY Y3 pass: after a second portal issue the emailed link still opens the same invoice, the new portal link too",
    d2.status === 200 && e2.status === 200 && inv(e2)?.number === I1.number && p2.status === 200 && inv(p2)?.number === I1.number, [d2.status, e2.status, p2.status]);
  ok("PAY Y3 fail: the portal's earlier link stops working (the one not-found); the audit line says so", p1.status === 404 && p1.body?.code === "LINK_NOT_WORKING" && lines() === before + 2, [p1.status, lines()]);
  const noKey = await api(TO, "POST", `/front-office/money/invoices/${I1.id}/pay-link`);
  ok("PAY Y3 fail: staff makeLink still needs agent/payment:online (a person without it → 403, nothing changed)",
    noKey.status === 403 && sql(`select pay_link_token_hash from money_invoice where id = '${I1.id}'`) === sha(TE), [noKey.status, noKey.text.slice(0, 160)]);
  const staffAgain = await api(TR, "POST", `/front-office/money/invoices/${I1.id}/pay-link`), TE2 = tokenOf(staffAgain.body?.url);
  const [e1Now, e2Now, pNow] = await Promise.all([TE, TE2, TP2].map((t) => api(null, "GET", `/public/pay/${t}`)));
  ok("PAY Y3 pass (break m1): a new staff link replaces every earlier link: the old email link and the portal's stop, the new one opens; the audit line says so",
    staffAgain.status === 200 && e1Now.status === 404 && e2Now.status === 200 && pNow.status === 404
    && sql(`select summary from audit_event where firm_id = '${firmA}' and entity_key = '${I1.id}' and action = 'invoice.pay_link_made' order by at desc limit 1`).includes("the client portal's link stops working"), [staffAgain.status, e1Now.status, e2Now.status, pNow.status]);
  const d3 = await door(pid(I1.id)), TP3 = tokenOf(d3.body?.path);
  const [p3Now, e2Still] = await Promise.all([TP3, TE2].map((t) => api(null, "GET", `/public/pay/${t}`)));
  ok("PAY Y3 pass: the client opens a fresh one from the portal; the new emailed link keeps working beside it", d3.status === 200 && p3Now.status === 200 && e2Still.status === 200, [d3.status, p3Now.status, e2Still.status]);

  // ----------------------------------------------------------------------------------------------------- Y4
  const tries: [string, string, string | null][] = [
    ["another client's invoice on their case", pid(IBC.id, caseB), A.token], ["another client's invoice under A's case", pid(IBC.id), A.token],
    ["another firm's invoice", pid(IFIRM.id), A.token], ["a paid invoice", pid(IPAID.id), A.token], ["a credited invoice", pid(ICRED.id), A.token],
    ["a case-less invoice", pid(INOCASE.id), A.token],
    ["another person's invoice on A's own case (review I2)", pid(IOTHER.id), A.token], ["a company's invoice on A's own case (review I2)", pid(ICO.id), A.token], ["a trust request", pid(TRUST), A.token], ["a malformed id", `${caseId}~pay:not-an-id`, A.token],
    ["a document to-do", todos.find((t) => t.kind !== "payment")?.id ?? `${caseId}~document:x`, A.token], ["Client B's session on A's to-do", pid(I1.id), B.token],
  ];
  const linesBefore = Number(sql(`select count(*) from audit_event where firm_id in ('${firmA}', '${firmB}') and action = 'invoice.portal_pay_link_made'`));
  const got = await Promise.all(tries.map(async ([what, id, tok]) => ({ what, status: (await door(id, tok)).status })));
  ok("PAY Y4 fail: another client's or firm's invoice, a paid, credited or case-less one, a trust request, a malformed or document id, another client's session → the one 404, nothing written",
    got.every((g) => g.status === 404) && Number(sql(`select count(*) from audit_event where firm_id in ('${firmA}', '${firmB}') and action = 'invoice.portal_pay_link_made'`)) === linesBefore
    && sql(`select count(*) from money_invoice where portal_pay_token_hash is not null and id in (${[IPAID, ICRED, IBC, INOCASE, IOTHER, ICO, IFIRM].map((x) => `'${x.id}'`).join(", ")})`) === "0", got.filter((g) => g.status !== 404));
  const anon = await door(pid(I1.id), null), staffTok = await door(pid(I1.id), TR);
  ok("PAY Y4 fail: no session → 401; a staff token on the portal's door → 401 (no staff key opens it)", anon.status === 401 && staffTok.status === 401, [anon.status, staffTok.status]);
  await staffSw(caseId, false);
  const offDoor = await door(pid(I1.id)), offList = await list();
  ok("PAY Y4 fail: a portal-off case: no payment to-do and its door is the one 404", offDoor.status === 404 && !offList.some((t) => t.kind === "payment"), [offDoor.status, offList.length]);
  const stillEmail = await api(null, "GET", `/public/pay/${TE2}`);
  ok("PAY Y4 pass (AG10-D4): the emailed link keeps working with the case's portal off", stillEmail.status === 200 && inv(stillEmail)?.number === I1.number, stillEmail.status);
  await staffSw(caseId, true);

  // ----------------------------------------------------------------------------------------------------- Y6 (break M1)
  // Two live links on one invoice (the emailed one and the portal's): each card page expires every other page of the
  // invoice, so a switch of link must make a fresh page, never answer the other link's page it ended; a repeat on the
  // same link answers its same live page. The copy's fake rail (PLATFORM_ENVIRONMENT=local): a live page answers 200.
  sql(`insert into money_payment_account (firm_id, stripe_account_id, status, charges_enabled, payouts_enabled, updated_at) values ('${firmA}', 'acct_1CpPay${Date.now() % 100000}', 'ACTIVE', true, true, now()) on conflict (firm_id) do update set status = 'ACTIVE', charges_enabled = true`);
  const sess = async (t: string) => String((await api(null, "POST", `/public/pay/${t}/session`, {})).body?.url ?? "");
  const live = async (u: string) => (u ? (await fetch(u.replace(/^https?:\/\/[^/]+/, `http://127.0.0.1:${PORT}`), { redirect: "manual" })).status : 0);
  const sE1 = await sess(TE2), sP1 = await sess(TP3), sE2 = await sess(TE2), sP2 = await sess(TP3);
  const pages = [await live(sE1), await live(sP1), await live(sE2), await live(sP2)];
  ok("PAY Y6 pass (break M1): email, portal, email, portal: each answer is a live card page (the newest), the earlier ones ended",
    !!sE1 && pages[3] === 200 && sP2 !== sE2 && sE2 !== sE1 && sP2 !== sP1 && pages[0] !== 200 && pages[1] !== 200 && pages[2] !== 200, { pages, same: [sE2 === sE1, sP2 === sP1] });
  const sP3 = await sess(TP3);
  ok("PAY Y6 fail: the same link again answers the same live page (no new page for a repeat)", sP3 === sP2 && (await live(sP3)) === 200, [sP3 === sP2]);

  // ----------------------------------------------------------------------------------------------------- Y7 (break m2)
  const lines7 = lines(), burst = await Promise.all(Array.from({ length: 12 }, () => door(pid(I1.id)))), took = burst.filter((r) => r.status === 200).length;
  ok("PAY Y7 fail (break m2): a burst of Pay clicks is limited (Sample 10 a minute per account and to-do, 3 used above): the rest 429, nothing written for them",
    took === 7 && burst.filter((r) => r.status === 429).length === 5 && lines() === lines7 + took, { took, statuses: burst.map((r) => r.status), lines: lines() - lines7 });
  ok("PAY Y7 pass: Client B's own Pay is not held by Client A's limit", (await door(pid(IBC.id, caseB), B.token)).status === 200);

  // ----------------------------------------------------------------------------------------------------- Y5
  const settle = await api(TR, "POST", `/front-office/money/invoices/${I1.id}/payments`, { method: "E_TRANSFER", amountMinor: I1.dueMinor, idempotencyKey: `cp1pay-${F.run}-settle` });
  const [eDone, pDone] = await Promise.all([TE2, TP3].map((t) => api(null, "GET", `/public/pay/${t}`))), after = await list(), dDone = await door(pid(I1.id));
  ok("PAY Y5 pass: paid in full by hand: the payment to-do is gone and its door is the one 404",
    settle.status < 300 && !after.some((t) => t.kind === "payment") && dDone.status === 404, [settle.status, after.filter((t) => t.kind === "payment").length, dDone.status]);
  ok("PAY Y5 fail: both links, emailed and portal, answer the one not-found once paid", eDone.status === 404 && pDone.status === 404 && eDone.body?.code === "LINK_NOT_WORKING" && pDone.body?.code === "LINK_NOT_WORKING", [eDone.status, pDone.status]);
} catch (e) {
  ok("PAY run: no exception", false, String((e as Error)?.stack ?? e).slice(0, 600));
}
process.exit(summary() ? 1 : 0);
