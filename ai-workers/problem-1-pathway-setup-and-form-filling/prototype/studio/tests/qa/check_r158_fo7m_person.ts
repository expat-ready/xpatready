// qa (R1.58, FO-7m): Money › Monthly check walked like a person (the firm's Owner), headless, at 400 and 1024 px, with a
// screenshot at each decision point (written to var/qa58-shots/, gitignored). Each a pass and a fail where one exists:
//   H1 the menu: Money shows "Monthly check"; the page names what it compares in words;
//   H2 a difference: the note is asked on the page beside the figure, Save does not save without it (nothing written);
//   H3 with a note it saves; "Check saved" and the check in Saved checks with its note; reload keeps it; Back then
//      Forward shows the same page with no second check written;
//   H4 a double click on Save writes one check.
// Fails today at 400 px only on QA-872 (UX Minor): below 768 px Saved checks hides the Note (and Expected, Saved by)
// columns, so a red difference shows with no reason; passes when the note is readable on a phone.
// Isolated copy only (never :4400), local sign-in, a 250.00 trust deposit seeded in SQL on 10 Nov. US$0.
//   zsh studio/tools/isolated.sh qa58h 4474 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa58h 4474 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_r158_fo7m_person.ts 4474 xr_studio_qa58h
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4474), process.argv[3] ?? "xr_studio_qa58h"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, SHOTS = new URL("../../var/qa58-shots/", import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n").map((l) => l.trim()).filter((l) => l && !/^(INSERT|UPDATE|DELETE|SET)\b/.test(l)).at(-1) ?? "";
await fetch(`${BASE}/api/platform/me`);
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
if (sql(`select count(*) from money_payment_settings where firm_id = '${A}'`) === "0") sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${A}', 'seed:qa58', now())`);
sql(`update money_payment_settings set trust_answer = 'YES', trust_answered_by = 'user-R' where firm_id = '${A}' and trust_answer <> 'YES'`);
const p0 = randomUUID(), run = randomUUID().slice(0, 8);
const e = sql(`insert into money_payment (id, firm_id, method, amount_minor, currency, received_into, received_at, idempotency_key, recorded_by, cleared) values ('${p0}', '${A}', 'E_TRANSFER', 25000, 'CAD', 'TRUST', now(), 'key-qa58h-${run}', 'user-R', true);
  insert into money_trust_entry (firm_id, person_id, kind, amount_minor, currency, payment_id, created_by) values ('${A}', '${randomUUID()}', 'DEPOSIT', 25000, 'CAD', '${p0}', 'user-R') returning id`);
sql(`set session_replication_role = replica; update money_trust_entry set created_at = '2026-11-10T12:00:00Z' where id = '${e}'`);
const checks = () => Number(sql(`select count(*) from money_monthly_check where firm_id = '${A}'`));
const signIn = async (): Promise<string> => {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId: "user-R", secondStep: true }) });
  return ((await r.json()) as { token: string }).token;
};

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const walk = async (width: number, date: string) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  const token = await signIn();
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p: Page = await ctx.newPage();
  const shot = (n: string) => p.screenshot({ path: `${SHOTS}${width}-${n}.png`, fullPage: true });
  await p.goto(`${BASE}/money/invoices`);
  const menu = p.getByRole("link", { name: "Monthly check", exact: true }).locator("visible=true").first();
  await menu.waitFor({ timeout: 60_000 });
  await menu.click();
  await p.locator("[data-monthly-check]").waitFor({ timeout: 30_000 });
  const words = await p.locator("[data-monthly-check]").innerText();
  await shot("1-page");
  ok(`R1.58 qa H1 (FO-7m, ${width} px): Money › Monthly check opens from the menu and says in words what it compares (bank, trust balances)`, /bank/i.test(words) && /trust|case balances/i.test(words), words.slice(0, 200));
  await p.locator("[data-monthly-date]").fill(date);
  await p.locator('[data-monthly-part="caseBalancesMinor"] [data-monthly-figure]').waitFor({ timeout: 30_000 });
  const n0 = checks();
  const bank = p.getByLabel(/bank/i).first();
  await bank.fill("270.00");
  await p.locator("[data-monthly-note]").waitFor({ timeout: 10_000 });
  await p.locator("[data-monthly-save]").click({ trial: false }).catch(() => undefined);
  await p.waitForTimeout(800);
  const afterTry = await p.locator("[data-monthly-check]").innerText();
  await shot("2-note-asked");
  ok(`R1.58 qa H2 fail (FO-7m, ${width} px): bank 270.00 vs 250.00: the note is asked on the page, and Save without it saves nothing`,
    checks() === n0 && /note/i.test(afterTry) && /20\.00/.test(afterTry), afterTry.slice(0, 300));
  await p.locator("[data-monthly-note] textarea, textarea[data-monthly-note], [data-monthly-note] input").first().fill(`Bank fee pending (qa ${width})`);
  await p.locator("[data-monthly-save]").dblclick();
  await p.locator("[data-monthly-saved]").waitFor({ timeout: 30_000 });
  await p.waitForTimeout(1000);
  await shot("3-saved");
  const added = checks() - n0;
  ok(`R1.58 qa H3/H4 (FO-7m, ${width} px${width < 768 ? "; QA-872: below 768 px Saved checks hides the Note column" : ""}): a double click on Save writes one check; "Check saved" and Saved checks shows it with its note`,
    added === 1 && (await p.locator("[data-monthly-check]").innerText()).includes(`Bank fee pending (qa ${width})`), { added });
  await p.reload();
  await p.locator("[data-monthly-history-row]").first().waitFor({ timeout: 30_000 });
  const kept = (await p.locator("[data-monthly-check]").innerText()).includes(`Bank fee pending (qa ${width})`);
  await p.goBack(); await p.goForward();
  await p.locator("[data-monthly-check]").waitFor({ timeout: 30_000 });
  const sideways = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  await shot("4-after-reload");
  ok(`R1.58 qa H3 (FO-7m, ${width} px${width < 768 ? "; QA-872" : ""}): reload keeps the saved check; Back then Forward writes nothing more; no sideways scroll`, kept && checks() - n0 === 1 && !sideways, { kept, sideways, added: checks() - n0 });
  await ctx.close();
};
try {
  await walk(400, "2026-11-30");
  await walk(1024, "2026-11-29");
} catch (err) { ok("R1.58 qa walk finished without an exception", false, String(err).slice(0, 300)); }
await browser.close();
process.exit(summary() ? 1 : 0);
