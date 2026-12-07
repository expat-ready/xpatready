// QA-905 (qa capability R1.98, 6 Dec, main bf5a63b105): R1.98 clause 2 as narrowed by P-916, "employer and contacts carry
// onto the case". Run right after tests/journeys/j_98.ts on the same isolated copy (it reads the newest won COMPANY client
// j_98 made). As the Owner, by screens: the won company's client page names the company AND its contacts, and a case can be
// opened from it ("Open the case"); the opened case shows the employer and its contact. Fails today at C2 (no contact on the
// client page) and C3 (no program, so no case opens). Sample rows only; US$0, no model call. From prototype/:
//   zsh studio/tools/isolated.sh qa905 4479 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa905 4479 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_98.ts qa905 4479 && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa905_corporate_case_carry.ts 4479 xr_studio_qa905
import { chromium } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2] ?? 4479), DB = process.argv[3] ?? "xr_studio_qa905", BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DB);
const sql = (q: string) => rawSql(q).split("\n").map((l) => l.trim()).find((l) => l && !/^(BEGIN|COMMIT|ROLLBACK)$/.test(l)) ?? "";
const id = sql(`select id from case_client where display_kind = 'COMPANY' and prospect_id is not null order by created_at desc limit 1`);
const contactId = sql(`select contact->>'contactPersonId' from case_client where id = '${id}'`);
const company = sql(`select display_name from case_client where id = '${id}'`);
const contacts = sql(`select string_agg(given_names, '|') from fo_person where id in (select person_id from fo_company_contact c join case_client k on k.fo_company_id = c.company_id where k.id = '${id}' and c.valid_to is null)`).split("|").filter(Boolean);
ok("QA-905 C1 setup: j_98 left a won COMPANY client with a contact on file", !!id && !!contactId, { id, contactId, contacts });
const email = sql(`select email from platform_staff where actor_id = 'user-R'`);
const si = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) });
const tok = ((await si.json()) as { token?: string }).token;
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), tok);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/clients/${id}`);
  await p.waitForTimeout(2500);
  const text = (await p.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ");
  const shown = contacts.filter((n) => text.includes(n));
  ok("QA-905 C2 (P-916 clause 2): the won company's client page names the company and its contacts",
    text.includes(company) && contacts.length > 0 && shown.length === contacts.length, { company, contacts, shown, page: text.slice(0, 400) });
  const open = p.locator("[data-open-case]");
  const canOpen = (await open.count()) > 0 && await open.isEnabled();
  ok("QA-905 C3 (P-916 clause 2): a case can be opened from the won company (Open the case)", canOpen,
    { blocked: await p.locator("[data-offer-blocked]").innerText().catch(() => null) });
  if (canOpen) {
    await open.click();
    await p.waitForURL(/\/cases\//, { timeout: 15_000 }).catch(() => undefined);
    await p.waitForTimeout(2500);
    const c = (await p.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ");
    ok("QA-905 C4 (P-916 clause 2): the opened case shows the employer and its contact", c.includes(company) && contacts.some((n) => c.includes(n)), { url: p.url(), page: c.slice(0, 400) });
  } else ok("QA-905 C4 (P-916 clause 2): the opened case shows the employer and its contact", false, "no case could be opened (C3)");
  await ctx.close();
} finally { await browser.close().catch(() => undefined); }
process.exit(summary() ? 1 : 0);
