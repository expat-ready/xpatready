// QA-1111 and QA-1122 retest (qa after-merge round 6, 18 Dec; Lead 21): every button the two rows name, measured by its own
// words at 375 x 812, on the screens the rows name. A row closes only when each named button is at least 44 px tall (P-795).
//   QA-1111: sign page "Send me a code", "Continue to sign", "Pay CAD 250.00"; Programs "Add combination" and a card's
//            "Open"; Configuration › Documents "Add a document", "Confirm who can apply"; case page "Ready to file", "Next".
//   QA-1122: case page "Ready to file", "Next"; "Invite people" (Team); library field "Save placement as draft".
// Fail side: at 1440 px the same Programs button keeps its own size (under 44), so the probe can see a short button.
// Each line prints the button's height and whether it is filled (bg-primary). A button not found is a FAIL with its words.
// Stand-ins, said: the signing links are written by SQL in the door's shape, as check_fo6j_pay_step_browser.ts and
// check_fo6cs_signing_page_browser.ts write them; the invoice is made and issued through FO-7b's staff routes. Run it on a
// copy with the configured checkpoint (check_minor_batch_h_browser.cjs loads it first). Sample data, live AI off, US$0.
//   zsh studio/tools/isolated.sh qa_r6 4475 start --ttl 90 AI_LIVE=off PLATFORM_IDENTITY=local && trap '…stop' EXIT \
//     && node studio/tests/check_minor_batch_h_browser.cjs 4475 && tsx studio/tests/qa/check_qa1111_1122_named_buttons.ts 4475 xr_studio_qa_r6
import "reflect-metadata";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2]), DBNAME = process.argv[3] ?? "";
if (!PORT || !/^xr_studio_[a-z0-9_]+$/.test(DBNAME)) { console.log("usage: <port of an isolated copy, never 4400> <its database>"); process.exit(2); }
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql, until } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const W = 375, H = 812;

// ------------------------------------------------------------------------------------------------ setup (Sample)
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db); const fo = await seedSampleFirmsFrontOffice(db); await db.$disconnect();
const firmA = sql(`select id from platform_firm where key = 'sample-firm'`);
const [ownerId, ownerEmail] = sql(`select id || '|' || email from platform_staff where actor_id = 'user-R'`).split("|");
const session = await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: ownerEmail, secondStep: true }) })).json() as { token?: string };
if (!firmA || !session.token || fo.failed.length) { console.error("STOP  setup: the Sample firms or the local sign-in are missing (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any
async function staff(method: string, path: string, body?: unknown): Promise<Ans> {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { authorization: `Bearer ${session.token}`, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* not JSON */ } return { status: r.status, body: b, text };
}
const actorApi = async (path: string, actor: string) => (await fetch(`${BASE}/api${path}`, { headers: { "x-actor": actor } })).json().catch(() => null) as Promise<any>;   // eslint-disable-line @typescript-eslint/no-explicit-any
sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${firmA}', 'seed:qa-r6', now()) on conflict (firm_id) do nothing; select 1`);
const person = (tag: string) => {
  const email = `qa1111.${tag}.${run}@example.com`;
  const pid = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firmA}', 'Button${tag}${run}', 'Sample', '${email}', 'test', now()) returning id`);
  sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at) values (gen_random_uuid(), '${firmA}', '${pid}', 'MANUAL', 'WEBSITE', '${ownerId}', 'ENGAGED', now(), 'test', 'test', now())`);
  sql(`insert into fo_prospect (id, firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
    select gen_random_uuid(), '${firmA}', l.id, 'INDIVIDUAL', (select id from fo_stage where firm_id = '${firmA}' and pipeline = 'INDIVIDUAL' and key = 'ENGAGED'), '${pid}', '${pid}', '${ownerId}', 'test', now() from fo_lead l where l.person_id = '${pid}' returning id`);
  return { pid, email };
};
const link = (pid: string, signed: boolean) => {
  const token = `${firmA.replace(/-/g, "")}.${randomBytes(32).toString("base64url")}`;
  const rq = sql(`insert into fo_signature_request (id, firm_id, document_kind, document_id, document_version_id, document_version, provider, provider_document_id, sent_by, expires_at, updated_at)
    values (gen_random_uuid(), '${firmA}', 'OTHER', '${randomUUID()}', '${randomUUID()}', 1, 'FAKE', 'fake-qa1111-${randomUUID()}', '${ownerId}', now() + interval '13 days', now()) returning id`);
  sql(`insert into fo_signer (id, firm_id, request_id, role, sign_order, person_id, link_token_sha256) values (gen_random_uuid(), '${firmA}', '${rq}', 'CLIENT', 1, '${pid}', '${sha(token)}')`);
  sql(`insert into fo_signer (id, firm_id, request_id, role, sign_order, staff_id, link_token_sha256) values (gen_random_uuid(), '${firmA}', '${rq}', 'FIRM', 2, '${ownerId}', '${sha(`${token}-firm`)}')`);
  if (signed) sql(`update fo_signer set viewed_at = now(), consented_at = now(), consent_text_version = 'sign-electronically-v1', signed_at = now() where request_id = '${rq}' and role = 'CLIENT'; update fo_signature_request set status = 'CLIENT_SIGNED' where id = '${rq}'`);
  return token;
};
type Mail = { subject: string; body: string };
const inbox = async (address: string): Promise<Mail[]> => ((await (await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(address)}`)).json().catch(() => ({}))) as { messages?: Mail[] }).messages ?? [];

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
async function page(width = W, height = H, actor?: string) {
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.route(/stripe\.com|fake-rail\.example|signing\.fake\.invalid|boldsign\.com/, (r) => r.abort());
  if (actor) await ctx.addInitScript((a) => localStorage.setItem("xr-actor", a), actor);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  return p;
}
/** The button with these exact words (first visible one): its height and whether it is filled. */
async function measure(p: Page, words: RegExp) {
  const b = p.locator("button, a[data-slot=button]").filter({ hasText: words }).filter({ visible: true }).first();
  if (!(await b.count())) return null;
  return b.evaluate((el) => ({ words: (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40), h: Math.round(el.getBoundingClientRect().height), filled: /(^|\s)bg-primary(\s|$)/.test(el.className) }));
}
const heights: Record<string, unknown> = {};
async function line(row: string, where: string, p: Page, words: RegExp, label: string, width = W) {
  await p.locator(`button, a[data-slot=button]`).filter({ hasText: words }).first().waitFor({ timeout: 30_000 }).catch(() => {});
  const m = await measure(p, words);
  heights[`${where} · ${label}`] = m ?? "not found";
  ok(`${row} (${width} px): ${where} "${label}" is at least 44 px tall — ${m ? `${m.h} px, ${m.filled ? "filled" : "not filled"}` : "NOT FOUND"}`, !!m && m.h >= 44, m ?? label);
  return m;
}

try {
  // ------------------------------------------------------------------ sign page (QA-1111): Send me a code, Continue to sign, Pay
  {
    const a = person("code"), t = link(a.pid, false), p = await page();
    await p.goto(`${BASE}/sign/${t}`); await p.locator("[data-sign-state]").first().waitFor({ timeout: 30_000 });
    await line("QA-1111", "sign page", p, /^Send me a code$/, "Send me a code");
    const before = (await inbox(a.email)).length;
    await p.getByRole("button", { name: "Send me a code" }).click();
    await p.getByLabel("Code from the email").waitFor({ timeout: 15_000 });
    let code = "";
    await until(async () => { const all = await inbox(a.email), m = all.slice(0, Math.max(0, all.length - before)).find((x) => /code/i.test(`${x.subject} ${x.body}`)); code = m?.body.match(/\b(\d{6})\b/)?.[1] ?? ""; return !!code; }, 15_000);
    await p.getByLabel("Code from the email").fill(code); await p.getByRole("button", { name: "Confirm code" }).click();
    await p.getByRole("checkbox").waitFor({ timeout: 15_000 }).catch(() => {});
    await line("QA-1111", "sign page", p, /^Continue to sign$/, "Continue to sign");
    await p.screenshot({ path: `${process.env.QA_SHOTS ?? "/tmp"}/qa1111-sign-continue-375.png` }).catch(() => {});
    await p.context().close();

    const b = person("pay");
    const d = await staff("POST", "/front-office/money/invoices", { personId: b.pid, currency: "CAD" });
    await staff("POST", `/front-office/money/invoices/${d.body.id}/lines`, { kind: "FEE", description: `Consultation given (Sample ${run})`, unitMinor: 25000 });
    await staff("POST", `/front-office/money/invoices/${d.body.id}/issue`, {});
    const q = await page(); await q.goto(`${BASE}/sign/${link(b.pid, true)}`); await q.locator("[data-sign-state]").first().waitFor({ timeout: 30_000 });
    await line("QA-1111", "sign page", q, /^Pay CAD 250\.00$/, "Pay CAD 250.00");
    await q.screenshot({ path: `${process.env.QA_SHOTS ?? "/tmp"}/qa1111-sign-pay-375.png` }).catch(() => {});
    await q.context().close();
  }

  // ------------------------------------------------------------------ Programs, Configuration › Documents, library field (author)
  {
    const p = await page(W, H, "user-A");
    await p.goto(`${BASE}/`); await p.waitForLoadState("networkidle");
    await line("QA-1111", "Programs", p, /Add combination/, "Add combination");
    await line("QA-1111", "Programs card", p, /^Open$/, "Open");
    await p.screenshot({ path: `${process.env.QA_SHOTS ?? "/tmp"}/qa1111-programs-375.png` }).catch(() => {});
    const rows = (await actorApi("/catalogue?pathway=INDIVIDUAL&filter=all&q=Visitor&program=&under=&sort=path&pathwayKey=", "user-A"))?.rows ?? [];
    const id = rows.find((r: { label: string }) => r.label === "Visitor visa")?.combinationId;
    await p.goto(`${BASE}/c/${id}/configuration?area=documents`); await p.waitForLoadState("networkidle");
    await line("QA-1111", "Configuration › Documents", p, /Add a document/, "Add a document");
    await line("QA-1111", "Configuration › Documents", p, /Confirm who can apply/, "Confirm who can apply");
    await p.screenshot({ path: `${process.env.QA_SHOTS ?? "/tmp"}/qa1111-config-docs-375.png` }).catch(() => {});
    const fields = (await actorApi("/library/fields", "user-A"));
    const key = (Array.isArray(fields) ? fields : fields?.fields ?? fields?.rows ?? [])[0]?.key;
    await p.goto(`${BASE}/library/fields/${key}`); await p.waitForLoadState("networkidle");
    await line("QA-1122", "library field", p, /Save placement as draft$/, "Save placement as draft");
    await p.screenshot({ path: `${process.env.QA_SHOTS ?? "/tmp"}/qa1122-library-field-375.png` }).catch(() => {});
    await p.context().close();
    const big = await page(1440, 900, "user-A"); await big.goto(`${BASE}/`); await big.waitForLoadState("networkidle");
    const m = await measure(big, /Add combination/);
    ok(`fail side (1440 px): Programs "Add combination" keeps its own size, under 44 — ${m?.h} px`, !!m && m.h < 44, m);
    await big.context().close();
  }

  // ------------------------------------------------------------------ case page (QA-1111, QA-1122): Ready to file, Next
  {
    const fam = ((await actorApi("/runtime/cases", "user-O"))?.cases ?? []).find((c: { reference: string }) => c.reference === "SAMPLE-VV-FAMILY-1");
    const p = await page(W, H, "user-O");
    await p.goto(`${BASE}/cases/${fam?.id}`); await p.locator("[data-line-menu], main h1").first().waitFor({ timeout: 60_000 }).catch(() => {}); await p.waitForTimeout(800);
    await line("QA-1111/QA-1122", "case page", p, /^Ready to file$/, "Ready to file");
    await line("QA-1111/QA-1122", "case page", p, /^Next$/, "Next");
    await p.screenshot({ path: `${process.env.QA_SHOTS ?? "/tmp"}/qa1122-case-375.png`, fullPage: true }).catch(() => {});
    await p.context().close();
  }

  // ------------------------------------------------------------------ Team (QA-1122): Invite people, the Owner signed in
  {
    const p = await page();
    await p.goto(`${BASE}/sign-in`);
    if (!(await p.locator(`[data-sign-in-as="user-R"]`).isVisible())) await p.locator("[data-sign-in-more] summary").click();
    await p.locator(`[data-sign-in-as="user-R"]`).click();
    await p.waitForURL((u) => u.pathname !== "/sign-in", { timeout: 20_000 }).catch(() => {});
    await p.goto(`${BASE}/platform/team`); await p.waitForLoadState("networkidle");
    await line("QA-1122", "Team", p, /^Invite people$/, "Invite people");
    await p.screenshot({ path: `${process.env.QA_SHOTS ?? "/tmp"}/qa1122-team-375.png` }).catch(() => {});
    await p.context().close();
  }
} finally {
  ok("no page error", errors.length === 0, errors.slice(0, 5));
  console.log(`heights at ${W} px: ${JSON.stringify(heights)}`);
  await browser.close();
}
process.exit(summary() ? 1 : 0);
