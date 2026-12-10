// qa after-merge 10 Dec (IR-2b, #5864): qa's own probe, beside the builder's check_ir2b_realistic_names_browser.ts.
// 1. The reset's staff rename leaves an audit line with the old and new names, and a second reset renames nothing more
//    (idempotent). 2. After Demo › Load the finished story, no staff name or case person holds a "(Sample)" suffix in the
//    database. 3. A wider headless walk than screens 3-10 (pages a demo viewer may open) lists any "(Sample)" suffix left,
//    for the report (not a pass/fail on IR-2b's scope, which is screens 3-10).
// Sample values; live AI off, US$0.
//   zsh studio/tools/isolated.sh qa_x 4471 start PLATFORM_IDENTITY=local && tsx studio/tests/qa/check_qa_ir2b_wide.ts 4471 xr_studio_qa_x
import "reflect-metadata";
import { createRequire } from "node:module";
import { chromium } from "playwright";
import { client, recorder } from "../runtime/api.ts";
const launchLib = createRequire(import.meta.url)("../../acceptance/lib/launch-options.cjs") as { chromiumOptions: () => Parameters<typeof chromium.launch>[0] };

const PORT = Number(process.argv[2]), DBNAME = process.argv[3] ?? "";
if (!PORT || PORT === 4400 || !/^xr_studio_[a-z0-9_]+$/.test(DBNAME) || DBNAME === "xr_studio_demo") { console.log("usage: <isolated port> <xr_studio_name>; never the demo"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql, until } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const hdr = { "content-type": "application/json", "x-actor": "user-A" };
const reset = () => fetch(`${BASE}/api/demo/reset`, { method: "POST", headers: hdr, body: JSON.stringify({ confirm: "RESET" }) });
const name = (a: string) => sql(`select display_name from platform_staff where actor_id = '${a}'`);
const renamed = () => Number(sql(`select count(*) from audit_event where action = 'platform.staff.renamed'`));

// 1. audit line content and idempotency
await reset();
sql(`update platform_staff set display_name = 'Solo representative (Sample)' where actor_id = 'user-S' returning id`);
const before = renamed();
const r1 = await reset();
const line = sql(`select actor || ' | ' || coalesce(detail::text,'') from audit_event where action = 'platform.staff.renamed' order by at desc limit 1`);
ok("QA IR-2b: the reset renames the solo firm's Sample representative (user-S) to Hannah Lindqvist", r1.status < 300 && name("user-S") === "Hannah Lindqvist", { S: name("user-S") });
ok("QA IR-2b: exactly one new audit line for it, actor system:demo-reset, old and new names on it", renamed() === before + 1 && /system:demo-reset/.test(line) && /Solo representative \(Sample\)/.test(line) && /Hannah Lindqvist/.test(line), { line, n: renamed() - before });
const n2 = renamed();
const r2 = await reset();
ok("QA IR-2b: a second reset renames nothing more (idempotent) and the names stay", r2.status < 300 && renamed() === n2 && name("user-R") === "Elena Marchetti" && name("user-O") === "Jordan Reyes" && name("user-S") === "Hannah Lindqvist", { added: renamed() - n2 });

// 2. the finished story's data
const started = await fetch(`${BASE}/api/demo/checkpoints/finished-story`, { method: "POST", headers: hdr, body: JSON.stringify({ confirm: "RESET" }) });
let state = "";
await until(async () => { state = ((await (await fetch(`${BASE}/api/demo/status`, { headers: hdr })).json()) as { story?: { state?: string } }).story?.state ?? ""; return state === "done" || state === "failed"; }, 420_000);
ok("QA IR-2b setup: the finished story loads", started.status === 202 && state === "done", { state });
const staffLeft = rawSql(`select actor_id || ' ' || display_name from platform_staff where display_name like '%(Sample)%'`).trim();
ok("QA IR-2b: no staff display name holds \"(Sample)\" after the story", staffLeft === "", staffLeft);
const subjLeft = rawSql(`select s.label from answer_subject s join case_participant p on p.subject_id = s.id join runtime_case c on c.id = p.case_id where c.reference like 'SAMPLE-%' and s.label like '%(Sample)%'`).trim();
ok("QA IR-2b: no Sample case's person holds \"(Sample)\"", subjLeft === "", subjLeft);

// 3. a wider walk (report only)
const [, email] = sql(`select id || '|' || email from platform_staff where actor_id = 'user-R'`).split("|");
const session = await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) })).json() as { token?: string };
const caseId = sql(`select coalesce((select id::text from runtime_case where reference = 'SAMPLE-VV-FAMILY-1' limit 1), '')`);
const browser = await chromium.launch(launchLib.chromiumOptions());
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), session.token ?? "");
const page = await ctx.newPage();
const errors: string[] = []; page.on("pageerror", (e) => errors.push(`${page.url()}: ${e.message}`));
const LEFT = [/Letter of invitation \(Sample\)/g, /\bTeam \(Sample\)/g];
const PAGES = ["/home", "/tasks", "/inbox", "/activity", "/clients", "/cases", `/cases/${caseId}?tab=documents`, `/cases/${caseId}?tab=money`, `/cases/${caseId}?tab=activity`,
  "/front-office/bookings", "/front-office/settings/booking-types", "/platform/team", "/platform/activity-log", "/platform/firm-profile", "/money/invoices", "/money/payments", "/review", "/account", "/book/sample-firm"];
const found: Record<string, string[]> = {};
for (const p of PAGES) {
  await page.goto(`${BASE}${p}`).catch(() => undefined);
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await page.waitForTimeout(800);
  const text = LEFT.reduce((t, r) => t.replace(r, ""), await page.evaluate(() => document.body.innerText));
  const m = [...new Set(text.match(/[^\s:·,]+(?: [^\s:·,(]+)? \(Sample\)/g) ?? [])];
  if (m.length) found[p] = m;
}
console.log("INFO  wider walk, \"(Sample)\" suffixes left (outside IR-2b's screens 3-10 unless named there):", JSON.stringify(found, null, 1));
console.log("INFO  page errors on the wider walk:", JSON.stringify(errors.slice(0, 10)));
await browser.close();
process.exit(summary() ? 1 : 0);
