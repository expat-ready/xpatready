// J-52 (map row 52, R1.52: "Connected mailbox; WhatsApp (no SMS)"): the row's journey for the nightly walks (NF-1: the
// nightly listed R1.52 as Works with no j_52.ts, "no journey", P-405). It adds no feature: it walks the row's Done when
// ("A connected mailbox sends from the staff address and files replies on the record; no SMS anywhere (WhatsApp: Release 2,
// P-987)") like a person on an isolated copy (own database and port, never :4400), in a real browser against the real
// routes, on MailboxPort's fake (the copy's "Allow (test mailbox)"; no Google or Microsoft call). Built from qa's walk
// tests/qa/check_qa_r152_walk.ts (P1, P2, P5, P6, P7, P8), cut to the row's clauses:
//   W1 the Owner signs in and connects the firm mailbox: Settings › Connections › Connect your email › Gmail › Allow; the
//      card says Connected, the address masked;
//   W2 a lead's own email comes in: it is filed on the lead by rule, and the lead's page shows it under Emails;
//   W3 the Owner replies from the lead's thread: From the firm mailbox (masked), an empty reply refused in words, the
//      reply sent To the lead (one outbox row, one mail.sent audit line) -- "sends from the staff address";
//   W4 the reply is on the record: stored as an outbound email filed on the lead, and the lead's thread shows it;
//   W5 no SMS anywhere: the channel list underneath has no SMS, and no screen of the walk offers or names SMS or WhatsApp
//      (Release 2, P-987); its NR line runs the same judge on a stand-in page offering "Send as SMS" and must fail.
//   DW1 the stored reply's From is the connected mailbox's own address (its msg_email row's mailbox), never another; its NR
//   line runs the same judge on a stand-in address and must fail (P-606).
// Sample values only; live AI off, US$0, no model call. Run from prototype/ (HEADED=1 opens a visible browser):
//   zsh studio/tools/isolated.sh j52 4552 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j52 4552 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_52.ts j52 4552
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { openFromHub } from "../lib/settings-hub.ts";   // ADOPT-13: the firm entries sit in the settings hub
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [NAME, PORT] = [process.argv[2] ?? "j52", Number(process.argv[3] ?? 4552)];
if (PORT === 4400) { console.error("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..", "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "J-52", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const HEADED = process.env.HEADED === "1";
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0]!.trim();
const run = Date.now().toString(36);
const seen: Record<string, string> = {};   // each walked page's whole text, for W5's "no SMS anywhere" on the screens
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other walks
const api = async (t: string, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", authorization: `Bearer ${t}` }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* text */ }
  return { status: r.status, body: b };
};

// ------------------------------------------------------------------------------------------------ setup (Sample)
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
if (!A || sql(`select count(*) from msg_mailbox where firm_id = '${A}' and status = 'CONNECTED'`) !== "0") { console.error("STOP  start a fresh isolated copy (the Sample firm with no connected mailbox)"); process.exit(2); }
const ownerEmail = sql(`select s.email from platform_staff s join platform_role_grant g on g.staff_id = s.id and g.ended_at is null where s.firm_id = '${A}' and g.role = 'OWNER' order by s.email limit 1`);
ok("J-52 setup: the Sample firm and its Owner are on the copy; no mailbox connected yet", !!ownerEmail);
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !HEADED, slowMo: HEADED ? 250 : 0 }));
const errors: string[] = [];
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
const p: Page = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
const shot = (name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
const axe = async (name: string) => { const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze(); ok(`J-52 ${name}: axe finds no serious or critical WCAG A/AA finding`, !r.violations.some((v) => v.impact === "serious" || v.impact === "critical"), r.violations.map((v) => `${v.id}: ${v.nodes.length}`)); };

try {
  // ---------------------------------------------------------------------------------------------- W1 sign in, connect the mailbox
  await p.goto(`${BASE}/account`);
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(ownerEmail); await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.locator("[data-account], [data-terms-page]").first().waitFor({ timeout: 30_000 });
  const O = await p.evaluate(() => String((JSON.parse(sessionStorage.getItem("xr-staff-session") ?? "{}") as { token?: string }).token ?? ""));
  ok("J-52 W1: the Owner signs in by the sign-in screen (local identity) and lands on My account", !!O);
  await openFromHub(p, "/platform/connections");   // ADOPT-13: Settings in the side menu, then Connections on the hub
  await p.getByRole("button", { name: "Connect your email" }).click();
  await p.getByRole("button", { name: "Gmail" }).click();
  await p.getByRole("button", { name: "Allow (test mailbox)" }).click({ timeout: 20_000 });
  await p.locator("[data-mailbox-card]").waitFor({ timeout: 20_000 });
  const MB = sql(`select id from msg_mailbox where firm_id = '${A}' and owner_staff_id is null and status = 'CONNECTED'`);
  const mbAddr = sql(`select address from msg_mailbox where id = '${MB}'`);
  ok("J-52 W1: Connections › Connect your email › Gmail › Allow: the card says Connected with the address masked; one firm mailbox CONNECTED underneath",
    !!MB && (await p.locator("[data-mailbox-address]").innerText()).startsWith("••••@") && !(await p.locator("main").innerText()).includes(mbAddr), { MB });
  seen.connections = await p.locator("body").innerText();
  await shot("W1-connected"); await axe("W1 Connections");

  // ---------------------------------------------------------------------------------------------- W2 a lead's email is filed on the lead
  const leadEmail = `client-c.${run}@sample.example`, subject = `My documents for the work permit ${run}`;
  const lead = (await api(O, "POST", "/front-office/leads", { requestId: crypto.randomUUID(), givenNames: "Client C", familyName: `Sample ${run}`, email: leadEmail, source: "Referral" })).body as { id: string };
  const d1 = await api(O, "POST", "/platform/fake-mailbox/deliver", { mailboxId: MB, from: leadEmail, subject, text: "Hello, here is my list.\nÉté — 夏 — ok." });
  const filed = sql(`select filed_kind || ':' || filed_id || ':' || filed_by from msg_email where subject = '${subject}'`);
  await p.goto(`${BASE}/front-office/leads/${lead.id}`);
  await p.locator("[data-email-thread]").first().waitFor({ timeout: 20_000 });
  ok("J-52 W2: the lead's own email is brought in and filed on the lead by rule; the lead's page shows it under Emails",
    d1.body?.outcome === "filed" && filed === `fo-lead:${lead.id}:RULE` && (await p.locator("[data-email-section]").innerText()).includes(subject), { d1: d1.body, filed });
  seen.lead = await p.locator("body").innerText();
  await shot("W2-lead-emails"); await axe("W2 the lead's page");

  // ---------------------------------------------------------------------------------------------- W3 reply from the thread, as the firm mailbox
  await p.locator("[data-email-thread-toggle]").filter({ hasText: subject }).first().click({ timeout: 20_000 });
  await p.locator("[data-email-reply]").first().click({ timeout: 20_000 });
  const from = await p.locator("[data-email-reply-from]").innerText();
  seen.replyForm = await p.locator("body").innerText();
  await p.locator("[data-email-reply-send]").click();
  const empty = (await p.locator("[data-email-reply-form]").innerText()).includes("Write something to send.");
  await shot("W3-reply-empty");
  const replyText = `Thank you, received ${run}. Merci — 谢谢.`;
  await p.locator("[data-email-reply-text]").fill(replyText);
  await p.locator("[data-email-reply-send]").click();
  const done = await p.locator("[data-email-reply-done]").filter({ hasText: /Reply (sent|on its way)/ }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
  const ob = sql(`select id || '|' || channel || '|' || address || '|' || (select count(*) from msg_outbox where firm_id = '${A}' and address = '${leadEmail}') from msg_outbox where firm_id = '${A}' and channel = 'EMAIL' order by created_at desc limit 1`).split("|");
  const sentAudit = sql(`select count(*) from audit_event where firm_id = '${A}' and action = 'mail.sent'`);
  ok("J-52 W3: the Owner replies from the lead's thread: From the firm mailbox (masked), an empty reply refused in words, then sent To the lead (one outbox row, one mail.sent audit line)",
    /^From ••••@/.test(from) && !from.includes(mbAddr) && empty && done && ob[1] === "EMAIL" && ob[2] === leadEmail && ob[3] === "1" && sentAudit === "1", { from, empty, done, ob, sentAudit });
  await shot("W3-reply-sent"); await axe("W3 the reply form");
  // ---------------------------------------------------------------------------------------------- W4 the reply is on the record
  let state = "";
  for (let i = 0; i < 60 && !/SENT|DELIVERED/.test(state); i++) { await new Promise((r) => setTimeout(r, 1000)); state = sql(`select state from msg_outbox where id = '${ob[0]}'`); }
  await api(O, "POST", "/platform/fake-mailbox/deliver", { mailboxId: MB, from: leadEmail, subject: `Sync nudge ${run}`, text: "x" });   // runs the mailbox sync now
  const outbound = sql(`select count(*) from msg_email where direction = 'OUTBOUND' and filed_id = '${lead.id}'`);
  await p.goto(`${BASE}/front-office/leads/${lead.id}`);
  await p.locator("[data-email-thread-toggle]").filter({ hasText: subject }).first().click({ timeout: 20_000 });
  await p.locator("[data-email-section]").getByText(`Thank you, received ${run}`).first().waitFor({ timeout: 20_000 });
  seen.thread = await p.locator("body").innerText();
  ok("J-52 W4: the reply is sent and stored as an outbound email filed on the lead; the lead's thread shows it (\"files replies on the record\")",
    /SENT|DELIVERED/.test(state) && Number(outbound) >= 1 && (await p.locator("[data-email-section]").innerText()).includes(`Thank you, received ${run}`), { state, outbound });
  await shot("W4-reply-on-record");
  const sentRow = sql(`select mailbox_id || '|' || from_address from msg_email where direction = 'OUTBOUND' and filed_id = '${lead.id}' order by created_at desc limit 1`).split("|");
  const dw1 = (mailboxOfRow: string, fromAddress: string) => mailboxOfRow === MB && fromAddress.toLowerCase().includes(mbAddr.toLowerCase());
  ok("J-52 DW1: the stored reply went from the connected mailbox's own address (its mailbox is the one connected in W1, its From that mailbox's address)", dw1(sentRow[0] ?? "", sentRow[1] ?? ""), { sentRow, MB });
  ok("J-52 DW1 NR: the same judge fails on a stand-in From address", !dw1(sentRow[0] ?? "", `stand-in.${run}@sample.example`));

  // ---------------------------------------------------------------------------------------------- W5 no SMS; WhatsApp is Release 2
  const channels = rawSql(`select string_agg(enumlabel, ',' order by enumsortorder) from pg_enum e join pg_type t on t.oid = e.enumtypid where t.typname = 'MsgChannel'`).trim();
  ok("J-52 W5: no SMS underneath: the message channel list is EMAIL,WHATSAPP (no SMS value can be stored or sent)", channels === "EMAIL,WHATSAPP", channels);
  const noSmsNoWa = (pages: Record<string, string>) => Object.keys(pages).length === 4 && Object.values(pages).every((t) => t.length > 0 && !/\bSMS\b|text message/i.test(t) && !/whats\s?app/i.test(t));
  ok("J-52 W5: no screen of the walk (Connections, the lead's page, the reply form, the thread) offers or names SMS or WhatsApp (WhatsApp: Release 2, P-987)", noSmsNoWa(seen),
    Object.fromEntries(Object.entries(seen).map(([k, t]) => [k, (t.match(/.{0,30}(\bSMS\b|text message|whats\s?app).{0,30}/i) ?? [""])[0]])));
  ok("J-52 W5 NR: the same judge fails on a stand-in reply form offering \"Send as SMS\"", !noSmsNoWa({ ...seen, replyForm: `${seen.replyForm}\nSend as SMS` }));
  ok("J-52: no page error during the walk", errors.length === 0, errors.slice(0, 5));
} catch (e) {
  ok("J-52 walk ran to its end", false, String(e).slice(0, 400));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
