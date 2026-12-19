// R1.80 GJ11-SCREENS (P-1100, P-1121; Lead 21's brief 2026-12-19-10, rulings on #7870): golden journey 11, "a form to an
// IRCC-ready PDF", walked through the screens like a person, on one case, start to end. The 19 Dec strict re-score
// (product/qa/reports/2026-12-19-qa-gj-rescore-b-1219.md, GJ11) found every step but Ready to file done by the API.
//
// Start: the configured demo case (Demo › Load the configured checkpoint, the product's own demo load; the family case
// SAMPLE-VV-FAMILY-1, four people, on Visitor visa release 1). Then, by screens only:
//   G1  the case officer moves the case to the newest release ("What changes for this case" › Move): the release that
//       files the barcode form Online and a form signed by hand, the two steps the journey names (set-up, by screens);
//   G2  answers and confirms the questionnaire in the Agent view (acceptance/lib/fill-by-screens.ts; GJ5 reuses it);
//   G3  sets the barcode form's channel to PDF upload on "How each form is filed", for each person;
//   G4  generates each applicant's forms on Forms and reads each downloaded file back against the answers;
//   G5  uploads the validated copy with "Read back the validated copy" and compares the barcodes (the copy is made by
//       tools/simulate_validate.py: SIMULATED, not Adobe; Adobe's own Validate stays the one real Mac run);
//   G6  signs the hand-signed form by its sign steps (Printed, Signed by hand, the signed scan);
//   G7  passes each warning with a reason, one by one, on the readiness panel (C7.10-screen.test.ts:61-63's pattern);
//   G8  sends the filings for review; the representative of record reviews and approves each form;
//   G9  changes one fact in the questionnaire: only that form's approval is withdrawn; the representative approves it again;
//   G10 presses Ready to file on each filing; "Record the submission" opens.
// No raw SQL, no triggers-off SQL and no API write anywhere here, set-up included, except the product's own demo load (the
// brief's allowed starting point). Reads (GET, SELECT) are allowed. Places are found by data-* hooks, roles and labels.
// Isolated copy only (never :4400), live AI off, US$0. Sample people only.
//   zsh studio/tools/isolated.sh gj11 4471 start --ttl 120 && trap 'zsh studio/tools/isolated.sh gj11 4471 stop' EXIT && \
//   tsx studio/tests/qa/check_qa_gj11_form_to_pdf_screens.ts 4471 xr_studio_gj11
// SHOTS=<folder> saves a screenshot at each decision point. BREAK=<G1..G10> breaks that step group on purpose (the check
// must then fail): the deliberate-break proof the row asks for.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "playwright";
import { walker } from "../../acceptance/lib/browser.ts";
import { textPdf } from "../../acceptance/lib/fixtures.ts";
import { sample, yearsAgo } from "../../acceptance/lib/m3.ts";
import { answerByScreens, confirmSectionByScreens, fillByScreens, openCaseTab, type Q, type Read } from "../../acceptance/lib/fill-by-screens.ts";
import { isBarcodeForm } from "../../contracts/forms.ts";
import { adobeValidated } from "../runtime/validated.ts";
import { client, recorder } from "../runtime/api.ts";

const PORT = Number(process.argv[2] ?? 4471), DB = process.argv[3] ?? "xr_studio_gj11", BASE = `http://127.0.0.1:${PORT}`;
const SHOTS = process.env.SHOTS, BREAK = process.env.BREAK ?? "";
const OFFICER = "user-O", CLIENT = "user-P", AUTHOR = "user-A", FAMILY_REF = "SAMPLE-VV-FAMILY-1";
const STUDIO = join(import.meta.dirname, "..", ".."), PY = join(STUDIO, "..", "..", "..", "..", ".tools", "solution-1-prototype", ".venv", "bin", "python");
const READER = join(STUDIO, "tests/fixtures/read_choice_values.py");
const dir = mkdtempSync(join(tmpdir(), "gj11-"));
const db = client(PORT, DB);
const { ok, summary } = recorder();
const t0 = Date.now();
const note = (s: string) => console.log(`NOTE  [${((Date.now() - t0) / 1000).toFixed(0)} s] ${s}`);
const broken = (g: string) => BREAK === g;
/** What the case officer writes when passing a line, by its kind (Sample words; the server keeps who and when). */
const REASONS: Record<string, string> = {
  hand_write: "Written by hand on the printed form before filing (Sample).",
  missing_document: "Requested from the client on Documents; it is uploaded with the application (Sample).",
  missing_signature: "The client signs the printed form at the office before it is uploaded (Sample).",
};

// ── Reads only: GET with the person's simulated identity, SELECT on the copy's own database. ──
const read: Read = async (path, actor) => { const r = await fetch(`${BASE}/api${path}`, { headers: { "x-actor": actor } }); return r.ok ? r.json() : null; };
const select = (q: string): string | null => { try { return db.sql(q) || null; } catch { return null; } };
type Item = { id: string; kind: string; form?: string; subject: string; person: string; channel?: string; line_channel?: string; signature?: string; state: string; filing?: string };
type Line = { code: string; key: string; severity: string; owes: string; words: string };
type Readiness = { filing: string; ready: boolean; reviewed: boolean; blocks: Line[]; warns: Line[] };
type Filing = { id: string; status: string; label?: string; applicants: { subject: string; label: string }[] };
type Prepare = { version: string; filings: Filing[]; items: Item[]; readiness: Readiness[] };
type Copy = { id: string; status: string; out_of_date: boolean; file_ok?: boolean; validated: { current: boolean; barcodes?: { decoded: number; expected: number; matched: boolean } | null; read_back?: { equal: number; written: number } } | null };
type CaseForm = { form: string; subject_id: string; person: string; applies: boolean; channel: string; for_filing: boolean; needs_validate: boolean; copies: Copy[] };
const prepare = async () => (await read(`/runtime/cases/${caseId}/prepare`, OFFICER)) as Prepare;
const forms = async () => ((await read(`/runtime/cases/${caseId}/forms`, OFFICER))?.forms ?? []) as CaseForm[];
const agent = async () => (await read(`/runtime/cases/${caseId}/questionnaire?mode=agent`, OFFICER)) as { sections: { subjectId: string; section: string; title: string; about_label: string; questions: (Q & { fills: { form: string; person: string; subject?: string }[] })[] }[] };

let caseId = "";
const w = await walker(BASE);
let officer: Page, rep: Page, person: Page;
const shot = async (p: Page, name: string) => { if (!SHOTS) return; mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: join(SHOTS, `${name}.png`) }); };

async function main() {
  // ── G0 Start: the configured demo case (the product's own demo load, the brief's allowed starting point). ──
  if (PORT === 4400 || !/^xr_studio_(?!demo)/.test(DB)) { console.log(`refused: port ${PORT}, database ${DB}: this walk runs only on an isolated test copy, never the demo`); process.exit(2); }
  caseId = select(`select id from runtime_case where reference = '${FAMILY_REF}'`) ?? "";
  if (!caseId) {
    note("this copy holds no configured demo case: Demo › Reset, then Demo › Load the configured checkpoint (the product's own load, about 2 minutes, US$0)");
    const post = (path: string, body: unknown) => fetch(`${BASE}/api${path}`, { method: "POST", headers: { "x-actor": AUTHOR, "content-type": "application/json" }, body: JSON.stringify(body) });
    const r1 = await post("/demo/reset", { confirm: "RESET" }), r2 = await post("/demo/load", { sample: "configured" });
    caseId = select(`select id from runtime_case where reference = '${FAMILY_REF}'`) ?? "";
    if (!caseId) { console.log(`Setup missing: the configured checkpoint did not load (reset ${r1.status}, load ${r2.status})`); process.exit(2); }
  }
  const team = await read(`/runtime/cases/${caseId}`, OFFICER);
  const repId: string = team?.team?.representative?.id ?? "";
  ok("GJ11-0 start: the configured demo case is on this copy (Demo › Load, the product's own load), with its four people", !!caseId && !!repId && (team?.people ?? []).filter((x: { role: string }) => x.role !== "case").length === 4, { caseId, people: (team?.people ?? []).map((x: { role: string }) => x.role), representative: repId });
  officer = await w.open(OFFICER, 1440); rep = await w.open(repId, 1440); person = await w.open(CLIENT, 400);

  // ── G1 The newest release, by its own screen (set-up by screens). ──
  await officer.goto(`/cases/${caseId}`); await w.settle(officer, "the case page");
  const notice = officer.locator("[data-release-open]");
  if (await notice.count()) {
    await notice.click();
    await officer.locator("[data-release-panel]").waitFor({ timeout: 20_000 }); await w.settle(officer, "What changes for this case");
    await shot(officer, "g1-what-changes");
    if (!broken("G1")) {
      await officer.locator("[data-release-move]").click();
      await officer.locator("[data-release-moved]").first().waitFor({ timeout: 60_000 });
    } else await officer.locator("[data-release-later]").click();
    await w.settle(officer, "after the move");
  }
  const upd = await read(`/runtime/cases/${caseId}/release-update`, OFFICER);
  const newest = select(`select max(r.version) from config_release r join runtime_case c on c.combination_id = r.combination_id where c.id = '${caseId}' and r.status = 'RELEASED'`);
  const pinned = String((await read(`/runtime/cases/${caseId}`, OFFICER))?.pin?.release_version ?? "");
  ok("GJ11-1 set-up by screens (C9.5): the case officer moved the case to the newest release with \"Move this case to …\"; the case now runs on it",
    !!newest && pinned === newest && !upd?.target && (await officer.locator("[data-release-open]").count()) === 0, { newest, pinned, target: upd?.target ?? null });

  // ── G2 The questionnaire, answered and confirmed in the Agent view (the reusable helper). ──
  const valueFor = (q: Q) => q.fact === "person.date_of_birth" ? yearsAgo(70)
    // An end date after the record's start date (the Sample record's employment began in 2018): last month.
    : /_to_date$/.test(q.fact) && q.value_type === "date" ? (q.shape.datePrecision === "month" ? yearsAgo(0, 40).slice(0, 7) : yearsAgo(0, 40))
    : sample(q as never);
  const filled = await fillByScreens(officer, person, { caseId, officer: OFFICER, client: CLIENT, read, valueFor, retry: "0000000001", log: (l) => note(`questionnaire ${l}`), passes: broken("G2") ? 0 : 4 });
  for (const r of filled.refused) note(`questionnaire: an answer not saved: ${r}`);
  await shot(officer, "g2-agent-view");
  ok("GJ11-2 pass: the questionnaire is answered and confirmed through the Agent view (Add/Edit dialogs, None apply, Confirm section); no form waits on a fact",
    filled.left.length === 0 && filled.refused.length === 0 && (filled.typed > 0), { ...filled, left: filled.left.slice(0, 5) });

  // ── G3 The barcode form's channel, on "How each form is filed". ──
  await openCaseTab(officer, caseId, "documents");
  await officer.locator("[data-item-channels]").waitFor({ timeout: 20_000 }); await w.settle(officer, "How each form is filed");
  const online = (await prepare()).items.filter((i) => i.kind === "form" && i.form && isBarcodeForm(i.form) && i.channel !== "PDF_UPLOAD");
  for (const it of online) {
    const row = officer.locator(`[data-channel-item="${it.id}"]`);
    await row.scrollIntoViewIfNeeded();
    await row.getByRole("button", { name: /^Change channel: / }).click();
    const dlg = officer.getByRole("dialog");
    await dlg.locator('input[type=radio][value="PDF_UPLOAD"]').check();
    if (it === online[0]) await shot(officer, "g3-channel-dialog");
    if (broken("G3")) { await dlg.getByRole("button", { name: "Cancel" }).click(); continue; }
    await dlg.getByRole("button", { name: "Save", exact: true }).click();
    await dlg.waitFor({ state: "detached", timeout: 15_000 });
    await officer.locator(`[data-channel-item="${it.id}"][data-channel="PDF_UPLOAD"]`).waitFor({ timeout: 15_000 });
  }
  const p = await prepare();
  const barcodeItems = p.items.filter((i) => i.kind === "form" && i.form && isBarcodeForm(i.form));
  ok(`GJ11-3 pass (C11.6): on "How each form is filed" the barcode form (${[...new Set(barcodeItems.map((i) => i.form))].join(", ")}) is set to PDF upload for each of the ${barcodeItems.length} people who file it (${online.length} changed by its dialog), and the screen and the server agree`,
    barcodeItems.length > 0 && barcodeItems.every((i) => i.channel === "PDF_UPLOAD") && (await officer.locator("[data-channel-item][data-channel=ONLINE]").filter({ has: officer.locator(`[data-form]`) }).count()) >= 0
    && (await Promise.all(barcodeItems.map((i) => officer.locator(`[data-channel-item="${i.id}"][data-channel="PDF_UPLOAD"]`).count()))).every((n) => n === 1),
    barcodeItems.map((i) => `${i.form} ${i.person}: ${i.channel}`));

  // ── G4 Each applicant's forms generated on Forms; each downloaded file read back against the answers. ──
  await openCaseTab(officer, caseId, "forms");
  await officer.locator("[data-row-form]").first().waitFor({ timeout: 20_000 }); await w.settle(officer, "Prepare application");
  // Every form for filing gets a copy made now, from today's answers: the case's earlier copies were made on release 1.
  const toFile = (await forms()).filter((f) => f.applies && f.for_filing);
  const madeHere = new Set<string>();
  for (const f of toFile) {
    if (broken("G4")) break;
    const row = officer.locator(`[data-row-form="${f.form}|${f.subject_id}"]`);
    await row.scrollIntoViewIfNeeded();
    await row.getByRole("button", { name: /^Generate a (new )?copy$/ }).click();
    const c = await waitCopy(f.form, f.subject_id, f.copies[0]?.id ?? null);
    if (c?.status === "GENERATED") madeHere.add(c.id);
  }
  await w.settle(officer, "after generating");
  await shot(officer, "g4-forms-generated");
  const answers = await agent();
  const readBack: { form: string; person: string; typed: number; found: number; missing: string[] }[] = [];
  for (const f of (await forms()).filter((x) => x.applies && x.for_filing)) {
    const c = f.copies[0];
    if (!c || c.status !== "GENERATED") { readBack.push({ form: f.form, person: f.person, typed: 0, found: 0, missing: ["no copy"] }); continue; }
    const file = await download(f.form, f.subject_id, f.person);
    const values = file ? readValues(file) : {};
    // The answers this form reads for this person, as words a copy writes as they are typed (names, places, employer):
    // each must be in the file. Dates, codes and lists are written in the form's own formats, so they are not compared here.
    const typed = answers.sections.flatMap((s) => s.questions.filter((q) => !q.options?.length && ["text", "long_text"].includes(q.value_type) && !/email/.test(q.fact) && (q.fills ?? []).some((x) => x.form === f.form && (x.subject ? x.subject === f.subject_id : x.person === f.person)))
      .flatMap((q) => [q.answer?.value, ...q.rows.map((r) => r.answer?.value)]))
      .filter((v): v is string => typeof v === "string" && /[A-Za-z]{3}/.test(v) && !/^\d/.test(v) && !/^(SAMPLE|true|false)$/i.test(v) && v.length <= 60);
    const all = Object.values(values).map((x) => String(x).toUpperCase());
    const missing = [...new Set(typed)].filter((v) => !all.some((x) => x.includes(v.toUpperCase())));
    readBack.push({ form: f.form, person: f.person, typed: new Set(typed).size, found: new Set(typed).size - missing.length, missing: missing.slice(0, 4) });
  }
  ok(`GJ11-4 pass (C7.1): each applicant's forms are generated on Forms by "Generate a new copy" (${madeHere.size} of ${toFile.length} copies for filing made in this walk) and each downloaded file holds the answers typed for it`,
    readBack.length === toFile.length && (await forms()).filter((x) => x.applies && x.for_filing).every((x) => madeHere.has(x.copies[0]?.id ?? "")) && readBack.every((r) => r.missing.length === 0) && readBack.some((r) => r.found > 0), readBack.map((r) => `${r.form} ${r.person}: ${r.found}/${r.typed}${r.missing.length ? ` missing ${r.missing.join("; ")}` : ""}`));

  // ── G5 The validated copy read back with "Read back the validated copy"; the barcodes compared. ──
  // SIMULATED: the copy validated by tools/simulate_validate.py (tests/runtime/validated.ts adobeValidated), not by Adobe.
  // Adobe's own Validate stays the one real Mac run (product/evidence/c7-2-adobe-validate/result.json).
  note("G5: the validated copies are SIMULATED (tools/simulate_validate.py), labelled so in each file's name; Adobe's Validate is the Mac's one real run");
  const barcodeForms = (await forms()).filter((f) => f.applies && f.for_filing && f.needs_validate);
  for (const f of barcodeForms) {
    const c = f.copies[0];
    if (c?.validated?.current) continue;
    const got = await download(f.form, f.subject_id, f.person);
    if (!got) continue;
    const file = join(dir, `${f.form.replace(/\W+/g, "")}-${f.person.replace(/\W+/g, "-")}-validated-SIMULATED.pdf`);
    writeFileSync(file, broken("G5") ? readFileSync(got) : adobeValidated(readFileSync(got)));
    const row = officer.locator(`[data-row-form="${f.form}|${f.subject_id}"]`);
    await row.scrollIntoViewIfNeeded();
    const answered = officer.waitForResponse((r) => r.url().endsWith(`/form-copies/${c!.id}/validated`) && r.request().method() === "POST", { timeout: 60_000 });
    await row.locator(`input[type=file][aria-label="Validated copy of ${f.form}"]`).setInputFiles(file);
    await answered;
    await row.locator('[data-validated="current"], [data-validated="not_validated"], [data-validated-refused]').first().waitFor({ timeout: 30_000 });
    if (f === barcodeForms[0]) await shot(officer, "g5-validated-read-back");
  }
  await w.settle(officer, "after the read-backs");
  const validated: { who: string; screen: string; server: unknown }[] = [];
  for (const f of (await forms()).filter((x) => x.applies && x.for_filing && x.needs_validate)) {
    const row = officer.locator(`[data-row-form="${f.form}|${f.subject_id}"]`);
    const screen = (await row.locator("[data-validated-barcodes]").innerText().catch(() => "")).trim();
    validated.push({ who: `${f.form} ${f.person}`, screen, server: f.copies[0]?.validated ? { current: f.copies[0].validated.current, barcodes: f.copies[0].validated.barcodes, read_back: f.copies[0].validated.read_back } : null });
  }
  ok(`GJ11-5 pass (C7.2, BK-19): each barcode copy (${validated.length}) is read back with "Read back the validated copy" (SIMULATED Validate); its barcodes are compared: the screen reads "Barcodes n of n read", the server's barcodes match and every value written reads back equal`,
    validated.length > 0 && validated.every((v) => {
      const sv = v.server as { current: boolean; barcodes?: { decoded: number; expected: number; matched: boolean }; read_back?: { equal: number; written: number } } | null;
      const m = /^Barcodes (\d+) of (\d+) read$/.exec(v.screen);
      return !!sv?.current && !!sv.barcodes?.matched && sv.barcodes.decoded === sv.barcodes.expected && sv.barcodes.expected > 0 && !!m && m[1] === m[2] && Number(m[2]) === sv.barcodes.expected
        && (!sv.read_back || sv.read_back.equal === sv.read_back.written);
    }), validated);

  // ── G6 The hand-signed form, by its sign steps: Printed (naming the copy), Signed by hand, the signed scan uploaded. ──
  const handSigned = (await prepare()).items.filter((i) => i.kind === "form" && i.signature === "HAND_SCANNED");
  for (const it of handSigned) {
    const block = officer.locator(`[data-sign-block="${it.id}"]`);
    await block.scrollIntoViewIfNeeded();
    const step = (k: string) => block.locator(`[data-step="${k}"][data-done="yes"]`);
    if (!(await step("print").count())) { await block.locator('[data-step-action="print"]').click(); await step("print").waitFor({ timeout: 15_000 }); }
    if (!(await step("signed").count())) { await block.locator('[data-step-action="signed"]').click(); await step("signed").waitFor({ timeout: 15_000 }); }
    if (!(await step("scan_received").count()) && !broken("G6")) {
      const scan = join(dir, `${it.form!.replace(/\W+/g, "")}-${it.person.replace(/\W+/g, "-")}-signed-scan.pdf`);
      writeFileSync(scan, textPdf(["SYNTHETIC SPECIMEN - MADE-UP TEST DOCUMENT - NOT VALID", `Signed scan of ${it.form} for ${it.person} (Sample)`]));
      await block.locator("[data-scan-input]").setInputFiles(scan);
      await step("scan_received").waitFor({ timeout: 30_000 });
    }
    if (it === handSigned[0]) await shot(officer, "g6-sign-steps");
  }
  const signedNow = (await prepare()).items.filter((i) => i.kind === "form" && i.signature === "HAND_SCANNED");
  const stepsShown = await Promise.all(signedNow.map(async (i) => officer.locator(`[data-sign-block="${i.id}"] [data-step][data-done="yes"]`).count()));
  ok(`GJ11-6 pass (C8.1): each hand-signed form (${[...new Set(signedNow.map((i) => i.form))].join(", ")}, ${signedNow.length} people) is signed by its sign steps on screen: Printed, Signed by hand, the signed scan received`,
    signedNow.length > 0 && stepsShown.every((n) => n >= 3), signedNow.map((i, n) => `${i.form} ${i.person}: ${stepsShown[n]} steps done, state ${i.state}`));

  // ── G7 Each warning passed with a reason, one by one, on the readiness panel (C7.10-screen's pattern). ──
  // The representative's own line (the review) is the representative's: it is closed by the review in G8, never passed.
  await openCaseTab(officer, caseId, "forms");
  await officer.locator("section[data-readiness]").waitFor({ timeout: 20_000 }); await w.settle(officer, "Ready to file");
  let passed = 0;
  for (const f of (await prepare()).filings) {
    for (let guard = 0; guard < 80; guard++) {
      const next = officer.locator(`[data-readiness-filing="${f.id}"] [data-owes]:not([data-owes="representative"]) [data-line]`).filter({ has: officer.getByRole("button", { name: /^Pass with a reason: / }) }).first();
      if (!(await next.count())) break;
      const key = (await next.getAttribute("data-line")) ?? "", code = (await next.getAttribute("data-code")) ?? "";
      // The line by its own key and code (a block and a warning about one form share the key): once its pass box opens,
      // its "Pass with a reason" button is gone, so the first locator no longer finds it.
      const line = officer.locator(`[data-readiness-filing="${f.id}"] [data-line=${JSON.stringify(key)}][data-code=${JSON.stringify(code)}]`).first();
      await line.scrollIntoViewIfNeeded();
      await line.getByRole("button", { name: /^Pass with a reason: / }).click();
      await line.locator("[data-pass-form] textarea").fill(REASONS[code] ?? "Checked by the case officer; nothing to change before filing (Sample).");
      if (broken("G7")) { await line.locator("[data-pass-form]").getByRole("button", { name: "Cancel" }).click(); break; }
      const done = officer.waitForResponse((r) => /\/warnings\/[^/]+\/pass$/.test(new URL(r.url()).pathname) && r.request().method() === "POST", { timeout: 20_000 });
      await line.locator("[data-pass-form]").getByRole("button", { name: "Pass", exact: true }).click();
      if (!(await done).ok()) break;
      passed++;
      await line.locator("[data-pass-form]").waitFor({ state: "detached", timeout: 15_000 }).catch(() => {});
      await officer.waitForLoadState("networkidle");
    }
  }
  await shot(officer, "g7-warnings-passed");
  let rd = (await prepare()).readiness;
  const leftLines = rd.flatMap((r) => [...r.blocks, ...r.warns].filter((l) => l.owes !== "representative").map((l) => `${l.severity} ${l.code}: ${l.words.slice(0, 90)}`));
  ok(`GJ11-7 pass (C7.6, BR-3): every warning is passed with a reason by its own "Pass with a reason" on the readiness panel, one by one (${passed} passes); nothing but the representative's review stands, as on the server`,
    (passed > 0) && leftLines.length === 0 && (await officer.locator("[data-readiness-filing] [data-owes]:not([data-owes=representative]) [data-line]").count()) === 0, leftLines.slice(0, 6));

  // ── G8 Sent for review; the representative of record reviews and approves each form. ──
  const unsent = (await officer.locator("[data-readiness-filing]").count()) > (await officer.locator("[data-readiness-filing] [data-review-link]").count());
  if (unsent) {
    await officer.locator("[data-send-for-review]").click();
    const send = officer.getByRole("dialog");
    await send.locator("[data-send-dialog]").waitFor({ timeout: 10_000 });
    for (const b of await send.locator("[data-send-filing] input[type=checkbox]:not(:disabled)").all()) if (!(await b.isChecked())) await b.check();
    await shot(officer, "g8-send-for-review");
    await send.locator("[data-confirm-send]").click();
    await send.waitFor({ state: "detached", timeout: 20_000 });
    await w.settle(officer, "after sending");
  }
  await openReview(rep);
  await shot(rep, "g8-representative-review");
  const decided = await approveEach(rep, broken("G8"));
  rd = (await prepare()).readiness;
  const states = await rep.locator("[data-review-form]").evaluateAll((els) => els.map((e) => e.getAttribute("data-state")));
  ok(`GJ11-8 pass (C8.3): the officer sends the filings for review; the representative of record opens each form, ticks it as checked and approves each filing (its unticked checklist confirmed in the dialog) (${decided} filings): every form reads Approved and the server counts each filing reviewed`,
    decided > 0 && states.length > 0 && states.every((x) => x === "approved") && rd.every((r) => r.reviewed), { states, reviewed: rd.map((r) => r.reviewed) });

  // ── G9 One fact changed in the questionnaire: only that form's approval is withdrawn; approved again. ──
  const view = await agent();
  const signedForms = new Set(signedNow.map((i) => i.form));
  const pick = view.sections.flatMap((x) => x.questions.map((q) => ({ q, x }))).find(({ q }) => !q.group && q.answer && !q.hidden && !q.options?.length && q.value_type === "text"
    && q.collected_from === "client_questionnaire" && (q.fills ?? []).length === 1 && !isBarcodeForm(q.fills[0].form) && !signedForms.has(q.fills[0].form) && typeof q.answer.value === "string");
  const before = pick ? String(pick.q.answer!.value) : "";
  if (pick && !broken("G9")) {
    const words = await answerByScreens(officer, caseId, pick.q, `${before} CHANGED`.slice(0, Math.max(10, pick.q.shape.maxLength || 60)));
    if (words) note(`G9: the change was refused: ${words}`);
    await confirmSectionByScreens(officer, caseId, pick.q.subjectId, pick.x.section);
    await w.settle(officer, "after the change");
  }
  await rep.reload(); await w.settle(rep, "the review after the change");
  const after = await rep.locator("[data-review-form]").evaluateAll((els) => els.map((e) => ({ form: e.getAttribute("data-review-form"), state: e.getAttribute("data-state"), name: e.querySelector("button")?.getAttribute("aria-label") ?? "" })));
  const withdrawn = after.filter((x) => x.state === "approval_withdrawn");
  const target = pick ? `${pick.q.fills[0].form} · ${pick.q.fills[0].person}` : "";
  await shot(rep, "g9-approval-withdrawn");
  ok(`GJ11-9a pass (C8.3, P-412): changing one fact in the questionnaire (${pick ? `"${pick.q.label}" for ${pick.x.about_label}, read only by ${target}` : "none found"}) withdraws only that form's approval; every other form stays Approved`,
    !!pick && withdrawn.length === 1 && withdrawn[0].name.startsWith(target) && after.filter((x) => x.state === "approved").length === after.length - 1, { target, withdrawn, others: after.length - withdrawn.length });
  // The officer makes that form's copy again on Forms (its copy is out of date), then the representative re-approves it.
  await openCaseTab(officer, caseId, "forms");
  for (const f of (await forms()).filter((x) => x.applies && x.for_filing && x.copies[0]?.out_of_date)) {
    const row = officer.locator(`[data-row-form="${f.form}|${f.subject_id}"]`);
    await row.scrollIntoViewIfNeeded();
    await row.getByRole("button", { name: /^Generate a (new )?copy$/ }).click();
    await waitCopy(f.form, f.subject_id, f.copies[0]?.id ?? null);
  }
  await rep.reload(); await w.settle(rep, "the review before re-approval");
  const re = rep.locator("[data-reapprove]").first();
  if (await re.count()) {
    await re.click();
    const dlg = rep.locator("[data-reapprove-dialog]");
    if (await dlg.count()) await rep.locator("[data-confirm-reapprove]").click();
    await rep.locator("[data-reapprove]").first().waitFor({ state: "detached", timeout: 20_000 }).catch(() => {});
    await w.settle(rep, "after re-approval");
  }
  const again = await rep.locator("[data-review-form]").evaluateAll((els) => els.map((e) => e.getAttribute("data-state")));
  rd = (await prepare()).readiness;
  ok("GJ11-9b pass (C8.3): the representative re-approves the one changed form with \"Re-approve\"; every form reads Approved again and the server counts each filing reviewed",
    again.length > 0 && again.every((x) => x === "approved") && rd.every((r) => r.reviewed), { again, reviewed: rd.map((r) => r.reviewed) });

  // ── G10 Ready to file on each filing; "Record the submission" opens. ──
  await openCaseTab(officer, caseId, "forms");
  await officer.locator("section[data-readiness]").waitFor({ timeout: 20_000 }); await w.settle(officer, "Ready to file");
  const filings = (await prepare()).filings;
  for (const f of filings) {
    const art = officer.locator(`[data-readiness-filing="${f.id}"]`);
    if ((await art.getAttribute("data-status")) === "ready_to_file" || broken("G10")) continue;
    await art.scrollIntoViewIfNeeded();
    await art.locator("[data-mark-ready]").click();
    await officer.locator(`[data-readiness-filing="${f.id}"][data-status="ready_to_file"], [data-readiness-filing="${f.id}"] [data-refusal]`).first().waitFor({ timeout: 20_000 });
  }
  await w.settle(officer, "after Ready to file");
  await shot(officer, "g10-ready-to-file");
  const readyNow = (await prepare()).filings.map((f) => `${f.applicants[0]?.label}: ${f.status}`);
  const refusals = await officer.locator("[data-readiness-filing] [data-refusal]").allInnerTexts();
  await openCaseTab(officer, caseId, "submission");
  const record = officer.getByRole("button", { name: /Record the submission/ }).first();
  await record.waitFor({ timeout: 20_000 }).catch(() => {});
  await shot(officer, "g10-record-the-submission");
  ok("GJ11-10 pass (C7.10, C8.2): the officer presses Ready to file on each filing; each reads Ready to file, and the next step, \"Record the submission\", is open",
    filings.length > 0 && (await prepare()).filings.every((f) => f.status === "ready_to_file") && refusals.length === 0 && (await record.count()) === 1 && await record.isEnabled(), { readyNow, refusals: refusals.map((t) => t.replace(/\s+/g, " ").slice(0, 200)) });
}

/** The representative opens the review from the case's Ready to file ("Open the review"), as a person reaches it. */
async function openReview(p: Page) {
  await p.goto(`/cases/${caseId}`); await w.settle(p, "the case page (representative)");
  await openCaseTab(p, caseId, "forms");
  const link = p.locator("[data-readiness-filing] a", { hasText: "Open the review" }).first();
  await link.waitFor({ timeout: 20_000 });
  await link.click();
  await p.locator("[data-review-page]").waitFor({ timeout: 20_000 }); await w.settle(p, "the representative's review");
}

/** A review tick box shows what the server holds: click it, then wait until the server's answer ticks it. */
async function tick(p: Page, box: ReturnType<Page["locator"]>) {
  const saved = p.waitForResponse((r) => /\/runtime\/reviews\/[^/]+\/(checks|tick)/.test(new URL(r.url()).pathname) && r.request().method() !== "GET", { timeout: 15_000 }).catch(() => null);
  await box.click();
  await saved;
  for (const end = Date.now() + 10_000; Date.now() < end && !(await box.isChecked()); ) await p.waitForTimeout(200);
}

/** On the review page, each filing in turn: each form opened and ticked as checked, then Approve (the unticked checklist
 *  items confirmed in the dialog, as recorded). */
async function approveEach(p: Page, stop: boolean): Promise<number> {
  let n = 0;
  for (const id of await p.locator("[data-review-filing]").evaluateAll((els) => els.map((e) => e.getAttribute("data-review-filing")!))) {
    const sec = p.locator(`[data-review-filing="${id}"]`);
    if ((await sec.getAttribute("data-status")) === "approved") continue;
    await sec.locator(`[id="rf-${id}"]`).click();
    for (const li of await sec.locator("[data-review-form]").all()) {
      await li.locator("button").first().click();
      await p.locator("[data-review-detail] [data-facts]").waitFor({ timeout: 10_000 }).catch(() => {});
      const mark = li.locator("[data-form-mark]");
      if ((await mark.count()) && !(await mark.isChecked())) await tick(p, mark);
    }
    // The filing's checklist (documents verified, funds, purpose …) is outside this journey and is not ticked: the
    // representative approves with those items not ticked, which the Approve dialog asks to confirm and records.
    if (stop) break;
    await p.locator("[data-approve]").click();
    await p.locator("[data-approve-dialog]").waitFor({ timeout: 10_000 });
    await p.locator("[data-confirm-approve]").click();
    await p.locator(`[data-review-filing="${id}"][data-status="approved"]`).waitFor({ timeout: 20_000 });
    n++;
  }
  await w.settle(p, "after the approvals");
  return n;
}

/** Waits until the form's newest copy is a new one and done (Generated or Failed), on the screen's own row. */
async function waitCopy(form: string, subject: string, before: string | null) {
  for (const end = Date.now() + 120_000; Date.now() < end; await new Promise((r) => setTimeout(r, 1000))) {
    const c = (await forms()).find((f) => f.form === form && f.subject_id === subject)?.copies[0];
    if (c && c.id !== before && ["GENERATED", "FAILED"].includes(c.status)) { await officer.waitForLoadState("networkidle"); return c; }
  }
  return null;
}

/** Downloads the form's newest copy with its own Download button; returns the saved file. */
async function download(form: string, subject: string, who: string): Promise<string | null> {
  const row = officer.locator(`[data-row-form="${form}|${subject}"]`);
  await row.scrollIntoViewIfNeeded();
  const b = row.getByRole("button", { name: new RegExp(`^Download .*${form.replace(/ /g, " ")}.*${who}`) }).first();
  if (!(await b.count())) return null;
  const [d] = await Promise.all([officer.waitForEvent("download", { timeout: 30_000 }), b.click()]);
  const file = join(dir, `${form.replace(/\W+/g, "_")}-${subject.slice(0, 8)}-${Date.now()}.pdf`);
  await d.saveAs(file);
  return file;
}

/** Every non-empty value of a copy by its data path, read from the file with the project's own XFA reader. */
function readValues(file: string): Record<string, string> {
  try {
    const out = execFileSync(PY, ["-I", READER, file], { encoding: "utf8", maxBuffer: 50 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] }).trim().split("\n").pop()!;
    return (JSON.parse(out) as { values: Record<string, string> }).values ?? {};
  } catch (e) { note(`read back failed for ${file}: ${(e as Error).message.slice(0, 200)}`); return {}; }
}

try { await main(); }
catch (e) { ok(`GJ11: the walk ran to its end (stopped: ${(e as Error).message.split("\n")[0].slice(0, 300)})`, false); }
finally {
  ok("GJ11-z pass: no page error during the walk", w.errors.length === 0, w.errors.slice(0, 5));
  await w.close();
  note(`walk took ${((Date.now() - t0) / 1000).toFixed(0)} s${BREAK ? `; BREAK=${BREAK} (this run must fail)` : ""}`);
  process.exitCode = summary() ? 1 : 0;
}
