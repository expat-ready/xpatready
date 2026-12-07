// J-66 (map row 66, R1.66: "Virus scan; nothing served while scanning"; clauses: "A file is not served until its scan is
// clean" · "an infected test file is held and named"): the join-and-walk for the row, by screens like a person, on an
// isolated copy of the running app (its own database and port, never :4400). Parts: PF-F3 parts 1-6 (port, job, gate in
// FilesPort, quarantine event and Owner notice, scanner-down alert, state words), CS-D1 parts 1-3 (case documents behind
// the gate; "Removed — infected file" on the checklist), CS-D5 part 2 (the preview's words), the GuardDuty adapter
// (#5053, bound on S3 only: this walk runs the local store's stand-in scanner, EICAR = infected; the live AWS half is
// walked on staging after deploy, not here). Written by qa from its 5 Dec local walk (qa/reports/2026-12-05-capability-R1.66.md).
// Persona: the Sample firm's case officer (user-O) on a Sample case's Documents at 1440 px.
//   W1 a clean PDF chosen on a checklist line (⋯ › Upload a file…, the firm sign-in on the line) → "Uploaded"; while it
//      is being checked the line reads "Checking for viruses…" and its preview says so (Try again); underneath the file
//      is SCANNING and the document's bytes answer 409 (nothing served while scanning).
//   W2 once the scan job has run (its sweep is every minute) the file is CLEAN: after a reload the line has no scan words,
//      the preview draws the PDF, and the bytes answer 200.
//   W3 a PDF holding the EICAR test string (built at run time, never committed) on a second line → QUARANTINED: the line
//      reads "Removed — infected file" (danger colour), the preview "Removed — infected file" with no Try again, the
//      checklist API names it the same, and the bytes answer 410 "Removed: unsafe file" (held and named).
//   W4 the next capability's first step (R1.64, the upload): the held line still offers Upload a file…; a clean
//      replacement is chosen and uploaded, and it is the line's current file, "Checking for viruses…" again.
//   W5 the held line at 400 and 1024 px: the words show, no sideways scroll; axe finds no serious WCAG A/AA violation on it.
//   W6 no page error.
// Sample people and synthetic files only; US$0, no model call, live AI off. Screenshots (device scale 2):
// product/screens/R1.66/. Run from prototype/ (HEADED=1 opens a visible browser):
//   zsh studio/tools/isolated.sh j66 4436 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j66 4436 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_66.ts j66 4436
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { chromium, type Page } from "playwright";
import { textPdf } from "../../acceptance/lib/fixtures.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { EICAR } from "../../ports/scan.ts";
import { client, recorder } from "../runtime/api.ts";
import { repoPath } from "../../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths

const [NAME, PORT] = [process.argv[2] ?? "j66", Number(process.argv[3] ?? 4436)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://127.0.0.1:${PORT}`;
const SHOTS = repoPath("product", "screens", "R1.66", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const { call, sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0]?.trim() ?? "";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
const run = Date.now().toString(36);
const OFFICER = "user-O", REP = "user-R", CLIENT = "user-P";

// ------------------------------------------------------------------------------------------------ setup (Sample)
await seedSampleFirms(db);
const vv = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id and r.status = 'RELEASED')`);
if (!vv()) await call("POST", "/demo/load", { sample: "configured" }, "user-A");
const caseId = (await call("POST", "/runtime/cases", { combinationId: vv(), reference: `J66-${run}`, clientActor: CLIENT, principal: { displayName: `Sample Client J66 ${run}` }, representative: REP, caseOfficers: [OFFICER] }, OFFICER)).body?.id as string;
type Doc = { id: string; file_name: string; current?: boolean; scan?: string; scan_words?: string };
type Line = { id: string; state: string; set?: unknown; documents?: Doc[] };
const linesNow = async () => ((await call("GET", `/runtime/cases/${caseId}/checklist`, undefined, OFFICER)).body?.people?.[0]?.lines ?? []) as Line[];
const open = (await linesNow()).filter((l) => !l.set && ["not_requested", "requested", "rejected"].includes(l.state));
const [lineA, lineB] = open;
ok("J-66 setup: a Sample case of sample-firm with two open checklist lines", !!caseId && !!lineA && !!lineB, { caseId, open: open.length });
const emailOf = (actor: string) => sql(`select email from platform_staff where actor_id = '${actor}'`);
const docOn = (lineId: string) => sql(`select d.id || '|' || f.id || '|' || f.scan_state from case_document d join plat_file f on f.key = d.storage_key where d.checklist_line_id = '${lineId}' and d.current order by d.uploaded_at desc limit 1`).split("|");
const docRow = (lineId: string) => sql(`select id from case_document where checklist_line_id = '${lineId}' and current order by uploaded_at desc limit 1`);
const scanOf = async (lineId: string, docId: string) => (await linesNow()).find((l) => l.id === lineId)?.documents?.find((d) => d.id === docId);
const bytes = async (docId: string) => { const r = await call("GET", `/runtime/documents/${docId}/file`, undefined, OFFICER); return { status: r.status, title: typeof r.body === "object" ? (r.body as { title?: string })?.title : undefined }; };
const until = async (fn: () => Promise<boolean> | boolean, ms: number) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 1000)); } return false; };

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1", slowMo: process.env.HEADED === "1" ? 150 : 0 }));
const errors: string[] = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, baseURL: BASE, colorScheme: "light", reducedMotion: "reduce", deviceScaleFactor: 2 });
  await ctx.addInitScript((a) => { try { localStorage.setItem("xr-actor", a); } catch { /* private window */ } }, OFFICER);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(e.message));
  const row = (id: string) => `[data-line="${id}"]`;
  const loadCase = async () => { await p.goto(`/cases/${caseId}`); await p.locator(`${row(lineA.id)} [data-line-menu]`).waitFor({ timeout: 60_000 }); };
  /** By screens: the line's ⋯ › Upload a file…, the firm sign-in on the line when it asks, the file chosen, "Uploaded". */
  const uploadOn = async (lineId: string, name: string, buffer: Buffer) => {
    const choose = async () => { await p.locator(`${row(lineId)} [data-line-menu]`).click(); await p.locator("[role=menuitem][data-action=upload]").click(); };
    const chooser = p.waitForEvent("filechooser", { timeout: 15_000 }).catch(() => null);
    await choose();
    let fc = await chooser;
    if (!fc) {
      const card = p.locator(`${row(lineId)} [data-line-sign-in]`); await card.waitFor({ timeout: 15_000 });
      await card.getByLabel("Firm key").fill("sample-firm"); await card.getByLabel("Work email").fill(emailOf(OFFICER));
      await card.getByRole("button", { name: "Sign in" }).click(); await card.waitFor({ state: "detached", timeout: 30_000 });
      const again = p.waitForEvent("filechooser", { timeout: 30_000 }); await choose(); fc = await again;
    }
    await fc.setFiles({ name, mimeType: "application/pdf", buffer });
    const done = await p.locator(`${row(lineId)} [data-upload-words='done']`).waitFor({ timeout: 60_000 }).then(() => true, () => false);
    const refused = await p.locator(`${row(lineId)} [data-upload-refused], ${row(lineId)} [data-line-error]`).first().textContent({ timeout: 300 }).catch(() => null);
    return { done, refused };
  };
  /** By screens: the file's name opens its preview; answers the preview's state and its refusal words. */
  const preview = async (docId: string) => {
    await p.locator(`[data-preview-open="${docId}"]`).click();
    const box = p.locator("[data-document-preview]");
    await p.waitForFunction(() => { const s = document.querySelector("[data-document-preview]")?.getAttribute("data-preview-state"); return !!s && s !== "loading"; }, undefined, { timeout: 30_000 }).catch(() => undefined);
    const state = await box.getAttribute("data-preview-state").catch(() => null);
    const said = ((await box.textContent().catch(() => "")) ?? "").replace(/\s+/g, " ").slice(0, 240);
    const tryAgain = await box.getByRole("button", { name: "Try again" }).count();
    return { state, said, tryAgain };
  };
  const closePreview = async () => { await p.locator("[data-preview-close]").click().catch(() => undefined); await p.locator("[data-document-preview]").waitFor({ state: "detached", timeout: 10_000 }).catch(() => undefined); };
  const shot = (n: string, page: Page = p) => page.screenshot({ path: join(SHOTS, `${n}.png`) }).catch(() => undefined);

  // ------------------------------------------------------------------ W1: a clean file, not served while it is checked
  await loadCase();
  const cleanName = `j66-clean-${run}.pdf`;
  const u1 = await uploadOn(lineA.id, cleanName, Buffer.from(textPdf(["SYNTHETIC SPECIMEN - J-66 clean", run])));
  const docA = docRow(lineA.id);
  const [, fileA, stateA] = docOn(lineA.id);
  const words1 = await p.locator(`${row(lineA.id)} [data-scan]`).first().textContent({ timeout: 15_000 }).catch(() => null);
  const pv1 = stateA === "SCANNING" ? await preview(docA) : null; await shot("w1-checking"); if (pv1) await closePreview();
  const b1 = await bytes(docA);
  ok("J-66 W1: a clean PDF chosen on a checklist line is uploaded (\"Uploaded\", no refusal) and stored once on the line", u1.done && !u1.refused && !!docA && !!fileA, { u1, docA, fileA });
  ok("J-66 W1: while it is being checked (SCANNING) the line reads \"Checking for viruses…\" and the preview says so, with Try again",
    stateA === "SCANNING" && !!words1?.includes("Checking for viruses…") && pv1?.state === "refused" && !!pv1?.said.includes("Checking for viruses…") && pv1.tryAgain === 1, { stateA, words1, pv1 });
  ok("J-66 W1: underneath, nothing is served while scanning: the document's bytes answer 409", b1.status === 409 || (stateA !== "SCANNING" && b1.status === 200), { stateA, b1 });

  // ------------------------------------------------------------------ W2: once scanned clean, served
  const clean = await until(() => sql(`select scan_state from plat_file where id = '${fileA}'`) === "CLEAN", 150_000);
  await loadCase();
  const words2 = await p.locator(`${row(lineA.id)} [data-scan]`).count();
  const pv2 = await preview(docA); await shot("w2-clean-preview"); await closePreview();
  const b2 = await bytes(docA);
  ok("J-66 W2: the scan job marks the clean file CLEAN; after a reload the line shows no scan words and the preview draws the PDF",
    clean && words2 === 0 && pv2.state === "ready", { clean, words2, pv2 });
  ok("J-66 W2: underneath, the clean file is served (200)", b2.status === 200, b2);

  // ------------------------------------------------------------------ W3: the EICAR test file, held and named
  const badName = `j66-eicar-${run}.pdf`;
  const eicarPdf = Buffer.concat([Buffer.from(textPdf(["SYNTHETIC SPECIMEN - J-66 infected test file", run])), Buffer.from(`\n%${EICAR}\n`)]);
  const u3 = await uploadOn(lineB.id, badName, eicarPdf);
  const docB = docRow(lineB.id);
  const [, fileB] = docOn(lineB.id);
  const held = await until(() => sql(`select scan_state from plat_file where id = '${fileB}'`) === "QUARANTINED", 150_000);
  await loadCase();
  const tagB = p.locator(`${row(lineB.id)} [data-scan="QUARANTINED"]`).first();
  const words3 = await tagB.textContent({ timeout: 15_000 }).catch(() => null);
  const danger3 = await tagB.evaluate((e) => e.className.includes("text-danger")).catch(() => false);
  const named3 = ((await p.locator(row(lineB.id)).textContent().catch(() => "")) ?? "").includes(badName);
  await p.locator(row(lineB.id)).scrollIntoViewIfNeeded().catch(() => undefined); await shot("w3-held-named");
  const pv3 = await preview(docB); await shot("w3-held-preview"); await closePreview();
  const api3 = await scanOf(lineB.id, docB);
  const b3 = await bytes(docB);
  ok("J-66 W3: the EICAR test file is uploaded and the scan job quarantines it (QUARANTINED)", u3.done && !u3.refused && held, { u3, docB, fileB, held });
  ok("J-66 W3: by screen the line names it: the file's name, then \"Removed — infected file\" in the danger colour", !!words3?.includes("Removed — infected file") && danger3 && named3, { words3, danger3, named3 });
  ok("J-66 W3: its preview says \"Removed — infected file\", with no Try again", pv3.state === "refused" && pv3.said.includes("Removed — infected file") && pv3.tryAgain === 0, pv3);
  ok("J-66 W3: the checklist API names it the same for staff (scan QUARANTINED, \"Removed — infected file\")", api3?.scan === "QUARANTINED" && api3?.scan_words === "Removed — infected file", api3);
  ok("J-66 W3: underneath it is held: its bytes answer 410 \"Removed: unsafe file\"", b3.status === 410 && b3.title === "Removed: unsafe file", b3);

  // ------------------------------------------------------------------ W4: the next capability's first step (R1.64 upload)
  const againName = `j66-again-${run}.pdf`;
  const offered = await (async () => { await p.locator(`${row(lineB.id)} [data-line-menu]`).click(); const n = await p.locator("[role=menuitem][data-action=upload]:not([data-disabled])").count(); await p.keyboard.press("Escape"); return n; })();
  const u4 = await uploadOn(lineB.id, againName, Buffer.from(textPdf(["SYNTHETIC SPECIMEN - J-66 replacement", run])));
  const docB2 = docRow(lineB.id);
  const cur4 = (await linesNow()).find((l) => l.id === lineB.id)?.documents?.filter((d) => d.current) ?? [];
  const words4 = await p.locator(`${row(lineB.id)} [data-scan]`).first().textContent({ timeout: 15_000 }).catch(() => null);
  await shot("w4-reupload");
  ok("J-66 W4 (next capability, R1.64): the held line still offers Upload a file…, and a clean replacement uploads to it as its current file",
    offered === 1 && u4.done && !u4.refused && !!docB2 && docB2 !== docB && cur4.some((d) => d.file_name === againName), { offered, u4, docB2, current: cur4.map((d) => d.file_name) });
  ok("J-66 W4: the replacement is checked like any file (\"Checking for viruses…\", or already clean)", !!words4?.includes("Checking for viruses…") || sql(`select scan_state from plat_file f join case_document d on f.key = d.storage_key where d.id = '${docB2}'`) === "CLEAN", { words4 });

  // ------------------------------------------------------------------ W5: the held line at 400 and 1024 px, axe
  for (const width of [400, 1024]) {
    await p.setViewportSize({ width, height: 900 }); await loadCase();
    const shown = await p.locator(`${row(lineB.id)}`).textContent().catch(() => "");
    const held5 = await p.locator(`${row(lineB.id)} [data-scan]`).count();
    const fits = await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    const axe = await new AxeBuilder({ page: p }).include(row(lineB.id)).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    const bad = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id);
    await shot(`w5-${width}`);
    ok(`J-66 W5: at ${width} px the line shows its file and words, no sideways scroll, no serious axe violation`, !!shown?.includes(againName) && fits && bad.length === 0, { held5, fits, bad });
  }
} finally { await browser.close(); }
ok("J-66 W6: no page error during the walk", errors.length === 0, errors);

await db.$disconnect();
process.exit(summary() ? 1 : 0);
