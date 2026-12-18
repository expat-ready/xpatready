// QA-RETEST-FILM1-B round 3 (qa, 18 Dec; item R1.80): the parts of QA-393 and QA-1423 that #7751 left (they sit in
// runtime/cases.tsx). Walked by screens at 1440 and 390 px, a shot at each, each line the row's own Expected. FAILs today
// where the row is still open; passes when fixed.
//   QA-393 (b) case not found: /cases/<a uuid that names no case> as the case officer has a heading (h1 or h2)
//   QA-393 (b) the case page as Client A has a heading; (c) its words do not say only "the case officer"
//   QA-1423 Cases: with the list's read answering 500, the page shows plain words (no "500", no "Internal Server Error")
//           and a Try again that reads the list again
// Configured checkpoint (loaded here if the copy has no case). Sample data, live AI off, US$0. An isolated copy only.
//   zsh tools/isolated.sh qa_rbc 4479 start --ttl 45 AI_LIVE=off && npx tsx tests/qa/check_qa393_qa1423_left_parts.ts 4479 <shots dir>
import { request } from "node:http";
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = process.argv[2] ?? "4479", SHOTS = process.argv[3] ?? "/tmp/qa393-shots", BASE = `http://localhost:${PORT}`;
mkdirSync(SHOTS, { recursive: true });
const results: boolean[] = [];
const ok = (name: string, pass: boolean, detail: unknown = "") => { results.push(pass); console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail === "" ? "" : ` — ${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 300)}`}`); };
const call = (method: string, path: string, body?: unknown, actor = "user-O") => new Promise<{ status: number; body: unknown }>((done) => {
  const data = body === undefined ? "" : JSON.stringify(body);
  const rq = request({ host: "localhost", port: PORT, path: `/api${path}`, method, headers: { "x-actor": actor, "content-type": "application/json", "content-length": Buffer.byteLength(data) } }, (r) => {
    let t = ""; r.setEncoding("utf8"); r.on("data", (c) => (t += c)); r.on("end", () => { let b = null; try { b = JSON.parse(t); } catch { /* not JSON */ } done({ status: r.statusCode ?? 0, body: b }); });
  });
  rq.on("error", (e) => done({ status: 0, body: { detail: e.message } })); if (data) rq.write(data); rq.end();
});
const heading = (p: Page) => p.locator("main h1, main h2, h1").first();
const headingText = async (p: Page) => ((await heading(p).count()) ? (await heading(p).innerText()).trim() : "");

(async () => {
  const caseIds = async () => { const b = (await call("GET", "/runtime/cases")).body as { cases?: { id?: string; caseId?: string }[] } | { id?: string; caseId?: string }[] | null; const rows = Array.isArray(b) ? b : b?.cases ?? []; return rows.map((c) => c.id ?? c.caseId).filter(Boolean) as string[]; };
  if (!(await caseIds()).length) {
    await call("POST", "/demo/reset", { confirm: "RESET" }, "user-A");
    const l = await call("POST", "/demo/load", { sample: "configured" }, "user-A");
    if (l.status >= 300) { console.error("STOP  the configured checkpoint did not load", l.status); process.exit(2); }
  }
  const id = (await caseIds())[0];
  if (!id) { console.error("STOP  no case on the copy"); process.exit(2); }
  const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  for (const width of [1440, 390]) {
    const W = `${width} px`;
    const as = async (actor: string) => { const c = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 844 } }); await c.addInitScript((a) => { localStorage.setItem("xr-actor", a); }, actor); return c; };
    try {
      // QA-393 (b): case not found, as the case officer.
      let ctx = await as("user-O"); let p = await ctx.newPage();
      await p.goto(`${BASE}/cases/00000000-0000-4000-8000-000000000000`, { waitUntil: "networkidle" });
      await p.waitForTimeout(1500);
      const nf = await headingText(p); await p.screenshot({ path: `${SHOTS}/qa393-case-not-found-${width}.png` });
      ok(`QA-393 (b) (${W}): a case address that names no case has a heading`, nf !== "", nf || (await p.locator("main").innerText()).slice(0, 160));
      // QA-1423: Cases with the list's read answering 500.
      let fail = true;
      await p.route(/\/api\/runtime\/cases(\?.*)?$/, (r) => fail ? r.fulfill({ status: 500, contentType: "application/problem+json", body: JSON.stringify({ title: "Internal Server Error", status: 500 }) }) : r.continue());
      await p.goto(`${BASE}/cases`, { waitUntil: "networkidle" });
      await p.waitForTimeout(2500);
      const words = await p.locator("main").innerText(); await p.screenshot({ path: `${SHOTS}/qa1423-cases-500-${width}.png` });
      ok(`QA-1423 (${W}): Cases with a failed read shows plain words, never "500" or "Internal Server Error"`, !/\b500\b|Internal Server Error/.test(words), words.slice(0, 200));
      const retry = p.getByRole("button", { name: /Try again/i });
      ok(`QA-1423 (${W}): Cases with a failed read offers Try again`, (await retry.count()) > 0);
      if (await retry.count()) { fail = false; await retry.first().click(); await p.locator("a[href^='/cases/']").first().waitFor({ timeout: 15000 }).catch(() => undefined); ok(`QA-1423 (${W}): Try again loads the list`, (await p.locator("a[href^='/cases/']").count()) > 0); }
      await ctx.close();
      // QA-393 (b), (c): the case page as Client A.
      ctx = await as("user-P"); p = await ctx.newPage();
      await p.goto(`${BASE}/cases/${id}`, { waitUntil: "networkidle" });
      await p.waitForTimeout(1500);
      const ca = await headingText(p); const caWords = await p.locator("main").innerText(); await p.screenshot({ path: `${SHOTS}/qa393-case-as-client-${width}.png` });
      ok(`QA-393 (b) (${W}): the case page as Client A has a heading`, ca !== "", ca || caWords.slice(0, 160));
      ok(`QA-393 (c) (${W}): Client A's page does not say it is only for "the case officer" (the representative works the case too)`, !/This page is for the case officer/.test(caWords), caWords.slice(0, 160));
      await ctx.close();
    } catch (e) { ok(`(${W}) the walk ran to the end`, false, String((e as Error)?.message ?? e)); }
  }
  await browser.close();
  const failed = results.filter((x) => !x).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
