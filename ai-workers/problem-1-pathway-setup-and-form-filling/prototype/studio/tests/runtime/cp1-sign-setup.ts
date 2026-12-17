// CP1-PORTAL-SIGN: the Sample setup both of its checks share (check_cp1_portal_sign.ts, check_cp1_portal_sign_browser.ts):
// on CP1-STILLNEEDED's family, a won prospect for Client A's case (case_client.prospect_id, as FO-8's listener sets it;
// written by SQL, a stand-in, said) with a second person on it (Bea); the door's email code off for the firm (FO-6cs's
// checks prove the code); documents go out through FO-6d's real send. Sample people and synthetic files only.
import { createHash } from "node:crypto";
import { cp1Family, REP } from "./cp1-family.ts";

export const SIGN_LINK = /\/sign\/([0-9a-f]{32}\.[A-Za-z0-9_-]{43})/;
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));   // Flaky-reason: a poll, not a fixed wait: the staff send queues its email on the jobs runner, so setup polls the fake inbox (250 ms, 15 s cap) for the link whose sha256 is the request's signer

export async function signSetup(F: Awaited<ReturnType<typeof cp1Family>>) {
  const { sql, api, caseId, BASE, run } = F;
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
  /** Undo the firm setting this setup wrote. */
  const cleanup = () => { sql(`delete from platform_firm_setting where firm_id = '${firm}' and key = 'front_office.signing_email_code' returning key`); };
  return { firm, personA, emailA, bea, PRO, staff, sw, send, inboxLinks, tokenOf, cleanup };
}
