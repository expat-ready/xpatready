// qa capability R1.118 (6 Dec, after #5200: PF-118 part 2 + QA-871's Internal (Sample) plan): our Platform Owner's walk by
// screens (the console's Firms, Business and Integrations pages at 400, 1024 and 1440 px) and underneath (the demo firm on
// the Internal plan can be marked; the Business page is still part 3's placeholder; the status line for the nightly job).
// Sample staff only; live AI off; US$0, no model call. Never :4400.
//   zsh studio/tools/isolated.sh qa118b 4472 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local \
//     && trap 'zsh studio/tools/isolated.sh qa118b 4472 stop' EXIT && tsx studio/tests/qa/qa_r118_part2_walk.ts 4472 [shots-dir]
// Chromium starts by the shared rule, chromiumOptions() (LR-183); PW_CHROMIUM, when set, is kept as its executablePath.
// Lines tagged "part 3" fail until PF-118 part 3 (Business and Usage tabs, the audited CSV, the Demo badge) merges.
import { chromium } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const port = process.argv[2] ?? "4472";
const shots = process.argv[3];
const base = `http://127.0.0.1:${port}`;
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`); };
const call = async (method: string, path: string, token?: string, body?: unknown) => {
  const h: Record<string, string> = { "content-type": "application/json", "user-agent": "qa-r118b/1" };
  if (token) h.authorization = `Bearer ${token}`;
  const r = await fetch(base + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a probe reads any reply
  return { status: r.status, body: b as any };
};
const OWNER = "ops.sample@expatready.example.com";
const OT = (await call("POST", "/api/system/session/local", undefined, { email: OWNER, secondStep: true })).body.token as string;

// Underneath: QA-871, the demo firm on the Internal (Sample) plan.
const list = await call("GET", "/api/system/firms", OT);
const rows: { id: string; name?: string; demo: boolean; plan?: unknown }[] = Array.isArray(list.body) ? list.body : list.body.firms ?? list.body.items ?? list.body.rows ?? [];
ok("QA-871: our firms list has three Sample firms, none marked on a fresh copy", list.status === 200 && rows.length >= 3 && rows.every((f) => f.demo === false), rows.map((f) => f.name));
const tries = await Promise.all(rows.map((f) => call("POST", `/api/system/firms/${f.id}/demo`, OT, { reason: "qa R1.118: नमूना demo firm — our sales demo" })));
const marked = rows.filter((_, i) => tries[i].status === 200 && tries[i].body.demo === true);
ok("QA-871 (SA-2-40): exactly one firm (the Internal plan one) can be marked Demo; the paid ones are refused 409 in words", marked.length === 1 && tries.filter((t) => t.status === 409 && t.body.code === "DEMO_NEEDS_INTERNAL_PLAN").length === rows.length - 1, tries.map((t) => [t.status, t.body.code]));
const again = marked[0] ? await call("POST", `/api/system/firms/${marked[0].id}/demo`, OT, { reason: "again" }) : { status: 0, body: {} };
ok("marking it twice is refused 409 in words, not 500", again.status === 409 && typeof again.body.detail === "string", [again.status, again.body.code]);
const after = await call("GET", "/api/system/firms", OT);
const afterRows: { id: string; demo: boolean }[] = Array.isArray(after.body) ? after.body : after.body.firms ?? after.body.items ?? after.body.rows ?? [];
ok("the list reads demo true for it after a reload", marked[0] && afterRows.find((f) => f.id === marked[0].id)?.demo === true);

// Underneath: part 3's read and CSV are not on main.
const read = await call("GET", "/api/system/analytics", OT), csv = await call("GET", "/api/system/analytics/export.csv", OT);
ok("part 3: the Business page's read answers 200 for the Platform Owner", read.status === 200, read.status);
ok("part 3: the CSV downloads", csv.status === 200, csv.status);

// Screens.
const browser = await chromium.launch(launchLib.chromiumOptions(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}));
try {
for (const width of [400, 1024, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.goto(`${base}/system/firms`);
  await page.getByLabel("Work email").fill(OWNER);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("heading", { level: 1 }).first().waitFor();
  await page.waitForLoadState("networkidle");
  const firmsText = await page.locator("main").innerText().catch(() => "");
  ok(`${width}px: Firms lists the demo firm (Sample)`, /demo/i.test(firmsText), firmsText.slice(0, 200));
  ok(`${width}px part 3: the marked firm shows a Demo badge on our firms list`, (await page.locator("[data-demo-badge], :text-is('Demo')").count()) > 0);
  if (shots) await page.screenshot({ path: `${shots}/firms-${width}.png`, fullPage: true });
  await page.goto(`${base}/system/analytics`);
  await page.waitForLoadState("networkidle");
  const biz = await page.locator("main").innerText().catch(() => "");
  if (shots) await page.screenshot({ path: `${shots}/business-${width}.png`, fullPage: true });
  ok(`${width}px part 3: Business shows this month, last month and "numbers as of"`, /numbers as of/i.test(biz) && /last month/i.test(biz), biz.slice(0, 160));
  await page.goto(`${base}/system/integrations`);
  await page.getByText("Nightly Business numbers").first().waitFor({ timeout: 10000 }).catch(() => undefined);
  const integ = await page.locator("main").innerText().catch(() => "");
  if (shots) await page.screenshot({ path: `${shots}/integrations-${width}.png`, fullPage: true });
  ok(`${width}px (SA-9-13): Integrations lists "Nightly Business numbers"`, integ.includes("Nightly Business numbers"), integ.slice(0, 200));
  await page.close();
}
} finally {
  await browser.close();
  for (const f of marked) await call("POST", `/api/system/firms/${f.id}/demo/clear`, OT, { reason: "qa cleanup" });
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
