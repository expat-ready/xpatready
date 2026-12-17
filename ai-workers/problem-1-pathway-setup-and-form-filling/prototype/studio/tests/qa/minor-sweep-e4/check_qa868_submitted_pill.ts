// QA-868 (minor sweep E4): a submitted case's header must not read "Not ready · 55 %". On an isolated copy with the
// configured checkpoint, the family case SAMPLE-VV-FAMILY-1: (1) one filing recorded as submitted -> the case figure names
// only a filing not yet submitted; (2) every filing submitted -> /prepare's case_figure is null and the case page shows no
// readiness pill (no data-case-figure, no "Not ready"), the Overview says "All applications submitted". Fails while the
// case figure counts submitted filings. Status is set to SUBMITTED in SQL (the field /prepare reads). No model call (US$0).
//   zsh studio/tools/isolated.sh qa_e4a 4471 start AI_LIVE=off PLATFORM_IDENTITY=local && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/minor-sweep-e4/check_qa868_submitted_pill.ts 4471 xr_studio_qa_e4a
import { request } from "node:http";
import { chromium } from "playwright";
import { PORT, call, sql } from "../../../acceptance/lib/m3.ts";
import launchLib from "../../../acceptance/lib/launch-options.cjs";

const BASE = `http://localhost:${PORT}`;
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const post = (path: string, body: unknown) => new Promise<{ status: number }>((done) => {
  const data = JSON.stringify(body);
  const rq = request({ host: "127.0.0.1", port: PORT, path: `/api${path}`, method: "POST", timeout: 1_200_000, headers: { "content-type": "application/json", "x-actor": "user-A", "content-length": Buffer.byteLength(data) } }, (r) => { r.resume(); r.on("end", () => done({ status: r.statusCode ?? 0 })); });
  rq.on("timeout", () => rq.destroy(new Error("no answer"))); rq.on("error", () => done({ status: 0 })); rq.end(data);
});
let cases = (await call("GET", "/runtime/cases")).body?.cases ?? [];
if (!cases.some((c: { reference: string }) => c.reference === "SAMPLE-VV-FAMILY-1")) {
  const r = await post("/demo/reset", { confirm: "RESET" }), l = r.status < 300 ? await post("/demo/load", { sample: "configured" }) : r;
  if (l.status >= 300) { console.log(`STOP  the configured checkpoint did not load: ${l.status}`); process.exit(2); }
  cases = (await call("GET", "/runtime/cases")).body?.cases ?? [];
}
const c = cases.find((x: { reference: string }) => x.reference === "SAMPLE-VV-FAMILY-1");
if (!c) { console.log("STOP  no SAMPLE-VV-FAMILY-1"); process.exit(2); }
const id: string = c.id;
type Prep = { derived: boolean; figures?: { filing: string; submitted?: boolean; state: string; score: number }[]; case_figure?: { state: string; score: number; state_filing: string; score_filing: string } | null };
const prep = async () => (await call("GET", `/runtime/cases/${id}/prepare`)).body as Prep;
const p0 = await prep();
const figs = p0.figures ?? [];
ok("setup: the case has at least two filings with figures and a case figure, none submitted", figs.length >= 2 && !!p0.case_figure && figs.every((f) => !f.submitted), { n: figs.length, cf: p0.case_figure });
// (1) the lowest filing (by score) recorded as submitted
const low = p0.case_figure!.score_filing;
sql(`update filing set status = 'SUBMITTED' where id = '${low}'`);
const p1 = await prep();
const sub1 = (p1.figures ?? []).find((f) => f.filing === low);
ok("QA-868 part: with one filing submitted, the case figure names only filings not yet submitted", !!sub1?.submitted && !!p1.case_figure && p1.case_figure.state_filing !== low && p1.case_figure.score_filing !== low, { sub1, cf: p1.case_figure });
// (2) every filing submitted
sql(`update filing set status = 'SUBMITTED' where case_id = '${id}' and active`);
const p2 = await prep();
ok("QA-868: every filing submitted -> /prepare's case_figure is null (no 'Not ready · n %' for a submitted case)", (p2.figures ?? []).length > 0 && (p2.figures ?? []).every((f) => f.submitted) && p2.case_figure === null, { cf: p2.case_figure, figs: p2.figures?.map((f) => [f.filing, f.submitted]) });
const b = await chromium.launch(launchLib.launchOptions({ headless: true }));
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(() => { localStorage.setItem("xr-actor", "user-O"); });
const pg = await ctx.newPage();
await pg.goto(`${BASE}/cases/${id}`);
await pg.locator("#overview").waitFor({ timeout: 60_000 });
await pg.locator("[data-overview-readiness=all-submitted], [data-overview-readiness=error], [data-case-figure]").first().waitFor({ timeout: 60_000 }).catch(() => {});
await pg.waitForTimeout(1500);
const pills = await pg.locator("[data-case-figure]").count();
const ov = (await pg.locator("#overview").innerText()).replace(/\s+/g, " ");
ok("QA-868: the case page shows no readiness pill for the submitted case (no data-case-figure, no 'Not ready' in the Overview)", pills === 0 && !/Not ready/.test(ov), { pills, ov: ov.slice(0, 300) });
ok("QA-868: the Overview says All applications submitted", /All applications submitted/.test(ov), ov.slice(0, 300));
await b.close();
console.log(`QA-868 check: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
