// MINOR-BATCH-R2 (runtime lane, 13 Dec; qa/BUGS.md QA-139, QA-171, QA-286, QA-297, QA-328, and the proofs for the
// no-code closures QA-151, QA-166, QA-167): each fix with the case that fails without it, on one isolated copy, through
// the API and in a real browser at 1440 px with axe (WCAG 2.2 AA) on each dialog. Sample data, no model call (US$0).
//   QA-286: on a fresh copy (no programs yet), a Case officer's "Load the configured checkpoint" is refused (403, no
//     author duty): the refusal is in words inside the dialog, and no toast behind it repeats it.
//   QA-139, QA-171: a hand-fill reason never shows the filler's engine words ("are not in the executable set") or a fact
//     key ("person.us_green_card_number is recorded…"): the words function, and the principal's IMM 5257 copy.
//   QA-297: Case team › Change representative with no reason: the refusal is under its field only (no toast), and after
//     the change succeeds only the success toast shows.
//   QA-328: in "Change how IMM 5257 is filed", a click on an option's note (not only its name or radio) selects it.
//   QA-151, QA-166, QA-167 (closed without code): a body that is not JSON answers in our words; a child of 10 is never
//     asked whether they have children; no section title on either questionnaire is a system key.
//   zsh studio/tools/isolated.sh rt_mbr2 4436 start && tsx studio/tests/check_minor_batch_r2_browser.ts 4436 xr_studio_rt_mbr2
//   (run-suites.sh adds --tsconfig studio/api/tsconfig.json; by hand, add it after tsx.)
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { DB, FAMILY, OFFICER, CLIENT, PORT, call, fillEverything, generateCopy, needVisitorVisa, openCase, sql } from "../acceptance/lib/m3.ts";
import { plainWhy } from "../api/src/fill-case.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const { openCaseDetails } = createRequire(import.meta.url)("./lib/case-details.cjs") as { openCaseDetails: (p: Page) => Promise<void> };
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
const T = { timeout: 20_000 };
const ENGINE = /executable set|derived?:|derive_inverse:|phone_part:|\b(?:person|case|relationship|representative)\.[a-z0-9_]+/;

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const open = async (actor: string) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript((a) => { localStorage.setItem("xr-actor", a); }, actor);
  return ctx.newPage();
};
const axe = async (p: Page, name: string) => {
  const r = await new AxeBuilder({ page: p }).include("[role=dialog]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  ok(`axe: ${name} has no WCAG A/AA violation`, r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`));
};
const toasts = (p: Page) => p.locator("[data-toaster] p").allInnerTexts();

try {
  // ───────── QA-139, QA-171: the words function (no copy needed)
  ok("QA-139 pass: \"… are not in the executable set yet\" (North American number parts) reads in plain words", !ENGINE.test(plainWhy("North American number parts are not in the executable set yet")) && /write it by hand/.test(plainWhy("North American number parts are not in the executable set yet")));
  const gc = "person.us_green_card_number is recorded; whether it is still valid (not expired) is checked by a person";
  ok("QA-171 pass: a fact key in the sentence is named by its question", plainWhy(gc, (f) => (f === "person.us_green_card_number" ? "US green card number" : null)) === "the answer to “US green card number” is recorded; whether it is still valid (not expired) is checked by a person", plainWhy(gc, () => "US green card number"));
  ok("QA-171 fail case: with no question for the key, it still never shows the key", !ENGINE.test(plainWhy(gc)) && /the answer it names is recorded/.test(plainWhy(gc)), plainWhy(gc));
  ok("QA-171 pass: words without a key are kept as they are (a file name is not a key)", plainWhy("answered No, but a detail it vouches for is recorded: a person checks which is right") === "answered No, but a detail it vouches for is recorded: a person checks which is right" && plainWhy("see imm5257e.pdf") === "see imm5257e.pdf" && plainWhy("the form says info@employer.ca, not the recorded one") === "the form says info@employer.ca, not the recorded one" && plainWhy("document.passport_number is recorded") === "the answer it names is recorded");

  // ───────── QA-286: a fresh copy, before any program: the Demo menu's configured load as the Case officer
  const o = await open(OFFICER);
  await o.goto(`${BASE}/content`);
  await o.getByRole("button", { name: /^Demo/ }).click(T);
  await o.getByRole("menuitem", { name: /Load the configured checkpoint/ }).click(T);
  const conf = o.getByRole("dialog");
  await conf.waitFor(T);
  const refusal = o.waitForResponse((r) => r.url().includes("/api/demo/load"), T);
  await conf.getByRole("button", { name: /Load the configured checkpoint/ }).click();
  const st = (await refusal).status();
  await conf.locator("[data-load-refused]").waitFor({ timeout: 10_000 }).catch(() => undefined);
  const inDialog = await conf.locator("[data-load-refused]").innerText().catch(() => "");
  ok("QA-286 pass: the refusal (403, no author duty) is said in words inside the dialog, as an alert", st === 403 && /does not hold the author duty/.test(inDialog) && (await conf.getByRole("alert").count()) === 1, { st, inDialog });
  ok("QA-286 pass: no toast behind the dialog repeats it", (await toasts(o)).every((t) => !/author duty/.test(t)), await toasts(o));
  await axe(o, "the configured-load dialog with its refusal");
  await conf.getByRole("button", { name: "Cancel" }).click();
  await o.getByRole("button", { name: /^Demo/ }).click(T);
  await o.getByRole("menuitem", { name: /Load the configured checkpoint/ }).click(T);
  await o.getByRole("dialog").waitFor(T);
  ok("QA-286 pass: opened again, the dialog starts clean (the earlier refusal is not left in it)", (await o.getByRole("dialog").locator("[data-load-refused]").count()) === 0);
  await o.keyboard.press("Escape");

  // ───────── the Visitor visa release (the pack's own setup), then a family case of four, every fact answered
  const releases = () => Number(sql(`select coalesce(max(r.version), 0) from config_release r join combination c on c.id = r.combination_id where c.combination_key = 'vv.single'`) ?? 0);
  const setup = (file: string) => spawnSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, file), String(PORT), DB], { cwd: join(STUDIO, ".."), stdio: "ignore", timeout: 900_000 });
  if (releases() < 1) setup("tests/runtime/setup_visitor_visa.ts");
  if (releases() < 2) setup("acceptance/lib/setup_vv_m3.ts");
  ok("setup: the copy has Visitor visa release 2 (the pack's setup)", releases() >= 2, releases());
  const c = await openCase(needVisitorVisa(), FAMILY);
  const P = c.subjects["Sample Client A"], K = c.subjects["Sample Child A1"];

  // ───────── QA-151, QA-166, QA-167 (no code: the proof on this copy)
  const bad = await fetch(`${BASE}/api/runtime/cases/${c.id}/team/officers`, { method: "POST", headers: { "content-type": "application/json", "x-actor": "user-R" }, body: "{not json" });
  const badBody = await bad.json().catch(() => null) as { code?: string; detail?: string } | null;
  ok("QA-151 closed (proof): a body that is not JSON answers 400 in our words, never the parser's (no quote of the body, no \"Unexpected token\")", bad.status === 400 && badBody?.code === "BODY_NOT_JSON" && !/Unexpected token|position \d|not json/i.test(badBody?.detail ?? ""), [bad.status, badBody]);
  for (const [mode, actor] of [["sqr", CLIENT], ["agent", OFFICER]] as const) {
    const q = (await call("GET", `/runtime/cases/${c.id}/questionnaire?mode=${mode}`, undefined, actor)).body as { sections?: { subjectId: string; title: string; section: string; questions: { fact: string; label: string }[] }[] } | null;
    const childAsked = (q?.sections ?? []).filter((s) => s.subjectId === K).flatMap((s) => s.questions).filter((x) => x.fact === "person.has_children" || /derived from|has any children/i.test(x.label));
    ok(`QA-166 closed (proof, ${mode}): the child of 10 is never asked whether they have children, nor a field's internal note`, !!q?.sections?.length && childAsked.length === 0, childAsked);
    const raw = (q?.sections ?? []).filter((s) => s.title === s.section || /^[a-z]+(_[a-z]+)+$/.test(s.title)).map((s) => s.title);
    ok(`QA-167 closed (proof, ${mode}): no section title is a system key (intended_work reads as words)`, raw.length === 0, raw);
  }

  // ───────── QA-139, QA-171 on the principal's IMM 5257 copy
  ok("setup: every fact of the family case answered", await fillEverything(c.id));
  const copy = await generateCopy(c.id, "IMM 5257", P);
  const shown = (await call("GET", `/runtime/form-copies/${copy}`, undefined, OFFICER)).body?.by_hand as { label: string; why: string }[] | undefined;
  ok("QA-139 pass: the principal's IMM 5257 copy's \"To write by hand\" lines are plain words: no engine step, no fact key", Array.isArray(shown) && !shown.some((x) => ENGINE.test(`${x.label} ${x.why}`)), shown);

  // ───────── QA-328: the option's note selects it
  await o.goto(`${BASE}/cases/${c.id}/documents`); // UI-9: "How each form is filed" is on the Documents tab
  await o.getByRole("button", { name: "Change channel: IMM 5257 for Sample Client A" }).click(T);
  const ch = o.getByRole("dialog");
  await ch.locator("[data-option]").first().waitFor(T);
  const opts = await ch.locator("[data-option]").evaluateAll((es) => es.map((e) => ({ c: e.getAttribute("data-option"), accepted: e.getAttribute("data-accepted") === "true", on: (e.querySelector("input") as HTMLInputElement).checked })));
  const other = opts.find((x) => x.accepted && !x.on);
  ok("setup: IMM 5257 has a second accepted way to file", !!other, opts);
  const card = ch.locator(`[data-option="${other?.c}"]`);
  await card.locator(`[id$="-note"]`).click();
  ok("QA-328 pass: a click on the option's note selects it", await card.locator("input").isChecked());
  const first = ch.locator(`[data-option="${opts.find((x) => x.on)?.c}"]`);
  await first.locator(`[id$="-name"]`).click();
  ok("QA-328 pass: a click on the option's name selects it", await first.locator("input").isChecked());
  const disabled = opts.find((x) => !x.accepted);
  if (disabled) { await ch.locator(`[data-option="${disabled.c}"] [id$="-note"]`).click({ force: true }); ok("QA-328 fail case: a way IRCC does not accept is not chosen by a click on its words", !(await ch.locator(`[data-option="${disabled.c}"] input`).isChecked()) && await first.locator("input").isChecked()); }
  ok("QA-328 pass: each radio's accessible name is the way's own words, not its note", await card.getByRole("radio").evaluate((i) => (i as HTMLInputElement).labels?.length === 1) && (await ch.getByRole("radio", { name: (await card.locator(`[id$="-name"]`).innerText()).trim(), exact: true }).count()) === 1);
  await axe(o, "Change how IMM 5257 is filed");
  await ch.getByRole("button", { name: "Cancel" }).click();

  // ───────── QA-297: the refused change of representative, then the change
  const r = await open("user-R");
  await r.goto(`${BASE}/cases/${c.id}`);
  await openCaseDetails(r);
  await r.getByTestId("case-team").getByRole("button", { name: "Case team" }).click(T);
  const td = r.getByRole("dialog");
  const to = td.getByLabel("Change to");
  await to.waitFor(T);
  const choice = (await to.locator("option").evaluateAll((os) => os.map((x) => (x as HTMLOptionElement).value).filter(Boolean)))[0];
  await to.selectOption(choice);
  await td.getByRole("button", { name: "Change representative" }).click();
  await td.getByText(/Say why the representative changes/).waitFor(T);
  await r.waitForTimeout(500);
  ok("QA-297 pass: the refusal shows once, under its field, with no toast repeating it", (await td.getByText(/Say why the representative changes/).count()) === 1 && (await toasts(r)).length === 0, await toasts(r));
  await td.getByLabel("Reason").fill("Sample: the representative moved to another office");
  await td.getByRole("button", { name: "Change representative" }).click();
  await r.locator("[data-toaster] p").filter({ hasText: /Representative of record changed/ }).waitFor(T);
  ok("QA-297 pass: after the change succeeds, only the success toast shows (no refusal left beside it)", (await toasts(r)).length === 1, await toasts(r));
  await axe(r, "Case team after the change");
} catch (e) {
  ok("the check itself stopped", false, String((e as Error)?.stack ?? e).slice(0, 600));
} finally {
  await browser.close();
}
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
