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
// Sample people and synthetic files only; US$0, live AI off. Run from prototype/ (the copy local, no STUDIO_PUBLIC_URL):
//   zsh studio/tools/isolated.sh cp1sg 4436 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_cp1_portal_sign.ts 4436 xr_studio_cp1sg
import { createHash } from "node:crypto";
import { portalBack } from "../web/src/modules/front-office/public-sign/contract.ts";
import { recorder } from "./runtime/api.ts";
import { cp1Family, REP } from "./runtime/cp1-family.ts";

const { ok, summary } = recorder();
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

// ------------------------------------------------------------------------------------------------ S0: pure
{
  const kept = ["/portal/sample-firm", "/portal/sample-firm/cases/0b5c3e1a-1f2d-4c3b-9a8e-7d6c5b4a3f21"];
  const ignored = ["https://evil.example/portal/x", "//evil.example", "/portal/../front-office", "/portal/sample-firm?x=1", "javascript:alert(1)", "/front-office/leads", "/portal/", "/portal/Sample Firm", "", null];
  ok("CP1-PORTAL-SIGN S0 pass: a portal path is kept as the return address", kept.every((x) => portalBack(x) === x));
  ok("CP1-PORTAL-SIGN S0 fail: an outside address, a scheme, //, .., a query, a staff page or an empty one is ignored", ignored.every((x) => portalBack(x) === null), ignored.filter((x) => portalBack(x) !== null));
}

const PORT = Number(process.argv[2] ?? 4436), DBNAME = process.argv[3] ?? "xr_studio_cp1sg";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const SIGN_LINK = /\/sign\/([0-9a-f]{32}\.[A-Za-z0-9_-]{43})/;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

try {
  const F = await cp1Family(PORT, DBNAME, "sign");
  const { sql, api, caseId, A, B, BASE, run } = F;
  ok("S setup: the Sample family and Client A's and Client B's portal", !!caseId && !!A.token && !!B.token, [A.detail, B.detail]);
  const firm = sql(`select id from platform_firm where key = 'sample-firm'`);
  const rep = sql(`select id from platform_staff where firm_id = '${firm}' and actor_id = '${REP}'`);
  const personA = sql(`select cc.fo_person_id from case_client cc join runtime_case k on k.client_id = cc.id where k.id = '${caseId}'`);
  const emailA = sql(`select email from fo_person where id = '${personA}'`);
  const bea = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firm}', 'Bea', 'Sample', 'bea.${run}@example.com', 'test', now()) returning id`);
  // Client A's won prospect (a stand-in for FO-8's prospect.won, which sets case_client.prospect_id), Bea a second person on it.
  sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at) values (gen_random_uuid(), '${firm}', '${personA}', 'MANUAL', 'WEBSITE', '${rep}', 'ENGAGED', now(), 'test', 'test', now())`);
  // A Corporate prospect (FO-6d's shape): its company's primary contact is Client A, Bea its signatory, so both may sign on it.
  const co = sql(`insert into fo_company (id, firm_id, operating_name, normalised_name, created_by, updated_at) values (gen_random_uuid(), '${firm}', 'Sample Employer ${run}', 'sample employer ${run}', 'test', now()) returning id`);
  sql(`insert into fo_company_contact (firm_id, company_id, person_id, role, created_by) values ('${firm}', '${co}', '${personA}', 'PRIMARY', 'test'), ('${firm}', '${co}', '${bea}', 'SIGNATORY', 'test')`);
  const PRO = sql(`insert into fo_prospect (id, firm_id, lead_id, type, stage_id, subject_company_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
    select gen_random_uuid(), '${firm}', l.id, 'CORPORATE', (select id from fo_stage where firm_id = '${firm}' and pipeline = 'CORPORATE' and key = 'ENGAGED'), '${co}', '${personA}', '${rep}', 'test', now() from fo_lead l where l.person_id = '${personA}' order by l.created_at desc limit 1 returning id`);
  sql(`set session_replication_role = replica; update case_client set prospect_id = '${PRO}' where id = (select client_id from runtime_case where id = '${caseId}'); set session_replication_role = origin;`);
  // The code is off for this firm here (FO-6cs's checks prove the code; this row proves the portal link opens the same door).
  sql(`insert into platform_firm_setting (firm_id, key, value, changed_by) values ('${firm}', 'front_office.signing_email_code', 'false', 'system:test') on conflict (firm_id, key) do update set value = 'false' returning key`);

  const staff = (await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId: REP, secondStep: true })).body?.token as string;
  const sw = (on: boolean) => api(staff, "PUT", `/platform/cases/${caseId}/portal-switch`, { on });
  const PDF = Buffer.from("%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n% Sample engagement addendum (CP1-PORTAL-SIGN), not a real document\ntrailer << /Root 1 0 R >>\n%%EOF\n", "latin1");
  const send = async (title: string, signers: string) => {
    const f = new FormData(); f.append("title", title); f.append("prospectId", PRO); f.append("signerPersonIds", signers);
    f.append("file", new Blob([new Uint8Array(PDF)], { type: "application/pdf" }), "addendum.pdf");
    const r = await fetch(`${BASE}/api/front-office/signature-requests`, { method: "POST", headers: { authorization: `Bearer ${staff}` }, body: f });
    return { status: r.status, id: ((await r.json().catch(() => ({}))) as { id?: string }).id ?? "" };
  };
  const inboxLinks = async (address: string) => ((await api(null, "GET", `/demo/platform-inbox?address=${encodeURIComponent(address)}`)).body as { messages?: { body?: string }[] } | null)?.messages?.map((m) => SIGN_LINK.exec(String(m.body ?? ""))?.[1]).filter(Boolean) as string[] ?? [];
  const tokenOf = async (address: string, req: string) => {
    for (let i = 0; i < 60; i++) { for (const t of await inboxLinks(address)) if (sql(`select request_id from fo_signer where link_token_sha256 = '${sha(t)}'`) === req) return t; await wait(250); }
    return "";
  };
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
  const on = await sw(true), onIssue = await issue(q7.id);
  ok("CP1-PORTAL-SIGN S5 pass: switched on again, the kept agreement gives a link", on.status === 200 && onIssue.status === 200, onIssue.status);
  sql(`delete from platform_firm_setting where firm_id = '${firm}' and key = 'front_office.signing_email_code' returning key`);
} catch (e) {
  ok("CP1-PORTAL-SIGN run", false, String((e as Error)?.stack ?? e));
}
process.exit(summary() ? 1 : 0);
