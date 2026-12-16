// CP1-UPLOAD-STATE (R1.66, R1.101; CR-654): after an upload on a person's own link, the person sees "Uploaded ✓ — we're
// checking it" (Sample wording) at once and until the virus check answers; a clean file then reads "Sent ✓"; an infected
// one is removed, its line reopens ("Needed again") with a plain message asking for a new upload, and the file is never
// served; a file the scanner could not check stays on the checking line and never reopens the line.
// The scan is the reference app's stand-in (EicarOnlyScan: the fake's own rule, ports/scan.ts eicarVerdict): a file
// holding the EICAR test string is INFECTED; a file whose bytes are gone when it is scanned answers ERROR (`not_found`),
// which the scan job keeps SCAN_PENDING (PF-F3 rule 3). Named checks, one per "Done when" line:
//   U1 at 375 px, keyboard only: the upload button is reached by Tab and Enter opens the chooser; once stored the status
//      line reads the checking words at once, the file's own line reads them too, and focus is back on the button
//   U2 the clean file: once the scan job marks it CLEAN the page (without a reload: it asks again while checking) reads
//      "Sent ✓" on the file and in the status line; the line is not reopened
//   U3 the EICAR test file: QUARANTINED; the line reads "Needed again", the file the plain removal words, an upload
//      button is offered again; underneath its bytes answer 410 (never served) and 409 while it was being checked
//   U4 the scanner ERROR: the file stays SCAN_PENDING; the page keeps the checking words; the line is not reopened
//   U5 1024 and 1440 px: no sideways scroll; axe finds no WCAG A/AA violation on the documents section; no page error
//   U6 (break M1) the list's ask-again answered 503 twice while a slow upload runs on another line: the list stays on
//      screen and the upload finishes and is stored
// Sample people and synthetic files only (the EICAR file is built at run time, never committed); US$0, no model call,
// live AI off. Never :4400. Run from prototype/ (HEADED=1 opens a visible browser):
//   zsh studio/tools/isolated.sh cp1up 4447 start PLATFORM_IDENTITY=local && tsx studio/tests/check_cp1_upload_state_browser.ts 4447 xr_studio_cp1up
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { chromium, type Page } from "playwright";
import { textPdf } from "../acceptance/lib/fixtures.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { EICAR } from "../ports/scan.ts";
import { LINK_FILE_WORDS } from "../contracts/person-link.ts";
import { client, recorder } from "./runtime/api.ts";

// Arguments: <port> xr_studio_<name> (run-suites.sh renames both for its own copy).
const PORT = Number(process.argv[2] ?? 4447), DBNAME = process.argv[3] ?? "xr_studio_cp1up", NAME = DBNAME.replace(/^xr_studio_/, "");
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://127.0.0.1:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const VAR = join(STUDIO, "var", `isolated-${NAME}`);
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "CP1-UPLOAD-STATE"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const { call, sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0]?.trim() ?? "";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
const run = Date.now().toString(36);
const OFFICER = "user-O", REP = "user-R", CLIENT = "user-P";
const until = async (fn: () => Promise<boolean> | boolean, ms: number) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 1000)); } return false; };

// ------------------------------------------------------------------------------------------------ setup (Sample)
await seedSampleFirms(db);
const vv = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id and r.status = 'RELEASED')`);
if (!vv()) await call("POST", "/demo/load", { sample: "configured" }, "user-A");
const caseId = (await call("POST", "/runtime/cases", { combinationId: vv(), reference: `CP1UP-${run}`, clientActor: CLIENT, principal: { displayName: `Sample Client CP1 ${run}` }, representative: REP, caseOfficers: [OFFICER] }, OFFICER)).body?.id as string;
const person = (await call("GET", `/runtime/cases/${caseId}/checklist`, undefined, OFFICER)).body?.people?.[0]?.subject as string;
const partner = (await call("POST", `/runtime/cases/${caseId}/people`, { role: "spouse_or_partner", displayName: `Sample Partner CP1 ${run}` }, OFFICER)).body?.subject_id as string;
const dob = (y: number) => { const d = new Date(); d.setUTCFullYear(d.getUTCFullYear() - y); return d.toISOString().slice(0, 10); };
for (const [s, y] of [[person, 40], [partner, 38]] as const) await call("PUT", `/runtime/cases/${caseId}/answers/${s}/person.date_of_birth`, { value: dob(y), expectedId: null }, OFFICER);
const ADDRESS = `partner.cp1up.${run}@example.com`;
await call("POST", `/runtime/cases/${caseId}/people/${partner}/link`, { address: ADDRESS }, CLIENT);
const inbox = async () => ((await call("GET", `/demo/inbox?address=${encodeURIComponent(ADDRESS)}`, undefined, null)).body?.messages ?? []) as { kind: string; link?: string; body?: string }[];
const tok = /#t=([A-Za-z0-9_-]{43})/.exec((await inbox()).find((x) => x.kind === "link")?.link ?? "")?.[1] ?? "";
await call("POST", "/link/code/send", { token: tok }, null);
const code = (/code is (\d{3}) (\d{3})/.exec((await inbox()).find((x) => x.kind === "code")?.body ?? "") ?? []).slice(1).join("");
const session = ((await call("POST", "/link/code", { token: tok, code }, null)).body?.session as string) ?? "";
await fetch(`${BASE}/api/link/consent`, { method: "POST", headers: { authorization: `Bearer ${session}` } });
const lines = (((await call("GET", `/runtime/cases/${caseId}/checklist`, undefined, OFFICER)).body?.people ?? []).find((p: { subject: string }) => p.subject === partner)?.lines ?? [])
  .filter((l: { set?: unknown; state: string }) => !l.set && ["not_requested", "requested", "rejected"].includes(l.state)) as { id: string }[];
const [lineClean, lineBad, lineErr] = lines;
ok("CP1-UPLOAD-STATE setup: a Sample case, the partner's own link opened with its code, three open lines of their own", !!caseId && !!session && !!lineErr, { caseId, session: !!session, lines: lines.length });
if (!lineErr) { summary(); process.exit(1); }

const fileOn = (lineId: string) => sql(`select d.id || '|' || f.id || '|' || f.scan_state || '|' || f.firm_id || '|' || f.key from case_document d join plat_file f on f.key = d.storage_key where d.checklist_line_id = '${lineId}' and d.current order by d.uploaded_at desc limit 1`).split("|");
const stateOf = (fileId: string) => sql(`select scan_state from plat_file where id = '${fileId}'`);
const bytes = async (docId: string) => (await call("GET", `/runtime/documents/${docId}/file`, undefined, OFFICER)).status;
const row = (lineId: string) => `[data-link-line="${lineId}"]`;
const errors: string[] = [];

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1", slowMo: process.env.HEADED === "1" ? 150 : 0 }));
const open = async (width: number, height: number) => {
  const ctx = await browser.newContext({ viewport: { width, height }, baseURL: BASE, colorScheme: "light", reducedMotion: "reduce", deviceScaleFactor: 2 });
  await ctx.addInitScript((v) => { try { sessionStorage.setItem("xr-link-session", v); } catch { /* private window */ } }, JSON.stringify({ session, case_id: caseId, subject_id: partner }));
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(`${width}: ${e.message}`));
  await p.goto("/link");
  await p.locator(`${row(lineClean.id)} [data-link-upload]`).first().waitFor({ timeout: 60_000 });
  await p.waitForLoadState("networkidle").catch(() => undefined);   // a fresh copy's first load: the page settles first
  return { ctx, p };
};
/** Keyboard only: Tab until the line's upload button has focus, Enter opens the chooser. */
async function uploadByKeyboard(p: Page, lineId: string, name: string, buffer: Buffer) {
  const button = p.locator(`${row(lineId)} [data-link-upload]`).first();
  let reached = false;
  const seen: string[] = [];
  for (let i = 0; i < 80 && !reached; i++) { await p.keyboard.press("Tab"); reached = await button.evaluate((e) => e === document.activeElement); seen.push(await p.evaluate(() => `${document.activeElement?.tagName}:${(document.activeElement?.textContent ?? "").trim().slice(0, 24)}`)); }
  if (!reached) { console.log(`FAIL  the upload button on ${lineId} was not reached by Tab; focus went: ${seen.slice(0, 30).join(" › ")}`); return { reached, atOnce: null, focusBack: false, status: p.locator(`${row(lineId)} [data-upload-words]`) }; }
  // Enter once more if the first opened nothing (a re-render as the list asks again can land on the key press).
  let fc = null;
  for (let i = 0; i < 2 && !fc; i++) { const chooser = p.waitForEvent("filechooser", { timeout: 8_000 }).catch(() => null); await button.focus(); await p.keyboard.press("Enter"); fc = await chooser; }
  if (!fc) { console.log(`FAIL  Enter on the upload button of ${lineId} opened no file chooser; focus on: ${await p.evaluate(() => document.activeElement?.outerHTML.slice(0, 160))}`); return { reached: false, atOnce: null, focusBack: false, status: p.locator(`${row(lineId)} [data-upload-words]`) }; }
  await fc.setFiles({ name, mimeType: "application/pdf", buffer });
  const status = p.locator(`${row(lineId)} [data-upload-words]`);
  await p.locator(`${row(lineId)} [data-upload-words='done'], ${row(lineId)} [data-upload-refused]`).first().waitFor({ state: "attached", timeout: 60_000 });   // QA-847: a done status line is empty (the file's own line says it), so it is attached, not visible
  // At once: the checking words in the line, in the status line until the list holds the file, then on the file's own
  // line (the status line clears); said once, never twice (review nit 1).
  const said = (await p.locator(row(lineId)).innerText()).split(LINK_FILE_WORDS.checking).length - 1;
  const atOnce = said === 1 ? LINK_FILE_WORDS.checking : `${said}× in: ${await p.locator(row(lineId)).innerText()}`;
  await p.waitForTimeout(300);
  const focusBack = await button.evaluate((e) => e === document.activeElement);
  return { reached, atOnce, focusBack, status };
}

try {
  // ------------------------------------------------------------- U1: 375 px, keyboard only, the checking line at once
  const { ctx, p } = await open(375, 800);
  const clean = Buffer.from(textPdf(["SYNTHETIC SPECIMEN - CP1-UPLOAD-STATE clean", run]));
  const u1 = await uploadByKeyboard(p, lineClean.id, `clean-${run}.pdf`, clean);
  if (!u1.reached) { ok("CP1 U1: the first upload was chosen by keyboard", false); throw new Error("stopped: no upload to follow"); }
  const [docC, fileC] = fileOn(lineClean.id);
  const fileWords1 = await p.locator(`${row(lineClean.id)} [data-link-file]`).first().textContent({ timeout: 10_000 }).catch(() => null);
  const servedWhileChecking = stateOf(fileC) === "CLEAN" ? null : await bytes(docC);
  await p.locator("[data-link-documents]").screenshot({ path: join(SHOTS, "u1-375-checking.png") });
  ok("CP1 U1: at 375 px, keyboard only, the upload button is reached by Tab and Enter; once stored the status line reads the checking words at once",
    u1.reached && u1.atOnce === LINK_FILE_WORDS.checking, { reached: u1.reached, atOnce: u1.atOnce });
  const listed1 = await p.waitForFunction((sel) => !!document.querySelector(sel), `${row(lineClean.id)} [data-link-file]`, { timeout: 15_000 }).then(() => true, () => false);
  ok("CP1 U1 (QA-847): once the list holds the file, the status line is empty and the file's own line (a polite live region) says the checking words: once, not twice",
    listed1 && (await u1.status.textContent()) === "" && (await p.locator(`${row(lineClean.id)} [data-link-files]`).getAttribute("aria-live")) === "polite", { listed1, status: await u1.status.textContent() });
  ok("CP1 U1: the file's own line reads the checking words too (or Sent once the scan already answered); focus is back on the upload button",
    !!fileWords1 && (fileWords1.endsWith(LINK_FILE_WORDS.checking) || (stateOf(fileC) === "CLEAN" && fileWords1.endsWith(LINK_FILE_WORDS.sent))) && u1.focusBack, { fileWords1, focusBack: u1.focusBack });
  ok("CP1 U1: underneath, the file is not served while it is checked (409)", servedWhileChecking === null || servedWhileChecking === 409, { servedWhileChecking });

  // The two others in the same minute, so one sweep answers all three.
  const eicar = Buffer.concat([Buffer.from(textPdf(["SYNTHETIC SPECIMEN - CP1-UPLOAD-STATE infected test file", run])), Buffer.from(`\n%${EICAR}\n`)]);
  const u3 = await uploadByKeyboard(p, lineBad.id, `infected-${run}.pdf`, eicar);
  const [docB, fileB] = fileOn(lineBad.id);
  const servedB = stateOf(fileB) === "QUARANTINED" ? null : await bytes(docB);
  const err = Buffer.from(textPdf(["SYNTHETIC SPECIMEN - CP1-UPLOAD-STATE unreadable", run]));
  const u4 = await uploadByKeyboard(p, lineErr.id, `unreadable-${run}.pdf`, err);
  const [, fileE, stateE0, firmE, keyE] = fileOn(lineErr.id);
  // The scanner ERROR: the stored bytes are gone before the scan reads them (the stand-in answers ERROR not_found).
  const onDisk = join(VAR, "front-office-files", (firmE ?? "").toLowerCase(), keyE ?? "");
  const removed = stateE0 === "SCANNING" && existsSync(onDisk); if (removed) rmSync(onDisk);
  ok("CP1 U3/U4: the infected and the unreadable files show the checking words at once too", u3.atOnce === LINK_FILE_WORDS.checking && u4.atOnce === LINK_FILE_WORDS.checking && removed, { u3: u3.atOnce, u4: u4.atOnce, removed, stateE0 });

  // ------------------------------------------------------------------------------ U2: clean → sent, no reload
  const answered = await until(() => stateOf(fileC) === "CLEAN" && stateOf(fileB) === "QUARANTINED" && stateOf(fileE) === "SCAN_PENDING", 180_000);
  ok("CP1 U2-U4 underneath: the scan job answered: CLEAN, QUARANTINED, and SCAN_PENDING for the file it could not read", answered, { c: stateOf(fileC), b: stateOf(fileB), e: stateOf(fileE) });
  const sentShown = await p.waitForFunction((sel) => (document.querySelector(sel)?.textContent ?? "").endsWith("Sent ✓"), `${row(lineClean.id)} [data-link-file]`, { timeout: 15_000 }).then(() => true, () => false);
  ok("CP1 U2: without a reload the clean file reads \"Sent ✓\" on its own line (QA-847: the status line stays empty); the line is not reopened",
    sentShown && (await u1.status.textContent()) === "" && (await p.locator(`${row(lineClean.id)} [data-link-line-state]`).textContent()) !== LINK_FILE_WORDS.again,
    { file: await p.locator(`${row(lineClean.id)} [data-link-file]`).first().textContent(), status: await u1.status.textContent() });

  // ---------------------------------------------------------------- U3: infected → reopened, plain words, never served
  const removedShown = await p.locator(`${row(lineBad.id)} [data-link-file="removed"]`).waitFor({ timeout: 15_000 }).then(() => true, () => false);
  const badLine = (await p.locator(row(lineBad.id)).innerText()).replace(/\s+/g, " ");
  ok("CP1 U3: the EICAR file reopens its line (\"Needed again\") with the plain words asking for a new upload (said once), and an upload button is offered",
    removedShown && (await p.locator(`${row(lineBad.id)} [data-link-line-state]`).textContent()) === LINK_FILE_WORDS.again && badLine.split(LINK_FILE_WORDS.removed).length - 1 === 1
    && (await p.locator(`${row(lineBad.id)} [data-link-upload]`).count()) > 0 && (await u3.status.textContent()) === "" /* QA-847: the removal is said once, on the file's line */ && !/virus|EICAR|infected/i.test(badLine.replace(`infected-${run}.pdf`, "")), badLine);
  ok("CP1 U3: underneath, the EICAR file is never served (409 while checked, 410 once removed)", (servedB === null || servedB === 409) && (await bytes(docB)) === 410, { servedB });
  await p.locator(row(lineBad.id)).screenshot({ path: join(SHOTS, "u3-375-removed.png") });

  // ----------------------------------------------------------------- U4: scanner ERROR → still checking, never reopened
  await p.reload(); await p.locator(`${row(lineErr.id)} [data-link-file]`).first().waitFor({ timeout: 30_000 });
  const errWords = await p.locator(`${row(lineErr.id)} [data-link-file]`).first().textContent();
  ok("CP1 U4: the file the scanner could not check keeps the checking words; its line is not reopened (no \"Needed again\", nothing removed)",
    !!errWords?.endsWith(LINK_FILE_WORDS.checking) && (await p.locator(`${row(lineErr.id)} [data-link-line-state]`).textContent()) !== LINK_FILE_WORDS.again && (await p.locator(`${row(lineErr.id)} [data-link-file="removed"]`).count()) === 0, errWords);
  const fit375 = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok("CP1 U5: at 375 px no sideways scroll", fit375 <= 0, fit375);
  await ctx.close();

  // --------------------------------------------------------------------- U5: 1024 and 1440 px, axe, no page error
  for (const [w, h] of [[1024, 800], [1440, 900]] as const) {
    const o = await open(w, h);
    await o.p.locator(`${row(lineBad.id)} [data-link-file="removed"]`).waitFor({ timeout: 30_000 });
    const fit = await o.p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const axe = await new AxeBuilder({ page: o.p }).include("[data-link-documents]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    await o.p.locator("[data-link-documents]").screenshot({ path: join(SHOTS, `u5-${w}.png`) });
    ok(`CP1 U5: at ${w} px the three states show (sent, removed, checking), no sideways scroll, axe finds no WCAG A/AA violation on the documents section`,
      fit <= 0 && axe.violations.length === 0 && (await o.p.locator("[data-link-file='sent']").count()) > 0 && (await o.p.locator("[data-link-file='checking']").count()) > 0,
      { fit, axe: axe.violations.map((v) => `${v.id}: ${v.nodes.length}`) });
    await o.ctx.close();
  }

  // ------------------------------------------- U6 (break M1): a failed ask-again never drops an upload on another line
  const { ctx: ctx6, p: p6 } = await open(1440, 900);   // the unreadable file is still checking: the page asks every 4 s
  await p6.route("**/api/link/files/uploads/*", async (r) => { if (r.request().method() === "PATCH") await new Promise((res) => setTimeout(res, 2500)); await r.continue().catch(() => undefined); });
  // Review r2 nit 3: only the asks refused while the upload still runs count (not the one its own end makes).
  let refused6 = 0;
  await p6.route("**/api/link/documents", async (r) => { if ((await p6.locator(`${row(lineBad.id)} [data-upload-words]`).getAttribute("data-upload-words").catch(() => null)) !== "done") refused6++; await r.fulfill({ status: 503, contentType: "application/problem+json", body: JSON.stringify({ title: "Service Unavailable", status: 503 }) }); });
  const big = Buffer.from(textPdf(["SYNTHETIC SPECIMEN - CP1-UPLOAD-STATE replacement", run, ...Array.from({ length: 40_000 }, (_, i) => `Sample filler line ${String(i).padStart(6, "0")} for the slow upload (CP1 U6).`)]));
  const [chooser6] = await Promise.all([p6.waitForEvent("filechooser"), p6.locator(`${row(lineBad.id)} [data-link-upload]`).first().click()]);
  await chooser6.setFiles({ name: `replacement-${run}.pdf`, mimeType: "application/pdf", buffer: big });
  const askedWhileUploading = await until(async () => refused6 >= 2, 30_000);
  const listKept = (await p6.locator("[data-link-documents]").count()) === 1 && (await p6.getByText("Your documents could not be loaded").count()) === 0;
  await p6.unroute("**/api/link/documents");
  const done6 = await p6.locator(`${row(lineBad.id)} [data-upload-words='done']`).waitFor({ state: "attached", timeout: 120_000 }).then(() => true, () => false);
  const [docR] = fileOn(lineBad.id);
  ok("CP1 U6 (break M1): two ask-agains answered 503 during a slow upload on another line keep the list on screen, and the upload finishes and is stored",
    askedWhileUploading && listKept && done6 && !!docR && docR !== docB, { refused6, listKept, done6, docR, docB });
  await ctx6.close();
  ok("CP1 U5: no page error", errors.length === 0, errors.slice(0, 3));
} finally {
  await browser.close();
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
