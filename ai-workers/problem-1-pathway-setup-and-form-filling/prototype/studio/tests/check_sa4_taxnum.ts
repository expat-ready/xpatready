// SA4-TAXNUM (R1.21; SA-4-60, -61; QA-1068): a firm's GST/HST (and QST) numbers in the right format, and every invoice we
// issue carries both parties' details. Each rule has a pass and a fail:
//   * format: the CRA's GST/HST account number (9 digits, RT, 4 digits; compliance-trace SA4-TX1, Official); the QST
//     number's format is Sample (SA4-TX2);
//   * an Ontario firm saves a well-formed GST/HST number (stored in one form, one audit line with before and after); a
//     malformed one is 422 naming the format; none and not "not registered" is 422;
//   * a Quebec firm without a QST number is 422 unless it declares "not registered"; "not registered" with a number is 422;
//   * a firm outside Canada is not asked (the billing read says so; a save is 409);
//   * an Admin who is not the Owner is 403 on change; no session 401;
//   * the stand-in invoice holds every SA-4-61 item (each asserted by text), our numbers from settings and the firm's;
//     a change after the invoice is issued leaves that invoice as issued (applies from the next invoice).
// Sample prices and wording; what an invoice must carry: Unconfirmed: no counsel. US$0, no Stripe call.
// Run from prototype/:
//   zsh studio/tools/isolated.sh sa4tax 4731 start PLATFORM_IDENTITY=local PLATFORM_GST_HST_NUMBER=987654321RT0001 && tsx studio/tests/check_sa4_taxnum.ts 4731 xr_studio_sa4tax
import "reflect-metadata";
import { firmTaxLines, NO_DISCOUNT, OUR_ADDRESS, OUR_LEGAL_NAME, periodEnd, OUR_QST_LINE, PAYMENT_TERMS } from "../api/src/platform/billing/stand-in.ts";
import { gstHstOf, qstOf, taxNumbersView } from "../api/src/platform/billing/tax-numbers.ts";
import { client, recorder } from "./runtime/api.ts";

const PORT = Number(process.argv[2] ?? 4731), DB = process.argv[3] ?? "xr_studio_sa4tax", BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DB);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms)); // Flaky-reason: not a retry: sign-up refuses a form sent under 3 s (formStamp, bot check), and the verification mail is polled every 200 ms until it arrives (no ready event)
const run = Date.now().toString(36);
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the journeys
const j = async (method: string, path: string, body?: unknown, token?: string): Promise<{ status: number; body: any }> => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: b };
};

// ---------------------------------------------------------------------------------------------- the formats (no server)
ok("SA4 format: a GST/HST number of 9 digits, RT and 4 digits is accepted and stored in one form (spaces and case free)", gstHstOf("123456789RT0001") === "123456789 RT 0001" && gstHstOf(" 123456789 rt 0001 ") === "123456789 RT 0001");
ok("SA4 format fail: 8 digits, 10 digits, another program (RP, RC), no reference or a 3-digit one is refused", ["12345678 RT 0001", "1234567890 RT 0001", "123456789 RP 0001", "123456789 RC 0001", "123456789", "123456789 RT 001", "123-456-789 RT 0001", "123456789 RT 0001 x"].every((v) => gstHstOf(v) === null));
ok("SA4 format (Sample): a QST number of 10 digits, TQ and 4 digits is accepted", qstOf("1234567890tq0001") === "1234567890 TQ 0001");
ok("SA4 format fail (Sample): a QST number in the GST/HST form or with 9 digits is refused", [" 123456789 RT 0001", "123456789 TQ 0001", "1234567890 TQ"].every((v) => qstOf(v) === null));
const view = (c: string, p: string | null, g: string | null, q: string | null, n = false) => taxNumbersView({ countryCode: c, businessAddress: p ? { province_state: p } : null }, { gstHstNumber: g, qstNumber: q, notRegistered: n, version: null });
ok("SA4 view: an Ontario firm with its GST/HST number is recorded; a Quebec firm needs its QST number too", view("CA", "ON", "123456789 RT 0001", null).recorded && !view("CA", "QC", "123456789 RT 0001", null).recorded && view("CA", "QC", "123456789 RT 0001", "1234567890 TQ 0001").recorded && view("CA", "QC", null, null, true).recorded);
ok("SA4 view fail: a firm outside Canada is not asked; a Canadian firm with nothing recorded is not recorded", !view("US", null, null, null).asked && view("CA", "ON", null, null).asked && !view("CA", "ON", null, null).recorded);
ok("SA4 period (break N1): one month from 31 Jan ends 28 Feb (29 in a leap year), not 3 Mar; a year from 29 Feb ends 28 Feb", periodEnd(new Date("2027-01-31T10:00:00Z"), 1).toISOString().slice(0, 10) === "2027-02-28" && periodEnd(new Date("2028-01-31T10:00:00Z"), 1).toISOString().slice(0, 10) === "2028-02-29" && periodEnd(new Date("2028-02-29T10:00:00Z"), 12).toISOString().slice(0, 10) === "2029-02-28" && periodEnd(new Date("2027-03-15T10:00:00Z"), 1).toISOString().slice(0, 10) === "2027-04-15");
ok("SA4 invoice words: the firm's numbers print as given, \"not given\", or its not-registered declaration", firmTaxLines({ gstHstNumber: "123456789 RT 0001", qstNumber: "1234567890 TQ 0001", notRegistered: false }).join(" | ") === "The firm's GST/HST number: 123456789 RT 0001 | The firm's QST number: 1234567890 TQ 0001"
  && firmTaxLines({ gstHstNumber: null, qstNumber: null, notRegistered: false })[0].endsWith("not given") && /not registered/.test(firmTaxLines({ gstHstNumber: null, qstNumber: null, notRegistered: true })[0]));

// ---------------------------------------------------------------------------------------------- the server
type Firm = { key: string; id: string; email: string; token: string };
async function firm(tag: string): Promise<Firm> {
  const email = `owner.sa4.${tag}.${run}@example.com`;
  const pub = await j("GET", "/api/public/plans"); await wait(3300);
  await j("POST", "/api/public/signup", { email, password: "Correct-horse-9!", firmName: `Sample Taxnum ${tag} ${run}`, countryCode: "CA", planCode: "team", acceptedTerms: (pub.body.terms ?? []).map((t: { id: string }) => t.id), formStamp: pub.body.formStamp });
  let mail: { subject: string; body: string } | undefined;
  for (let i = 0; i < 75 && !mail; i++) { await wait(200); mail = ((await j("GET", `/api/demo/platform-inbox?address=${encodeURIComponent(email)}`)).body.messages ?? []).find((m: { subject: string }) => m.subject === "Your Expat Ready verification code"); }
  const m = mail?.body.match(/sign-up\/verify#token=([A-Za-z0-9_-]{43})&code=(\d{6})/);
  const made = m ? await j("POST", "/api/public/signup/verify", { token: m[1], code: m[2] }) : { status: 0, body: {} };
  if (!made.body.firmKey) throw new Error(`STOP  no firm from the sign-up door (${tag}): the check needs it`);
  const s = await j("POST", "/api/platform/session/local", { firmKey: made.body.firmKey, email, secondStep: true });
  if (!s.body?.token) throw new Error(`STOP  no local session (${tag}): ${JSON.stringify(s).slice(0, 200)}`);
  // A new firm's Owner accepts its pending terms first (PF-5t), or every guarded route answers 428.
  const pending = await j("GET", "/api/platform/me/terms", undefined, s.body.token);
  const ids = (pending.body?.pending ?? []).map((t: { id: string }) => t.id);
  if (ids.length) await j("POST", "/api/platform/me/terms/accept", { versionIds: ids }, s.body.token);
  return { key: made.body.firmKey, id: sql(`select id from platform_firm where key = '${made.body.firmKey}'`), email, token: s.body.token };
}
const audits = (f: Firm) => Number(sql(`select count(*) from audit_event where firm_id = '${f.id}' and action = 'platform.firm.tax_numbers_changed'`));
const versionOf = async (f: Firm) => (await j("GET", "/api/platform/billing", undefined, f.token)).body?.taxNumbers?.version ?? null;
/** A save as the page sends it: with the version just read, unless the body brings its own (a stale tab). */
const put = async (f: Firm, body: Record<string, unknown>) => j("PUT", "/api/platform/billing/tax-numbers", "version" in body ? body : { ...body, version: await versionOf(f) }, f.token);
const GOOD = "123456789 RT 0001", GOOD2 = "111222333 RT 0002", QST = "1234567890 TQ 0001";

const on = await firm("on");
const early = await put(on, { notRegistered: false, gstHstNumber: GOOD });
ok("SA4 fail: no numbers before the business address is saved (409, in words)", early.status === 409 && early.body?.code === "ADDRESS_NEEDED", early);
await j("PUT", "/api/platform/billing/address", { street_number: "100", street_name: "King Street West", city: "Toronto", province_state: "ON", postal_code: "M5V 2T6" }, on.token);
const before = await j("GET", "/api/platform/billing", undefined, on.token);
ok("SA4 read: the billing read asks an Ontario firm for its numbers, none recorded yet", before.status === 200 && before.body.taxNumbers?.asked === true && before.body.taxNumbers?.recorded === false && before.body.taxNumbers?.quebec === false, before.body?.taxNumbers);
const bad = await put(on, { notRegistered: false, gstHstNumber: "12345678 RT 0001" });
ok("SA4 fail: a malformed GST/HST number is 422, naming the format; nothing stored, no audit line", bad.status === 422 && /9 digits, RT and 4 digits/.test(bad.body?.fields?.gstHstNumber ?? "") && sql(`select coalesce((select coalesce(gst_hst_number, '-') from platform_firm_tax where firm_id = '${on.id}'), '-')`) === "-" && audits(on) === 0, bad.body);
const none = await put(on, { notRegistered: false });
ok("SA4 fail: no number and no \"not registered\" is 422 (the number is required)", none.status === 422 && /required/.test(none.body?.fields?.gstHstNumber ?? ""), none.body);
const good = await put(on, { notRegistered: false, gstHstNumber: "123456789rt0001" });
ok("SA4 pass: an Ontario firm saves a well-formed GST/HST number: stored as 123456789 RT 0001, one audit line with before and after", good.status === 200 && good.body?.changed === true && sql(`select coalesce((select gst_hst_number from platform_firm_tax where firm_id = '${on.id}'), '-')`) === GOOD && audits(on) === 1
  && sql(`select detail::text from audit_event where firm_id = '${on.id}' and action = 'platform.firm.tax_numbers_changed'`).includes(GOOD), good.body);
const db = (() => { try { sql(`update platform_firm_tax set gst_hst_number = '12345 RT 1' where firm_id = '${on.id}'`); return "stored"; } catch { return "refused"; } })();
ok("SA4 fail: the database refuses a number outside the format too (its check)", db === "refused" && sql(`select coalesce((select gst_hst_number from platform_firm_tax where firm_id = '${on.id}'), '-')`) === GOOD, db);

// Who may change it: the Owner only. The Owner's grant is swapped to Admin for one call, then put back.
const owner = sql(`select s.id from platform_staff s where s.firm_id = '${on.id}' and lower(s.email) = lower('${on.email}')`);
sql(`update platform_role_grant set role = 'ADMIN' where staff_id = '${owner}' and role = 'OWNER' and ended_at is null`);
const asAdmin = await put(on, { notRegistered: false, gstHstNumber: GOOD2 }), adminRead = await j("GET", "/api/platform/billing", undefined, on.token);
sql(`update platform_role_grant set role = 'OWNER' where staff_id = '${owner}' and role = 'ADMIN' and ended_at is null`);
ok("SA4 fail: an Admin who is not the Owner is 403 on change (and still reads the numbers)", asAdmin.status === 403 && adminRead.status === 200 && adminRead.body?.taxNumbers?.gstHstNumber === GOOD && sql(`select coalesce((select gst_hst_number from platform_firm_tax where firm_id = '${on.id}'), '-')`) === GOOD, { asAdmin: asAdmin.status, read: adminRead.status });
const anon = await j("PUT", "/api/platform/billing/tax-numbers", { notRegistered: true });
ok("SA4 fail: no session is 401", anon.status === 401, anon.status);

// Review I1: the firm gets a legal name unlike its operating name, so the invoice line can only pass by printing the legal name.
sql(`update platform_firm set legal_name = 'Sa4 Legal Name Inc.' where id = '${on.id}'`);
// The invoice: every SA-4-61 item, both parties' numbers; a later change leaves the issued invoice as issued.
const issued = await j("POST", "/api/platform/billing/stand-in/invoice", {}, on.token), url = issued.body?.invoice?.hostedUrl as string;
const html = url ? await (await fetch(url)).text() : "";
const plan = sql(`select p.name from platform_subscription s join platform_plan p on p.id = s.plan_id where s.firm_id = '${on.id}'`);
const firmName = sql(`select legal_name from platform_firm where id = '${on.id}'`);
const fromPart = html.slice(html.indexOf("data-invoice-from"), html.indexOf("data-invoice-to")), toPart = html.slice(html.indexOf("data-invoice-to"));
const items: [string, boolean][] = [
  ["our legal name", html.includes(OUR_LEGAL_NAME)], ["our address", fromPart.includes(OUR_ADDRESS[0]) && fromPart.includes(OUR_ADDRESS[1])],
  ["our GST/HST number from settings", html.includes("GST/HST registration number: 987654321RT0001")], ["our QST number (Sample)", html.includes(OUR_QST_LINE.replace(/'/g, "&#39;"))],
  ["a sequential number", /Invoice number: <span data-invoice-number>SAMPLE-[0-9A-F]{8}-0001</.test(html)], ["the date", /Date: <time datetime="\d{4}-\d{2}-\d{2}"/.test(html)],
  ["the firm's legal name (not its operating name)", toPart.includes(`Billed to: <strong>${firmName.replace(/'/g, "&#39;")}</strong>`)], ["the firm's address", html.includes("100 King Street West") && html.includes("M5V 2T6")],
  ["the firm's GST/HST number", html.includes(`The firm&#39;s GST/HST number: ${GOOD}`)], ["plan and period", html.includes(`${plan} plan`) && /Period: \d{4}-\d{2}-\d{2} to \d{4}-\d{2}-\d{2}/.test(html)],
  ["the price", /Sample price\)<\/th><td>\$[\d,.]+ CAD/.test(html)], ["the discount", html.includes(NO_DISCOUNT)], ["each tax separately", /HST 13 % \(ON\)/.test(html)],
  ["the total", html.includes("Amount due")], ["payment terms", html.includes(PAYMENT_TERMS)],
];
ok("SA4 invoice: the stand-in invoice holds every SA-4-61 item (each by text)", issued.status === 200 && items.every(([, v]) => v), items.filter(([, v]) => !v).map(([k]) => k));
const changed = await put(on, { notRegistered: false, gstHstNumber: GOOD2 });
const html2 = url ? await (await fetch(url)).text() : "", read2 = await j("GET", "/api/platform/billing", undefined, on.token);
ok("SA4: a change applies from the next invoice only: the record and audit move, the issued invoice keeps the number it was issued with", changed.status === 200 && read2.body?.taxNumbers?.gstHstNumber === GOOD2 && audits(on) === 2 && html2.includes(GOOD) && !html2.includes(GOOD2), { changed: changed.status, has: html2.includes(GOOD) });
const same = await put(on, { notRegistered: false, gstHstNumber: GOOD2 });
ok("SA4 fail: saving the same numbers again changes nothing and writes no audit line", same.status === 200 && same.body?.changed === false && audits(on) === 2, same.body);

// Break I1 + Copilot (STANDARDS §4): 12 saves at once from pages that read the same version. The firm's row lock queues
// them; the first changes the numbers, every other is 409 STALE with the numbers now there, and the one audit line's
// before is the number held before the burst.
const NUMS = [GOOD, "111222333 RT 0003", "444555666 RT 0004"], v0 = await versionOf(on);
const burst = await Promise.all(Array.from({ length: 12 }, (_, i) => put(on, { notRegistered: false, gstHstNumber: NUMS[i % 3], version: v0 })));
const won = burst.filter((r) => r.status === 200 && r.body?.changed === true), lost = burst.filter((r) => r.status === 409 && r.body?.code === "STALE");
const stored = sql(`select gst_hst_number from platform_firm_tax where firm_id = '${on.id}'`);
const lines = rawSql(`select coalesce(detail->>'gst_hst_number_before', '-') || '>' || coalesce(detail->>'gst_hst_number_after', '-') from audit_event where firm_id = '${on.id}' and action = 'platform.firm.tax_numbers_changed' order by at, id`).split("\n").map((x) => x.trim()).filter(Boolean).slice(2);
ok("SA4 fail (break I1, STANDARDS §4): 12 saves at once from the same version: one changes the numbers, 11 are 409 STALE showing the stored number, and one audit line from the old number to it",
  !!v0 && won.length === 1 && lost.length === 11 && lost.every((r) => r.body?.taxNumbers?.gstHstNumber === stored) && lines.length === 1 && lines[0] === `${GOOD2}>${stored}`, { won: won.length, lost: lost.length, lines, stored });
// Two tabs: the second tab still holds the version it opened with, so its save is refused, never a silent overwrite.
const tabA = await versionOf(on), savedA = await put(on, { notRegistered: false, gstHstNumber: GOOD2, version: tabA });
const savedB = await put(on, { notRegistered: false, gstHstNumber: GOOD, version: tabA });
ok("SA4 fail (STANDARDS §4): a save from a page opened before the last change is 409 STALE in words; nothing saved, no audit line", savedA.status === 200 && savedB.status === 409 && savedB.body?.code === "STALE" && /changed since you opened them/.test(savedB.body?.detail ?? "") && sql(`select gst_hst_number from platform_firm_tax where firm_id = '${on.id}'`) === GOOD2 && audits(on) === 4, { a: savedA.status, b: savedB.body });

// Quebec.
const qc = await firm("qc");
await j("PUT", "/api/platform/billing/address", { street_number: "1000", street_name: "Rue Sherbrooke Ouest", city: "Montreal", province_state: "QC", postal_code: "H3A 3G4" }, qc.token);
const noQst = await put(qc, { notRegistered: false, gstHstNumber: GOOD });
ok("SA4 fail: a Quebec firm without a QST number is 422 (unless it declares not registered)", noQst.status === 422 && /Quebec/.test(noQst.body?.fields?.qstNumber ?? "") && audits(qc) === 0, noQst.body);
const badQst = await put(qc, { notRegistered: false, gstHstNumber: GOOD, qstNumber: "123456789 TQ 0001" });
ok("SA4 fail: a QST number outside the (Sample) format is 422, naming it", badQst.status === 422 && /10 digits, TQ and 4 digits/.test(badQst.body?.fields?.qstNumber ?? ""), badQst.body);
const both = await put(qc, { notRegistered: true, gstHstNumber: GOOD });
ok("SA4 fail: \"not registered\" with a number is 422 (one or the other)", both.status === 422 && !!both.body?.fields?.notRegistered, both.body);
const declared = await put(qc, { notRegistered: true });
ok("SA4 pass: a Quebec firm that declares it is not registered saves with no number", declared.status === 200 && sql(`select coalesce((select not_registered::text || coalesce(gst_hst_number, '-') || coalesce(qst_number, '-') from platform_firm_tax where firm_id = '${qc.id}'), '-')`) === "true--" && audits(qc) === 1, declared.body);
const withQst = await put(qc, { notRegistered: false, gstHstNumber: GOOD, qstNumber: "1234567890tq0001" });
ok("SA4 pass: a Quebec firm saves its GST/HST and QST numbers", withQst.status === 200 && sql(`select coalesce((select gst_hst_number || '|' || qst_number || '|' || not_registered::text from platform_firm_tax where firm_id = '${qc.id}'), '-')`) === `${GOOD}|${QST}|false`, withQst.body);

// Outside Canada (the country set in the test; sign-up takes Canada only today, and a firm's country is fixed by
// platform_firm_country_fixed, so the test lifts that trigger for its one update, in one transaction).
const setCountry = (c: string) => rawSql(`begin; alter table platform_firm disable trigger platform_firm_country_fixed; update platform_firm set country_code = '${c}' where id = '${qc.id}'; alter table platform_firm enable trigger platform_firm_country_fixed; commit;`);
setCountry('US');
const usRead = await j("GET", "/api/platform/billing", undefined, qc.token), usPut = await put(qc, { notRegistered: false, gstHstNumber: GOOD });
setCountry('CA');
ok("SA4: a firm outside Canada is not asked (the read says so; a save is 409 NOT_ASKED)", usRead.status === 200 && usRead.body?.taxNumbers?.asked === false && usPut.status === 409 && usPut.body?.code === "NOT_ASKED", { read: usRead.body?.taxNumbers, put: usPut.status });
ok("SA4 fail: a Canadian firm is asked (the same firm, back in Canada)", (await j("GET", "/api/platform/billing", undefined, qc.token)).body?.taxNumbers?.asked === true);
const cross = await put(on, { notRegistered: true });
ok("SA4 fail: one firm's change never touches another firm's record", cross.status === 200 && sql(`select coalesce((select qst_number from platform_firm_tax where firm_id = '${qc.id}'), '-')`) === QST);

process.exit(summary() ? 1 : 0);
