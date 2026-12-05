// qa screen check, R1.87 (qa 12, 1 Dec; after #3675, AUD-3b part 1, merged): the firm sees our support session's read,
// with its reason, on its own Activity log page (AUD-4s), by screens, at 400, 1024 and 1440 px, keyboard only, axe.
//   S1 our Platform Owner (SQL stand-in, as the probe and j_93) starts a support session into firm A with a reason and
//      reads firm A's health inside it (API: our console has no support-session screen; PF-6sb is not built).
//   S2 firm A's Owner opens My account › Activity log, presses "ExpatReady staff access": the line shows, marked
//      "Support session"; opened from its When cell by keyboard, it says who (ExpatReady staff) and the raw detail holds
//      the session id and the reason, exactly as entered.
//   S3 firm B's Owner, same filter: no line of it.
//   S4 400, 1024, 1440 px: no sideways scroll, no WCAG 2.2 A/AA violation (axe), no page error; a screenshot each.
// Run from prototype/ (never :4400):
//   zsh studio/tools/isolated.sh r187s 4478 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh r187s 4478 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/screen_r187_support_line.ts r187s 4478 [shots-dir]
import "reflect-metadata";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [NAME, PORT, SHOTS] = [process.argv[2] ?? "r187s", Number(process.argv[3] ?? 4478), process.argv[4] ?? ""];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL, options: "-c TimeZone=UTC" }) });
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the journeys do
type Ans = { status: number; body: any };
const j = async (method: string, path: string, body?: unknown, token?: string, extra: Record<string, string> = {}): Promise<Ans> => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), ...extra }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: b };
};
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
try {
  await seedSampleFirms(db);
  await seedSampleFirmsFrontOffice(db);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`);
  const emailOf = (actor: string) => sql(`select email from platform_staff where actor_id = '${actor}'`);
  const firmSignIn = async (firmKey: string, email: string) => String((await j("POST", "/api/platform/session/local", { firmKey, email, secondStep: true })).body?.token ?? "");
  const ourEmail = `ops.${run}@expatready.example.com`;
  const ourId = sql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), '${ourEmail}', 'Platform Owner ${run} (Sample)') returning id)
    insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, 'platform-owner' from s returning staff_id`);
  const ourTok = String((await j("POST", "/api/system/session/local", { email: ourEmail, secondStep: true })).body?.token ?? "");
  const REASON = `Sample: ticket 42, the firm cannot see its invoices (R1.87 ${run})`;
  const sess = await j("POST", `/api/system/firms/${A}/support-sessions`, { reason: REASON }, ourTok);
  const S = typeof sess.body === "object" ? String(sess.body?.id ?? "") : "";
  const t7 = sql(`select clock_timestamp()::text`);
  const read = S ? await j("GET", `/api/system/firms/${A}`, undefined, ourTok, { "x-support-session": S }) : { status: 0, body: null };
  const lineId = sql(`select coalesce((select id::text from audit_event where firm_id = '${A}' and action = 'platform.system.firm_read' and support_session_id::text = '${S || "-"}' and at >= '${t7}' order by at desc limit 1), '')`);
  ok("R1.87 S1 (AUD-3b part 1): our Platform Owner starts a support session into firm A with a reason (201) and reads firm A inside it (200); one line on firm A's trail carries the session", sess.status === 201 && read.status === 200 && !!lineId && !!ourId, { start: sess.status, read: read.status, lineId });

  const open = async (token: string, width: number): Promise<Page> => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
    await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), token);
    const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(`${width}: ${String(e)}`));
    await p.goto(`${BASE}/platform/activity-log`);
    const f = p.getByRole("button", { name: /ExpatReady staff access/i });
    await f.waitFor({ timeout: 15_000 }); await f.click();
    return p;
  };
  const tA = await firmSignIn("sample-firm", emailOf("user-R")), tB = await firmSignIn("sample-solo", emailOf("user-S"));
  for (const width of [400, 1024, 1440]) {
    const p = await open(tA, width);
    const row = p.locator(`[data-audit-line="${lineId}"]`);
    const shown = await row.waitFor({ timeout: 10_000 }).then(() => true, () => false);
    const pill = shown && width >= 640 ? await row.getByText("Support session").isVisible() : shown;
    // Keyboard: focus the When cell's button and press Enter (no mouse).
    if (shown) { await p.locator(`[data-audit-when="${lineId}"]`).focus(); await p.keyboard.press("Enter"); }
    const opened = p.locator(`#audit-open-${lineId}`);
    const isOpen = shown && await opened.waitFor({ timeout: 5_000 }).then(() => true, () => false);
    if (isOpen) { await opened.locator("[data-audit-raw] summary").focus(); await p.keyboard.press("Enter"); }
    const txt = isOpen ? await opened.innerText() : "";
    ok(`R1.87 S2 at ${width} px: firm A's Owner sees our in-session read under "ExpatReady staff access"${width >= 640 ? ", marked Support session" : ""}; opened by keyboard it names ExpatReady staff, and its raw detail holds the session id and the reason as entered`,
      shown && pill && isOpen && /ExpatReady/i.test(txt) && txt.includes(S) && txt.includes(REASON), { shown, pill, isOpen, who: /ExpatReady/i.test(txt), session: txt.includes(S), reason: txt.includes(REASON) });
    const sideways = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    const v = (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations;
    ok(`R1.87 S4 at ${width} px: no sideways scroll, no WCAG 2.2 A/AA violation (axe)`, !sideways && v.length === 0, { sideways, axe: v.map((x) => x.id) });
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/r187-firmA-activity-log-${width}.png`, fullPage: true });
    await p.context().close();
  }
  const pB = await open(tB, 1440);
  await pB.waitForTimeout(1500);
  ok("R1.87 S3: firm B's Owner, the same filter, sees no line of firm A's support session", (await pB.locator(`[data-audit-line="${lineId}"]`).count()) === 0 && !(await pB.content()).includes(REASON));
  await pB.context().close();
  ok("R1.87 S4: no page error", errors.length === 0, errors.slice(0, 3));
} finally {
  await browser.close(); await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
