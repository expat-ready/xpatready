// IR-7 (concept product/screens/IR-7/concept.md): the shared Sample set-up of the two IR-7 checks, on an isolated copy
// (never :4400). The Sample firm's Owner, a representative's credential on file, the firm's brand (colour, tagline, a
// Sample logo made here), a retainer template, and a real Send (FO-5 + FO-6 part 3) whose emailed link the client opens.
// Ended links are written by SQL, as tests/check_fo6cs_signing_page_browser.ts writes them (stand-ins, said). Every value
// is Sample; US$0, no model call, no vendor call, no live mail.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { deflateSync, crc32 } from "node:zlib";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { buildDocx } from "../../api/src/front-office/retainers/docx.ts";
import { client } from "../runtime/api.ts";

export const COLOUR = "#7a1f4e", RGB = "rgb(122, 31, 78)", NEUTRAL = "#1f4e79", NEUTRAL_RGB = "rgb(31, 78, 121)";
export const TAGLINE = "Immigration advice in plain words (Sample)";
export const LICENSING_BODY = "College of Immigration and Citizenship Consultants (Sample)", LICENCE = "R700777 (Sample)";
const SIGN_LINK = /https?:\/\/[^\s)>"]+\/sign\/([0-9a-f]{32}\.[A-Za-z0-9_-]{43})/;
const CODE_KEY = "front_office.signing_email_code";
type Ans = { status: number; body: any; text: string; cookie: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other checks
type Mail = { subject: string; body: string };

// A Sample PNG made here (as tests/check_pf13c_booking_brand_browser.ts).
const cat = (...p: Uint8Array[]) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };
const enc = (s: string) => new TextEncoder().encode(s);
const chunk = (type: string, data: Uint8Array) => { const head = new Uint8Array(8); new DataView(head.buffer).setUint32(0, data.length); head.set(enc(type), 4); const crc = new Uint8Array(4); new DataView(crc.buffer).setUint32(0, crc32(cat(enc(type), data)) >>> 0); return cat(head, data, crc); };
export function png(w: number, h: number, rgb: [number, number, number]): Uint8Array {
  const ihdr = new Uint8Array(13); const v = new DataView(ihdr.buffer); v.setUint32(0, w); v.setUint32(4, h); ihdr.set([8, 2, 0, 0, 0], 8);
  const raw = new Uint8Array(h * (1 + 3 * w)); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set(rgb, y * (1 + 3 * w) + 1 + 3 * x);
  return cat(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", new Uint8Array(deflateSync(raw))), chunk("IEND", new Uint8Array(0)));
}

export async function ir7Setup(port: number, dbname: string, tag: string) {
  const BASE = `http://localhost:${port}`;
  const { sql: rawSql, until } = client(port, dbname);
  const sql = (q: string) => rawSql(q).split("\n")[0].trim();
  const run = `${tag}${Date.now().toString(36)}`;
  const sha = (s: string) => createHash("sha256").update(s).digest("hex");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${dbname}`, options: "-c TimeZone=UTC" }) });
  await seedSampleFirms(db);
  const fo = await seedSampleFirmsFrontOffice(db);
  await db.$disconnect();
  const firmA = sql(`select id from platform_firm where key = 'sample-firm'`), firmName = sql(`select operating_name from platform_firm where id = '${firmA}'`);
  const [ownerId, ownerEmail, ownerName] = sql(`select id || '|' || email || '|' || display_name from platform_staff where actor_id = 'user-R'`).split("|");
  const session = await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: ownerEmail, secondStep: true }) })).json() as { token?: string };
  if (!firmA || !session.token || fo.failed.length) throw new Error("STOP  setup: the Sample firms or the local sign-in are missing (start the copy with PLATFORM_IDENTITY=local)");
  const tok = session.token;
  const call = async (method: string, path: string, o: { body?: unknown; form?: FormData; bearer?: boolean; cookie?: string } = {}): Promise<Ans> => {
    const headers: Record<string, string> = { ...(o.bearer === false ? {} : { authorization: `Bearer ${tok}` }), ...(o.form || o.body === undefined ? {} : { "content-type": "application/json" }), ...(o.cookie ? { cookie: o.cookie } : {}) };
    const r = await fetch(`${BASE}/api${path}`, { method, headers, body: o.form ?? (o.body === undefined ? undefined : JSON.stringify(o.body)) });
    const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* not JSON */ }
    return { status: r.status, body: b, text, cookie: (r.headers.get("set-cookie") ?? "").split(";")[0] };
  };
  const door = (token: string, sub = "", o: { body?: unknown; cookie?: string; method?: string } = {}) => call(o.method ?? (o.body === undefined ? "GET" : "POST"), `/public/sign/${token}${sub}`, { body: o.body, cookie: o.cookie, bearer: false });
  const inbox = async (address: string): Promise<Mail[]> => ((await (await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(address)}`)).json().catch(() => ({}))) as { messages?: Mail[] }).messages ?? [];

  // The representative's credential on file (the Owner represents: the prospect's owner), Sample values.
  sql(`insert into platform_staff_credential (id, firm_id, staff_id, representative_type, licensing_body, licence_number, updated_by, updated_at) values (gen_random_uuid(), '${firmA}', '${ownerId}', 'RCIC', '${LICENSING_BODY}', '${LICENCE}', 'test', now())
    on conflict (firm_id, staff_id) do update set licensing_body = excluded.licensing_body, licence_number = excluded.licence_number returning id`);
  // The firm's brand: colour and tagline through the staff route, a Sample logo uploaded.
  const brandSet = await call("PUT", "/platform/branding", { body: { colour: COLOUR, tagline: TAGLINE } });
  const logoForm = new FormData(); logoForm.append("file", new Blob([new Uint8Array(png(96, 48, [122, 31, 78]))], { type: "image/png" }), "logo.png");
  const logoSet = await call("PUT", "/platform/branding/logo", { form: logoForm });
  const clearBrand = async () => { await call("PUT", "/platform/branding", { body: { colour: null, tagline: null } }); await call("DELETE", "/platform/branding/logo"); };
  const restoreBrand = async () => { await call("PUT", "/platform/branding", { body: { colour: COLOUR, tagline: TAGLINE } }); const f = new FormData(); f.append("file", new Blob([new Uint8Array(png(96, 48, [122, 31, 78]))], { type: "image/png" }), "logo.png"); await call("PUT", "/platform/branding/logo", { form: f }); };

  const form = new FormData();
  form.set("name", `IR-7 retainer ${run} (Sample)`);
  form.set("file", new Blob([new Uint8Array(buildDocx(["Client {client.name}", "{#fees}", "{label}: {amount}", "{/fees}"])).buffer as ArrayBuffer], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), "ir7.docx");
  sql(`update fo_retainer_template set active = false where firm_id = '${firmA}'`);
  const tpl = await call("POST", "/front-office/retainer-templates", { form });

  const person = (t: string) => {
    const given = `Signer${t}${run}`, email = `ir7.${t.toLowerCase()}.${run}@example.com`;
    const pid = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firmA}', '${given}', 'Sample', '${email}', 'test', now()) returning id`);
    return { pid, email, given };
  };
  const prospect = (p: ReturnType<typeof person>) => {
    sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at) values (gen_random_uuid(), '${firmA}', '${p.pid}', 'MANUAL', 'WEBSITE', '${ownerId}', 'ENGAGED', now(), 'test', 'test', now())`);
    const id = sql(`insert into fo_prospect (id, firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
      select gen_random_uuid(), '${firmA}', l.id, 'INDIVIDUAL', (select id from fo_stage where firm_id = '${firmA}' and pipeline = 'INDIVIDUAL' and key = 'ENGAGED'), '${p.pid}', '${p.pid}', '${ownerId}', 'test', now() from fo_lead l where l.person_id = '${p.pid}' returning id`);
    sql(`insert into fo_stage_move (firm_id, prospect_id, to_stage_id, cause, by_actor) select firm_id, id, stage_id, 'PERSON', 'test' from fo_prospect where id = '${id}'`);
    sql(`insert into fo_conflict_check (id, firm_id, party_kind, person_id, prospect_id, searched_name, searched_email, matches, result, checked_by) values (gen_random_uuid(), '${firmA}', 'PERSON', '${p.pid}', '${id}', '${p.given} Sample', '${p.email}', '[]', 'NO_CONFLICT', '${ownerId}') returning id`);
    return id;
  };
  /** A real Send and the client's emailed link. Two fees: one with an amount, one without (BR-3). */
  const sent = async (t: string) => {
    const p = person(t), prId = prospect(p);
    const d = await call("POST", `/front-office/prospects/${prId}/retainers`, { body: { templateId: tpl.body?.id, fees: [
      { label: "Deposit on signing", amountMinor: 150000, when: "ON_SIGNING" },
      { label: "Government fees, paid to IRCC", amountMinor: null, when: "ON_SIGNING" }] } });
    const s = d.body?.id ? await call("POST", `/front-office/retainers/${d.body.id}/send`, { body: { expectedVersion: 1 } }) : d;
    let token = "";
    await until(async () => { token = (await inbox(p.email)).map((m) => m.body.match(SIGN_LINK)?.[1]).find(Boolean) ?? ""; return !!token; }, 15_000);
    return { p, retainerId: String(d.body?.id ?? ""), send: s.status, draft: d.status, token };
  };
  /** A request written by SQL (stand-in; a request starts SENT): its client token and id. */
  const standIn = (kind: "RETAINER" | "CONSULTATION" | "OTHER", sentAt: string, expiresAt: string) => {
    const p = person(kind.slice(0, 3)), t = `${firmA.replace(/-/g, "")}.${randomBytes(32).toString("base64url")}`;
    const rq = sql(`insert into fo_signature_request (id, firm_id, document_kind, document_id, document_version_id, document_version, provider, provider_document_id, sent_by, sent_at, expires_at, updated_at)
      values (gen_random_uuid(), '${firmA}', '${kind}', '${randomUUID()}', '${randomUUID()}', 1, 'FAKE', 'fake-ir7-${randomUUID()}', '${ownerId}', ${sentAt}, ${expiresAt}, now()) returning id`);
    sql(`insert into fo_signer (id, firm_id, request_id, role, sign_order, person_id, link_token_sha256) values (gen_random_uuid(), '${firmA}', '${rq}', 'CLIENT', 1, '${p.pid}', '${sha(t)}') returning id`);
    return { token: t, id: rq };
  };
  /** An expired retainer request: its client token. */
  const expired = () => {
    const r = standIn("RETAINER", "now() - interval '15 days'", "now() - interval '1 day'");
    sql(`update fo_signature_request set status = 'EXPIRED' where id = '${r.id}' returning id`);
    return r.token;
  };
  /** A waiting consultation request (not a retainer): its client token. */
  const consultation = () => standIn("CONSULTATION", "now()", "now() + interval '14 days'").token;
  const codeFor = async (email: string, before: number): Promise<string> => {
    let code = "";
    await until(async () => { const all = await inbox(email), m = all.slice(0, Math.max(0, all.length - before)).find((x) => /code/i.test(`${x.subject} ${x.body}`)); code = m?.body.match(/\b(\d{6})\b/)?.[1] ?? ""; return !!code; }, 15_000);
    return code;
  };
  const codeOff = () => sql(`insert into platform_firm_setting (firm_id, key, value, changed_by) values ('${firmA}', '${CODE_KEY}', 'false', 'system:test') on conflict (firm_id, key) do update set value = 'false' returning key`);
  const codeOn = () => sql(`delete from platform_firm_setting where firm_id = '${firmA}' and key = '${CODE_KEY}' returning key`);
  return { BASE, sql, until, run, firmA, firmName, ownerId, ownerName, call, door, inbox, brandSet, logoSet, tpl, sent, expired, consultation, codeFor, codeOff, codeOn, clearBrand, restoreBrand };
}
