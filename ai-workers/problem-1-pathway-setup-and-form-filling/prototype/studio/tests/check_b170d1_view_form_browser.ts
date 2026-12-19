// B170d-1 "View form" by screens (AG-7-109, P-955 "View form first"; P-466; P-464..P-476: fail closed, say why;
// design/xfa-reuse-analysis-2026-11-11.md §4.1 row d, §4.2), on the configured checkpoint (Demo › Load the configured
// checkpoint, as the author). A single adult's Visitor visa case, its facts filled by the pack's helper, with a family name
// and a passport number of its own (Sample values) so the drawn pages can be checked against the case's facts. Copies of
// IMM 5257 (our form engine reads it) and IMM 5476 (the engine refuses it: its postal-code picture pattern) are made.
// Then, as the case officer, keyboard only, under Prepare application:
//   a filled IMM 5257 shows its pages read-only: "View form" on its copy line opens a panel, "Page 1 of 5", the case's
//   family name and date of birth drawn on page 1 and its passport number on a later page (Next and Previous by keyboard,
//   the focus staying on the button pressed; review Important 1); the drawn page is reached by Tab and scrolled by Page
//   Down and End, its frame the page's whole size (review Important 2);
//   the frame runs no script and cannot navigate (sandbox=""), the page carries default-src 'none' and no script, no
//   input, select, textarea or editable text; the copy's file is the same before and after (nothing written); Close gives
//   the focus back to "View form";
//   a form with a part the engine cannot lay out (IMM 5645) is refused with what it cannot draw, never shown partly drawn;
//   at most 2 pages draw at once and 6 wait, the rest are refused as busy, in words (breaker round 1);
//   an engine-refused form says why, never blank: IMM 5476's panel shows "This form cannot be shown here" with the engine's
//   own reason, no frame, and Download is still on its line;
//   the route's own refusals: a page that is not a whole number from 1 is refused (400), a copy that is not there is 404;
//   the adapter's rules (pure): an unreadable or unexpected engine answer is "not available", never a blank page;
//   keyboard only and axe-core (WCAG 2.2 A/AA) clean on the panel, page and refused, at 1440 and 1024 px, no sideways scroll.
// Switch off (B170D1_SWITCH=off, with engine/xfa/index.ts's viewForm set to false and the copy restarted): today's
// behaviour: GET /api/runtime/form-view answers { on: false }, the view route 404, and no copy line offers "View form";
// Download stays, and the case page loads nothing that fails (CI part 2 on 43e459579e: check_runtime_r1c).
// Sample data only; no model call (US$0); no priced button.
//   zsh studio/tools/isolated.sh scr_b170d1 4519 start && tsx studio/tests/check_b170d1_view_form_browser.ts 4519 xr_studio_scr_b170d1
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import { request } from "node:http";
import { join } from "node:path";
import { chromium, type Frame, type Page } from "playwright";
import { CLIENT, PORT, agent, answer, call, confirmAll, copyBytes, fillEverything, firms, generateCopy, needVisitorVisa, openCase, yearsAgo } from "../acceptance/lib/m3.ts";
import { engineDirectory, pageOf, xfaEngineReady } from "../engine/xfa/index.ts";
import { VIEW_RUNNING, VIEW_WAITING, ViewBusy, viewSlots, withViewSlot } from "../api/src/form-view-slots.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const BASE = `http://localhost:${PORT}`;
const OFF = process.env.B170D1_SWITCH === "off";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  B170d-1: ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
const done = () => { console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); };

// ---- the adapter's page answer (pure): never a blank page ----
ok("pass: a drawn page reads as a page, with its size in points", pageOf({ kind: "page", page: 2, pages: 5, widthPt: 612, heightPt: 792, html: "<!doctype html>" }).status === "page");
ok("fail: a page answer without its size is not available (the frame is sized to the page)", pageOf({ kind: "page", page: 2, pages: 5, html: "<!doctype html>" }).status === "not_available" && pageOf({ kind: "page", page: 2, pages: 5, widthPt: -1, heightPt: 792, html: "x" }).status === "not_available");
ok("fail: a page answer without its HTML, or past the last page, is not available, never a blank page", pageOf({ kind: "page", page: 1, pages: 5, widthPt: 612, heightPt: 792, html: "" }).status === "not_available" && pageOf({ kind: "page", page: 6, pages: 5, widthPt: 612, heightPt: 792, html: "x" }).status === "not_available");
ok("fail: a refusal is not available with the engine's own reason", (() => { const a = pageOf({ kind: "refused", code: "UNSUPPORTED_FEATURE", message: "picture pattern" }); return a.status === "not_available" && a.code === "UNSUPPORTED_FEATURE" && a.reason.includes("picture pattern"); })());
ok("fail: an unknown answer is not available", pageOf({ kind: "complete", pages: 5, barcodes: [], barcodesValidated: true }).status === "not_available" && pageOf(null).status === "not_available");

// The server's engine process reads packages/xfa-engine/dist on each request: built here when this copy has none (as
// check_b170c_xfa_adapter.ts and the engine's own CI job do).
// Review round 2 (question): a shown barcode is a placeholder by design (Adobe draws it): drawn grey; any other part the
// engine cannot lay out refuses the whole form.
const pg = { kind: "page", page: 1, pages: 5, widthPt: 612, heightPt: 792, html: "x" };
ok("pass: a page whose only undrawn parts are barcodes is drawn (Adobe draws the barcodes)", pageOf({ ...pg, notDrawn: ["barcode"] }).status === "page" && pageOf({ ...pg, notDrawn: [] }).status === "page");
ok("fail: any other undrawn part refuses the whole form with what it is, never a page with parts missing", (() => { const a = pageOf({ ...pg, notDrawn: ["barcode", 'layout="lr-tb"'] }); return a.status === "not_available" && a.code === "NOT_DRAWN" && a.reason.includes('layout="lr-tb"') && !a.reason.includes("barcode"); })());
ok("fail: an undrawn-parts list that does not read is not available", pageOf({ ...pg, notDrawn: "barcode" }).status === "not_available" && pageOf({ ...pg, notDrawn: [3] }).status === "not_available");

// Review round 2 Important 6 and 7 (pure): the drawing slots. Work that throws gives its slot back; 2 draw and 6 wait,
// the next is refused as busy; a request that goes away while it waits leaves the line and never holds a slot.
{
  const none = new AbortController().signal;
  for (let i = 0; i < 3; i++) await withViewSlot(none, async () => { throw new Error("no temporary folder"); }).catch(() => null);
  ok("fail: work that throws (a temporary folder that cannot be made) gives its slot back, every time", viewSlots().running === 0 && viewSlots().waiting === 0, viewSlots());
  let release!: () => void; const hold = new Promise<void>((r) => { release = r; });
  const leaving = new AbortController();
  const started = Array.from({ length: 8 }, (_, i) => withViewSlot(i === 5 ? leaving.signal : none, () => hold).then(() => "drawn", (e) => (e instanceof ViewBusy ? "busy" : "left")));
  await new Promise((r) => setTimeout(r, 10));
  const full = viewSlots();
  const ninth = await withViewSlot(none, async () => "drawn").catch((e) => (e instanceof ViewBusy ? e.message : "other"));
  leaving.abort(); await new Promise((r) => setTimeout(r, 10));
  const afterLeave = viewSlots();
  release(); const ends = await Promise.all(started); await new Promise((r) => setTimeout(r, 10));
  ok("pass: 2 draw and 6 wait; the next is refused as busy, in words", full.running === VIEW_RUNNING && full.waiting === VIEW_WAITING && /^View form is busy: 2 pages are being drawn and 6 wait their turn/.test(String(ninth)), { full, ninth });
  ok("fail: a request that goes away while it waits leaves the line; every slot comes back at the end", afterLeave.waiting === 5 && ends.filter((x) => x === "left").length === 1 && ends.filter((x) => x === "drawn").length === 7 && viewSlots().running === 0 && viewSlots().waiting === 0, { afterLeave, ends, now: viewSlots() });
}

const ENGINE = engineDirectory();
if (!OFF && !existsSync(join(ENGINE, "dist", "index.js"))) {
  console.log("NOTE  B170d-1: building packages/xfa-engine (npm ci --legacy-peer-deps, npm run build)");
  execFileSync("npm", ["ci", "--legacy-peer-deps", "--no-audit", "--no-fund"], { cwd: ENGINE, stdio: "inherit" });
  execFileSync("npm", ["run", "build"], { cwd: ENGINE, stdio: "inherit" });
}

// Demo › Reset, then Demo › Load the configured checkpoint, as the author (node:http: the load can outlast fetch's wait).
const post = (path: string, body: unknown) => new Promise<{ status: number; body: { detail?: string } | null }>((resolve) => {
  const data = JSON.stringify(body);
  const rq = request({ host: "127.0.0.1", port: PORT, path: `/api${path}`, method: "POST", timeout: 1_200_000, headers: { "content-type": "application/json", "x-actor": "user-A", "content-length": Buffer.byteLength(data) } }, (r) => {
    let t = ""; r.setEncoding("utf8"); r.on("data", (c) => (t += c)); r.on("end", () => { let b = null; try { b = JSON.parse(t); } catch { /* not JSON */ } resolve({ status: r.statusCode ?? 0, body: b }); });
  });
  rq.on("timeout", () => rq.destroy(new Error("no answer in 20 minutes"))); rq.on("error", (e) => resolve({ status: 0, body: { detail: e.message } })); rq.end(data);
});
// Fresh review Important 1: "View form" is offered only where the engine is built (GET /api/runtime/form-view reads this).
ok("fail: an engine folder with no build is not ready (View form is then offered nowhere, as when the switch is off)", !xfaEngineReady(join(tmpdir(), "no-xfa-engine-here")));
ok("pass: the engine built here is ready", OFF || xfaEngineReady());

if (process.env.B170D1_KEEP_DATA !== "1") {
  const reset = await post("/demo/reset", { confirm: "RESET" });
  const load = reset.status < 300 ? await post("/demo/load", { sample: "configured" }) : reset;
  if (load.status >= 300) { console.log(`STOP  the configured checkpoint did not load: ${load.status} ${load.body?.detail ?? ""}`); process.exit(2); }
  ok("setup: Demo › Load the configured checkpoint (after Reset)", true);
}

const vv = needVisitorVisa();
const f = await firms();
const officer = f.officer ?? "user-O";
const PERSON = "Sample Client A";
const c = await openCase(vv, [{ role: "principal", name: PERSON, dob: yearsAgo(40) }], { representative: f.rep, caseOfficers: [officer] });
const P = c.subjects[PERSON];
console.log(`NOTE  set-up: facts filled by the pack's helper: ${(await fillEverything(c.id)) ? "all confirmed" : "some left open"}`);
// Sample values of this check's own, so the drawn pages are checked against this case's facts, not a shared "SAMPLE".
const FAMILY = "VIEWCHECKFAMILY", PASSPORT = "VF4471B1";
const fam = await answer(c.id, P, "person.family_name", FAMILY, CLIENT), pp = await answer(c.id, P, "person.passport_number", PASSPORT, CLIENT);
await confirmAll(c.id, P);
const facts = new Map<string, unknown>();
for (const s of (await agent(c.id))?.sections ?? []) for (const q of s.questions ?? []) if (q.subjectId === P && q.answer) facts.set(q.fact, q.answer.value);
const dob = String(facts.get("person.date_of_birth") ?? "");
ok("setup: the case's family name, passport number and date of birth are its facts", fam.status < 300 && pp.status < 300 && facts.get("person.family_name") === FAMILY && facts.get("person.passport_number") === PASSPORT && /^\d{4}-\d{2}-\d{2}$/.test(dob), { fam: fam.status, pp: pp.status, facts: [...facts].filter(([k]) => /family|passport_number|birth/.test(k)) });
const read = await generateCopy(c.id, "IMM 5257", P), refused = await generateCopy(c.id, "IMM 5476", P), partly = await generateCopy(c.id, "IMM 5645", P);
const status = async (id: string | null) => (await call("GET", `/runtime/form-copies/${id}`, undefined, officer)).body?.status;
ok("setup: a copy of IMM 5257, IMM 5476 and IMM 5645 are generated", (await status(read)) === "GENERATED" && (await status(refused)) === "GENERATED" && (await status(partly)) === "GENERATED", { read, refused, partly });
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const before = sha(await copyBytes(read!, officer));

// ---- the routes ----
const on = await call("GET", "/runtime/form-view", undefined, officer);
const view1 = await call("GET", `/runtime/form-copies/${read}/view?page=1`, undefined, officer);
if (OFF) {
  ok("switch off: GET /api/runtime/form-view answers 200 { on: false } with the reason (never a 404 every case page would log)", on.status === 200 && on.body?.on === false && /^View form is off/.test(String(on.body?.reason)), on);
  ok("switch off: the view route answers 404, the engine is not asked", view1.status === 404 && /View form is off/.test(String(view1.body?.detail ?? "")), view1);
} else {
  ok("pass: GET /api/runtime/form-view says View form is on", on.status === 200 && on.body?.on === true, on);
  ok("pass: the view route draws page 1 of 5 of the filled IMM 5257", view1.status === 200 && view1.body?.status === "page" && view1.body.pages === 5 && view1.body.page === 1, { status: view1.status, s: view1.body?.status, pages: view1.body?.pages });
  const bad = await call("GET", `/runtime/form-copies/${read}/view?page=0`, undefined, officer), word = await call("GET", `/runtime/form-copies/${read}/view?page=two`, undefined, officer);
  ok("fail: a page that is not a whole number from 1 is refused (400), in words", bad.status === 400 && word.status === 400 && /whole number/.test(String(bad.body?.detail)), [bad.status, word.status]);
  const past = await call("GET", `/runtime/form-copies/${read}/view?page=9`, undefined, officer);
  ok("fail: a page past the last says how many pages the copy has", past.status === 200 && past.body?.status === "no_page" && past.body.pages === 5, past.body);
  const none = await call("GET", "/runtime/form-copies/00000000-0000-0000-0000-000000000000/view?page=1", undefined, officer);
  ok("fail: a copy that is not there is 404", none.status === 404, none.status);
  const r = await call("GET", `/runtime/form-copies/${refused}/view?page=1`, undefined, officer);
  ok("fail: IMM 5476 (engine-refused) is not available with the engine's reason, never a blank page", r.status === 200 && r.body?.status === "not_available" && String(r.body.reason).length > 20 && !("html" in (r.body ?? {})), r.body);
  // Break Blocker 1: IMM 5645's body uses a layout the engine leaves as a placeholder: never a page with parts missing.
  const part = await call("GET", `/runtime/form-copies/${partly}/view?page=1`, undefined, officer);
  ok("fail: IMM 5645 (a part the engine cannot lay out) is not available, with what it cannot draw, never a page with parts missing", part.status === 200 && part.body?.status === "not_available" && part.body.code === "NOT_DRAWN" && /cannot draw part of this form yet \(layout="lr-tb"/.test(String(part.body.reason)) && !("html" in (part.body ?? {})), part.body);
  ok("pass: the form's own buttons are washed out on the drawn page (never look like live controls)", /\.f\[data-widget="button"\][^{]*\{background:rgba\(255,255,255,\.8\)\}/.test(String(view1.body?.html)));
  // Break Major 2: at most 2 pages draw at once and 6 wait; 12 at once: the rest are refused with why (503), none lost.
  const burst = await Promise.all(Array.from({ length: 12 }, () => call("GET", `/runtime/form-copies/${read}/view?page=2`, undefined, officer)));
  const drawn = burst.filter((x) => x.status === 200 && x.body?.status === "page").length, busy = burst.filter((x) => x.status === 503 && /View form is busy: 2 pages are being drawn and 6 wait their turn/.test(String(x.body?.detail))).length;
  ok("fail: 12 pages asked at once: 8 drawn (2 at a time, 6 waiting), 4 refused as busy, in words; nothing else", drawn === 8 && busy === 4, burst.map((x) => `${x.status} ${x.body?.status ?? x.body?.detail ?? ""}`.slice(0, 80)));
  const after = await call("GET", `/runtime/form-copies/${read}/view?page=1`, undefined, officer);
  ok("pass: after the burst, a page draws again (every slot was given back)", after.status === 200 && after.body?.status === "page", after.status);
  // Review round 2 Important 7: requests that go away (2 drawing, 4 waiting) stop their engine processes and leave the
  // line: no engine process or temporary folder is left, and the next page draws at once.
  // Without the abort, the 2 drawing and 4 waiting would hold the line about 6 s more and the next page would wait behind
  // them; with it, the next page draws at once (within one draw's time, measured first, plus 2 s). Engine processes are counted as a note only (a CI
  // runner may run other copies' engines at the same time); temporary folders likewise.
  const engines = () => { try { return execFileSync("pgrep", ["-fc", "engine/xfa/run-engine.mjs"], { encoding: "utf8" }).trim(); } catch { return "0"; } };
  const folders = () => readdirSync(tmpdir()).filter((n) => n.startsWith("xr-view-")).length;
  // Fresh review 2, nit 2: the limit is this machine's own draw time plus 2 s, not a fixed 4 s (a slower runner).
  const t0 = Date.now(); await call("GET", `/runtime/form-copies/${read}/view?page=5`, undefined, officer); const oneMs = Date.now() - t0, limitMs = oneMs + 2_000;
  const aborts = Array.from({ length: 6 }, () => new AbortController());
  const gone = aborts.map((ac) => fetch(`${BASE}/api/runtime/form-copies/${read}/view?page=3`, { headers: { "x-actor": officer }, signal: ac.signal }).then(() => "answered", () => "went away"));
  await new Promise((r) => setTimeout(r, 600));
  const midway = engines();
  aborts.forEach((ac) => ac.abort()); const ends = await Promise.all(gone); await new Promise((r) => setTimeout(r, 300));
  const t = Date.now(), next = await call("GET", `/runtime/form-copies/${read}/view?page=4`, undefined, officer), nextMs = Date.now() - t;
  console.log(`NOTE  B170d-1: engine processes while 6 requests were open: ${midway}; after they went away: ${engines()}; xr-view folders now: ${folders()}`);
  ok("fail: 6 requests that go away (2 drawing, 4 waiting) free the line at once: the next page draws within one draw's time plus 2 s, not behind them", ends.every((x) => x === "went away") && next.status === 200 && next.body?.status === "page" && nextMs < limitMs, { ends, next: next.status, nextMs, oneMs });
}

// ---- by screens, keyboard only ----
const b = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
const p = await ctx.newPage(); const errs: string[] = [];
const failedLoads: string[] = [];
p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() !== "error") return; if (/Failed to load resource|status of [45]\d\d/.test(m.text())) failedLoads.push(m.text()); else errs.push(m.text()); });
await p.goto(BASE); await p.evaluate((a) => localStorage.setItem("xr-actor", a), officer);
const settle = async () => { await p.waitForFunction(() => !document.querySelector('[aria-busy="true"]') && !document.querySelector(".animate-spin"), null, { timeout: 90_000 }); await p.waitForTimeout(200); };
const rowOf = (form: string) => p.locator("li", { has: p.getByRole("heading", { name: `${form} for ${PERSON}`, exact: true }) });
await p.goto(`${BASE}/cases/${c.id}/forms`); await p.locator("#forms-h").waitFor({ timeout: 60_000 }); await rowOf("IMM 5257").waitFor({ timeout: 60_000 }); await settle();
const press = async (sel: ReturnType<Page["locator"]>) => { await sel.focus(); await p.keyboard.press("Enter"); };
const axe = async (label: string, include: string) => {
  // WCAG 2.5.3 label in name is turned on too (off by default in axe; C9.2 and B88 turn it on, merge batch #6053).
  // Legacy mode: axe runs in the page itself and opens no second tab. The frame's own document (the drawn form, which runs
  // no script by design) is not entered; the frame element (its title, its place) is checked with the rest of the panel.
  const r = await new AxeBuilder({ page: p }).setLegacyMode(true).include(include).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).options({ rules: { "label-content-name-mismatch": { enabled: true } } }).analyze();
  ok(`axe (WCAG 2.2 A/AA): ${label}`, r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`));
};
const noSideways = async (label: string) => ok(`no sideways scroll: ${label}`, await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));

if (OFF) {
  ok("switch off: no copy line offers View form (today's page)", (await p.locator("[data-view-form-button]").count()) === 0 && (await p.locator("[data-form-view]").count()) === 0);
  ok("switch off: Download is still on the IMM 5257 copy line", (await rowOf("IMM 5257").getByRole("button", { name: /^Download the copy of/ }).count()) >= 1);
  ok("no page error", errs.length === 0, errs);
  ok("switch off: the case page loads nothing that fails (no 404 for View form: check_runtime_r1c counts it as a page error)", failedLoads.length === 0, failedLoads);
  await b.close(); done();
}

const r5257 = rowOf("IMM 5257"), btn = r5257.locator("[data-view-form-button]").first();
await btn.waitFor({ timeout: 30_000 }).catch(() => undefined); // "is View form on?" is asked once per page load
// Merge batch #6053 (C9.2 axe, label in name): the toggle sits on the copy line, outside the panel, so the line is checked too.
await r5257.evaluate((el) => el.setAttribute("data-b170d1-line", ""));
await axe("the IMM 5257 copy line with View form, closed, 1440 px", "[data-b170d1-line]");
ok("pass: the IMM 5257 copy line offers View form beside Download", (await btn.count()) === 1 && (await r5257.getByRole("button", { name: /^Download the copy of/ }).count()) >= 1);
const t0 = Date.now();
await press(btn);
const panel = r5257.locator("[data-form-view]");
await panel.locator("[data-view-frame]").waitFor({ timeout: 30_000 });
const firstMs = Date.now() - t0;
ok("pass: View form opens the panel, its heading takes the focus, and the button says it is open", await p.evaluate(() => document.activeElement?.tagName === "H4") && (await btn.getAttribute("aria-expanded")) === "true");
await axe("the IMM 5257 copy line, View form open (Close view), 1440 px", "[data-b170d1-line]");
ok("pass: the toggle's name starts with the words it shows (\"View form, …\" / \"Close view, …\")", /^Close view, /.test((await btn.getAttribute("aria-label")) ?? ""), await btn.getAttribute("aria-label"));
ok("pass: the panel says Page 1 of 5", (await panel.locator("[data-view-page]").innerText()).trim() === "Page 1 of 5");
console.log(`NOTE  B170d-1: page 1 drawn and shown in ${firstMs} ms (B170d's aim: under 3 s)`);
const frameOf = async (): Promise<Frame> => { const h = await panel.locator("[data-view-frame]").elementHandle(); const fr = await h?.contentFrame(); if (!fr) throw new Error("the page frame has no document"); await fr.waitForSelector(".page", { timeout: 20_000 }); return fr; };
// SVG text has no innerText: its textContent, item by item, in paint order.
const textOf = async (fr: Frame) => (await fr.locator("svg text").evaluateAll((ns) => ns.map((n) => n.textContent ?? ""))).join(" | ");
let fr = await frameOf();
const t1 = await textOf(fr);
const [y, m, d] = dob.split("-");
ok("pass: page 1 shows the case's family name (a fact) where the form prints it", t1.includes(FAMILY), t1.slice(0, 400));
ok("pass: page 1 shows the case's date of birth (year, month, day as the form's boxes print them)", t1.includes(`| ${y} |`) && t1.includes(`| ${m} |`) && t1.includes(`| ${d} |`), { dob, near: t1.slice(t1.indexOf("Date of birth") - 10, t1.indexOf("Date of birth") + 80) });
// Read-only and no script: the frame's sandbox, the page's own policy, and nothing to type into.
const frameAttr = await panel.locator("[data-view-frame]").getAttribute("sandbox");
const html = await fr.content();
ok("pass: the frame runs no script and cannot navigate (sandbox=\"\")", frameAttr === "");
ok("pass: the page carries its own default-src 'none' policy and no script", /Content-Security-Policy" content="default-src &#39;none&#39;|Content-Security-Policy" content="default-src 'none'/.test(html) && !/<script/i.test(html), html.slice(0, 300));
ok("pass: read-only: no input, select, textarea, button, link or editable text on the page", (await fr.locator("input, select, textarea, button, a[href], [contenteditable]").count()) === 0);
ok("pass: the page is the form drawn, without the engine's debugging chrome (no page links, no field names)", !/<nav|data-som="[^"]*" title=|index\.html/.test(html));
await axe("the panel with page 1, 1440 px", "[data-form-view]"); await noSideways("panel open, 1440 px");

// Review Important 2: the drawn page is reached by Tab (its scroll box) and scrolled by keyboard, no mouse.
const box = panel.locator("[data-view-scroll]");
await panel.getByRole("button", { name: /^Close the view of/ }).focus(); await p.keyboard.press("Tab");
const boxFocused = await box.evaluate((el) => document.activeElement === el);
const top0 = await box.evaluate((el) => el.scrollTop);
await p.keyboard.press("PageDown"); await p.keyboard.press("End"); await p.waitForTimeout(300);
const top1 = await box.evaluate((el) => el.scrollTop), room = await box.evaluate((el) => el.scrollHeight - el.clientHeight);
ok("pass: Tab after Close reaches the drawn page, and Page Down and End scroll it to its foot (keyboard only)", boxFocused && room > 0 && top1 > top0 && top1 >= room - 2, { boxFocused, top0, top1, room });
const frameBox = await panel.locator("[data-view-frame]").boundingBox();
ok("pass: the frame is the page's whole size (816 x 1056 px for a Letter page), so nothing is cut inside it", !!frameBox && Math.abs(frameBox.width - 816) <= 2 && Math.abs(frameBox.height - 1056) <= 2, frameBox);

// Review round 2 Important 8: a page that cannot be drawn while paging (here: busy, every slot and the line taken by
// other requests) keeps the page on screen and the bar, says why with "Try again", and keeps the focus; then it draws.
const nextB = panel.locator("[data-view-next]"), prevB = panel.locator("[data-view-prev]");
const others = Array.from({ length: VIEW_RUNNING + VIEW_WAITING }, () => call("GET", `/runtime/form-copies/${read}/view?page=1`, undefined, officer));
await new Promise((r) => setTimeout(r, 300));
await nextB.focus(); await p.keyboard.press("Enter");
const failedBox = panel.locator("[data-view-failed]");
await failedBox.waitFor({ timeout: 20_000 });
const failedText = await failedBox.innerText();
ok("fail: busy while paging: the page on screen and the bar stay, the reason shows with Try again, the focus stays on Next", /Page 2 could not be drawn/.test(failedText) && /View form is busy/.test(failedText) && (await panel.locator("[data-view-frame]").count()) === 1 && (await panel.locator("[data-view-page]").innerText()).trim() === "Page 1 of 5" && (await prevB.count()) === 1 && (await panel.locator("[data-view-retry]").count()) === 1 && await nextB.evaluate((el) => document.activeElement === el), failedText);
await Promise.all(others);
await panel.locator("[data-view-retry]").focus(); await p.keyboard.press("Enter");
await p.waitForFunction(() => document.querySelector("[data-view-page]")?.textContent?.trim() === "Page 2 of 5" && !document.querySelector("[data-view-failed]") && !document.querySelector("[data-view-loading]"), null, { timeout: 30_000 });
ok("pass: Try again (by keyboard) draws the page once the line is free, the focus landing on the drawn page, never on the body (breaker round 3, R3-1)", (await panel.locator("[data-view-frame]").count()) === 1 && await panel.locator("[data-view-scroll]").evaluate((el) => document.activeElement === el), await p.evaluate(() => document.activeElement?.tagName));
const scrolled = await panel.locator("[data-view-scroll]").evaluate((el) => { el.scrollTop = 300; return el.scrollTop; });
await prevB.focus(); await p.keyboard.press("Enter");
await p.waitForFunction(() => document.querySelector("[data-view-page]")?.textContent?.trim() === "Page 1 of 5" && !document.querySelector("[data-view-loading]"), null, { timeout: 30_000 });
ok("pass: each page opens at its top (breaker round 2)", scrolled > 0 && (await panel.locator("[data-view-scroll]").evaluate((el) => el.scrollTop)) === 0, scrolled);

// Fresh review nit 2 and breaker round 3 (R3-3): a passing trouble on a later page (here the server's answer for page 3
// is replaced by a time limit) is said with Try again, is not kept: going back and returning to it asks again.
const SHORT = JSON.stringify({ status: "not_available", code: "TIME_LIMIT", reason: "the form engine took longer than its time limit for this page" });
let asked3 = 0;
const page3 = `**/runtime/form-copies/${read}/view?page=3`;
await p.route(page3, (r) => { asked3++; return r.fulfill({ status: 200, contentType: "application/json", body: SHORT }); });
const showing = (want: string) => p.waitForFunction((w) => document.querySelector("[data-view-page]")?.textContent?.trim() === w && !document.querySelector("[data-view-loading]"), want, { timeout: 30_000 });
await nextB.focus(); await p.keyboard.press("Enter"); await showing("Page 2 of 5");
await p.keyboard.press("Enter"); await failedBox.waitFor({ timeout: 20_000 });
const short1 = await failedBox.innerText();
await prevB.focus(); await p.keyboard.press("Enter"); await showing("Page 1 of 5");
await nextB.focus(); await p.keyboard.press("Enter"); await showing("Page 2 of 5");
await p.keyboard.press("Enter"); await failedBox.waitFor({ timeout: 20_000 });
ok("fail: a page that timed out says so with Try again, and is asked again when the person comes back to it (R3-3)", /Page 3 could not be drawn/.test(short1) && /time limit/.test(short1) && asked3 === 2 && (await panel.locator("[data-view-retry]").count()) === 1, { short1, asked3 });
await p.unroute(page3);
await panel.locator("[data-view-retry]").focus(); await p.keyboard.press("Enter"); await showing("Page 3 of 5");
ok("pass: Try again then draws it, the focus on the drawn page", !(await failedBox.count()) && await panel.locator("[data-view-scroll]").evaluate((el) => document.activeElement === el));
await prevB.focus(); await p.keyboard.press("Enter"); await showing("Page 2 of 5");
await p.keyboard.press("Enter"); await showing("Page 1 of 5");

// Next and Previous by keyboard. Review Important 1: Next is focused once and Enter pressed again and again: the focus
// stays on Next while each page is drawn, and at the last page Next says so and does nothing.
await nextB.focus();
let found = 0, kept = true;
for (let n = 2; n <= 5; n++) {
  await p.keyboard.press("Enter");
  await p.waitForFunction((want) => document.querySelector("[data-view-page]")?.textContent?.trim() === want && !document.querySelector("[data-view-loading]") && !!document.querySelector("[data-view-frame]"), `Page ${n} of 5`, { timeout: 30_000 });
  kept &&= await nextB.evaluate((el) => document.activeElement === el);
  fr = await frameOf(); if (!found && (await textOf(fr)).includes(PASSPORT)) found = n;
}
ok("pass: Next pages through the copy by keyboard, the focus staying on Next, and a later page shows the case's passport number (a fact)", found >= 2 && kept, { found, kept });
await p.keyboard.press("Enter"); await p.waitForTimeout(500);
ok("fail: Next on the last page says so and does nothing; the focus stays on it", (await panel.locator("[data-view-page]").innerText()).trim() === "Page 5 of 5" && (await nextB.getAttribute("aria-disabled")) === "true" && /last page/.test((await nextB.getAttribute("aria-label")) ?? "") && await nextB.evaluate((el) => document.activeElement === el));
await prevB.focus(); await p.keyboard.press("Enter");
await p.waitForFunction(() => document.querySelector("[data-view-page]")?.textContent?.trim() === "Page 4 of 5" && !document.querySelector("[data-view-loading]"), null, { timeout: 30_000 });
ok("pass: Previous goes back one page, the focus staying on Previous", (await panel.locator("[data-view-page]").innerText()).trim() === "Page 4 of 5" && await prevB.evaluate((el) => document.activeElement === el));
await p.setViewportSize({ width: 1024, height: 800 }); await settle();
await axe("the panel with a page, 1024 px", "[data-form-view]"); await noSideways("panel open, 1024 px");
await press(panel.getByRole("button", { name: /^Close the view of/ }));
await p.waitForFunction(() => !document.querySelector("[data-form-view]"), null, { timeout: 10_000 });
const focusBack = await p.waitForFunction(() => document.activeElement?.hasAttribute("data-view-form-button") ?? false, null, { timeout: 2_000 }).then(() => true, () => false);
ok("pass: Close shuts the panel and gives the focus back to View form", focusBack && (await btn.getAttribute("aria-expanded")) === "false");
ok("pass: nothing was written: the copy's file is the same before and after viewing", sha(await copyBytes(read!, officer)) === before);

// R3-2 / nit 2 on the first page: a time limit on page 1 (the server's answer replaced) is not said as "cannot open",
// offers Try again, and Try again by keyboard keeps the focus in the panel and asks the server again (here IMM 5645,
// whose real answer is then the engine's refusal).
const r5645 = rowOf("IMM 5645"), btn3 = r5645.locator("[data-view-form-button]").first(), first = `**/runtime/form-copies/${partly}/view?page=1`;
let asked1 = 0;
await p.route(first, (r) => { asked1++; return r.fulfill({ status: 200, contentType: "application/json", body: SHORT }); });
await press(btn3);
const shortWhy = r5645.locator('[data-form-view] [data-view-why="TIME_LIMIT"]');
await shortWhy.waitFor({ timeout: 30_000 });
const shortText = await shortWhy.innerText();
await p.unroute(first);
await r5645.locator("[data-view-retry]").focus(); await p.keyboard.press("Enter");
await r5645.locator('[data-form-view] [data-view-why="NOT_DRAWN"]').waitFor({ timeout: 60_000 });
const inPanel = await r5645.locator("[data-form-view]").evaluate((el) => el.contains(document.activeElement));
ok("fail: a time limit on page 1 says \"could not be drawn this time\" with Try again (not \"cannot open\"); Try again asks again, the focus staying in the panel", /Page 1 could not be drawn this time/.test(shortText) && !/cannot open this form/.test(shortText) && asked1 === 1 && inPanel, { shortText, asked1, inPanel });
await press(r5645.locator("[data-form-view]").getByRole("button", { name: /^Close the view of/ }));

// The engine-refused form says why, never blank.
const r5476 = rowOf("IMM 5476"), btn2 = r5476.locator("[data-view-form-button]").first();
await press(btn2);
const why = r5476.locator("[data-form-view] [data-view-why]");
await why.waitFor({ timeout: 30_000 });
const whyText = await why.innerText();
const reasonText = await why.locator("[data-view-reason]").innerText();
ok("fail: IMM 5476 (refused by the engine) says why, plainly first and then in the engine's own words, once: never blank, no frame", /This form cannot be shown here/.test(whyText) && /Our form engine cannot open this form yet/.test(whyText) && /^Why, in the engine's own words: Unsupported XFA feature: .{10,}/.test(reasonText) && !/the engine cannot read this form yet/i.test(whyText) && (await r5476.locator("[data-view-frame]").count()) === 0, whyText);
ok("pass: the refused panel does not say \"Read-only: the form as our form engine draws it\" (nothing is drawn)", !/as our form engine draws it/.test(await r5476.locator("[data-form-view]").innerText()));
ok("pass: the refused form's line still offers Download", (await r5476.getByRole("button", { name: /^Download the copy of/ }).count()) >= 1);
await axe("the panel of a refused form, 1024 px", "[data-form-view]"); await noSideways("refused, 1024 px");
await p.setViewportSize({ width: 1440, height: 900 }); await settle();
await axe("the panel of a refused form, 1440 px", "[data-form-view]"); await noSideways("refused, 1440 px");
ok("no page error", errs.length === 0, errs);
await b.close();
done();
