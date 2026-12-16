// QA-1346 (b) (bulk Minor lane G; EXPERIENCE §5 plain words, one pattern): a firm template's address with a wrong id read
// "No such template · No such template." (the title, then the API's same sentence). Expected: the other pages' pattern,
// "Template not found" with one sentence and the way back (← All templates). Each line a pass and a fail, as the firm's
// Owner in a browser at 1440 px, on an isolated copy (never :4400). No model call, US$0. From prototype/:
//   zsh studio/tools/isolated.sh mg1346 4443 start --ttl 30 PLATFORM_IDENTITY=local AI_LIVE=off && tsx studio/tests/check_minor_g_template_missing.ts 4443 xr_studio_mg1346
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2]), DBNAME = process.argv[3] ?? "";
if (!PORT || !/^xr_studio_[a-z0-9_]+$/.test(DBNAME)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
await db.$disconnect();
const ownerEmail = sql(`select email from platform_staff where actor_id = 'user-R'`);
const session = await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: ownerEmail, secondStep: true }) })).json() as { token?: string };
if (!session.token) { console.error("STOP  setup: the local sign-in is missing (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }

const browser = await chromium.launch(launchLib.chromiumOptions());
let failed = 0;
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((tok) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: tok, expiresAt: Date.now() + 3_600_000 })), session.token);
  const p = await ctx.newPage();
  const errors: string[] = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(`${BASE}/platform/templates/00000000-0000-4000-8000-000000001346`);
  const box = p.locator("[data-template-error]").first();
  await box.waitFor({ timeout: 30_000 }).catch(() => undefined);
  const notice = (await p.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ");
  ok("QA-1346 (b) fail: a wrong template id → \"Template not found\" and one sentence, never \"No such template\" twice",
    /Template not found/.test(notice) && !/No such template/.test(notice) && /There is no template at this address, or it is not one of your firm's\./.test(notice), notice.slice(0, 300));
  const backLink = p.locator("[data-templates-back]");
  ok("QA-1346 (b) pass: the way back is there (← All templates, to /platform/templates)", await backLink.count() === 1 && await backLink.getAttribute("href") === "/platform/templates");
  ok("QA-1346 (b) pass: no script error on the page", errors.length === 0, errors.slice(0, 3));
} catch (e) {
  failed++; console.log(`FAIL  QA-1346 (b) stopped: ${(e as Error).stack?.slice(0, 600)}`);
} finally {
  await browser.close();
}
process.exit(summary() || failed ? 1 : 0);
