// CP1-PORTAL-SIGN (R1.62, R1.55; CP-1-53, CP1-D4, AG05-D1): a signed-in client signs from their portal, each case with a
// pass and a fail, on an isolated copy (its own database and port, never :4400) with the local sign-ins and the fake
// signing adapter's stand-in page (P-561: no vendor call). CP1-STILLNEEDED's Sample family (tests/runtime/cp1-family.ts:
// Client A's case and Client B's) plus a won prospect for Client A's case (case_client.prospect_id, as FO-8's listener
// sets it; written by SQL, a stand-in, said) with a second person on it (Bea). Documents go out through FO-6d's real send.
//   S0  pure: the sign page keeps only a portal path as its return address (portalBack).
//   S1  the case's open agreements: Client A's own requests only (not Bea's), with title, version and expiry.
//   S2  a fresh link: the sign page's path with the portal's Home as return; one audit line per issue; only a sha256 kept.
//   S3  the portal link signs through the same door (consent, session, the stand-in page); the request is done and leaves
//       the list; the door offers no pay step on a portal link.
//   S4  the emailed link keeps working after a portal issue: it signs.
//   S5  the one 404: Bea's request, Client B's session, a declined, replaced (an Edit's newer version) or expired request,
//       an unknown or malformed id, a case whose portal is off; no session is 401. Nothing is written on a refusal.
//   S1t the portal's to-dos (api/src/portal-todos.ts) list those agreements as "To sign" (door sign); S3, S5: gone once signed or off.
//   S7  a retainer through FO-5's real send; replaced through the real Edit and resend, the old version is the one 404.
//   S8  a consultation agreement (a retainer record of that kind) is not signed here: its own page and door.
//   S9  with an issued invoice waiting, a portal signature offers no pay step and binds nothing; the emailed link still offers it.
//   S10 the firm's full data download holds no portal link sha256 (the signers section).
//   S6  ten issues of one agreement a minute for a client account, then 429 with nothing written.
// Sample people and synthetic files only; US$0, live AI off. Run from prototype/ (the copy local, no STUDIO_PUBLIC_URL):
//   zsh studio/tools/isolated.sh cp1sg 4436 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_cp1_portal_sign.ts 4436 xr_studio_cp1sg
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { buildDocx } from "../api/src/front-office/retainers/docx.ts";
import { clearConflict } from "./lib/conflict-clear.ts";
import { portalBack } from "../web/src/modules/front-office/public-sign/contract.ts";
import { recorder } from "./runtime/api.ts";
import { cp1Family } from "./runtime/cp1-family.ts";
import { SIGN_LINK, sha, signSetup } from "./runtime/cp1-sign-setup.ts";

const { ok, summary } = recorder();

// ------------------------------------------------------------------------------------------------ S0: pure
{
  const kept = ["/portal/sample-firm", "/portal/sample-firm/cases/0b5c3e1a-1f2d-4c3b-9a8e-7d6c5b4a3f21"];
  const ignored = ["https://evil.example/portal/x", "//evil.example", "/portal/../front-office", "/portal/sample-firm?x=1", "javascript:alert(1)", "/front-office/leads", "/portal/", "/portal/Sample Firm", "", null];
  ok("CP1-PORTAL-SIGN S0 pass: a portal path is kept as the return address", kept.every((x) => portalBack(x) === x));
  ok("CP1-PORTAL-SIGN S0 fail: an outside address, a scheme, //, .., a query, a staff page or an empty one is ignored", ignored.every((x) => portalBack(x) === null), ignored.filter((x) => portalBack(x) !== null));
}

const PORT = Number(process.argv[2] ?? 4436), DBNAME = process.argv[3] ?? "xr_studio_cp1sg";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));   // Flaky-reason: a poll, not a fixed wait: the fake signing page posts its signed webhook to the API out of band, so the test polls the signer row (250 ms, 10 s cap) until signed_at is set

try {
  const F = await cp1Family(PORT, DBNAME, "sign");
  const { sql, api, caseId, A, B, BASE } = F;
  ok("S setup: the Sample family and Client A's and Client B's portal", !!caseId && !!A.token && !!B.token, [A.detail, B.detail]);
  const { firm, personA, emailA, bea, PRO, staff, sw, send, tokenOf, cleanup } = await signSetup(F);
  const agreements = async (token = A.token, k = caseId) => { const r = await api(token, "GET", `/portal/cases/${k}/agreements`); return { status: r.status, list: ((r.body as { agreements?: { requestId: string; title: string; version: number; expiresAt: string }[] } | null)?.agreements ?? []) }; };
  const issue = (req: string, token = A.token, k = caseId) => api(token, "POST", `/portal/cases/${k}/agreements/${req}/link`);
  const issued = (req: string) => Number(sql(`select count(*) from audit_event where firm_id = '${firm}' and action = 'signing.portal_link_issued' and entity_key = '${req}'`));
  /** Signs through the door with one link: consent (the code is off), the session's embedded link, the stand-in page's Sign. */
  const signWith = async (t: string) => {
    const c = await fetch(`${BASE}/api/public/sign/${t}/consent`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ agree: true, consentTextVersion: "sign-electronically-v1" }) });
    const cookie = (c.headers.get("set-cookie") ?? "").split(";")[0];
    const s = await fetch(`${BASE}/api/public/sign/${t}/session`, { headers: { cookie } }), url = ((await s.json().catch(() => ({}))) as { url?: string }).url ?? "";
    const path = url ? new URL(url).pathname : "";
    const signed = path ? await fetch(`${BASE}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }) : null;
    return { consent: c.status, session: s.status, sign: signed?.status ?? 0 };
  };
  const signedNow = async (req: string) => { for (let i = 0; i < 40; i++) { if (sql(`select count(*) from fo_signer where request_id = '${req}' and role = 'CLIENT' and person_id = '${personA}' and signed_at is not null`) === "1") return true; await wait(250); } return false; };

  await sw(true);
  const q1 = await send("Engagement addendum (Sample)", personA), q2 = await send("Bea's letter (Sample)", bea), q3 = await send("Second addendum (Sample)", personA);
  ok("S setup: three documents sent through FO-6d's real send (two to Client A, one to Bea)", q1.status === 201 && q2.status === 201 && q3.status === 201, [q1.status, q2.status, q3.status]);

  // ----------------------------------------------------------------------------------------------------- S1
  const l1 = await agreements();
  ok("CP1-PORTAL-SIGN S1 pass: Client A's case lists Client A's own two open agreements, oldest first, with title, version and expiry",
    l1.status === 200 && l1.list.map((x) => x.requestId).join() === [q1.id, q3.id].join() && l1.list[0].title === "Engagement addendum (Sample)" && l1.list[0].version === 1 && !!Date.parse(l1.list[0].expiresAt), l1);
  ok("CP1-PORTAL-SIGN S1 fail: Bea's request on the same prospect is not Client A's to sign", !l1.list.some((x) => x.requestId === q2.id));

  // ----------------------------------------------------------------------------------------------------- S1t: the to-dos
  type Todo = { id: string; kind: string; title: string; status: string; statusWords: string; door?: string; dueOn: string | null };
  const todos = async (token = A.token) => (((await api(token, "GET", "/portal/todos")).body as { todos?: Todo[] } | null)?.todos ?? []);
  const signTodos = async (token = A.token) => (await todos(token)).filter((t) => t.door === "sign");
  const td1 = await signTodos(), one1 = await api(A.token, "GET", `/portal/todos/${encodeURIComponent(`${caseId}~sign:${q1.id}`)}`);
  ok("CP1-PORTAL-SIGN S1t pass: the portal's to-dos list Client A's two agreements as \"To sign\" (kind agreement, door sign, id <case>~sign:<request>), and one reads by its id",
    td1.map((t) => t.id).join() === [q1.id, q3.id].map((r) => `${caseId}~sign:${r}`).join() && td1.every((t) => t.kind === "agreement" && t.status === "to_sign" && t.statusWords === "To sign" && t.dueOn === null)
      && td1[0].title === "Engagement addendum (Sample)" && one1.status === 200 && one1.body?.door === "sign", td1);
  const beaTodo = await api(A.token, "GET", `/portal/todos/${encodeURIComponent(`${caseId}~sign:${q2.id}`)}`), asB = await api(B.token, "GET", `/portal/todos/${encodeURIComponent(`${caseId}~sign:${q1.id}`)}`);
  ok("CP1-PORTAL-SIGN S1t fail: Bea's request is no to-do of Client A's, Client B has no agreement to-do, and either id is the one 404",
    !td1.some((t) => t.id.endsWith(q2.id)) && (await signTodos(B.token)).length === 0 && beaTodo.status === 404 && asB.status === 404, [beaTodo.status, asB.status]);

  // ----------------------------------------------------------------------------------------------------- S2
  const emailed1 = await tokenOf(emailA, q1.id);
  const i1 = await issue(q1.id), i1b = await issue(q1.id);
  const p1 = String(i1b.body?.path ?? ""), t1 = SIGN_LINK.exec(p1)?.[1] ?? "", stale = SIGN_LINK.exec(String(i1.body?.path ?? ""))?.[1] ?? "";
  ok("CP1-PORTAL-SIGN S2 pass: a fresh link is the sign page's path with the portal's Home as its return; only its sha256 is kept, on Client A's own signer",
    i1.status === 200 && !!t1 && i1b.body?.back === "/portal/sample-firm" && p1.endsWith(`?back=${encodeURIComponent("/portal/sample-firm")}`)
      && sql(`select person_id from fo_signer where portal_link_sha256 = '${sha(t1)}'`) === personA && sql(`select count(*) from fo_signer where portal_link_sha256 = '${t1}'`) === "0", { s: i1.status, p1 });
  ok("CP1-PORTAL-SIGN S2 pass: one audit line per issue, as the client (person:<id>), naming no token", issued(q1.id) === 2
    && sql(`select count(*) from audit_event where action = 'signing.portal_link_issued' and entity_key = '${q1.id}' and actor = 'person:${personA}' and detail::text not like '%${t1.slice(33, 50)}%'`) === "2", issued(q1.id));
  const staleDoor = await api(null, "GET", `/public/sign/${stale}`);
  ok("CP1-PORTAL-SIGN S2 fail: a new issue replaces the portal's earlier link (the one 404); the emailed link stays live", staleDoor.status === 404 && (await api(null, "GET", `/public/sign/${emailed1}`)).body?.state === "WAITING", staleDoor.status);

  // ----------------------------------------------------------------------------------------------------- S3
  const door1 = await api(null, "GET", `/public/sign/${t1}`), s1 = await signWith(t1), done1 = await signedNow(q1.id);
  ok("CP1-PORTAL-SIGN S3 pass: the portal link opens the same door (waiting), signs through consent, session and the stand-in page", door1.body?.state === "WAITING" && s1.consent === 200 && s1.session === 200 && s1.sign === 200 && done1, { door: door1.body?.state, s1 });
  const after1 = await agreements(), again1 = await api(null, "GET", `/public/sign/${t1}`), pay1 = await api(null, "POST", `/public/sign/${t1}/pay`, { invoice: "none" });
  ok("CP1-PORTAL-SIGN S3 pass: the signed agreement leaves the case's list; the portal link reads signed", !after1.list.some((x) => x.requestId === q1.id) && after1.list.some((x) => x.requestId === q3.id) && again1.body?.state === "SIGNED", { after: after1.list.length, state: again1.body?.state });
  const td3 = await signTodos();
  ok("CP1-PORTAL-SIGN S3 pass: the signed agreement's to-do is gone; the other stays", td3.map((t) => t.id).join() === `${caseId}~sign:${q3.id}`, td3.map((t) => t.id));
  const reissue = await issue(q1.id);
  ok("CP1-PORTAL-SIGN S3 fail: a signed agreement gives no new link (the one 404) and the portal link offers nothing to pay", reissue.status === 404 && pay1.status === 409 && issued(q1.id) === 2, [reissue.status, pay1.status]);

  // ----------------------------------------------------------------------------------------------------- S4
  const emailed3 = await tokenOf(emailA, q3.id), i3 = await issue(q3.id);
  const s3 = i3.status === 200 && emailed3 ? await signWith(emailed3) : null, done3 = await signedNow(q3.id);
  ok("CP1-PORTAL-SIGN S4 pass: after a portal issue the emailed link still signs", !!emailed3 && i3.status === 200 && s3?.sign === 200 && done3, { i3: i3.status, s3 });
  ok("CP1-PORTAL-SIGN S4 fail: the portal link of an agreement signed by email now reads signed, never a second signature", (await api(null, "GET", `/public/sign/${SIGN_LINK.exec(String(i3.body?.path ?? ""))?.[1] ?? "x"}`)).body?.state === "SIGNED");

  // ----------------------------------------------------------------------------------------------------- S5
  const q4 = await send("Declined (Sample)", personA), q5 = await send("Replaced (Sample)", personA), q6 = await send("Expired (Sample)", personA), q7 = await send("Kept (Sample)", personA);
  const emailed4 = await tokenOf(emailA, q4.id);
  const dec = await api(null, "POST", `/public/sign/${emailed4}/decline`, {});
  sql(`update fo_signature_request set status = 'CANCELLED', cancel_reason = 'UPDATED', ended_at = now() where id = '${q5.id}' returning id`);   // as an Edit's newer version leaves it (FO-5d), a stand-in
  sql(`set session_replication_role = replica; update fo_signature_request set sent_at = now() - interval '15 days', expires_at = now() - interval '1 day' where id = '${q6.id}'; set session_replication_role = origin;`);
  const before = sql(`select count(*) from audit_event where firm_id = '${firm}' and action = 'signing.portal_link_issued'`);
  const refused = {
    bea: (await issue(q2.id)).status, asB: (await issue(q7.id, B.token)).status, bList: (await agreements(B.token)).status,
    declined: (await issue(q4.id)).status, replaced: (await issue(q5.id)).status, expired: (await issue(q6.id)).status,
    unknown: (await issue("00000000-0000-4000-8000-000000000000")).status, malformed: (await issue("not-an-id")).status, badCase: (await issue(q7.id, A.token, "not-a-case")).status,
    none: (await api(null, "POST", `/portal/cases/${caseId}/agreements/${q7.id}/link`)).status,
  };
  const listed = (await agreements()).list.map((x) => x.requestId);
  ok("CP1-PORTAL-SIGN S5 fail: Bea's request, Client B's session, a declined, replaced or expired request, an unknown or malformed id are the one 404; no session is 401",
    dec.status === 200 && Object.entries(refused).every(([k, v]) => v === (k === "none" ? 401 : 404)), refused);
  ok("CP1-PORTAL-SIGN S5 fail: none of them is listed, and a refusal writes nothing", listed.join() === q7.id && sql(`select count(*) from audit_event where firm_id = '${firm}' and action = 'signing.portal_link_issued'`) === before
    && sql(`select count(*) from fo_signer where request_id in ('${q2.id}', '${q4.id}', '${q5.id}', '${q6.id}') and portal_link_sha256 is not null`) === "0", listed);
  const off = await sw(false), offList = await agreements(), offIssue = await issue(q7.id);
  ok("CP1-PORTAL-SIGN S5 fail: the case's portal switched off: its agreements and a link are the one 404", off.status === 200 && offList.status === 404 && offIssue.status === 404, [off.status, offList.status, offIssue.status]);
  ok("CP1-PORTAL-SIGN S5 fail: with the portal off the case has no agreement to-do", (await signTodos()).length === 0);
  const on = await sw(true), onIssue = await issue(q7.id);
  ok("CP1-PORTAL-SIGN S5 pass: switched on again, the kept agreement gives a link", on.status === 200 && onIssue.status === 200, onIssue.status);
  // ----------------------------------------------------------------------------------------------------- S6: the limit
  // Ten issues of one agreement a minute for a client account, then 429 with nothing written (as the pay door, #7188 m2).
  const burst: number[] = []; for (let i = 0; i < 11; i++) burst.push((await issue(q7.id)).status);
  const n7 = issued(q7.id);
  ok("CP1-PORTAL-SIGN S6 pass: ten issues of one agreement in a minute each give a link (the one in S5, then nine here)", burst.slice(0, 9).every((x) => x === 200), burst);
  ok("CP1-PORTAL-SIGN S6 fail: the next ones are 429 and write no audit line", burst.slice(9).every((x) => x === 429) && n7 === 10, { burst, n7 });

  // ----------------------------------------------------------------------------------------------------- S7: a retainer (review 2)
  // The AG-05 agreement itself: a retainer prepared and sent through FO-5's real routes on Client A's prospect, then
  // replaced through the real "Edit and resend" (PATCH, then Send): the old version's request is the one 404.
  const staffJson = async (method: string, path: string, body?: unknown) => { const r = await fetch(`${BASE}/api/front-office${path}`, { method, headers: { authorization: `Bearer ${staff}`, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }); return { status: r.status, body: (await r.json().catch(() => null)) as Record<string, unknown> | null }; };
  const form = new FormData(); form.set("name", `CP1-PORTAL-SIGN retainer ${F.run} (Sample)`);
  form.set("file", new Blob([new Uint8Array(buildDocx(["Client {client.name}", "{#fees}", "{label}: {amount}", "{/fees}"])).buffer as ArrayBuffer], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), "sample.docx");
  const tpl = (await (await fetch(`${BASE}/api/front-office/retainer-templates`, { method: "POST", headers: { authorization: `Bearer ${staff}` }, body: form })).json().catch(() => null)) as { id?: string } | null;
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
  await clearConflict(db, firm, PRO).finally(() => db.$disconnect());   // FO-13c's gate, a stand-in (tests/lib/conflict-clear.ts)
  const fees = (amountMinor: number) => [{ label: "Deposit on signing (Sample)", amountMinor, when: "ON_SIGNING" }];
  const d = await staffJson("POST", `/prospects/${PRO}/retainers`, { templateId: tpl?.id, signerPersonId: personA, fees: fees(150000) }), RET = String(d.body?.id ?? "");
  const sent1 = await staffJson("POST", `/retainers/${RET}/send`, { expectedVersion: 1 });
  const reqOf = (v: number) => sql(`select coalesce((select id::text from fo_signature_request where firm_id = '${firm}' and document_id = '${RET}' and document_version = ${v} order by sent_at desc limit 1), '')`);
  const r1 = reqOf(1), lr1 = await agreements(), ir1 = await issue(r1);
  ok("CP1-PORTAL-SIGN S7 pass: a retainer sent through FO-5's real send is listed as \"Retainer agreement\" (version 1), is a \"To sign\" to-do and gives a link",
    d.status < 300 && sent1.status === 200 && !!r1 && lr1.list.some((x) => x.requestId === r1 && x.title === "Retainer agreement" && x.version === 1) && (await signTodos()).some((t) => t.id === `${caseId}~sign:${r1}`) && ir1.status === 200, { d: d.status, d1: d.body?.detail, sent1: sent1.status, s1: sent1.body?.detail, ir1: ir1.status });
  const ed = await staffJson("PATCH", `/retainers/${RET}`, { expectedVersion: 1, expectedStatus: "SENT", fees: fees(175000) }), sent2 = await staffJson("POST", `/retainers/${RET}/send`, { expectedVersion: 2 });
  const r2 = reqOf(2), lr2 = await agreements(), old = await issue(r1), oldDoor = await api(null, "GET", `/public/sign/${SIGN_LINK.exec(String(ir1.body?.path ?? ""))?.[1] ?? "x"}`);
  ok("CP1-PORTAL-SIGN S7 fail: after the real Edit and resend, version 1's request is not listed, gives no link (the one 404) and its portal link no longer waits",
    ed.status < 300 && sent2.status === 200 && !!r2 && r2 !== r1 && !lr2.list.some((x) => x.requestId === r1) && old.status === 404 && oldDoor.body?.state !== "WAITING", { ed: ed.status, e: ed.body?.detail, sent2: sent2.status, s2: sent2.body?.detail, old: old.status, oldDoor: oldDoor.status });
  // ----------------------------------------------------------------------------------------------------- S8: not here (review 1, 7)
  // A consultation agreement keeps its own page and door (its booking's rules): never listed or linked from the portal.
  // It is stored as a retainer record of kind CONSULTATION with a request of that kind (booking/consultation-agreement):
  // the sent retainer's own rows are given that kind for this check, then put back (a stand-in for a booked consultation, said).
  const kind = (k: string) => sql(`set session_replication_role = replica; update fo_retainer set kind = '${k}' where id = '${RET}'; update fo_signature_request set document_kind = '${k}' where id = '${r2}'; set session_replication_role = origin;`);
  kind("CONSULTATION");
  const c8 = { listed: (await agreements()).list.some((x) => x.requestId === r2), todo: (await signTodos()).some((t) => t.id.endsWith(r2)), one: (await api(A.token, "GET", `/portal/todos/${encodeURIComponent(`${caseId}~sign:${r2}`)}`)).status, link: (await issue(r2)).status };
  kind("RETAINER");
  ok("CP1-PORTAL-SIGN S8 fail: a consultation agreement (the same sent record, its kind CONSULTATION) is not listed, is no to-do and gives no link (the one 404)",
    lr2.list.some((x) => x.requestId === r2) && !c8.listed && !c8.todo && c8.one === 404 && c8.link === 404 && issued(r2) === 0, c8);
  // S9 (fresh review I1): an issued invoice for Client A is waiting (FO-6j's sign-then-pay) when version 2 is signed from the
  // portal: the portal link answers SIGNED and binds nothing; the emailed link of the same request still offers it (TO_PAY).
  sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${firm}', 'seed:CP1-PORTAL-SIGN', now()) on conflict (firm_id) do nothing; select 1`);
  const inv = await staffJson("POST", "/money/invoices", { personId: personA, currency: "CAD" }), INV = String(inv.body?.id ?? "");
  const invLine = await staffJson("POST", `/money/invoices/${INV}/lines`, { kind: "FEE", description: `CP1-PORTAL-SIGN fee (Sample ${F.run})`, unitMinor: 25000 });
  const invIssued = await staffJson("POST", `/money/invoices/${INV}/issue`, {});
  const ir2 = await issue(r2), t2 = SIGN_LINK.exec(String(ir2.body?.path ?? ""))?.[1] ?? "", s2 = t2 ? await signWith(t2) : null;
  const done2 = !!r2 && await (async () => { for (let i = 0; i < 40; i++) { if (sql(`select count(*) from fo_signer where request_id = '${r2}' and person_id = '${personA}' and signed_at is not null`) === "1") return true; await wait(250); } return false; })();
  ok("CP1-PORTAL-SIGN S7 pass: version 2 is listed and signs through its portal link; its to-do is then gone",
    lr2.list.some((x) => x.requestId === r2 && x.version === 2) && ir2.status === 200 && s2?.sign === 200 && done2 && !(await signTodos()).some((t) => t.id.endsWith(r2)), { ir2: ir2.status, s2 });
  const bound = () => sql(`select count(*) from money_invoice where id = '${INV}' and signing_signer_id is not null`);
  const portalAfter = t2 ? await api(null, "GET", `/public/sign/${t2}`) : null, boundAfterPortal = bound();
  ok("CP1-PORTAL-SIGN S9 fail: with an issued invoice waiting, the portal link of the signed agreement offers no pay step and binds no invoice",
    inv.status < 300 && invLine.status < 300 && invIssued.status < 300 && portalAfter?.body?.state === "SIGNED" && boundAfterPortal === "0", { inv: inv.status, line: invLine.status, issued: invIssued.status, state: portalAfter?.body?.state, bound: boundAfterPortal });
  const emailed2 = await tokenOf(emailA, r2), emailedAfter = emailed2 ? await api(null, "GET", `/public/sign/${emailed2}`) : null;
  ok("CP1-PORTAL-SIGN S9 pass: the emailed link of the same signed agreement still offers the invoice (TO_PAY) and binds it",
    emailedAfter?.body?.state === "TO_PAY" && bound() === "1", { state: emailedAfter?.body?.state, bound: bound() });
  // S10 (fresh break I1): the firm's full data download never holds the portal link's sha256 (as the emailed link's token).
  {
    const { frontOfficeSections } = await import("../api/src/front-office/export/sections.ts");
    const db2 = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
    const out = await db2.$transaction(async (tx) => { await tx.$executeRaw`select set_config('app.firm_id', ${firm}, true)`; return frontOfficeSections(firm, tx as never); }).finally(() => db2.$disconnect());
    const signers = out.sections.find((x) => x.key === "signers"), live = sql(`select portal_link_sha256 from fo_signer where firm_id = '${firm}' and portal_link_sha256 is not null limit 1`);
    ok("CP1-PORTAL-SIGN S10 fail: the firm export's signers section has no portal link sha256 column and no cell holding a live one",
      !!signers && !!live && !signers.columns.some((c) => c.key === "portal_link_sha256") && !signers.rows.some((r) => r.some((v) => v === live)), { cols: signers?.columns.map((c) => c.key).filter((k) => /portal|sha/.test(k)), live: !!live });
  }

  cleanup();
} catch (e) {
  ok("CP1-PORTAL-SIGN run", false, String((e as Error)?.stack ?? e));
}
process.exit(summary() ? 1 : 0);
