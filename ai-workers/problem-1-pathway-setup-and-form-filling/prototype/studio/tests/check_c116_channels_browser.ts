// C11.6 How each form is filed, on the case page, walked as the case officer (M3-B; J7 2.3 and 5.2; r5c BR-8, §6; P-122,
// P-137, P-143; VV-R02, VV-R04, VV-R10, VV-R12; FQ-2, FQ-3). A Visitor visa family case (release 2 of the pack's setup):
// the IRCC account is said once, read-only; each person's forms start on the combination line's channel with what IRCC
// accepts and the signature; IMM 5476's Change channel greys Online with the Form library's line; IMM 5257's greys
// Online; Paper asks for the accommodation reason (refused on that field without one), then saves for that person only,
// with who, the default it left and the reason; a change made from an older read says Reload and saves after it. The
// combination's own line never moves; the change is audited. Keyboard only, 1440 and 1024 px, axe (WCAG 2.2 AA) on each
// state, no sideways scroll. Screenshots in product/screens/C11.6/screenshots/. No model call (US$0).
//   zsh studio/tools/isolated.sh fm_c116b 4452 start && tsx studio/tests/check_c116_channels_browser.ts 4452 xr_studio_fm_c116b
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page, type Request } from "playwright";
import { DB, FAMILY, PORT, call, itemsOf, needVisitorVisa, officerOf, openCase, prepare, sql } from "../acceptance/lib/m3.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "C11.6", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`); };

const releases = () => Number(sql(`select coalesce(max(r.version), 0) from config_release r join combination c on c.id = r.combination_id where c.combination_key = 'vv.single'`) ?? 0);
const setup = (file: string) => spawnSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, file), String(PORT), DB], { cwd: join(STUDIO, ".."), stdio: "ignore", timeout: 900_000 });
if (releases() < 1) setup("tests/runtime/setup_visitor_visa.ts");
if (releases() < 2) setup("acceptance/lib/setup_vv_m3.ts");
ok("setup: the copy has Visitor visa release 2 (the pack's setup)", releases() >= 2, releases());
const vv = needVisitorVisa();
const c = await openCase(vv, FAMILY);
const officer = officerOf(c.id);
const [P, S, K] = [c.subjects["Sample Client A"], c.subjects["Sample Spouse A"], c.subjects["Sample Child A1"]];
const p0 = (await prepare(c.id)).p;
const item = (subject: string, form: string) => itemsOf(p0, subject, form)[0];
ok("setup: the family's form items: Client A's IMM 5257, IMM 5707, IMM 5476; Child A1's IMM 5257", !!item(P, "IMM 5257") && !!item(P, "IMM 5707") && !!item(P, "IMM 5476") && !!item(K, "IMM 5257"));
const lineChannel = () => sql(`select channel from combination_form cf join gov_form_def g on g.id=cf.gov_form_def_id where cf.combination_id='${vv}' and g.form_key='IMM 5257' order by cf.version desc limit 1`);
const line0 = lineChannel();

const b = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: "light", reducedMotion: "reduce" });
const p = await ctx.newPage(); const errs: string[] = [];
p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|status of 4\d\d/.test(m.text())) errs.push(m.text()); });
await p.goto(BASE); await p.evaluate((a) => localStorage.setItem("xr-actor", a), officer);
const panel = () => p.locator("[data-item-channels]");
const row = (subject: string, form: string) => panel().locator(`[data-channel-person="${subject}"] [data-form="${form}"]`);
const dialog = () => p.getByRole("dialog");
const settle = async () => { await p.waitForFunction(() => !document.querySelector('[aria-busy="true"]') && !document.querySelector(".animate-spin"), null, { timeout: 30_000 }); await p.waitForTimeout(300); };
const open = async () => { await p.goto(`${BASE}/cases/${c.id}/documents`); await panel().locator("[data-channel-item]").first().waitFor({ timeout: 30_000 }); await settle(); };
const press = async (loc: ReturnType<Page["locator"]>) => { await loc.focus(); await p.keyboard.press("Enter"); };
let n = 0;
async function state(name: string, scope = "[data-item-channels]") {
  n++; const base = `${String(n).padStart(2, "0")}-${name}`;
  await settle();
  if (scope === "[data-item-channels]") await panel().scrollIntoViewIfNeeded();
  await p.screenshot({ path: join(SHOTS, `${base}-1440.png`) });
  const v = (await new AxeBuilder({ page: p }).include(scope).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations;
  ok(`axe: ${name}: no WCAG 2.2 A/AA violation`, v.length === 0, v.map((x) => `${x.id} (${x.nodes.length}): ${x.nodes[0]?.target}`));
  await p.setViewportSize({ width: 1024, height: 768 }); await p.waitForTimeout(250);
  if (scope === "[data-item-channels]") await panel().scrollIntoViewIfNeeded();
  await p.screenshot({ path: join(SHOTS, `${base}-1024.png`) });
  ok(`1024 px: ${name} has no sideways page scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(150);
}
/** Focus comes back a frame after a dialog closes (review R2 n3): wait for it, at most 5 s, and say false on a timeout. */
const focusOn = (label: string) => p.waitForFunction((l) => document.activeElement?.getAttribute("aria-label") === l, label, { timeout: 5_000 }).then(() => true, () => false);
/** Arrow keys move a radio group's choice to the next enabled option; press until `want` is checked. */
async function choose(want: string) {
  for (let i = 0; i < 4 && !(await dialog().locator(`[data-option="${want}"] input`).isChecked()); i++) await p.keyboard.press("ArrowDown");
  return dialog().locator(`[data-option="${want}"] input`).isChecked();
}

try {
  // 1. The case header part: the IRCC account read-only, each form on its line's channel (J7 2.3).
  await open();
  const head = await panel().locator("[data-portal]").innerText();
  ok("C11.6-1 (screen): the case says the IRCC account once, read-only: \"Filed through APR Portal: set by the combination, not on the case\"", /Filed through APR Portal: set by the combination, not on the case/.test(head), head);
  ok("C11.6-2 (screen): nothing on the case changes the IRCC account (no control beside it)", (await panel().locator("[data-portal]").locator("button, select, input").count()) === 0);
  ok("C11.6-3 (screen): each form starts on its combination line's channel: IMM 5257 PDF upload, IMM 5707 Online, IMM 5476 PDF upload, each \"The combination's default\"",
    await row(P, "IMM 5257").getAttribute("data-channel") === "PDF_UPLOAD" && await row(P, "IMM 5707").getAttribute("data-channel") === "ONLINE" && await row(P, "IMM 5476").getAttribute("data-channel") === "PDF_UPLOAD"
    && /The combination’s default/.test(await row(P, "IMM 5476").innerText()));
  ok("C11.6-4/5 (screen): IMM 5476 says IRCC accepts PDF upload only and is signed by hand and scanned; IMM 5707 a typed name",
    /IRCC accepts: PDF upload\b(?! ·)/.test(await row(P, "IMM 5476").innerText()) && /Signed by hand and scanned/.test(await row(P, "IMM 5476").innerText()) && /Typed name/.test(await row(P, "IMM 5707").innerText()), await row(P, "IMM 5476").innerText());
  ok("pass: a child has only IMM 5257 (the forms come from the case's items)", (await panel().locator(`[data-channel-person="${K}"] [data-channel-item]`).count()) === 1 && (await row(K, "IMM 5257").count()) === 1);
  await state("each-form-on-its-default");

  // 2. IMM 5476: Online greyed with the Form library's line (J7 5.2, C11.6-6).
  await press(panel().getByRole("button", { name: "Change channel: IMM 5476 for Sample Client A" }));
  await dialog().waitFor();
  const online5476 = dialog().locator('[data-option="ONLINE"]');
  ok("C11.6-6 (screen): IMM 5476's Online is greyed, \"Not accepted here\", and the dialog says once what IRCC accepts, with IRCC's line \"Upload this form along with your online application\"",
    await online5476.locator("input").isDisabled() && /Not accepted here/.test(await online5476.innerText()) && /IRCC accepts IMM 5476 here only as PDF upload/.test(await dialog().locator("[data-accepts-record]").innerText()) && /Upload this form along with your online application/.test(await dialog().locator("[data-accepts-record]").innerText()), await dialog().locator("[data-accepts-record]").innerText());
  ok("a11y: focus starts on the chosen way (PDF upload), not on a greyed one", await p.evaluate(() => (document.activeElement as HTMLInputElement | null)?.value === "PDF_UPLOAD"));
  await state("imm5476-online-greyed", "[role=dialog]");
  await p.keyboard.press("Escape"); await dialog().waitFor({ state: "detached" });
  ok("a11y: Escape closes and gives focus back to the row's Change channel", await focusOn("Change channel: IMM 5476 for Sample Client A"));

  // 3. IMM 5257: Online greyed (C11.6-8a); Paper needs the reason (C11.6-8b), then saves for this person only (C11.6-9).
  await press(panel().getByRole("button", { name: "Change channel: IMM 5257 for Sample Client A" }));
  await dialog().waitFor();
  ok("C11.6-8a (screen): IMM 5257's Online is greyed on the APR Portal, with the reason", await dialog().locator('[data-option="ONLINE"] input').isDisabled() && /Not accepted here/.test(await dialog().locator('[data-option="ONLINE"]').innerText()) && /IRCC accepts IMM 5257 here only as PDF upload · Paper/.test(await dialog().locator("[data-accepts-record]").innerText()));
  ok("pass: Paper is offered (accepted, Sample record FQ-2, FQ-3)", await choose("PAPER"));
  ok("pass: choosing Paper asks why on paper", await dialog().getByLabel("Why on paper").isVisible());
  await press(dialog().getByRole("button", { name: "Save" }));
  await dialog().getByRole("alert").filter({ hasText: /Give the reason for IMM 5257 on paper/ }).waitFor({ timeout: 10_000 });
  await p.waitForTimeout(150);
  ok("C11.6-8b (screen): Paper without a reason is refused on the reason field in the server's words, focus on it, nothing saved",
    await p.evaluate(() => document.activeElement?.tagName === "INPUT" && document.activeElement.getAttribute("aria-invalid") === "true") && sql(`select coalesce(channel::text, '') from filing_item where id='${item(P, "IMM 5257")?.id}'`) === "");
  await state("paper-needs-a-reason", "[role=dialog]");
  await p.keyboard.type("Cannot apply online: accommodation (Sample)");
  await press(dialog().getByRole("button", { name: "Save" }));
  await dialog().waitFor({ state: "detached", timeout: 15_000 });
  await row(P, "IMM 5257").and(p.locator('[data-channel="PAPER"]')).waitFor({ timeout: 15_000 });
  const r5257 = await row(P, "IMM 5257").innerText();
  ok("C11.6-9 (screen): Client A's IMM 5257 reads Paper, changed from PDF upload (the combination's default) by the case officer, with the reason", /Paper/.test(r5257) && /Changed from PDF upload \(the combination’s default\) by .+: “Cannot apply online: accommodation \(Sample\)”/.test(r5257), r5257);
  ok("C11.6-9 (screen): the spouse's IMM 5257 keeps PDF upload", await row(S, "IMM 5257").getAttribute("data-channel") === "PDF_UPLOAD");
  ok("a11y: focus is back on the row's Change channel after saving", await focusOn("Change channel: IMM 5257 for Sample Client A"));
  ok("data: the item holds Paper with its reason; the spouse's item holds no change", sql(`select channel::text || '|' || channel_reason from filing_item where id='${item(P, "IMM 5257")?.id}'`) === "PAPER|Cannot apply online: accommodation (Sample)" && sql(`select coalesce(channel::text, '') from filing_item where id='${item(S, "IMM 5257")?.id}'`) === "");
  ok("C11.6-10 (data): the change is audited with who, from and to, without the reason's text", /changed how IMM 5257 is filed .* from PDF upload to Paper \(reason given\)/.test(sql(`select coalesce(string_agg(summary, ' '), '') from audit_event where entity='item' and entity_key='${item(P, "IMM 5257")?.id}'`) ?? "") && !/accommodation/.test(sql(`select coalesce(string_agg(summary, ' '), '') from audit_event where entity='item' and entity_key='${item(P, "IMM 5257")?.id}'`) ?? ""));
  ok("C11.6-12 (data): the combination's own IMM 5257 line is unchanged by the case change", lineChannel() === line0 && line0 === "PDF_UPLOAD", [line0, lineChannel()]);
  await state("paper-saved-for-one-person");

  // 4. A change made from an older read (C11.6-11): another change lands while the dialog is open → Reload, then it saves.
  await press(panel().getByRole("button", { name: "Change channel: IMM 5707 for Sample Client A" }));
  await dialog().waitFor();
  const now = (await prepare(c.id)).p!;
  const other = await call("PATCH", `/runtime/items/${itemsOf(now, S, "IMM 5707")[0]?.id}/channel`, { channel: "PDF_UPLOAD", version: now.version }, officer);
  ok("setup: someone else changes the spouse's IMM 5707 meanwhile", other.status === 200, other.status);
  ok("pass: PDF upload is offered for IMM 5707", await choose("PDF_UPLOAD"));
  await press(dialog().getByRole("button", { name: "Save" }));
  await dialog().getByText("Changed since you read it").waitFor({ timeout: 10_000 });
  ok("C11.6-11 (screen): the older read is refused with \"Changed since you read it\" and a Reload, nothing saved", /Reload, then make your change again/.test(await dialog().innerText()) && sql(`select coalesce(channel::text, '') from filing_item where id='${item(P, "IMM 5707")?.id}'`) === "");
  await state("changed-since-you-read-it", "[role=dialog]");
  // Reload is done when its reload has landed and its notice goes: the dialog takes the new version and clears the refusal
  // in one update (item-channels.tsx). A fixed 800 ms wait here hid a product race: Reload, a plain button inside the
  // dialog's form, also submitted it, so a Save on the older version ran with the reload (a second 409, Save busy) and
  // this Save was pressed on a busy button (red in packed runs on a busy machine, green alone). Reload is now
  // type="button"; every PATCH sent from the Reload press until the reload lands is counted.
  const patches: string[] = []; const seen = (r: Request) => { if (r.method() === "PATCH" && /\/channel$/.test(r.url())) patches.push(r.url()); };
  p.on("request", seen);
  const reloaded = p.waitForResponse((r) => r.request().method() === "GET" && /\/prepare/.test(r.url()), { timeout: 10_000 });
  await press(dialog().getByRole("button", { name: "Reload" }));
  await reloaded;
  await dialog().getByText("Changed since you read it").waitFor({ state: "detached", timeout: 10_000 });
  p.off("request", seen);
  ok("C11.6-11 (screen): Reload only reloads: it sends no change of its own (no PATCH while it runs)", patches.length === 0, patches);
  await press(dialog().getByRole("button", { name: "Save" }));
  await dialog().waitFor({ state: "detached", timeout: 15_000 });
  await row(P, "IMM 5707").and(p.locator('[data-channel="PDF_UPLOAD"]')).waitFor({ timeout: 15_000 });
  ok("pass (screen): after Reload the change saves: Client A's IMM 5707 reads PDF upload, changed from Online", /Changed from Online \(the combination’s default\)/.test(await row(P, "IMM 5707").innerText()));
  await state("after-reload");

  // 5. Below it, Prepare application follows the item's channel (review M2): Client A's IMM 5707 is now a PDF to file.
  const forms = (await call("GET", `/runtime/cases/${c.id}/forms`, undefined, officer)).body as { forms: { form: string; subject_id: string; channel: string; for_filing: boolean }[]; online: { form: string; people: string[] }[] };
  const f5707 = forms.forms.find((x) => x.form === "IMM 5707" && x.subject_id === P);
  ok("C11.6 (review M2, API): /forms gives Client A's IMM 5707 as PDF upload, for filing; the Online list no longer names Client A",
    f5707?.channel === "PDF_UPLOAD" && f5707.for_filing === true && !(forms.online.find((x) => x.form === "IMM 5707")?.people ?? []).includes("Sample Client A"), { f5707, online: forms.online });
  const k5707 = forms.forms.find((x) => x.form === "IMM 5707" && x.subject_id === K);
  ok("pass (API): a child's forms are untouched by the change (no IMM 5707 for Child A1)", !k5707);
  const formsPanel = p.locator("section[aria-labelledby=forms-h]");
  await p.locator("[data-case-tab=forms]").click(); await p.waitForURL(/\/forms$/);   // UI-9: Prepare application is on Forms
  const rowText = await formsPanel.locator("li").filter({ hasText: /IMM 5707 for Sample Client A/ }).first().innerText();
  await p.locator("[data-case-tab=documents]").click(); await p.waitForURL(/\/documents$/);   // back to the channels
  ok("C11.6 (review M2, screen): Prepare application no longer marks Client A's IMM 5707 \"Copy, not for filing\"", !/Copy, not for filing/.test(rowText) && !/filed Online/.test(rowText), rowText);

  // 6. Back to the default (review M1): the row reads "The combination's default", with no "Changed from".
  await press(panel().getByRole("button", { name: "Change channel: IMM 5707 for Sample Client A" }));
  await dialog().waitFor();
  ok("pass: Online is offered again", await choose("ONLINE"));
  await press(dialog().getByRole("button", { name: "Save" }));
  await dialog().waitFor({ state: "detached", timeout: 15_000 });
  await row(P, "IMM 5707").and(p.locator('[data-channel="ONLINE"]')).waitFor({ timeout: 15_000 });
  ok("C11.6 (review M1, screen): back on Online the row reads \"The combination's default.\" and no \"Changed from\"", /The combination’s default\./.test(await row(P, "IMM 5707").innerText()) && !/Changed from/.test(await row(P, "IMM 5707").innerText()) && !/\.\./.test(await row(P, "IMM 5707").innerText()), await row(P, "IMM 5707").innerText());

  // 7. The dialog works from the latest read (break M2): someone moves Child A1's IMM 5257 to Paper while it is open.
  await press(panel().getByRole("button", { name: "Change channel: IMM 5257 for Sample Child A1" }));
  await dialog().waitFor(); await settle();
  const n7 = (await prepare(c.id)).p!;
  ok("setup: someone else moves Child A1's IMM 5257 to Paper meanwhile", (await call("PATCH", `/runtime/items/${item(K, "IMM 5257")?.id}/channel`, { channel: "PAPER", reason: "Parent cannot apply online (Sample)", version: n7.version }, officer)).status === 200);
  ok("pass: Paper is chosen in the open dialog", await choose("PAPER"));
  await dialog().getByLabel("Why on paper").fill("Another reason (Sample)");
  await press(dialog().getByRole("button", { name: "Save" }));
  await dialog().getByText("Changed since you read it").waitFor({ timeout: 10_000 });
  await press(dialog().getByRole("button", { name: "Reload" }));
  await dialog().locator('[data-option="PAPER"]').getByText("filed this way now").waitFor({ timeout: 10_000 });
  ok("C11.6 (break M2, screen): after Reload the dialog shows Paper as filed now and Save waits for another choice",
    await dialog().getByRole("button", { name: "Save" }).isDisabled() && /Choose another way to file/.test(await dialog().innerText()));
  await dialog().locator('[data-option="PDF_UPLOAD"] input').focus(); await p.keyboard.press("Space");
  await press(dialog().getByRole("button", { name: "Save" }));
  await dialog().waitFor({ state: "detached", timeout: 15_000 });
  await row(K, "IMM 5257").and(p.locator('[data-channel="PDF_UPLOAD"]')).waitFor({ timeout: 15_000 });
  ok("C11.6 (break M1, data): moved off Paper, no Paper reason is left on the item", sql(`select channel::text || '|' || coalesce(channel_reason, '') from filing_item where id='${item(K, "IMM 5257")?.id}'`) === "PDF_UPLOAD|", sql(`select channel::text || '|' || coalesce(channel_reason, '') from filing_item where id='${item(K, "IMM 5257")?.id}'`));

  // 8. A long reason with no spaces (break M3) wraps; a channel IRCC does not accept reads red (review m5).
  const n8 = (await prepare(c.id)).p!;
  ok("setup: the spouse's IMM 5257 on Paper with a 400-character reason without spaces", (await call("PATCH", `/runtime/items/${item(S, "IMM 5257")?.id}/channel`, { channel: "PAPER", reason: "x".repeat(400), version: n8.version }, officer)).status === 200);
  sql(`update filing_item set channel='NOT_NEEDED' where id='${item(P, "IMM 5476")?.id}'`); // a library change after the case moved it (fixture)
  await open();
  ok("C11.6 (review m5, screen): a channel IRCC does not accept reads red with \"choose a way it accepts\"", (await row(P, "IMM 5476").locator("[data-not-accepted]").count()) === 1 && /choose a way it accepts/.test(await row(P, "IMM 5476").innerText()));
  ok("C11.6 (break M3): 1440 px: a 400-character reason does not push the page sideways", await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await state("long-reason-and-not-accepted");

  // 9. A colleague's change since the page was read (review R2-M1): the dialog opens on what the case holds now.
  const n9 = (await prepare(c.id)).p!;
  ok("setup: a colleague moves the spouse's IMM 5257 back to PDF upload after the page was read", (await call("PATCH", `/runtime/items/${item(S, "IMM 5257")?.id}/channel`, { channel: "PDF_UPLOAD", version: n9.version }, officer)).status === 200);
  ok("pass: the page still shows the spouse's IMM 5257 on Paper (it was read before)", await row(S, "IMM 5257").getAttribute("data-channel") === "PAPER");
  await press(panel().getByRole("button", { name: "Change channel: IMM 5257 for Sample Spouse A" }));
  await dialog().waitFor(); await settle();
  ok("C11.6 (review R2-M1, screen): the dialog opens on PDF upload, checked and \"filed this way now\", and Save waits for another choice; nothing is sent over the colleague's change",
    await dialog().locator('[data-option="PDF_UPLOAD"] input').isChecked() && /filed this way now/.test(await dialog().locator('[data-option="PDF_UPLOAD"]').innerText()) && await dialog().getByRole("button", { name: "Save" }).isDisabled()
    && sql(`select channel::text from filing_item where id='${item(S, "IMM 5257")?.id}'`) === "PDF_UPLOAD");
  await p.keyboard.press("Escape"); await dialog().waitFor({ state: "detached" });
  ok("no page errors", errs.length === 0, errs);
} catch (e) {
  ok(`the walk ran to its end (stopped: ${(e as Error).message.split("\n")[0]})`, false);
  await p.screenshot({ path: join(SHOTS, "zz-stopped-1440.png") }).catch(() => undefined);
}
await b.close();
console.log(`\n${pass}/${pass + fail} passed`);
process.exitCode = fail ? 1 : 0;
