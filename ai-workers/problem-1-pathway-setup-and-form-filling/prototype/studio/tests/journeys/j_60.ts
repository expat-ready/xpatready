// J-60 (map row 60, R1.60: a deposit request prepared on signature), written by the third qa lane (30 Nov) BEFORE the row's
// parts merge, so item-proof.yml walks it on main when the part carrying `Completes: R1.60` merges. It walks the firm's
// Owner (Sample) on an isolated copy of the running app (its own database and port, never :4400): by screens where they
// exist (the retainer page's Signed offline panel, the bell, the client's Money page), and on the routes and the
// database underneath.
// Done when (CAPABILITIES R1.60 as reworded by the row's rules, product/screens/R1.60/rules.md on #3371, "Done when, for
// qa"; founder P-829; Lead 19 and Lead 4 on #3371): "A signed retainer with a deposit row and trust Yes prepares one trust
// deposit request (Ask me first, no invoice); the same signature event again makes none." Word for word as the steps:
//   "a signed retainer with a deposit row and trust Yes"  W1: the Owner signs a sent retainer on paper on its page
//                                   (first fee row "Deposit on signing" CAD 1,000.00, trust answered Yes).
//   "prepares one trust deposit request"  W1: underneath, one request for that version, CAD 1,000.00 plus CAD 130.00
//                                   estimated tax (Ontario 13 %, Sample), PREPARED, no DR- number; W1b: its read says Prepared.
//   "(no invoice)"                  W1c: no invoice row is written.
//   "(Ask me first)"                W3: one Needs you item for the file owner, in the bell; W4: a person sees the prepared
//                                   request on a screen; W5-W9: a person (with agent/payment:record) acts on it: Send
//                                   refused while the trust details are empty, Edit amount, Send, Don't send; others refused.
//   "the same signature event again makes none"  W2: a second paper signature is refused and Ada still has one request and
//                                one audit line. A replayed vendor completion (the same signing.completed twice) cannot be
//                                sent to a running copy (the fake vendor's calls are signed in-process): it is proven by
//                                check_r160_deposit_prepare.ts case 2 in CI, which item-proof runs as the row's pack.
//   B1 (rules): W10: a retainer with no deposit row prepares nothing; W11 (part b, R13): signed while trust is Unanswered
//                                   prepares nothing, then the Owner answers Yes and one request is prepared.
//   Gate A ends at the next capability's first step (P-348): W12: the client's money is recorded against the sent request
//                                   (R1.58's trust deposit, #3033's route) and the request reads Paid.
// Parts (rules.md "Part a1 … a2 … b"): part a1 (#3681: prepare on signing, the read, the Needs you item: W1-W3, W10,
// W11's first half), part a2 (#4480: Send, Edit amount, Don't send, who may act, R17: W5-W9, W12), part b (R13:
// W11's second half; it carries `Completes: R1.60`). W4 (a screen showing the prepared request) and W3's bell line need
// parts no R1.60 PR lists: the rules name the Needs you label as a gap (#3681 "Named gaps") and the trust request list is
// FO-7s3a part 2 ("Not here yet" on Money › Trust): each failing label names it, for a Lead's BACKLOG row. Each failing
// step names its part (P-606). Routes not yet on any branch are this journey's guesses, marked "guessed" (part a2's Send
// and Edit amount); Don't send uses #3033's cancel route, as rules R11 reads it.
// L-60: the firms start with no payment settings row; firm A's Owner sets them up and answers trust Yes on Getting paid.
// Stand-ins, said and not hidden: the firm's tax registration, province and trust details are written by SQL (Getting
// paid's Tax and Payment details sections have no write route yet, concept gap G1), as j_58 does; prospects are written by SQL (R1.10's walk adds them by screen).
// Sample values only (a run tag in every name); US$0, no model call, no live mail, no vendor call. Legal readings (a
// deposit is money held in trust): Unconfirmed: no counsel. Tax figures: Sample; Unconfirmed: no accountant.
// Run from prototype/ (HEADED=1 opens a visible browser):
//   zsh studio/tools/isolated.sh j60 4460 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j60 4460 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_60.ts j60 4460
import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { platformAuditWorkspaceId } from "../../api/src/platform/audit/audit-event.ts";
import { EVERYONE_SEES_ALL, writeSetting } from "../../api/src/platform/settings.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const [NAME, PORT] = [process.argv[2] ?? "j60", Number(process.argv[3] ?? 4460)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
const HEADED = process.env.HEADED === "1";
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
/** The first value a query answers (psql's command tags are skipped). */
const sql = (q: string) => rawSql(q).split("\n").map((l) => l.trim()).find((l) => l && !/^(BEGIN|COMMIT|ROLLBACK|INSERT \d+ \d+|UPDATE \d+|DELETE \d+)$/.test(l)) ?? "";
const run = `${Date.now().toString(36)}${randomUUID().slice(0, 4)}`;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other journeys
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<Ans> => {
  const form = body instanceof FormData;
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { ...(t ? { authorization: `Bearer ${t}` } : {}), ...(body !== undefined && !form ? { "content-type": "application/json" } : {}) }, body: body === undefined ? undefined : form ? body : JSON.stringify(body) });
  const text = await r.text(); let b: unknown = null; try { b = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: b, text };
};
const T = "/front-office/money/trust";
const words = (a: Ans) => JSON.stringify(a.body ?? a.text);
const hasCol = (t: string, c: string) => sql(`select count(*) from information_schema.columns where table_schema = current_schema() and table_name = '${t}' and column_name = '${c}'`) === "1";
const note = (s: string) => console.log(`  note: ${s}`);
const PDF = new Blob([Buffer.from("%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n% Sample signed retainer (J-60), not a real signature\ntrailer << /Root 1 0 R >>\n%%EOF\n", "latin1")], { type: "application/pdf" });
const A1 = "part a1 (#3681)", A2 = "part a2 (#4480)", PB = "part b (no PR yet; Completes: R1.60)";
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !HEADED }));

try {
  // ------------------------------------------------------------------------------------------------ setup (Sample)
  await seedSampleFirms(db);
  const fo = await seedSampleFirmsFrontOffice(db);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), B = sql(`select id from platform_firm where key = 'sample-solo'`);
  const ws = await platformAuditWorkspaceId(db as never);
  for (const f of [A, B]) await writeSetting(db, { firmId: f, key: EVERYONE_SEES_ALL.key, value: true, by: "system:test", workspaceId: ws });
  // L-60: the firms start with NO payment settings row (a fresh firm, as the 7 Dec human sample found it); each Owner sets them
  // up (firm A on Getting paid, by screen; firm B on L-60's route). The firm's province is an address fact (Ontario).
  for (const f of [A, B]) sql(`update platform_firm set business_address = coalesce(business_address, '{}'::jsonb) || '{"province_state": "ON"}'::jsonb where id = '${f}'`);
  const settingsRows = Number(sql(`select count(*) from money_payment_settings where firm_id in ('${A}', '${B}')`));
  const staffOf = (actor: string) => { const [id, email] = sql(`select id || '|' || email from platform_staff where actor_id = '${actor}'`).split("|"); return { id, email }; };
  const R = staffOf("user-R"), S = staffOf("user-S");   // firm A's Owner + licensed Case Manager; firm B's Owner
  const roEmail = `j60-reader-${run}@sample-firm.example.com`;
  const RO = { id: sql(`insert into platform_staff (id, firm_id, email, display_name, actor_id, updated_at) values (gen_random_uuid(), '${A}', '${roEmail}', 'Sample reader ${run}', 'j60-reader-${run}', now()) returning id`), email: roEmail };
  sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${A}', '${RO.id}', 'READ_ONLY', 'seed:J-60')`);
  const signIn = async (firmKey: string, email: string): Promise<string> => {
    const r = await api(null, "POST", "/platform/session/local", { firmKey, email, secondStep: true });
    if (r.body?.token) return r.body.token as string;
    console.error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${r.body?.detail}`); process.exit(2);
  };
  const tok = { R: await signIn("sample-firm", R.email), RO: await signIn("sample-firm", RO.email), S: await signIn("sample-solo", S.email) };
  let n = 0;
  const prospect = (firm: string, owner: string, given: string) => {
    const name = `${given}${run}`, email = `j60.${++n}.${run}@example.com`;
    const pid = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firm}', '${name}', 'Sample', '${email}', 'seed:J-60', now()) returning id`);
    sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at) values (gen_random_uuid(), '${firm}', '${pid}', 'MANUAL', 'WEBSITE', '${owner}', 'ENGAGED', now(), 'seed:J-60', 'seed:J-60', now())`);
    const id = sql(`insert into fo_prospect (id, firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
      select gen_random_uuid(), '${firm}', l.id, 'INDIVIDUAL', (select id from fo_stage where firm_id = '${firm}' and pipeline = 'INDIVIDUAL' and key = 'ENGAGED'), '${pid}', '${pid}', '${owner}', 'seed:J-60', now() from fo_lead l where l.person_id = '${pid}' returning id`);
    sql(`insert into fo_stage_move (firm_id, prospect_id, to_stage_id, cause, by_actor) select firm_id, id, stage_id, 'PERSON', 'seed:J-60' from fo_prospect where id = '${id}'`);
    return { id, pid, email, name: `${name} Sample` };
  };
  const template = async (t: string, firm: string) => {
    sql(`update fo_retainer_template set active = false where firm_id = '${firm}'`);
    const starter = await fetch(`${BASE}/api/front-office/retainer-templates/starter`, { headers: { authorization: `Bearer ${t}` } });
    const up = new FormData(); up.set("name", `Standard retainer J-60 ${run}`); up.set("file", new Blob([await starter.arrayBuffer()]), "starter.docx");
    const r = await api(t, "POST", "/front-office/retainer-templates", up);
    return r.status === 201 ? String(r.body.id) : "";
  };
  const TPL = { A: await template(tok.R, A), B: await template(tok.S, B) };
  type Fee = { label: string; amountMinor: number | null; when: string };
  const DEPOSIT: Fee[] = [{ label: "Deposit on signing", amountMinor: 100000, when: "ON_SIGNING" }, { label: "On filing", amountMinor: 50000, when: "WHEN_SUBMITTED" }];
  /** A retainer drafted and sent for a new prospect through FO-5's routes (its screens have their own walks, R1.55). */
  const sent = async (t: string, firm: string, owner: string, tpl: string, given: string, fees: Fee[] = DEPOSIT) => {
    const p = prospect(firm, owner, given);
    await api(t, "POST", "/front-office/conflict-checks", { requestId: randomUUID(), prospectId: p.id, result: "NO_CONFLICT" });
    const d = await api(t, "POST", `/front-office/prospects/${p.id}/retainers`, { templateId: tpl, fees });
    const s = d.body?.id ? await api(t, "POST", `/front-office/retainers/${d.body.id}/send`, { expectedVersion: 1 }) : d;
    return { p, id: String(d.body?.id ?? ""), sent: s.status === 200 };
  };
  const offline = async (t: string, rid: string) => { const f = new FormData(); f.set("file", PDF, "signed.pdf"); f.set("reason", "Signed at the office (Sample)"); f.set("expectedVersion", "1"); return api(t, "POST", `/front-office/retainers/${rid}/signed-offline`, f); };
  const reqsFor = (rid: string) => sql(`select coalesce(string_agg(q.id::text, ',' order by q.created_at), '') from money_trust_request q join fo_retainer_version v on v.id = q.retainer_version_id where v.retainer_id = '${rid}'`).split(",").filter(Boolean);
  const invoices = () => Number(sql(`select count(*) from money_invoice where firm_id in ('${A}', '${B}')`));
  const prepCols = hasCol("money_trust_request", "prepared_at") && hasCol("money_trust_request", "estimated_tax_minor");
  ok("J-60 setup: the Sample firms with no payment settings row (L-60: a fresh firm), firm A's Owner, a read-only colleague and firm B's Owner signed in, a retainer template in each firm",
    !!A && !!B && settingsRows === 0 && fo.failed.length === 0 && !!TPL.A && !!TPL.B, { settingsRows, failed: fo.failed, tpl: TPL });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), tok.R);
  const owner: Page = await ctx.newPage();
  // L-60 by screen: Money › Getting paid opens with "Set up payments"; the Owner saves them, then answers the trust question Yes.
  await owner.goto(`${BASE}/money/settings/getting-paid`);
  const setUpShown = await owner.locator("[data-payments-set-up=owner]").waitFor({ timeout: 30_000 }).then(() => true, () => false);
  if (setUpShown) await owner.getByRole("button", { name: "Set up payments" }).click();
  const yesShown = await owner.locator("[data-trust-question]").waitFor({ timeout: 15_000 }).then(() => true, () => false);
  if (yesShown) await owner.locator("[data-trust-answer=YES]").click();
  const trustOn = await owner.locator("[data-trust-saved=YES]").waitFor({ timeout: 15_000 }).then(() => true, () => false);
  const setB = await api(tok.S, "POST", "/front-office/money/payment-settings", { setUp: true });
  // Firm A: registered for tax in Ontario (Sample tax number), trust details empty for now (W5); firm B: tax as A's.
  for (const f of [A, B]) sql(`update money_payment_settings set tax_registered = true, tax_number = '123456789RT0001', trust_details = null where firm_id = '${f}'`);
  note("stand-in: tax registration (Ontario) and empty trust details written by SQL (Getting paid's Tax and Payment details sections have no write route yet: concept gap G1)");
  ok("J-60 setup (screen, L-60): on Money › Getting paid firm A's Owner sets up payments, then answers the trust question Yes (#3033's route underneath); firm B's Owner sets up on L-60's route and stays Unanswered",
    setUpShown && yesShown && trustOn && setB.status === 200 && setB.body?.created === true
      && sql(`select string_agg(trust_answer::text, ',' order by firm_id = '${A}' desc) from money_payment_settings where firm_id in ('${A}', '${B}')`) === "YES,UNANSWERED", { setUpShown, yesShown, trustOn, setB: [setB.status, words(setB).slice(0, 200)] });

  // ------------------------------------------------------------------------- W1: signed on paper, by screen → one PREPARED
  const ada = await sent(tok.R, A, R.id, TPL.A, "Ada");
  ok("J-60 W1 setup: Ada's retainer (first row Deposit on signing CAD 1,000.00) is sent, version 1", ada.sent);
  const inv0 = invoices();
  await owner.goto(`${BASE}/front-office/retainers/${ada.id}`);
  await owner.locator("[data-retainer-status]").waitFor({ timeout: 30_000 });
  await owner.getByRole("button", { name: "Signed offline" }).click();
  const panel = owner.getByRole("dialog");
  await panel.getByLabel("Signed PDF").setInputFiles({ name: "signed.pdf", mimeType: "application/pdf", buffer: Buffer.from(await PDF.arrayBuffer()) });
  await panel.getByLabel("Reason").fill("Signed at the office (Sample)");
  await panel.getByRole("button", { name: "Record as signed on paper" }).click();
  const paper = await owner.locator("[data-retainer-status]", { hasText: "Signed on paper" }).waitFor({ timeout: 15_000 }).then(() => true, () => false);
  ok("J-60 W1 setup (screen, R1.55): the Owner records Ada's retainer as signed on paper on its page; the page reads Signed on paper",
    paper && sql(`select status from fo_retainer where id = '${ada.id}'`) === "SIGNED_OFFLINE");
  const q1 = reqsFor(ada.id);
  const fig = q1.length === 1 && prepCols ? sql(`select amount_minor || ':' || coalesce(estimated_tax_minor::text, '-') || ':' || currency || ':' || coalesce(person_id::text, '-') || ':' || (prepared_at is not null)::text || ':' || (sent_at is null)::text || ':' || (cancelled_at is null)::text || ':' || coalesce(number, 'none') from money_trust_request where id = '${q1[0]}'`) : "";
  ok(`J-60 W1 pass (${A1}, R3-R6, B5): exactly one trust deposit request for Ada's signed version: CAD 1,000.00 with CAD 130.00 estimated tax apart (Ontario 13 %, Sample), on Ada, PREPARED (prepared, not sent, not cancelled), no DR- number`,
    fig === `100000:13000:CAD:${ada.p.pid}:true:true:true:none`, { requests: q1.length, prepCols, fig });
  const read1 = q1.length ? await api(tok.R, "GET", `${T}/requests/${q1[0]}`) : null;
  const v1 = sql(`select coalesce((select id::text from fo_retainer_version where retainer_id = '${ada.id}' and n = 1), '')`);
  ok(`J-60 W1b pass (${A1}, B6): the request read says Prepared, with its estimated tax, no number, and the signed version (version 1 of Ada's retainer)`,
    read1?.status === 200 && read1.body?.status === "Prepared" && read1.body?.estimatedTaxMinor === 13000 && read1.body?.number == null && !!v1 && read1.body?.retainerVersionId === v1, read1 ? [read1.status, words(read1).slice(0, 300)] : "no request");
  ok(`J-60 W1c pass (${A1}, R1, R15): no invoice is written by the signature (a deposit is money to hold, not an earned fee)`, invoices() === inv0, [inv0, invoices()]);

  // ------------------------------------------------------------------------- W2: the same signature event again → none
  const again = await offline(tok.R, ada.id);
  const audits = q1.length ? Number(sql(`select count(*) from audit_event where action in ('trust.request_prepared', 'trust_money.request_prepared') and entity_key = '${q1[0]}'`)) : 0;
  ok(`J-60 W2 pass (${A1}, B4; the replay itself is check_r160 case 2): a second paper signature is refused (409) and Ada still has exactly one request, with one request_prepared audit line (trust_money.request_prepared on #3681)`,
    again.status === 409 && reqsFor(ada.id).length === 1 && audits === 1, { status: again.status, requests: reqsFor(ada.id).length, audits });

  // ------------------------------------------------------------------------- W3: Ask me first: one Needs you item, in the bell
  const items = q1.length ? Number(sql(`select count(*) from msg_notification where firm_id = '${A}' and staff_id = '${R.id}' and kind = 'deposit-request-prepared' and item_kind = 'trust-request' and item_id = '${q1[0]}'`)) : 0;
  ok(`J-60 W3 pass (${A1}, R6, G1): one Needs you notification (deposit-request-prepared, group NEEDS_YOU) for the file owner, Ada's representative`, items === 1, { items });
  await owner.goto(`${BASE}/front-office/retainers/${ada.id}`);   // a staff frame, which carries the bell (PF-18ns)
  const bell = owner.locator("[data-notifications-bell]").first();
  const bellOpen = await bell.click({ timeout: 10_000 }).then(() => true, () => false);
  const bellPanel = owner.getByRole("dialog").filter({ hasText: "Notifications" }).first();
  const first = ada.p.name.split(" ")[0], item = bellPanel.getByRole("link", { name: new RegExp(`deposit request.*${first}|${first}.*deposit request`, "i") }).first();
  // A person waits for "Loading your notifications…" to end before reading the list (qa H, 3 Dec: read at once, the
  // panel still said Loading, so W3b failed on a race after FO-7s3n #4742 merged).
  if (bellOpen) await bellPanel.getByText(/Loading your notifications/i).waitFor({ state: "hidden", timeout: 10_000 }).catch(() => {});
  if (bellOpen) await item.waitFor({ timeout: 5_000 }).catch(() => {});
  const bellText = bellOpen ? (await bellPanel.innerText().catch(() => "")).replace(/\s+/g, " ") : "";
  const opened = bellOpen && await item.count() > 0 && await item.click().then(async () => { await owner.waitForTimeout(1500); return /money|trust/.test(owner.url()) && (await owner.locator("main").innerText()).includes(first); }, () => false);
  ok(`J-60 W3b pass (screen; needs the Needs you label for item kind trust-request, named as a gap on #3681, no BACKLOG row yet): the Owner's bell lists the prepared deposit request for ${ada.p.name}, and opening it shows the request`,
    opened, bellText.slice(0, 300));

  // ------------------------------------------------------------------------- W4: a person sees the prepared request on a screen
  await owner.goto(`${BASE}/money/parties/person/${ada.p.pid}`);
  await owner.locator("main").waitFor({ timeout: 20_000 });
  await owner.waitForTimeout(1500);
  const partyText = (await owner.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ");
  ok("J-60 W4 pass (screen; needs FO-7s3a part 2, the trust request list, which no R1.60 part lists: a BACKLOG row from the Lead): Ada's Money page shows the deposit request, Prepared, CAD 1,130.00 with the estimated tax, and offers Send, Edit amount and Don't send",
    /deposit request/i.test(partyText) && /prepared|waiting for you|ask me first/i.test(partyText) && /1,130\.00/.test(partyText) && await owner.getByRole("button", { name: /^Send/ }).count() > 0 && await owner.getByRole("button", { name: /Edit amount/ }).count() > 0 && await owner.getByRole("button", { name: /Don.t send/ }).count() > 0,
    partyText.slice(0, 300));

  // ------------------------------------------------------------------------- W5-W9: a person acts on it (part a2)
  const Q = q1[0] ?? randomUUID();
  const send0 = await api(tok.R, "POST", `${T}/requests/${Q}/send`, {});   // #4480's Send route (guessed first, built as guessed)
  ok(`J-60 W5 fail (${A2}, R7, B7): with the trust details empty, Send is refused with "Add your trust payment details" and the request stays PREPARED with no number (route: POST …/trust/requests/:id/send)`,
    [409, 422].includes(send0.status) && /Add your trust payment details/.test(words(send0)) && q1.length === 1 && sql(`select coalesce(number, 'none') || ':' || (sent_at is null)::text from money_trust_request where id = '${Q}'`) === "none:true", [send0.status, words(send0).slice(0, 200)]);
  const roSend = await api(tok.RO, "POST", `${T}/requests/${Q}/send`, {}), roEdit = await api(tok.RO, "PATCH", `${T}/requests/${Q}`, { amountMinor: 1, estimatedTaxMinor: 0 });
  const roCancel = await api(tok.RO, "POST", `${T}/requests/${Q}/cancel`, { reason: "Not mine to cancel (Sample)" }), bRead = await api(tok.S, "GET", `${T}/requests/${Q}`);
  ok(`J-60 W6 fail (${A2}, R9): a colleague without agent/payment:record is refused Send, Edit amount and Don't send (403 each) and the request stays PREPARED; firm B reads firm A's request as not found (404)`,
    q1.length === 1 && roSend.status === 403 && roEdit.status === 403 && roCancel.status === 403 && bRead.status === 404 && sql(`select (cancelled_at is null)::text || ':' || amount_minor from money_trust_request where id = '${Q}'`) === "true:100000",
    [roSend.status, roEdit.status, roCancel.status, bRead.status]);
  const edit = await api(tok.R, "PATCH", `${T}/requests/${Q}`, { amountMinor: 120000, estimatedTaxMinor: 15600 });   // #4480's Edit amount route (guessed first, built as guessed)
  const editAudit = q1.length ? sql(`select count(*) from audit_event where action in ('trust.request_amount_edited', 'trust_money.request_amount_edited') and entity_key = '${Q}'`) : "0";
  ok(`J-60 W7 pass (${A2}, R10): Edit amount while PREPARED stores CAD 1,200.00 + CAD 156.00 with one before-and-after audit line (route: PATCH …/trust/requests/:id)`,
    edit.status === 200 && q1.length === 1 && sql(`select amount_minor || ':' || coalesce(estimated_tax_minor::text, '-') from money_trust_request where id = '${Q}'`) === "120000:15600" && editAudit === "1", [edit.status, words(edit).slice(0, 200), editAudit]);
  sql(`update money_payment_settings set trust_details = 'Trust account (Sample J-60): transit 00011, institution 001, account 1234567' where firm_id = '${A}'`);
  note("stand-in: firm A's trust details written by SQL (Getting paid, FO-7s1, has no screen on main)");
  const send1 = await api(tok.R, "POST", `${T}/requests/${Q}/send`, {});
  const num = q1.length ? sql(`select coalesce(number, '') from money_trust_request where id = '${Q}'`) : "";
  // The email leaves through PF-19b's outbox worker just after Send answers (about a second on a copy): read the inbox
  // until it holds the number, at most 15 s; a time-out leaves m unset, and the step below fails and says so.
  let mail: { subject: string; body: string }[] = [], m: { subject: string; body: string } | undefined;
  for (let i = 0; i < 15 && num && !m; i++) {
    if (i) await new Promise((r) => setTimeout(r, 1000));
    mail = ((await (await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(ada.p.email)}`)).json().catch(() => ({}))) as { messages?: { subject: string; body: string }[] }).messages ?? [];
    m = mail.find((x) => (x.subject + x.body).includes(num));
  }
  ok(`J-60 W8 pass (${A2}, B5, B9): with the details filled, Send takes a DR- number; Ada's email holds the number, CAD 1,356.00 with the estimated tax and the trust details, and offers no card`,
    send1.status === 200 && /^DR-\d+/.test(num) && !!m && /1,356\.00/.test(m.body) && m.body.includes("transit 00011") && !/\bcard\b/i.test(m.body), { status: send1.status, num, mails: mail.length, body: m?.body.slice(0, 300) });
  const editSent = await api(tok.R, "PATCH", `${T}/requests/${Q}`, { amountMinor: 90000, estimatedTaxMinor: 11700 });
  ok(`J-60 W8b fail (${A2}, R10): once sent, Edit amount is refused (409) and the figures stay`, q1.length === 1 && num !== "" && editSent.status === 409 && sql(`select amount_minor::text from money_trust_request where id = '${Q}'`) === "120000", editSent.status);
  const ben = await sent(tok.R, A, R.id, TPL.A, "Ben");
  const benOff = await offline(tok.R, ben.id), q2 = reqsFor(ben.id);
  const noReason = q2.length ? await api(tok.R, "POST", `${T}/requests/${q2[0]}/cancel`, { reason: "" }) : null;
  const dont = q2.length ? await api(tok.R, "POST", `${T}/requests/${q2[0]}/cancel`, { reason: "The client will pay at the first meeting (Sample)" }) : null;
  ok(`J-60 W9 fail (${A1} with #3033's cancel route; the rules give R11 to ${A2}): Don't send with an empty reason is refused (400/422) and the request stays PREPARED`,
    benOff.status === 200 && q2.length === 1 && !!noReason && [400, 422].includes(noReason.status), { off: benOff.status, requests: q2.length, status: noReason?.status });
  ok(`J-60 W9 pass (${A1} with #3033's cancel route; the rules give R11 to ${A2}): Don't send with a reason cancels Ben's PREPARED request: Cancelled, the reason kept, still no number`,
    q2.length === 1 && dont?.status === 200 && sql(`select (cancelled_at is not null)::text || ':' || coalesce(number, 'none') from money_trust_request where id = '${q2[0]}'`) === "true:none", { status: dont?.status, body: dont ? words(dont).slice(0, 200) : null });

  // ------------------------------------------------------------------------- W10: B1, no deposit row → nothing prepared
  const cy = await sent(tok.R, A, R.id, TPL.A, "Cy", [{ label: "On filing", amountMinor: 50000, when: "WHEN_SUBMITTED" }]);
  const cyOff = await offline(tok.R, cy.id);
  ok(`J-60 W10 fail (${A1}, B1): a retainer whose first row is not "On signing" is signed on paper and prepares nothing`, cyOff.status === 200 && reqsFor(cy.id).length === 0, { off: cyOff.status, requests: reqsFor(cy.id).length });

  // ------------------------------------------------------------------------- W11: signed before trust Yes (part b, R13)
  const dee = await sent(tok.S, B, S.id, TPL.B, "Dee");
  const deeOff = await offline(tok.S, dee.id);
  ok(`J-60 W11 fail (${A1}, B1): at firm B, trust Unanswered, Dee's retainer with a deposit row is signed on paper and prepares nothing`, deeOff.status === 200 && reqsFor(dee.id).length === 0, { off: deeOff.status, requests: reqsFor(dee.id).length });
  const yesB = await api(tok.S, "PUT", `${T}/answer`, { answer: "YES" });
  const qB = reqsFor(dee.id);
  ok(`J-60 W11 pass (${PB}, R13): firm B's Owner answers Yes, and one PREPARED request is prepared for Dee's signed, unrequested deposit row`,
    yesB.status === 200 && qB.length === 1 && prepCols && sql(`select (prepared_at is not null)::text || ':' || coalesce(number, 'none') || ':' || amount_minor from money_trust_request where id = '${qB[0]}'`) === "true:none:100000", { yes: yesB.status, requests: qB.length });
  const yesB2 = await api(tok.S, "PUT", `${T}/answer`, { answer: "YES" });
  ok(`J-60 W11 fail (${PB}, B4): answering Yes again prepares no second request`, yesB2.status === 200 && qB.length === 1 && reqsFor(dee.id).length === 1, { requests: reqsFor(dee.id).length });

  // ------------------------------------------------------------------------- W12: the next capability's first step (R1.58)
  const dep = num ? await api(tok.R, "POST", `${T}/deposits`, { personId: ada.p.pid, trustRequestId: Q, method: "E_TRANSFER", amountMinor: 135600, currency: "CAD", reference: `J60-${run}`, idempotencyKey: `j60-${run}-dep` }) : null;
  const paid = num ? await api(tok.R, "GET", `${T}/requests/${Q}`) : null;
  ok(`J-60 W12 pass (gate A's next step, R1.58 on main; reached only after ${A2}'s Send): the client's e-Transfer is recorded against the sent request (POST …/trust/deposits, 201) and the request reads Paid for the amount with its estimated tax (CAD 1,356.00), with no "more than requested" note (#3681's read compares the amount alone: its named gap for part a2)`,
    !!dep && [200, 201].includes(dep.status) && paid?.status === 200 && paid.body?.status === "Paid" && paid.body?.paidMinor === 135600 && !paid.body?.extraNote, dep ? [dep.status, words(dep).slice(0, 200), paid?.body] : "no sent request");
  await ctx.close();
} finally {
  await browser.close().catch(() => undefined);
  await db.$disconnect().catch(() => undefined);
}
process.exit(summary() ? 1 : 0);
