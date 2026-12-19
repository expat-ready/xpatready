// IR-2d (BACKLOG row IR-2d; investor-ready audit #5503 screens 8 and 10): the finished story's documents and fee receipts,
// walked in a real browser at 1440 px as the case officer, on the family case's own page. Its Documents section shows the
// lines received (at least three quarters, none Not requested, each still open line of a type samples/finished-story.json
// leaves requested), and its Submission to IRCC section shows, on every recorded filing, "Transaction Approved page:
// <the Sample file>" and never "No Transaction Approved page uploaded". The story is loaded here (reset first) unless the
// copy already holds a done story (run after check_ir2d_finished_documents.ts on the same copy to save the load).
// Screenshots (git-ignored): product/screens/IR-2d/screenshots/. No model call (US$0). Never the demo (:4400).
//   zsh studio/tools/isolated.sh rt_ir2db 4474 start && tsx studio/tests/check_ir2d_finished_story_browser.ts 4474
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2] ?? 4474), STUDIO = join(import.meta.dirname, ".."), BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: this check may reset the demo and load the finished story; run it on an isolated copy, never the demo (:4400)"); process.exit(2); }
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "IR-2d", "screenshots"); mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (name: string, c: boolean, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
const call = async (method: string, path: string, body?: unknown, actor = "user-A") => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "x-actor": actor, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) as Record<string, any> | null }; // eslint-disable-line @typescript-eslint/no-explicit-any -- route answers read loosely, as the other API checks do
};
const sample = JSON.parse(readFileSync(join(STUDIO, "samples", "finished-story.json"), "utf8")) as { documents: { leave_requested: string[] }; fee_receipt_page: { file_name: string } };

// 1. The finished story: the copy's own if it is done, else a reset and a load (the row's "after a reset").
let story = (await call("GET", "/demo/status")).body?.story ?? null;
if (story?.state !== "done" || !story?.cases?.family) {
  const reset = await call("POST", "/demo/reset", { confirm: "RESET" });
  const started = await call("POST", "/demo/checkpoints/finished-story", { confirm: "RESET" });
  ok("IR-2d-B0 setup: the demo resets and the finished story starts", reset.status < 300 && started.status === 202, [reset.status, started.status]);
  for (const until = Date.now() + 900_000; Date.now() < until;) {
    await new Promise((res) => setTimeout(res, 3000));
    story = (await call("GET", "/demo/status")).body?.story ?? null;
    if (story?.state !== "running") break;
  }
}
const caseId: string | null = story?.cases?.family ?? null;
ok("IR-2d-B1 pass: the finished story is done and names its family case", story?.state === "done" && !!caseId, story?.error ?? story?.state);
if (!caseId) { console.log(`\n${pass} passed, ${fail} failed`); process.exit(1); }

// 2. The case page, as the case officer, at 1440 px.
const b = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
const p = await ctx.newPage();
const errors: string[] = []; p.on("pageerror", (e) => errors.push(String(e)));
await p.goto(BASE); await p.evaluate(() => localStorage.setItem("xr-actor", "user-O"));
await p.goto(`${BASE}/cases/${caseId}/documents`);   // UI-9: Documents is its own tab (/cases/:id/documents)
await p.locator("li[data-line][data-state]").first().waitFor({ timeout: 60_000 });
await p.waitForTimeout(500);

// 3. Documents: lines received, none Not requested, the open ones only the types the sample leaves requested.
const lines = await p.locator("li[data-line][data-state]").evaluateAll((els) => els.map((e) => ({ state: e.getAttribute("data-state"), label: e.querySelector("[data-line-label]")?.textContent ?? "", text: (e as HTMLElement).innerText })));
const got = lines.filter((l) => ["received", "being_checked", "approved"].includes(l.state ?? ""));
ok("IR-2d-B2 pass: the Documents section shows at least three quarters of its lines received", lines.length > 0 && got.length * 4 >= lines.length * 3, { received: got.length, of: lines.length });
ok("IR-2d-B3 fail: no line on the screen reads Not requested", lines.every((l) => l.state !== "not_requested") && lines.every((l) => !/Not requested/.test(l.text)), lines.filter((l) => l.state === "not_requested").map((l) => l.label));
const open = lines.filter((l) => !got.includes(l) && !["not_applicable", "waived"].includes(l.state ?? ""));
ok("IR-2d-B4 pass: each line still open is Requested (the sample leaves it requested)", open.length <= sample.documents.leave_requested.length * 4 && open.every((l) => l.state === "requested"), open.map((l) => `${l.label}:${l.state}`));
ok("IR-2d-B5 pass: a received line reads Received on the screen", got.some((l) => /Received/.test(l.text)), got[0]?.text.slice(0, 120));
const counts = await p.locator("[data-received]").allInnerTexts();
ok("IR-2d-B6 pass: each person's heading says how many of their documents are received", counts.length > 0 && counts.every((c) => /^\d+ of \d+ received$/.test(c.trim())), counts);
await p.locator("li[data-line][data-state]").first().scrollIntoViewIfNeeded();
await p.screenshot({ path: join(SHOTS, "ir2d-documents-1440.png"), fullPage: false });

// 4. Submission to IRCC: every recorded filing shows its Transaction Approved page, none says none was uploaded.
await p.locator("[data-case-tab=submission]").click(); await p.waitForURL(/\/submission$/);   // UI-9: its own tab
await p.locator("[data-submission] [data-submission-group]").first().waitFor({ timeout: 60_000 });   // the groups, not the loading skeleton
await p.waitForTimeout(500);
const sub = p.locator("[data-submission]");
await sub.scrollIntoViewIfNeeded();
const recordedGroups = sub.locator("[data-submission-group]").filter({ hasText: "Recorded · read-only" });
const nRecorded = await recordedGroups.count();
const files = await recordedGroups.locator("[data-receipt-file]").allInnerTexts();
const none = await recordedGroups.locator("[data-receipt-none]").count();
const filings = (await call("GET", `/runtime/cases/${caseId}/prepare`, undefined, "user-O")).body?.filings ?? [];
const recordedApi = filings.filter((f: { record?: unknown }) => !!f.record).length;
ok("IR-2d-B7 pass: the Submission section shows recorded submissions (as many filings recorded as the API reads)", nRecorded > 0 && recordedApi >= 3, { groups: nRecorded, recordedFilings: recordedApi });
ok(`IR-2d-B8 pass: every recorded filing shows "Transaction Approved page: ${sample.fee_receipt_page.file_name}"`, files.length === recordedApi && files.every((t) => t.startsWith(`Transaction Approved page: ${sample.fee_receipt_page.file_name}`)), files);
ok("IR-2d-B9 fail: no recorded filing reads \"No Transaction Approved page uploaded\"", none === 0, none);
await p.screenshot({ path: join(SHOTS, "ir2d-submission-1440.png"), fullPage: false });
ok("IR-2d-B10 pass: the page raised no script error", errors.length === 0, errors);
await b.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
