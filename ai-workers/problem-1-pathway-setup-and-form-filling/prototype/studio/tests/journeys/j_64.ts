// J-64 (map row 64, R1.64: "Upload that resumes after a dropped connection"): the join-and-walk for the row, by screens
// like a person, on an isolated copy of the running app (its own database and port, never :4400). Parts: PF-F2 part 1
// (the tus rail, #3277), part 1b (#3640), part 2 (the browser client, #3303) and CS-D1u (the staff case-document door
// on the rail and the Documents panel's upload; this journey's own row), CS-D1 part 2 (the STAFF door with a checklist line
// and the CLIENT_LINK door), CS-D1 part 3 (W7, W8 by screens: the checklist line and the link page on the rail).
// Persona: the Sample firm's case officer, signed in to the firm, adding a letter of invitation (Sample) for a client.
//   W1 the officer opens a Sample case's Documents at 1440 px, signs in to the firm inline, uploads a ~6 MB Sample PDF;
//      the browser goes offline mid-upload (context.setOffline) → "Upload paused: reconnecting"; back online →
//      "Resumed, N%" with N > 0 → the document is listed on the panel; the stored sha256 is the original's.
//   W2 underneath: one plat_file row (SCANNING) and one new document version; a repeated finish (an empty PATCH at the
//      end, then HEAD) → the same file id, no second row.
//   W3 sample-solo's Owner gets 404 on HEAD and PATCH of W1's upload id.
//   W4 a .pdf-named file whose bytes are not an allowed kind → PF-F4's words on screen, no row, no file.
//   W5 W1's cut and resume on a Pixel 7.
//   W6 at 1024 px, keyboard only: Add, sign in with the keyboard, focus is back on Add; Enter uploads; focus is back on
//      Add after it; axe finds no WCAG A/AA violation on the Documents panel. A staff member whose only role is Read only
//      (labelled test data) is told so in words, never "no longer on the server".
// Sample people and synthetic files only; US$0, no model call, live AI off. Screenshots (device scale 2):
// product/screens/CS-D1u/. Run from prototype/ (HEADED=1 opens a visible browser, slowed):
//   zsh studio/tools/isolated.sh j64 4434 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j64 4434 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_64.ts j64 4434
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { chromium, devices, type BrowserContext, type Page, type Route } from "playwright";
import { textPdf } from "../../acceptance/lib/fixtures.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "../runtime/api.ts";

const [NAME, PORT] = [process.argv[2] ?? "j64", Number(process.argv[3] ?? 4434)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://127.0.0.1:${PORT}`, STUDIO = join(import.meta.dirname, "..", "..");
const VAR = join(STUDIO, "var", `isolated-${NAME}`);
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "CS-D1u"); mkdirSync(SHOTS, { recursive: true });
const HEADED = process.env.HEADED === "1";
const { ok, summary } = recorder();
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const { call, sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0]?.trim() ?? "";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
const run = Date.now().toString(36);
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const OFFICER = "user-O", REP = "user-R", OTHER = "user-S", CLIENT = "user-P", MB = 1024 * 1024;
const UPLOADS = "/api/platform/files/uploads";

// ------------------------------------------------------------------------------------------------ setup (Sample)
await seedSampleFirms(db);
const vv = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id and r.status = 'RELEASED')`);
if (!vv()) await call("POST", "/demo/load", { sample: "configured" }, "user-A");
const VV = vv();
const caseId = (await call("POST", "/runtime/cases", { combinationId: VV, reference: `J64-${run}`, clientActor: CLIENT, principal: { displayName: `Sample Client J64 ${run}` }, representative: REP, caseOfficers: [OFFICER] }, OFFICER)).body?.id as string;
const person = (await call("GET", `/runtime/cases/${caseId}/checklist`, undefined, OFFICER)).body?.people?.[0]?.subject as string;
ok("J-64 setup: the Visitor visa is released; a Sample case of sample-firm with its client", !!VV && !!caseId && !!person, { VV, caseId });
const emailOf = (actor: string) => sql(`select email from platform_staff where actor_id = '${actor}'`);
const tokenOf = async (actor: string, firmKey = "sample-firm") => ((await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, email: emailOf(actor), secondStep: true }) })).json().catch(() => ({}))) as { token?: string }).token ?? "";
const tOther = await tokenOf(OTHER, "sample-solo");
if (!tOther || !(await tokenOf(OFFICER))) { console.error("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
const tus = async (token: string, method: string, path: string, headers: Record<string, string> = {}, body?: Uint8Array) => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { authorization: `Bearer ${token}`, "tus-resumable": "1.0.0", ...headers }, ...(body ? { body: Buffer.from(body) } : {}) });
  return { status: r.status, headers: r.headers, text: (await r.text()).trim() };
};
/** A ~n-byte Sample PDF that opens (a text page whose content is long enough). */
const bigPdf = (n: number, tag: string) => textPdf(["SYNTHETIC SPECIMEN - MADE-UP TEST DOCUMENT - NOT VALID", `Letter of invitation (Sample) J-64 ${tag} ${run}`,
  ...Array.from({ length: Math.ceil(n / 64) }, (_, i) => `Sample filler line ${String(i).padStart(7, "0")} for the resumable upload walk (J-64).`)]);
const fileRows = () => Number(sql(`select count(*) from plat_file`));
const docRows = () => Number(sql(`select count(*) from case_document where subject_id = '${person}' and document_type = 'letter_of_invitation'`));

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !HEADED, slowMo: HEADED ? 250 : 0 }));   // LR-183: the shared launch rule
const errors: string[] = [];
/** One walk: open the case's Documents, sign in inline, choose the file, cut the network mid-upload, bring it back. */
async function walk(label: string, ctxOpts: Parameters<typeof browser.newContext>[0], file: { name: string; bytes: Buffer }, cut: boolean, shot: string) {
  const ctx: BrowserContext = await browser.newContext({ ...ctxOpts, baseURL: BASE, colorScheme: "light", reducedMotion: "reduce", deviceScaleFactor: 2 });
  await ctx.addInitScript((a) => {
    try { localStorage.setItem("xr-actor", a); } catch { /* private window */ }
    // The words the person sees, every change in order (the status line under the button).
    const w = window as unknown as { __words: string[] }; w.__words = [];
    new MutationObserver(() => { const t = document.querySelector("[data-upload-words]")?.textContent ?? ""; if (t && w.__words.at(-1) !== t) w.__words.push(t); })
      .observe(document, { subtree: true, childList: true, characterData: true });
  }, OFFICER);
  const page: Page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${label}: ${e.message}`));
  const ids: string[] = []; page.on("response", (r) => { if (r.request().method() === "POST" && r.url().endsWith(UPLOADS) && r.status() === 201) ids.push((r.headers()["location"] ?? "").split("/").pop() ?? ""); });
  await page.goto(`/cases/${caseId}/documents`);   // UI-9: the documents are on their tab
  const add = page.locator(`[data-other-documents="${person}"] [data-other-upload="letter_of_invitation"]`);
  await add.waitFor({ timeout: 60_000 });
  await add.scrollIntoViewIfNeeded();
  await add.click();   // signed out: the firm sign-in shows inline
  const card = page.locator("[data-other-sign-in]");
  await card.waitFor({ timeout: 15_000 });
  await card.getByLabel("Firm key").fill("sample-firm"); await card.getByLabel("Work email").fill(emailOf(OFFICER));
  await card.getByRole("button", { name: "Sign in", exact: true }).click();
  await card.waitFor({ state: "detached", timeout: 30_000 });
  // Each chunk (1 MB) waits 600 ms before it leaves, so the cut lands mid-file (a slow line; the cut itself is the
  // browser's own offline switch, context.setOffline).
  await page.route(`**${UPLOADS}/*`, async (r) => { if (r.request().method() === "PATCH") await new Promise((res) => setTimeout(res, 600)); await r.continue().catch(() => undefined); });
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), add.click()]);
  await chooser.setFiles({ name: file.name, mimeType: "application/pdf", buffer: file.bytes });
  const words = page.locator("[data-upload-words]");
  let paused = false, whileCut = { files: -1, docs: -1 };
  if (cut) {
    await page.waitForFunction(() => /(\d+)%/.test(document.querySelector("[data-upload-words]")?.textContent ?? "") && Number(/(\d+)%/.exec(document.querySelector("[data-upload-words]")!.textContent!)![1]) >= 20, null, { timeout: 60_000 });
    await ctx.setOffline(true);   // the connection drops mid-file
    // A timeout is a loud failure: the step's check below reads paused = false, with the words seen so far.
    paused = await page.waitForFunction(() => (document.querySelector("[data-upload-words]")?.textContent ?? "").endsWith("Upload paused: reconnecting"), null, { timeout: 30_000 })
      .then(() => true, async () => { console.log(`FAIL  ${label}: no "Upload paused: reconnecting" within 30 s; words: ${JSON.stringify(await page.evaluate(() => (window as unknown as { __words: string[] }).__words))}`); return false; });
    whileCut = { files: fileRows(), docs: docRows() };
    await page.screenshot({ path: join(SHOTS, `${shot}-paused.png`) });
    await page.waitForTimeout(1500);
    await ctx.setOffline(false);   // back online
  }
  await page.locator("[data-upload-words='done'], [data-upload-refused]").first().waitFor({ state: "attached", timeout: 120_000 });   // QA-847: wait on the phase, not the words (as check_cp1 does)
  const seen = await page.evaluate(() => (window as unknown as { __words: string[] }).__words);
  const refused = await page.locator("[data-upload-refused]").textContent().catch(() => null);
  return { ctx, page, ids, seen, paused, whileCut, refused, words: await words.textContent() };
}

try {
  // ---------------------------------------------------------------------- W1: cut and resume at 1440 px, listed
  const files0 = fileRows(), docs0 = docRows();
  const doc1 = bigPdf(6 * MB, "w1");
  const w1 = await walk("1440", { viewport: { width: 1440, height: 900 } }, { name: "invitation-letter.pdf", bytes: doc1 }, true, "w1-1440");
  const resumed = w1.seen.map((s) => /Resumed, (\d+)%$/.exec(s)?.[1]).filter((x): x is string => !!x).map(Number);
  ok("R1.64 W1: at 1440 px, offline mid-upload the panel says \"Upload paused: reconnecting\" and nothing is stored yet", w1.paused && w1.whileCut.files === files0 && w1.whileCut.docs === docs0, { paused: w1.paused, whileCut: w1.whileCut });
  ok("R1.64 W1: back online it says \"Resumed, N%\" with N > 0, then finishes (no refusal)", resumed.length > 0 && resumed[0] > 0 && !w1.refused && w1.seen.indexOf(w1.seen.find((s) => s.endsWith("Upload paused: reconnecting"))!) < w1.seen.findIndex((s) => /Resumed/.test(s)), { seen: w1.seen.slice(-6), refused: w1.refused });
  const listed = w1.page.locator(`[data-other-documents="${person}"] [data-other-document][data-current]`).filter({ hasText: "invitation-letter.pdf" });
  const isListed = await listed.waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const stored = rawSql(`select id || '|' || sha256 || '|' || firm_id || '/' || storage_key from case_document where subject_id = '${person}' and document_type = 'letter_of_invitation' and current`).split("|");
  const onDisk = stored[2] ? join(VAR, "front-office-files", stored[2]) : "";   // CS-D1 part 1: the rail's own key in FilesPort
  ok("R1.64 W1: the document is listed on the panel; the stored sha256 is the original's (database and the file kept)",
    isListed && stored[1] === sha(doc1) && !!onDisk && existsSync(onDisk) && sha(readFileSync(onDisk)) === sha(doc1), { isListed, stored: stored.slice(0, 2) });
  await w1.page.locator(`[data-other-documents="${person}"]`).screenshot({ path: join(SHOTS, "w1-1440-listed.png") });

  // ------------------------------------------------------------------------- W2: one row, one version, repeat
  const upload1 = w1.ids.at(-1) ?? "";
  await w1.ctx.close();
  const tOfficer = await tokenOf(OFFICER);   // the browser's sign-in ended the earlier session (one session per person)
  const f1 = sql(`select id from plat_file where key = 'case-documents/${person}/${upload1}'`);
  // qa 3 Dec (QA-817): since PF-F3's scan job (R1.66) merged, the file may already be judged CLEAN when this reads it
  // (a race: red on main in walks 47008894519, green on the next run); SCANNING or CLEAN are both right here.
  const f1State = sql(`select scan_state || '|' || sha256 from plat_file where id = '${f1}'`);
  ok("R1.64 W2: one plat_file row (SCANNING or already CLEAN, the original's sha256) and one new document version",
    fileRows() === files0 + 1 && [`SCANNING|${sha(doc1)}`, `CLEAN|${sha(doc1)}`].includes(f1State) && docRows() === docs0 + 1, { files: [files0, fileRows()], docs: [docs0, docRows()], state: f1State.split("|")[0] });
  const again = await tus(tOfficer, "PATCH", `${UPLOADS}/${upload1}`, { "upload-offset": String(doc1.length), "content-type": "application/offset+octet-stream" }, new Uint8Array(0));
  const againHead = await tus(tOfficer, "HEAD", `${UPLOADS}/${upload1}`);
  ok("R1.64 W2: a repeated finish (an empty PATCH at the end, then HEAD) answers the same file id; no second row, no second version",
    !!f1 && again.headers.get("upload-file-id") === f1 && againHead.headers.get("upload-file-id") === f1 && fileRows() === files0 + 1 && docRows() === docs0 + 1, { patch: again.status, head: againHead.status });

  // ------------------------------------------------------------------------- W3: another firm's Owner → 404
  const oh = await tus(tOther, "HEAD", `${UPLOADS}/${upload1}`), op = await tus(tOther, "PATCH", `${UPLOADS}/${upload1}`, { "upload-offset": String(doc1.length), "content-type": "application/offset+octet-stream" }, new Uint8Array(0));
  ok("R1.64 W3: sample-solo's Owner gets 404 on HEAD and PATCH of W1's upload id", oh.status === 404 && op.status === 404 && !op.headers.get("upload-file-id"), { head: oh.status, patch: op.status });

  // ---------------------------------------------------------------------- W4: not an allowed kind behind .pdf
  const files4 = fileRows(), docs4 = docRows();
  const fake = Buffer.from(`MZ Sample J-64 ${run}: these bytes are no PDF, JPEG or PNG ${"x".repeat(4000)}`);
  const w4 = await walk("1440 refused", { viewport: { width: 1440, height: 900 } }, { name: "letter.pdf", bytes: fake }, false, "w4");
  const upload4 = w4.ids.at(-1) ?? "";
  const keptFile = upload4 && existsSync(join(VAR, "front-office-files", sql(`select id from platform_firm where key = 'sample-firm'`).toLowerCase(), "case-documents", person, upload4));
  ok("R1.64 W4: a .pdf-named file whose bytes are not an allowed kind shows PF-F4's words on screen; no plat_file row, no document, no stored file",
    /Allowed here: PDF, JPEG and PNG\./.test(w4.refused ?? "") && /Nothing was stored\./.test(w4.refused ?? "") && fileRows() === files4 && docRows() === docs4 && !keptFile, { refused: w4.refused, files: [files4, fileRows()], docs: [docs4, docRows()], keptFile });
  ok("R1.64 W4: the refusal is said once (the alert; the status line is empty)", (await w4.page.locator("[data-upload-words]").textContent()) === "", await w4.page.locator("[data-upload-words]").textContent());
  await w4.page.locator(`[data-other-documents="${person}"]`).screenshot({ path: join(SHOTS, "w4-refused-1440.png") });
  await w4.ctx.close();

  // ------------------------------------------------------------------------------- W5: the same on a Pixel 7
  const files5 = fileRows(), docs5 = docRows();
  const doc5 = bigPdf(6 * MB, "w5");
  const w5 = await walk("Pixel 7", { ...devices["Pixel 7"] }, { name: "invitation-letter-phone.pdf", bytes: doc5 }, true, "w5-pixel7");
  const resumed5 = w5.seen.map((s) => /Resumed, (\d+)%$/.exec(s)?.[1]).filter((x): x is string => !!x).map(Number);
  const stored5 = sql(`select sha256 from case_document where subject_id = '${person}' and document_type = 'letter_of_invitation' and current`);
  ok("R1.64 W5: on a Pixel 7 the same cut says \"Upload paused: reconnecting\", then \"Resumed, N%\" (N > 0), and the file is stored once with the original's sha256",
    w5.paused && resumed5.length > 0 && resumed5[0] > 0 && !w5.refused && stored5 === sha(doc5) && fileRows() === files5 + 1 && docRows() === docs5 + 1, { paused: w5.paused, seen: w5.seen.slice(-5), refused: w5.refused });
  // The panel's block fits the phone: nothing of it past the right edge. The case page as a whole is measured too and,
  // when it scrolls sideways because of another panel, said as a NOTE naming that panel (not this row's).
  const fit = await w5.page.evaluate((who) => {
    const vw = document.documentElement.clientWidth, block = document.querySelector(`[data-other-documents="${who}"]`)!;
    const over = [block, ...block.querySelectorAll("*")].filter((e) => e.getBoundingClientRect().right > vw + 0.5 && !e.classList.contains("sr-only")).map((e) => e.tagName);
    const wide = [...document.querySelectorAll("table, pre")].filter((e) => e.getBoundingClientRect().right > vw + 0.5).map((e) => e.closest("section[aria-labelledby]")?.querySelector("h2")?.textContent?.trim() ?? e.tagName);
    return { over, page: document.documentElement.scrollWidth - vw, wide: [...new Set(wide)] };
  }, person);
  ok("R1.64 W5: the Other documents block fits the phone: nothing of it past the right edge", fit.over.length === 0, fit);
  if (fit.page > 0) console.log(`NOTE  W5: the case page scrolls sideways by ${fit.page} px on a Pixel 7, from ${fit.wide.join(", ") || "another element"} (not this row's panel)`);
  const block5 = w5.page.locator(`[data-other-documents="${person}"]`);
  ok("R1.64 W5: the current file is marked \"current\"; the earlier one is folded behind \"1 earlier version\" with when it was replaced",
    /invitation-letter-phone\.pdf .*· current/.test(await block5.locator("[data-other-document][data-current]").innerText()) && (await block5.locator("[data-other-earlier] summary").innerText()).trim() === "1 earlier version"
    && /· replaced \d/.test(await block5.locator("[data-other-earlier] [data-other-document]").textContent() ?? ""), await block5.innerText());
  await w5.page.locator(`[data-other-documents="${person}"]`).screenshot({ path: join(SHOTS, "w5-pixel7-listed.png") });
  await w5.ctx.close();

  // ------------------------------------------------- W6: 1024 px, keyboard only, axe; a Read-only person's words
  const ctx6 = await browser.newContext({ viewport: { width: 1024, height: 800 }, baseURL: BASE, colorScheme: "light", reducedMotion: "reduce", deviceScaleFactor: 2 });
  await ctx6.addInitScript((a) => { try { localStorage.setItem("xr-actor", a); } catch { /* private window */ } }, OFFICER);
  const p6 = await ctx6.newPage(); p6.on("pageerror", (e) => errors.push(`1024: ${e.message}`));
  await p6.goto(`/cases/${caseId}/documents`);
  const add6 = p6.locator(`[data-other-documents="${person}"] [data-other-upload="letter_of_invitation"]`);
  await add6.waitFor({ timeout: 60_000 });
  const onAdd = () => add6.evaluate((e) => e === document.activeElement);
  const signInByKeys = async (email: string) => {
    await add6.focus(); await p6.keyboard.press("Enter");
    const card = p6.locator("[data-other-sign-in]"); await card.waitFor({ timeout: 15_000 });
    await card.getByLabel("Firm key").focus(); await p6.keyboard.type("sample-firm"); await p6.keyboard.press("Tab"); await p6.keyboard.type(email); await p6.keyboard.press("Enter");
    await card.waitFor({ state: "detached", timeout: 30_000 });
    await p6.waitForLoadState("networkidle");   // the signed-in page's reads settle before the next key
    return p6.waitForFunction((who) => document.activeElement?.closest(`[data-other-documents="${who}"]`)?.hasAttribute("data-other-documents") && document.activeElement.hasAttribute("data-other-upload"), person, { timeout: 5_000 }).then(() => true, async () => { console.log(`FAIL  W6: focus after sign-in is on ${await p6.evaluate(() => `${document.activeElement?.tagName} ${document.activeElement?.outerHTML.slice(0, 120)}`)}`); return false; });
  };
  // Review R2-1: Enter on Add opens the chooser only once Add is ready (not aria-disabled while the page settles); the
  // waiter is armed before the key, and the key goes to Add itself.
  const enterOnAdd = async (timeout = 30_000) => {
    await p6.waitForFunction(() => { const a = document.activeElement; return !!a?.hasAttribute("data-other-upload") && a.getAttribute("aria-disabled") !== "true"; }, null, { timeout: 10_000 }).catch(() => undefined);
    const waiter = p6.waitForEvent("filechooser", { timeout });
    await add6.press("Enter");
    return waiter;
  };
  const focusAfterSignIn = await signInByKeys(emailOf(OFFICER));
  if (!focusAfterSignIn) await add6.focus();   // said above as a failure; the walk goes on from the button
  const chooser6 = await enterOnAdd(60_000);
  await chooser6.setFiles({ name: "invitation-keyboard.pdf", mimeType: "application/pdf", buffer: bigPdf(200_000, "w6") });
  await p6.locator("[data-upload-words='done']").waitFor({ state: "attached", timeout: 60_000 });
  const focusAfterUpload = await p6.waitForFunction(() => document.activeElement?.hasAttribute("data-other-upload"), null, { timeout: 5_000 }).then(() => true, () => false);
  ok("R1.64 W6: at 1024 px, keyboard only: Enter on Add, the sign-in typed and sent with Enter, focus back on Add; Enter uploads; focus back on Add after it",
    focusAfterSignIn && focusAfterUpload && await onAdd(), { focusAfterSignIn, focusAfterUpload });
  const axe = await new AxeBuilder({ page: p6 }).include("[data-documents-panel]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  ok("R1.64 W6: axe finds no WCAG A/AA violation on the Documents panel at 1024 px", axe.violations.length === 0, axe.violations.map((v) => v.id));
  await p6.locator(`[data-other-documents="${person}"]`).screenshot({ path: join(SHOTS, "w6-1024-keyboard.png") });
  // Labelled test data: the second representative's roles ended and Read only given, then restored.
  const rep2 = sql(`select id from platform_staff where actor_id = 'user-T'`), firmA = sql(`select id from platform_firm where key = 'sample-firm'`);
  rawSql(`update platform_role_grant set ended_at = now(), ended_by = 'J-64 (Sample)', end_reason = 'Sample: Read only' where staff_id = '${rep2}' and ended_at is null; insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${firmA}', '${rep2}', 'READ_ONLY', 'J-64 (Sample)')`);
  await p6.evaluate(() => { try { sessionStorage.removeItem("xr-staff-session"); } catch { /* ignore */ } }); await p6.reload(); await add6.waitFor({ timeout: 60_000 });
  await signInByKeys(emailOf("user-T"));
  const chooser7 = await enterOnAdd(15_000).catch(() => null);
  await chooser7?.setFiles({ name: "invitation-read-only.pdf", mimeType: "application/pdf", buffer: bigPdf(2_000, "w6ro") });
  const roWords = await p6.locator("[data-upload-refused]").textContent({ timeout: 30_000 }).catch(() => null);
  ok("R1.64 W6 fail: a Read-only staff member is told in words (\"Your role cannot add documents to cases. Nothing was stored.\"), never \"no longer on the server\"",
    roWords === "Your role cannot add documents to cases. Nothing was stored.", roWords);
  rawSql(`update platform_role_grant set ended_at = now(), ended_by = 'J-64 (Sample)', end_reason = 'Sample: roles back' where staff_id = '${rep2}' and role = 'READ_ONLY' and ended_at is null; update platform_role_grant set ended_at = null, ended_by = null, end_reason = null where staff_id = '${rep2}' and role <> 'READ_ONLY'`);
  await ctx6.close();
  // ------------------------------------------- W7, W8 (CS-D1 part 3): the other two doors, by screens like a person
  // W7 the officer's upload on a checklist line (door STAFF) at 1440 px; W8 the partner's upload on their own link page
  // (door CLIENT_LINK) on a Pixel 7. Each: a fail at creation by API (nothing staged), then by screens the file chosen,
  // the network cut mid-file ("Upload paused: reconnecting", nothing stored yet), back ("Resumed, N%", N > 0), the line
  // Received with the original's sha256, stored once (a repeated finish answers the same file id).
  const b64 = (v: string) => Buffer.from(v).toString("base64");
  const meta = (m: Record<string, string>) => Object.entries(m).map(([k, v]) => `${k} ${b64(v)}`).join(",");
  const openLines = async (subject: string) => (((await call("GET", `/runtime/cases/${caseId}/checklist`, undefined, OFFICER)).body?.people ?? []).find((p: { subject: string }) => p.subject === subject)?.lines ?? [])
    .filter((l: { set?: unknown; state: string }) => !l.set && ["not_requested", "requested", "rejected"].includes(l.state)) as { id: string }[];
  const onLine = (lineId: string) => sql(`select count(*) || '|' || coalesce(max(sha256), '') || '|' || coalesce(max(uploaded_by), '') from case_document where checklist_line_id = '${lineId}'`);
  const lineState = (lineId: string) => sql(`select state from checklist_line where id = '${lineId}'`);
  /** By screens: choose the file, cut the network once the words show 20% or more, bring it back, wait for the end. The
   *  words are read under `scope` (the line's own status line). */
  async function cutOnScreen(label: string, ctx: BrowserContext, page: Page, scope: string, base: string, choose: () => Promise<void>, file: { name: string; bytes: Buffer }) {
    const words = `${scope} [data-upload-words]`;
    await page.evaluate((sel) => { const w = window as unknown as { __w: string[] }; w.__w = []; new MutationObserver(() => { const t = document.querySelector(sel)?.textContent ?? ""; if (t && w.__w.at(-1) !== t) w.__w.push(t); }).observe(document, { subtree: true, childList: true, characterData: true }); }, words);
    const ids: string[] = []; page.on("response", (r) => { if (r.request().method() === "POST" && r.url().endsWith(base) && r.status() === 201) ids.push((r.headers()["location"] ?? "").split("/").pop() ?? ""); });
    await page.route(`**${base}/*`, async (r) => { if (r.request().method() === "PATCH") await new Promise((res) => setTimeout(res, 600)); await r.continue().catch(() => undefined); });
    const [chooser] = await Promise.all([page.waitForEvent("filechooser", { timeout: 30_000 }), choose()]);
    const files0 = fileRows();
    await chooser.setFiles({ name: file.name, mimeType: "application/pdf", buffer: file.bytes });
    await page.waitForFunction((sel) => Number(/(\d+)%/.exec(document.querySelector(sel)?.textContent ?? "")?.[1] ?? -1) >= 20, words, { timeout: 60_000 });
    await ctx.setOffline(true);
    const paused = await page.waitForFunction((sel) => (document.querySelector(sel)?.textContent ?? "").endsWith("Upload paused: reconnecting"), words, { timeout: 30_000 })
      .then(() => true, async () => { console.log(`FAIL  ${label}: no "Upload paused: reconnecting" within 30 s; words: ${JSON.stringify(await page.evaluate(() => (window as unknown as { __w: string[] }).__w))}`); return false; });
    const whileCut = fileRows() - files0;
    await page.screenshot({ path: join(SHOTS, `${label}-paused.png`) });
    await page.waitForTimeout(1500);
    await ctx.setOffline(false);
    await page.locator(`${scope} [data-upload-words='done'], ${scope} [data-upload-refused], ${scope} [data-line-error]`).first().waitFor({ state: "attached", timeout: 120_000 });   // QA-847: on the link page a done status line is empty (the file's own line says it), so it is attached, not visible
    const seen = await page.evaluate(() => (window as unknown as { __w: string[] }).__w);
    const resumed = seen.map((x) => /Resumed, (\d+)%$/.exec(x)?.[1]).filter((x): x is string => !!x).map(Number);
    const refused = await page.locator(`${scope} [data-upload-refused], ${scope} [data-line-error]`).first().textContent({ timeout: 500 }).catch(() => null);
    await page.unroute(`**${base}/*`);
    return { paused, whileCut, resumed, refused, seen, uploadId: ids.at(-1) ?? "" };
  }
  const [line7] = await openLines(person);
  const files7 = fileRows(), solo7 = await tus(tOther, "POST", UPLOADS, { "upload-length": "1000", "upload-metadata": meta({ door: "STAFF", lineId: line7?.id ?? "", filename: "document.pdf", filetype: "application/pdf" }) });
  ok("R1.64 W7 fail: another firm's staff member asking to upload to this case's checklist line → 404, nothing staged", !!line7 && solo7.status === 404 && fileRows() === files7, { status: solo7.status });
  // W7 by screens: the case's Documents at 1440 px, the line's ⋯ › Upload a file…, the firm sign-in on the line first.
  const ctx7 = await browser.newContext({ viewport: { width: 1440, height: 900 }, baseURL: BASE, colorScheme: "light", reducedMotion: "reduce", deviceScaleFactor: 2 });
  await ctx7.addInitScript((a) => { try { localStorage.setItem("xr-actor", a); } catch { /* private window */ } }, OFFICER);
  const p7 = await ctx7.newPage(); p7.on("pageerror", (e) => errors.push(`W7: ${e.message}`));
  await p7.goto(`/cases/${caseId}/documents`);
  const row7 = `[data-line="${line7.id}"]`, uploadItem = () => p7.locator("[role=menuitem][data-action=upload]");
  await p7.locator(`${row7} [data-line-menu]`).waitFor({ timeout: 60_000 });
  await p7.locator(`${row7} [data-line-menu]`).click(); await uploadItem().click();   // signed out: the sign-in shows on the line
  const card7 = p7.locator(`${row7} [data-line-sign-in]`); await card7.waitFor({ timeout: 15_000 });
  // Review I-2 (WCAG 2.4.3): focus moves into the sign-in card when it shows, so a keyboard user lands on it.
  const focusIn7 = await p7.waitForFunction((sel) => !!document.activeElement?.closest(sel), `${row7} [data-line-sign-in]`, { timeout: 5_000 }).then(() => true, () => false);
  ok("R1.64 W7: the line's sign-in takes focus when it shows (a keyboard user lands on it)", focusIn7, await p7.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)));
  // Review I-3 (round 2): Upload chosen again while the card shows: focus goes into the card, never to the page body.
  await p7.locator(`${row7} [data-line-menu]`).click(); await uploadItem().click();
  const focusAgain7 = await p7.waitForFunction((sel) => !!document.activeElement?.closest(sel), `${row7} [data-line-sign-in]`, { timeout: 5_000 }).then(() => true, () => false);
  ok("R1.64 W7: Upload chosen again while the sign-in shows puts focus back in the card (never the page body)", focusAgain7, await p7.evaluate(() => document.activeElement?.tagName));
  await card7.getByLabel("Firm key").fill("sample-firm"); await card7.getByLabel("Work email").fill(emailOf(OFFICER));
  await card7.getByRole("button", { name: "Sign in", exact: true }).click(); await card7.waitFor({ state: "detached", timeout: 30_000 });
  const doc7 = bigPdf(6 * MB, "w7"), files7b = fileRows();
  const w7 = await cutOnScreen("w7-1440-checklist", ctx7, p7, row7, UPLOADS, async () => { await p7.locator(`${row7} [data-line-menu]`).click(); await uploadItem().click(); }, { name: "receipt.pdf", bytes: doc7 });
  ok("R1.64 W7: at 1440 px, on a checklist line, offline mid-upload the line says \"Upload paused: reconnecting\" and nothing is stored yet; back online \"Resumed, N%\" (N > 0), no refusal",
    w7.paused && w7.whileCut === 0 && w7.resumed.length > 0 && w7.resumed[0] > 0 && !w7.refused, { paused: w7.paused, whileCut: w7.whileCut, seen: w7.seen.slice(-5), refused: w7.refused });
  // Copilot on #4841: the server refuses the session mid-file (401): the line asks for the sign-in (focus in the card);
  // once signed in, the same upload resumes from the server's offset: one upload created, never a second from byte 0.
  const [line7c] = await openLines(person), row7c = `[data-line="${line7c?.id}"]`;
  let cut401 = false, posts7c = 0;
  const route7c = async (r: Route) => {
    const m = r.request().method();
    if (m === "POST") posts7c++;
    if (m === "PATCH" && cut401) { cut401 = false; await r.fulfill({ status: 401, contentType: "text/plain; charset=utf-8", body: "You signed in on another device. Sign in again here.\n" }); return; }
    if (m === "PATCH") await new Promise((res) => setTimeout(res, 600));
    await r.continue().catch(() => undefined);
  };
  await p7.route(`**${UPLOADS}`, route7c); await p7.route(`**${UPLOADS}/*`, route7c);
  const doc7c = bigPdf(6 * MB, "w7c"), files7c = fileRows();
  const [chooser7c] = await Promise.all([p7.waitForEvent("filechooser", { timeout: 30_000 }), (async () => { await p7.locator(`${row7c} [data-line-menu]`).click(); await uploadItem().click(); })()]);
  await chooser7c.setFiles({ name: "letter.pdf", mimeType: "application/pdf", buffer: doc7c });
  const at20 = await p7.waitForFunction((sel) => Number(/(\d+)%/.exec(document.querySelector(sel)?.textContent ?? "")?.[1] ?? -1) >= 20, `${row7c} [data-upload-words]`, { timeout: 60_000 }).then(() => true, () => false);
  if (!at20) console.log(`FAIL  R1.64 W7 (Copilot): the second line's upload never showed 20%; the line reads: ${JSON.stringify((await p7.locator(row7c).textContent().catch(() => "")) ?? "")}, line id ${line7c?.id}, POSTs ${posts7c}`);
  cut401 = true;
  const card7c = p7.locator(`${row7c} [data-line-sign-in]`);
  const asked7c = await card7c.waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const focus7c = asked7c && await p7.waitForFunction((sel) => !!document.activeElement?.closest(sel), `${row7c} [data-line-sign-in]`, { timeout: 5_000 }).then(() => true, () => false);
  if (asked7c) { await card7c.getByLabel("Firm key").fill("sample-firm"); await card7c.getByLabel("Work email").fill(emailOf(OFFICER)); await card7c.getByRole("button", { name: "Sign in", exact: true }).click(); }
  const done7c = await p7.locator(`${row7c} [data-upload-words='done']`).waitFor({ state: "attached", timeout: 120_000 }).then(() => true, () => false);
  await p7.unroute(`**${UPLOADS}`); await p7.unroute(`**${UPLOADS}/*`);
  ok("R1.64 W7 (Copilot): a 401 mid-file asks for the sign-in on the line (focus in the card); signed in, the same upload resumes and finishes: one upload created, the file on the line once with the original's sha256",
    asked7c && focus7c && done7c && posts7c === 1 && onLine(line7c.id) === `1|${sha(doc7c)}|${OFFICER}` && fileRows() === files7c + 1, { asked7c, focus7c, done7c, posts7c, line: line7c && onLine(line7c.id) });
  const rows7c = fileRows() - files7c;   // the step above's own file, counted apart from W7's
  const tOfficer7 = await tokenOf(OFFICER);
  const again7 = await tus(tOfficer7, "PATCH", `${UPLOADS}/${w7.uploadId}`, { "upload-offset": String(doc7.length), "content-type": "application/offset+octet-stream" }, new Uint8Array(0));
  const f7 = sql(`select id from plat_file where key = 'case-documents/${person}/${w7.uploadId}'`);
  ok("R1.64 W7: the file is on the line once with the original's sha256, uploaded by the officer, the line Received; a repeated finish answers the same file id",
    onLine(line7.id) === `1|${sha(doc7)}|${OFFICER}` && lineState(line7.id) === "received" && fileRows() === files7b + 1 + rows7c && !!f7 && again7.headers.get("upload-file-id") === f7, { line: onLine(line7.id), state: lineState(line7.id), again: again7.status });
  const shown7 = await p7.locator(`${row7}[data-state="received"]`).waitFor({ timeout: 30_000 }).then(() => true, () => false);
  ok("R1.64 W7: the line on screen reads Received after the upload", shown7 && /Received/.test(await p7.locator(`${row7} [data-state-words]`).textContent() ?? ""));
  await p7.locator(row7).screenshot({ path: join(SHOTS, "w7-1440-received.png") });
  await ctx7.close();
  // W8: the partner's own link (C6.16): sent by the client, opened with its code, who-sees-what read.
  const partner = (await call("POST", `/runtime/cases/${caseId}/people`, { role: "spouse_or_partner", displayName: `Sample Partner J64 ${run}` }, OFFICER)).body?.subject_id as string;
  const dob = (y: number) => { const d = new Date(); d.setUTCFullYear(d.getUTCFullYear() - y); return d.toISOString().slice(0, 10); };
  for (const [s, y] of [[person, 40], [partner, 38]] as const) await call("PUT", `/runtime/cases/${caseId}/answers/${s}/person.date_of_birth`, { value: dob(y), expectedId: null }, OFFICER);
  const A8 = `partner.j64.${run}@example.com`;
  await call("POST", `/runtime/cases/${caseId}/people/${partner}/link`, { address: A8 }, CLIENT);
  const inbox8 = async () => ((await call("GET", `/demo/inbox?address=${encodeURIComponent(A8)}`, undefined, null)).body?.messages ?? []) as { kind: string; link?: string; body?: string }[];
  const tok8 = /#t=([A-Za-z0-9_-]{43})/.exec((await inbox8()).find((x) => x.kind === "link")?.link ?? "")?.[1] ?? "";
  await call("POST", "/link/code/send", { token: tok8 }, null);
  const code8 = (/code is (\d{3}) (\d{3})/.exec((await inbox8()).find((x) => x.kind === "code")?.body ?? "") ?? []).slice(1).join("");
  const session8 = ((await call("POST", "/link/code", { token: tok8, code: code8 }, null)).body?.session as string) ?? "";
  await tus(session8, "POST", "/api/link/consent");
  const LINK = "/api/link/files/uploads", [line8] = await openLines(partner), [principalLine] = await openLines(person);
  const files8 = fileRows(), notOwn = await tus(session8, "POST", LINK, { "upload-length": "1000", "upload-metadata": meta({ door: "CLIENT_LINK", lineId: principalLine?.id ?? "", filename: "document.pdf", filetype: "application/pdf" }) });
  ok("R1.64 W8 fail: the partner's own link asking for the principal's checklist line → 404, nothing staged", !!session8 && !!principalLine && notOwn.status === 404 && fileRows() === files8, { session: !!session8, status: notOwn.status, text: notOwn.text });
  // W8 by screens on a Pixel 7: the link page with the session the code step gave (kept for this tab, as the page keeps it).
  const ctx8 = await browser.newContext({ ...devices["Pixel 7"], baseURL: BASE, colorScheme: "light", reducedMotion: "reduce" });
  await ctx8.addInitScript((v) => { try { sessionStorage.setItem("xr-link-session", v); } catch { /* private window */ } }, JSON.stringify({ session: session8, case_id: caseId, subject_id: partner }));
  const p8 = await ctx8.newPage(); p8.on("pageerror", (e) => errors.push(`W8: ${e.message}`));
  await p8.goto("/link");
  const row8 = `[data-link-line="${line8?.id}"]`;
  await p8.locator(`${row8} [data-link-upload]`).first().waitFor({ timeout: 60_000 });
  await p8.locator(row8).scrollIntoViewIfNeeded();
  const doc8 = bigPdf(6 * MB, "w8");
  const w8 = await cutOnScreen("w8-pixel7-link", ctx8, p8, row8, LINK, () => p8.locator(`${row8} [data-link-upload]`).first().click(), { name: "partner-document.pdf", bytes: doc8 });
  ok("R1.64 W8: on a Pixel 7, on the partner's own link page, offline mid-upload \"Upload paused: reconnecting\" and nothing stored yet; back online \"Resumed, N%\" (N > 0), no refusal",
    w8.paused && w8.whileCut === 0 && w8.resumed.length > 0 && w8.resumed[0] > 0 && !w8.refused, { paused: w8.paused, whileCut: w8.whileCut, seen: w8.seen.slice(-5), refused: w8.refused });
  const again8 = await tus(session8, "PATCH", `${LINK}/${w8.uploadId}`, { "upload-offset": String(doc8.length), "content-type": "application/offset+octet-stream" }, new Uint8Array(0));
  const f8 = sql(`select id from plat_file where key = 'case-documents/${partner}/${w8.uploadId}'`);
  const stateOnPage = await p8.locator(`${row8} [data-link-line-state]`).textContent({ timeout: 10_000 }).catch(() => null);
  ok("R1.64 W8: the file is on the partner's line once with the original's sha256, uploaded by the person, the line Received (the page says so); a repeated finish answers the same file id",
    !!line8 && onLine(line8.id) === `1|${sha(doc8)}|person:${partner}` && lineState(line8.id) === "received" && !!f8 && again8.headers.get("upload-file-id") === f8 && /Received/.test(stateOnPage ?? ""), { line: line8 && onLine(line8.id), state: line8 && lineState(line8.id), stateOnPage });
  const fit8 = await p8.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok("R1.64 W8: the link page fits the phone (no sideways scroll)", fit8 <= 0, fit8);
  await p8.locator("[data-link-documents]").screenshot({ path: join(SHOTS, "w8-pixel7-received.png") });
  await ctx8.close();
  ok("J-64: no page error in any walk", errors.length === 0, errors.slice(0, 3));
} finally {
  await browser.close();
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
