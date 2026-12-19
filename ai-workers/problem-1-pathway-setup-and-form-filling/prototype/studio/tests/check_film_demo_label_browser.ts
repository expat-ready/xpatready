// FILM-DEMO-LABEL (QA-1392, P-1019): with recording on, the case page shows none of the prototype's own words beside a
// release, as the Open a case panel already does (UI-8): (1) the release pill in the case's Details has no "Demo release"
// pill; (2) the release notice under the header has none; (3) "What changes for this case" says no "(a Demo release)";
// (4) the Add a person dialog's Name hint drops "Sample names only in the prototype" (its biometrics line stays). With
// recording off each is there, as before. The release name still shows and its link still opens its set-up in Content.
// Both ways at 1440 and 390 px, on the configured sample (a case on Release 1, a Demo release, with a newer Demo release
// out). No model call (US$0).
//   zsh studio/tools/isolated.sh demolabel 4485 start && tsx studio/tests/check_film_demo_label_browser.ts 4485 xr_studio_demolabel
import { request } from "node:http";
import { createRequire } from "node:module";
import { chromium, type Page } from "playwright";
import { AUTHOR, OFFICER, PORT, call } from "../acceptance/lib/m3.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const { openCaseDetails } = createRequire(import.meta.url)("./lib/case-details.cjs") as { openCaseDetails: (p: Page) => Promise<void> };
const BASE = `http://localhost:${PORT}`;
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); return !!c; };
const post = (path: string, body: unknown) => new Promise<{ status: number }>((done) => {
  const data = JSON.stringify(body);
  const rq = request({ host: "127.0.0.1", port: PORT, path: `/api${path}`, method: "POST", timeout: 1_200_000, headers: { "content-type": "application/json", "x-actor": AUTHOR, "content-length": Buffer.byteLength(data) } }, (r) => { r.resume(); r.on("end", () => done({ status: r.statusCode ?? 0 })); });
  rq.on("timeout", () => rq.destroy(new Error("no answer in 20 minutes"))); rq.on("error", () => done({ status: 0 })); rq.end(data);
});

const reset = await post("/demo/reset", { confirm: "RESET" });
const load = reset.status < 300 ? await post("/demo/load", { sample: "configured" }) : reset;
type Row = { id?: string; case_id?: string };
const list = (await call("GET", "/runtime/cases", undefined, OFFICER)).body as { cases?: Row[] } | Row[];
const ids = (Array.isArray(list) ? list : list?.cases ?? []).map((r) => r.id ?? r.case_id).filter(Boolean) as string[];
let caseId = "";
for (const id of ids) {
  const info = (await call("GET", `/runtime/cases/${id}`, undefined, OFFICER)).body as { release?: { demo?: boolean } };
  const up = (await call("GET", `/runtime/cases/${id}/release-update`, undefined, OFFICER)).body as { target?: { demo?: boolean } };
  if (info?.release?.demo && up?.target?.demo) { caseId = id; break; }
}
ok("setup: the configured sample has a case on a Demo release with a newer Demo release out", load.status < 300 && !!caseId, { load: load.status, cases: ids.length });
if (!caseId) process.exit(1);

const b = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
let bioOn = "";
for (const w of [1440, 390]) {
  for (const rec of ["on", "off"] as const) {
    const c = await b.newContext({ viewport: { width: w, height: w === 1440 ? 900 : 844 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
    await c.addInitScript(([a, r]) => { localStorage.setItem("xr-actor", a); if (r === "on") localStorage.setItem("xr-demo-recording", "on"); else localStorage.removeItem("xr-demo-recording"); }, [OFFICER, rec]);
    const p = await c.newPage();
    const at = `recording ${rec} @${w}`;
    await p.goto(`${BASE}/cases/${caseId}`, { waitUntil: "networkidle" });
    // (1) The release pill in Details.
    await openCaseDetails(p);
    const pill = p.locator("[data-case-release]").first();
    await pill.waitFor({ timeout: 30_000 });
    const label = (await pill.innerText()).trim();
    const demoPill = await p.locator("[data-case-demo-release]").count();
    if (rec === "on") ok(`QA-1392 (1): the case's release shows no "Demo release" beside it, ${at}`, demoPill === 0, { demoPill });
    else ok(`QA-1392 (1) fail-side: the case's release still says "Demo release" beside it, ${at}`, demoPill === 1 && /Demo release/.test(await p.locator("[data-case-demo-release]").innerText()));
    ok(`QA-1392 (1): the release name still shows (${label}) and links to its set-up in Content, ${at}`, /^Release \d+/.test(label) && /^\/c\/[\w-]+$/.test((await pill.getAttribute("href")) ?? ""), { label, href: await pill.getAttribute("href") });
    // (2) The release notice under the header.
    const notice = p.locator("[data-release-notice]");
    await notice.waitFor({ timeout: 30_000 });
    const nt = await notice.innerText();
    if (rec === "on") ok(`QA-1392 (2): the release notice says no "Demo release", ${at}`, /is out/.test(nt) && !/Demo release/.test(nt), nt);
    else ok(`QA-1392 (2) fail-side: the release notice still says "Demo release", ${at}`, /is out Demo release/.test(nt.replace(/\s+/g, " ")), nt);
    // (3) "What changes for this case": its description.
    await p.locator("[data-release-open]").click();
    const dlg = p.getByRole("dialog", { name: "What changes for this case" });
    await dlg.waitFor({ timeout: 30_000 });
    await p.waitForFunction(() => !/Reading the releases/.test(document.querySelector("[role=dialog]")?.textContent ?? ""), null, { timeout: 30_000 });
    const desc = await dlg.innerText();
    if (rec === "on") ok(`QA-1392 (3): "What changes for this case" says no "(a Demo release)", ${at}`, /Release 1 → Release \d+ of/.test(desc) && !/Demo release/.test(desc), desc.slice(0, 300));
    else ok(`QA-1392 (3) fail-side: "What changes for this case" still says "(a Demo release)", ${at}`, /Release 1 → Release \d+ of .*\(a Demo release\)/.test(desc), desc.slice(0, 300));
    await p.keyboard.press("Escape"); await dlg.waitFor({ state: "hidden" });
    // (4) Add a person: the Name hint. Main has no case tabs: the people and their Add buttons are on the one case page.
    await p.goto(`${BASE}/cases/${caseId}`, { waitUntil: "networkidle" });
    const add = p.locator("button[data-add-role]:not([disabled])").first();   // the first person this case may still add
    await add.click();
    const ad = p.getByRole("dialog").filter({ has: p.getByLabel("Name", { exact: true }) });
    await ad.waitFor({ timeout: 30_000 });
    await p.waitForLoadState("networkidle");
    const at4 = await ad.innerText();
    const bio = await ad.locator("[data-biometrics-waits]").count();
    if (rec === "on") ok(`QA-1392 (4): Add a person says no "Sample names only in the prototype", ${at}`, !/Sample names only/.test(at4), at4.slice(0, 300));
    else ok(`QA-1392 (4) fail-side: Add a person still says "Sample names only in the prototype", ${at}`, /Sample names only in the prototype/.test(at4), at4.slice(0, 300));
    const bioText = bio ? (await ad.locator("[data-biometrics-waits]").innerText()).trim() : "";
    if (rec === "on") bioOn = bioText;
    else ok(`QA-1392 (4): the biometrics line is the same with recording on and off ("${bioText}"), @${w}`, bioText !== "" && bioOn === bioText, { on: bioOn, off: bioText });
    ok(`QA-1392: no sideways page scroll, ${at}`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await c.close();
  }
}
await b.close();
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
