// QA-1112 (Bug · Major; EXPERIENCE §2.10 [M], §6 BIC-13, BIC-18): a signing link that no longer works is never a dead
// end. In a real browser against FO-6's real door (no fake API), inside the client link's own frame (/sign/:token):
//   unknown (a firm-first token no signer holds), tampered (a real token with its last character changed) and malformed
//   links show the door's one "This link does not work.", then why it may not work and what to do next (open the most
//   recent email; reply to it and ask for a new link), naming no firm (BR-7);
//   an expired link shows the door's sentence, then the next step naming the firm ("To ask, reply to <firm>'s email."),
//   both before signing ("Ask <firm> to send the agreement again.") and on the Pay step, signed with an invoice still due
//   ("Ask <firm> how to pay."; break round 1 M1: never "ask for a new link" there);
//   a used link (signed, its invoice taking no more payment) and a signed link with nothing to pay show the door's
//   sentence, then whom to reply to if something looks wrong.
// Each: a pass (the words, focus on the heading, the firm's frame or none), a fail (nothing to press, the reply line said
// once, a live link shows none of it), axe-core (WCAG 2.2 AA) and no sideways scroll at 375 and 1440 px. The ended and
// used links are written by SQL, as tests/check_fo6cs_signing_page_browser.ts and tests/check_fo6j_sign_then_pay.ts write
// them (stand-ins, said): the used link's bound invoice is a draft, which signedStep reads as taking no payment (USED);
// the expired Pay step's invoice is issued through client money's own InvoiceMoney.issue, as check_fo6j does (its
// trigger refuses issuing by SQL).
// Sample values; US$0, no model call, no vendor call, no mail. Arguments: the isolated copy's port and database:
//   zsh studio/tools/isolated.sh screens_qa1112 4571 start && tsx studio/tests/check_qa1112_dead_link_browser.ts 4571 xr_studio_screens_qa1112
import "reflect-metadata";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { InvoiceMoney } = await import("../api/src/client-money/invoices/money.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2]), DBNAME = process.argv[3] ?? "";
if (!PORT || !/^xr_studio_[a-z0-9_]+$/.test(DBNAME)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "qa-1112", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const run = Date.now().toString(36);
const NOT_WORK = "This link does not work.";

// ------------------------------------------------------------------------------------------------ setup (Sample)
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
const firmA = sql(`select id from platform_firm where key = 'sample-firm'`), firmName = sql(`select operating_name from platform_firm where id = '${firmA}'`);
const ownerId = sql(`select id from platform_staff where actor_id = 'user-R' and firm_id = '${firmA}'`);
if (!firmA || !ownerId) { console.error("STOP  setup: the Sample firm or its owner is missing"); process.exit(2); }
sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${firmA}', 'seed:QA-1112', now()) on conflict (firm_id) do nothing returning firm_id`);   // as check_fo6j
const money = new InvoiceMoney(db, auditEvent, { now: () => new Date() }, null, undefined, async () => "ALL");
const firmToken = () => `${firmA.replace(/-/g, "")}.${randomBytes(32).toString("base64url")}`;
/** A signing request written by SQL with a client and a firm signer; answers the client's token and its signer and person. */
/** `invoice`: "used" a draft bound to the link (read as taking no payment: USED); "due" an issued CAD 120.00 invoice
 *  (with `expired`, the Pay step past its expiry: the door's "Ask <firm> how to pay."); none: a signed link stays SIGNED. */
const link = async (tag: string, o: { expired?: boolean; signed?: boolean; invoice?: "used" | "due" } = {}) => {
  const t = firmToken();
  const pid = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firmA}', 'Qa1112${tag}${run}', 'Sample', 'qa1112.${tag.toLowerCase()}.${run}@example.com', 'test', now()) returning id`);
  const rq = sql(`insert into fo_signature_request (id, firm_id, document_kind, document_id, document_version_id, document_version, provider, provider_document_id, status, sent_by, sent_at, expires_at, updated_at)
    values (gen_random_uuid(), '${firmA}', 'RETAINER', '${randomUUID()}', '${randomUUID()}', 1, 'FAKE', 'fake-qa1112-${randomUUID()}', 'SENT', '${ownerId}', now() - interval '${o.expired ? 15 : 1} days', now() ${o.expired ? "- interval '1 day'" : "+ interval '13 days'"}, now()) returning id`);
  const signer = sql(`insert into fo_signer (id, firm_id, request_id, role, sign_order, person_id, link_token_sha256) values (gen_random_uuid(), '${firmA}', '${rq}', 'CLIENT', 1, '${pid}', '${sha(t)}') returning id`);
  sql(`insert into fo_signer (id, firm_id, request_id, role, sign_order, staff_id, link_token_sha256) values (gen_random_uuid(), '${firmA}', '${rq}', 'FIRM', 2, '${ownerId}', '${sha(`${t}-firm`)}') returning id`);
  if (o.expired && !o.signed) sql(`update fo_signature_request set status = 'EXPIRED' where id = '${rq}' returning id`);   // a request starts SENT (its trigger)
  if (o.signed) {   // signed as FO-6's webhook leaves it (check_fo6j's `link`)
    sql(`update fo_signer set viewed_at = now(), consented_at = now(), consent_text_version = 'sign-electronically-v1', signed_at = now() where request_id = '${rq}' and role = 'CLIENT' returning id`);
    sql(`update fo_signature_request set status = 'CLIENT_SIGNED' where id = '${rq}' returning id`);
  }
  if (o.invoice === "used") sql(`insert into money_invoice (firm_id, person_id, currency, deposit, signing_signer_id, created_by, updated_at) values ('${firmA}', '${pid}', 'CAD', false, '${signer}', 'test', now()) returning id`);
  if (o.invoice === "due") {
    const inv = sql(`insert into money_invoice (firm_id, person_id, currency, deposit, created_by, updated_at) values ('${firmA}', '${pid}', 'CAD', false, 'seed:QA-1112', now()) returning id`);
    sql(`insert into money_invoice_line (firm_id, invoice_id, position, kind, description, quantity, unit_amount_minor, amount_minor, tax_rate_ppm, tax_minor, currency) values ('${firmA}', '${inv}', 1, 'FEE', 'Consultation given (Sample)', 1, 12000, 12000, 0, 0, 'CAD') returning id`);
    await withFirm(firmA, () => money.issue({ firmId: firmA, staffId: ownerId, keys: [], authTime: Date.now() / 1000 } as never, inv, {}));
  }
  return { t, given: `Qa1112${tag}${run}` };
};

const browser = await chromium.launch(launchLib.chromiumOptions());
const errors: string[] = [];
const open = async (token: string, width = 1440): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width, height: width < 600 ? 812 : 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.route(/boldsign\.com|signing\.fake\.invalid/, (r) => r.abort());
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(`${BASE}/sign/${token}`);
  await p.locator("[data-sign-state]").first().waitFor({ timeout: 30_000 });
  return p;
};
const words = async (p: Page) => (await p.locator("body").innerText()).replace(/\s+/g, " ");
const controls = (p: Page) => p.locator("main button, main input, main textarea, main iframe, main a").count();
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const focusOnHeading = (p: Page) => p.evaluate(() => document.activeElement?.tagName === "H1" && document.activeElement.hasAttribute("data-sign-state"));
const count = (hay: string, needle: string) => hay.split(needle).length - 1;
/** axe, sideways scroll and a screenshot at 375 and 1440 for one state. */
const atWidths = async (token: string, name: string) => {
  for (const w of [375, 1440]) {
    const p = await open(token, w);
    const r = await new AxeBuilder({ page: p }).withTags(TAGS).analyze(), bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    ok(`QA-1112 axe-core (WCAG 2.2 AA): no serious or critical finding — ${name} at ${w}`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(" ")).join(", ")}`));
    ok(`QA-1112: no sideways scroll — ${name} at ${w}`, !(await sideways(p)));
    await p.screenshot({ path: join(SHOTS, `${name}-${w}.png`), fullPage: true });
    await p.context().close();
  }
};

try {
  // ---------------------------------------------------------------------------------------------- unknown, tampered, malformed
  const E = await link("E", { expired: true }), EP = await link("EP", { expired: true, signed: true, invoice: "due" });
  const U = await link("U", { signed: true, invoice: "used" }), S = await link("S", { signed: true }), L = await link("L");
  const tampered = `${E.t.slice(0, -3)}${E.t.endsWith("AAA") ? "BBB" : "AAA"}`;
  for (const [what, t] of [["unknown", firmToken()], ["tampered", tampered], ["malformed", "not-a-token"]] as const) {
    const p = await open(t, 375), w = await words(p), next = await p.locator("[data-sign-next]").innerText().catch(() => "");
    ok(`QA-1112 pass: a ${what} link says what happened ("${NOT_WORK}", then why: mistyped, cut short or replaced by a newer email)`,
      (await p.locator("h1[data-sign-state=not-found]").innerText()) === NOT_WORK && /mistyped/.test(w) && /newer email/.test(w), w.slice(0, 260));
    ok(`QA-1112 pass: a ${what} link gives a way forward (use the most recent email; reply to it and ask for a new link)`,
      /What to do next/.test(next) && /most recent email that sent you this link/.test(next) && /reply to that email and ask for a new link/.test(next), next);
    ok(`QA-1112 pass: focus starts on the ${what} link's heading, so a screen reader reads what happened first`, await focusOnHeading(p));
    ok(`QA-1112 fail (BR-7): a ${what} link names no firm, has no reply footer and offers nothing to press`,
      !w.includes(firmName) && (await p.locator("[data-sign-footer]").count()) === 0 && (await controls(p)) === 0, [w.slice(0, 160), await controls(p)]);
    await p.context().close();
  }
  await atWidths(firmToken(), "unknown");

  // ---------------------------------------------------------------------------------------------- expired
  {
    const p = await open(E.t, 375), w = await words(p), next = await p.locator("[data-sign-next]").innerText().catch(() => "");
    ok("QA-1112 pass: an expired link says what happened (the door's \"This link has expired.\") in the firm's frame", (await p.locator("h1[data-sign-state=expired]").innerText()).startsWith("This link has expired.") && (await p.locator("[data-firm-name]").innerText()) === firmName, w.slice(0, 200));
    ok("QA-1112 pass: an expired link gives a way forward: the door's \"Ask <firm> to send the agreement again.\", then how to ask (reply to the firm's email)", w.includes(`Ask ${firmName} to send the agreement again.`) && /What to do next/.test(next) && next.includes(`To ask, reply to ${firmName}'s email.`), next);
    ok("QA-1112 pass: focus starts on the expired link's heading", await focusOnHeading(p));
    ok("QA-1112 fail: an expired link offers nothing to press, no personal data, and says the reply line once (no footer repeating it)",
      (await controls(p)) === 0 && !w.includes(E.given) && (await p.locator("[data-sign-footer]").count()) === 0 && count(w, `reply to ${firmName}'s email`) === 1, [await controls(p), w.slice(0, 200)]);
    await p.context().close();
    await atWidths(E.t, "expired");
  }

  // ---------------------------------------------------------------------------------------------- used
  {
    const p = await open(U.t, 375), w = await words(p), next = await p.locator("[data-sign-next]").innerText().catch(() => "");
    ok("QA-1112 pass: a used link says what happened (the door's \"This link has been used\") in the firm's frame", /This link has been used/.test(await p.locator("h1[data-sign-state=used]").innerText()) && (await p.locator("[data-firm-name]").innerText()) === firmName, w.slice(0, 200));
    ok("QA-1112 pass: a used link says whom to reply to if something looks wrong", /What to do next/.test(next) && next.includes(`If something looks wrong, reply to ${firmName}'s email.`), next);
    ok("QA-1112 pass: focus starts on the used link's heading", await focusOnHeading(p));
    ok("QA-1112 fail: a used link offers nothing to press (no Pay), no personal data, and says the reply line once",
      (await controls(p)) === 0 && !w.includes(U.given) && (await p.locator("[data-sign-footer]").count()) === 0 && count(w, `reply to ${firmName}'s email`) === 1, [await controls(p), w.slice(0, 200)]);
    await p.context().close();
    await atWidths(U.t, "used");
  }

  // ---------------------------------------------------------------------------------------------- expired on the Pay step (break M1)
  {
    const p = await open(EP.t, 375), w = await words(p), next = await p.locator("[data-sign-next]").innerText().catch(() => "");
    ok("QA-1112 pass (break M1): a signed link past its expiry with an invoice due says the door's \"Ask <firm> how to pay.\", then how to ask", (await p.locator("h1[data-sign-state=expired]").innerText()).includes(`Ask ${firmName} how to pay.`) && next.includes(`To ask, reply to ${firmName}'s email.`), [w.slice(0, 220), next]);
    ok("QA-1112 fail (break M1): that page never tells a client who has signed to ask for a new link, offers nothing to press, and says the reply line once",
      !/new link/i.test(w) && (await controls(p)) === 0 && (await p.locator("[data-sign-footer]").count()) === 0 && count(w, `reply to ${firmName}'s email`) === 1, w.slice(0, 220));
    await p.context().close();
  }

  // ---------------------------------------------------------------------------------------------- signed, nothing to pay (review nit 3)
  {
    const p = await open(S.t, 375), w = await words(p), next = await p.locator("[data-sign-next]").innerText().catch(() => "");
    ok("QA-1112 pass: a signed link with nothing to pay says the door's \"This agreement has been signed.\", then whom to reply to", (await p.locator("h1[data-sign-state=signed]").innerText()) === "This agreement has been signed." && next.includes(`If something looks wrong, reply to ${firmName}'s email.`), [w.slice(0, 200), next]);
    ok("QA-1112 fail: a signed link offers nothing to press and says the reply line once", (await controls(p)) === 0 && (await p.locator("[data-sign-footer]").count()) === 0 && count(w, `reply to ${firmName}'s email`) === 1, w.slice(0, 200));
    await p.context().close();
  }

  // ---------------------------------------------------------------------------------------------- a live link shows none of it
  {
    const p = await open(L.t, 1440);
    // Review round 1 I1: the waiting view draws its heading while it still resumes (a loading row); wait for its first step.
    await p.getByRole("button", { name: "Send me a code" }).waitFor({ timeout: 30_000 });
    const w = await words(p);
    ok("QA-1112 fail: a live link shows the signing steps, none of the dead-link words, and keeps the firm's reply footer",
      (await p.getByRole("button", { name: "Send me a code" }).count()) === 1 && (await p.locator("[data-sign-next], [data-sign-why]").count()) === 0 && !w.includes(NOT_WORK) && (await p.locator("[data-sign-footer]").count()) === 1, w.slice(0, 200));
    await p.context().close();
  }
  ok("QA-1112: no page error during the walk", errors.length === 0, errors.slice(0, 5));
} finally {
  await browser.close();
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
