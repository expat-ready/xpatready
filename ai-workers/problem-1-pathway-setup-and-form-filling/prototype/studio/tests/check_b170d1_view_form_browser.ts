// B170d-1 "View form" by screens (AG-7-109, P-955 "View form first"; P-466; P-464..P-476: fail closed, say why;
// design/xfa-reuse-analysis-2026-11-11.md §4.1 row d, §4.2), on the configured checkpoint (Demo › Load the configured
// checkpoint, as the author). A single adult's Visitor visa case, its facts filled by the pack's helper, with a family name
// and a passport number of its own (Sample values) so the drawn pages can be checked against the case's facts. Copies of
// IMM 5257 (our form engine reads it) and IMM 5476 (the engine refuses it: its postal-code picture pattern) are made.
// Then, as the case officer, keyboard only, under Prepare application:
//   a filled IMM 5257 shows its pages read-only: "View form" on its copy line opens a panel, "Page 1 of 5", the case's
//   family name and date of birth drawn on page 1 and its passport number on a later page (Next and Previous by keyboard);
//   the frame runs no script and cannot navigate (sandbox=""), the page carries default-src 'none' and no script, no
//   input, select, textarea or editable text; the copy's file is the same before and after (nothing written); Close gives
//   the focus back to "View form";
//   an engine-refused form says why, never blank: IMM 5476's panel shows "This form cannot be shown here" with the engine's
//   own reason, no frame, and Download is still on its line;
//   the route's own refusals: a page that is not a whole number from 1 is refused (400), a copy that is not there is 404;
//   the adapter's rules (pure): an unreadable or unexpected engine answer is "not available", never a blank page;
//   keyboard only and axe-core (WCAG 2.2 A/AA) clean on the panel, page and refused, at 1440 and 1024 px, no sideways scroll.
// Switch off (B170D1_SWITCH=off, with engine/xfa/index.ts's viewForm set to false and the copy restarted): today's
// behaviour: GET /api/runtime/form-view and the view route answer 404 and no copy line offers "View form"; Download stays.
// Sample data only; no model call (US$0); no priced button.
//   zsh studio/tools/isolated.sh scr_b170d1 4519 start && tsx studio/tests/check_b170d1_view_form_browser.ts 4519 xr_studio_scr_b170d1
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { request } from "node:http";
import { join } from "node:path";
import { chromium, type Frame, type Page } from "playwright";
import { CLIENT, PORT, agent, answer, call, confirmAll, copyBytes, fillEverything, firms, generateCopy, needVisitorVisa, openCase, yearsAgo } from "../acceptance/lib/m3.ts";
import { engineDirectory, pageOf } from "../engine/xfa/index.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const BASE = `http://localhost:${PORT}`;
const OFF = process.env.B170D1_SWITCH === "off";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  B170d-1: ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
const done = () => { console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); };

// ---- the adapter's page answer (pure): never a blank page ----
ok("pass: a drawn page reads as a page", pageOf({ kind: "page", page: 2, pages: 5, html: "<!doctype html>" }).status === "page");
ok("fail: a page answer without its HTML, or past the last page, is not available, never a blank page", pageOf({ kind: "page", page: 1, pages: 5, html: "" }).status === "not_available" && pageOf({ kind: "page", page: 6, pages: 5, html: "x" }).status === "not_available");
ok("fail: a refusal is not available with the engine's own reason", (() => { const a = pageOf({ kind: "refused", code: "UNSUPPORTED_FEATURE", message: "picture pattern" }); return a.status === "not_available" && a.code === "UNSUPPORTED_FEATURE" && a.reason.includes("picture pattern"); })());
ok("fail: an unknown answer is not available", pageOf({ kind: "complete", pages: 5, barcodes: [], barcodesValidated: true }).status === "not_available" && pageOf(null).status === "not_available");

// The server's engine process reads packages/xfa-engine/dist on each request: built here when this copy has none (as
// check_b170c_xfa_adapter.ts and the engine's own CI job do).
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
const read = await generateCopy(c.id, "IMM 5257", P), refused = await generateCopy(c.id, "IMM 5476", P);
const status = async (id: string | null) => (await call("GET", `/runtime/form-copies/${id}`, undefined, officer)).body?.status;
ok("setup: a copy of IMM 5257 and of IMM 5476 are generated", (await status(read)) === "GENERATED" && (await status(refused)) === "GENERATED", { read, refused });
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const before = sha(await copyBytes(read!, officer));

// ---- the routes ----
const on = await call("GET", "/runtime/form-view", undefined, officer);
const view1 = await call("GET", `/runtime/form-copies/${read}/view?page=1`, undefined, officer);
if (OFF) {
  ok("switch off: GET /api/runtime/form-view answers 404 (View form is off)", on.status === 404, on);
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
}

// ---- by screens, keyboard only ----
const b = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
const p = await ctx.newPage(); const errs: string[] = [];
p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|status of 4\d\d/.test(m.text())) errs.push(m.text()); });
await p.goto(BASE); await p.evaluate((a) => localStorage.setItem("xr-actor", a), officer);
const settle = async () => { await p.waitForFunction(() => !document.querySelector('[aria-busy="true"]') && !document.querySelector(".animate-spin"), null, { timeout: 90_000 }); await p.waitForTimeout(200); };
const rowOf = (form: string) => p.locator("li", { has: p.getByRole("heading", { name: `${form} for ${PERSON}`, exact: true }) });
await p.goto(`${BASE}/cases/${c.id}`); await p.locator("#forms-h").waitFor({ timeout: 60_000 }); await rowOf("IMM 5257").waitFor({ timeout: 60_000 }); await settle();
const press = async (sel: ReturnType<Page["locator"]>) => { await sel.focus(); await p.keyboard.press("Enter"); };
const axe = async (label: string, include: string) => {
  // Legacy mode: axe runs in the page itself and opens no second tab. The frame's own document (the drawn form, which runs
  // no script by design) is not entered; the frame element (its title, its place) is checked with the rest of the panel.
  const r = await new AxeBuilder({ page: p }).setLegacyMode(true).include(include).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  ok(`axe (WCAG 2.2 A/AA): ${label}`, r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`));
};
const noSideways = async (label: string) => ok(`no sideways scroll: ${label}`, await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));

if (OFF) {
  ok("switch off: no copy line offers View form (today's page)", (await p.locator("[data-view-form-button]").count()) === 0 && (await p.locator("[data-form-view]").count()) === 0);
  ok("switch off: Download is still on the IMM 5257 copy line", (await rowOf("IMM 5257").getByRole("button", { name: /^Download the copy of/ }).count()) >= 1);
  ok("no page error", errs.length === 0, errs);
  await b.close(); done();
}

const r5257 = rowOf("IMM 5257"), btn = r5257.locator("[data-view-form-button]").first();
ok("pass: the IMM 5257 copy line offers View form beside Download", (await btn.count()) === 1 && (await r5257.getByRole("button", { name: /^Download the copy of/ }).count()) >= 1);
const t0 = Date.now();
await press(btn);
const panel = r5257.locator("[data-form-view]");
await panel.locator("[data-view-frame]").waitFor({ timeout: 30_000 });
const firstMs = Date.now() - t0;
ok("pass: View form opens the panel, its heading takes the focus, and the button says it is open", await p.evaluate(() => document.activeElement?.tagName === "H4") && (await btn.getAttribute("aria-expanded")) === "true");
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

// Next and Previous by keyboard; the passport number is on a later page.
let found = 0;
for (let n = 2; n <= 5 && !found; n++) {
  await press(panel.locator("[data-view-next]"));
  await p.waitForFunction((want) => document.querySelector("[data-view-page]")?.textContent?.trim() === want && !!document.querySelector("[data-view-frame]"), `Page ${n} of 5`, { timeout: 30_000 });
  fr = await frameOf(); if ((await textOf(fr)).includes(PASSPORT)) found = n;
}
ok("pass: Next pages through the copy by keyboard, and a later page shows the case's passport number (a fact)", found >= 2, found);
await press(panel.locator("[data-view-prev]"));
await p.waitForFunction((want) => document.querySelector("[data-view-page]")?.textContent?.trim() === want, `Page ${found - 1} of 5`, { timeout: 30_000 });
ok("pass: Previous goes back one page", (await panel.locator("[data-view-page]").innerText()).trim() === `Page ${found - 1} of 5`);
await p.setViewportSize({ width: 1024, height: 800 }); await settle();
await axe("the panel with a page, 1024 px", "[data-form-view]"); await noSideways("panel open, 1024 px");
await press(panel.getByRole("button", { name: /^Close the view of/ }));
await p.waitForFunction(() => !document.querySelector("[data-form-view]"), null, { timeout: 10_000 });
ok("pass: Close shuts the panel and gives the focus back to View form", await p.evaluate(() => document.activeElement?.hasAttribute("data-view-form-button") ?? false) && (await btn.getAttribute("aria-expanded")) === "false");
ok("pass: nothing was written: the copy's file is the same before and after viewing", sha(await copyBytes(read!, officer)) === before);

// The engine-refused form says why, never blank.
const r5476 = rowOf("IMM 5476"), btn2 = r5476.locator("[data-view-form-button]").first();
await press(btn2);
const why = r5476.locator("[data-form-view] [data-view-why]");
await why.waitFor({ timeout: 30_000 });
const whyText = await why.innerText();
ok("fail: IMM 5476 (refused by the engine) says why in the engine's words: never blank, no frame", /This form cannot be shown here/.test(whyText) && /Our form engine cannot open it: the engine cannot read this form yet: .{10,}/.test(whyText) && (await r5476.locator("[data-view-frame]").count()) === 0, whyText);
ok("pass: the refused form's line still offers Download", (await r5476.getByRole("button", { name: /^Download the copy of/ }).count()) >= 1);
await axe("the panel of a refused form, 1024 px", "[data-form-view]"); await noSideways("refused, 1024 px");
await p.setViewportSize({ width: 1440, height: 900 }); await settle();
await axe("the panel of a refused form, 1440 px", "[data-form-view]"); await noSideways("refused, 1440 px");
ok("no page error", errs.length === 0, errs);
await b.close();
done();
