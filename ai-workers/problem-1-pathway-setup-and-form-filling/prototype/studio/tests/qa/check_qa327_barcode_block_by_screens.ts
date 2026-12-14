// QA-327 re-read (qa lane, 14 Dec 2026; C7.6; P-144, P-237): by screens, on the configured checkpoint, a barcode form
// switched to Paper (founder Q3, P-380; Sample) with no validated copy read back is a block on the filing's readiness
// panel ("Blocks: fix it", naming the form), offers no "Pass with a reason", and Ready to file is refused naming it; the
// server refuses a pass on it (409, nothing recorded). The switch to Paper is set-up (C11.6's own step, not under test),
// as in acceptance/C7.6.test.ts. Synthetic data only; no model call (US$0). 1440 px, headless.
//   zsh studio/tools/isolated.sh qa_327 4475 start && tsx studio/tests/qa/check_qa327_barcode_block_by_screens.ts 4475 xr_studio_qa_327
import { request } from "node:http";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { PORT, call, expectedFor, filingOf, firms, itemsOf, needVisitorVisa, openCase, prepare, readinessOf, sql, yearsAgo } from "../../acceptance/lib/m3.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.QA_SHOTS ?? join(import.meta.dirname, "..", "..", "var", "qa327-shots"); mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
type Line = { code: string; key: string; words: string; severity: string };

const post = (path: string, body: unknown) => new Promise<{ status: number; body: { detail?: string } | null }>((done) => {
  const data = JSON.stringify(body);
  const rq = request({ host: "127.0.0.1", port: PORT, path: `/api${path}`, method: "POST", timeout: 1_200_000, headers: { "content-type": "application/json", "x-actor": "user-A", "content-length": Buffer.byteLength(data) } }, (r) => {
    let t = ""; r.setEncoding("utf8"); r.on("data", (c) => (t += c)); r.on("end", () => { let b = null; try { b = JSON.parse(t); } catch { /* not JSON */ } done({ status: r.statusCode ?? 0, body: b }); });
  });
  rq.on("timeout", () => rq.destroy(new Error("no answer in 20 minutes"))); rq.on("error", (e) => done({ status: 0, body: { detail: e.message } })); rq.end(data);
});
const reset = await post("/demo/reset", { confirm: "RESET" });
const load = reset.status < 300 ? await post("/demo/load", { sample: "configured" }) : reset;
if (load.status >= 300) { console.log(`STOP  the configured checkpoint did not load: ${load.status} ${load.body?.detail ?? ""}`); process.exit(2); }
ok("setup: Demo › Load the configured checkpoint (after Reset)", true);

const vv = needVisitorVisa();
const f = await firms();
const officer = f.officer ?? "user-O";
const c = await openCase(vv, [{ role: "principal", name: "Sample Client A", dob: yearsAgo(40) }], { representative: f.rep, caseOfficers: [officer] });
const P = c.subjects["Sample Client A"];
const e = (await expectedFor(c.id))?.["Sample Client A"], line = [...(e?.forms ?? []), ...(e?.waiting ?? [])].find((l) => l.barcode);
const BC = line?.form;
ok("setup: the case has a barcode form for Client A (C1's own line)", !!BC, e);
let q = (await prepare(c.id, officer)).p;
if (line?.channel === "ONLINE") {
  const it = itemsOf(q, P, BC!)[0];
  const r = await call("PATCH", `/runtime/items/${it?.id}/channel`, { channel: "PAPER", reason: "Cannot apply online: accommodation (Sample)", version: q?.version }, officer);
  ok(`setup: ${BC} switched to Paper for Client A with a written reason (C11.6's step, not under test)`, r.status === 200, r.body);
  q = (await prepare(c.id, officer)).p;
}
const fid = filingOf(q, P)?.id ?? "";
const channel = BC ? itemsOf(q, P, BC)[0]?.channel : undefined;
ok(`setup: ${BC} is on Paper`, channel === "PAPER", channel);
const rd = readinessOf(q, fid) as unknown as { blocks: Line[]; warns: Line[] } | null;
const blk = rd?.blocks.find((b) => b.code === "barcode_not_validated");
ok(`underneath: /prepare has a block barcode_not_validated naming ${BC}`, !!blk && !!BC && blk.words.includes(BC), rd?.blocks);

const b = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
const p = await ctx.newPage(); const errs: string[] = [];
p.on("pageerror", (x) => errs.push(x.message));
await p.goto(BASE); await p.evaluate((a) => localStorage.setItem("xr-actor", a), officer);
await p.goto(`${BASE}/cases/${c.id}`);
const filing = p.locator(`[data-readiness] [data-readiness-filing="${fid}"]`);
await filing.waitFor({ timeout: 60_000 });
await p.waitForFunction(() => !document.querySelector('[aria-busy="true"]') && !document.querySelector(".animate-spin"), null, { timeout: 30_000 }); await p.waitForTimeout(300);
await filing.scrollIntoViewIfNeeded(); await p.screenshot({ path: join(SHOTS, "01-readiness-barcode-block-1440.png") });
const blockTag = filing.getByText("Blocks: fix it").first();
if (await blockTag.count()) { await blockTag.scrollIntoViewIfNeeded(); await p.mouse.wheel(0, -200); await p.waitForTimeout(200); await p.screenshot({ path: join(SHOTS, "01b-barcode-block-line-1440.png") }); }
const text = (await filing.innerText()).replace(/\s+/g, " ");
ok(`screen: the readiness panel shows "Blocks: fix it" and names ${BC}`, /Blocks: fix it/.test(text) && !!BC && text.includes(BC), text.slice(0, 600));
const passLabels = await filing.getByRole("button", { name: /^Pass with a reason/ }).evaluateAll((els) => els.map((x) => x.getAttribute("aria-label") ?? ""));
ok(`screen: no "Pass with a reason" button on the barcode block (${passLabels.length} on other lines)`, !passLabels.some((l) => !!BC && l.includes(BC) && /valid/i.test(l)), passLabels);
const ready = filing.getByRole("button", { name: "Ready to file" });
if (await ready.count()) {
  await ready.first().click(); await p.waitForTimeout(1500);
  await p.screenshot({ path: join(SHOTS, "02-ready-to-file-refused-1440.png") });
  const after = (await filing.innerText()).replace(/\s+/g, " ");
  const st = (await prepare(c.id, officer)).p, fl = filingOf(st, P);
  ok(`screen: pressing Ready to file is refused and the filing stays not ready (${fl?.status})`, String(fl?.status).toLowerCase() !== "ready_to_file" && !!BC && after.includes(BC), after.slice(0, 400));
} else ok("screen: Ready to file is not offered while the block stands", true);
const r = await call("POST", `/runtime/filings/${fid}/warnings/barcode_not_validated/pass`, { reason: "Validated outside the case (qa probe, Sample)" }, officer);
ok("underneath: a pass on the barcode block is refused (409) and nothing is recorded", r.status === 409 && Number(sql(`select count(*) from readiness_pass where filing_id='${fid}'`) ?? 0) === 0, r.status);
ok("no page error", errs.length === 0, errs);
await b.close();
console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
