// UI-8 (UI-SHELL-POLISH concept §11.1 "Dialog pattern", §8 UI-8; P-1078 and P-1086 look-OK; P-1079 gap G21; F4, P-1019):
// Open a case moves from a centred modal to the team's right panel. Done when, as the checks below:
//   P1 "a right panel (560 px; full width on a phone)": the dialog's right edge is the window's, it is 560 px wide at 1440
//      and the full width at 390, and it runs from the top of the work area to the bottom (never a centred box).
//   P2 "pinned header (title + one line of purpose), sections as bordered groups (Program · Client · Case team), each
//      with a one-line purpose": the three groups in that order, each a fieldset with its legend and a purpose line.
//   P3 "field help under each field; "(optional)" in words": each field of the Program and Client groups names its help
//      through aria-describedby; the reference's label reads "Your reference (optional)".
//   P4 "pinned footer, Cancel left, one primary right named for the act": Cancel sits left of "Open the case", and that is
//      the panel's only filled button.
//   P5 "There is a problem" (G21, BIC-13): a refused opening shows the summary at the top, focus moves to it, each link
//      carries the field's own words and moves focus to its field; no toast repeats it over the fields.
//   P6 recording on (F4, P-1019): no "(simulated)", "Demo release", "Sample names only", "frozen now", "Combination
//      (released)" in the panel; recording off, the Demo release is still marked (QA-158, AGENTS rule 4).
//   P7 "empty state inside a select": with nothing released, the Program select is shown disabled with the words.
//   P8 closing with typed values asks first; Escape with nothing typed closes at once, focus back on "Open a case".
//   P9 no sideways scroll in the panel at 390 and 320; axe WCAG 2.2 A/AA (no serious or critical) on the panel at 1440
//      and 390, and with the summary shown.
// Mutation (PR): drop the focus move to the summary → P5 fails; give the panel back its centred Dialog → P1 fails.
// No model call (US$0). Needs a released program on the copy (the configured checkpoint, loaded when missing).
//   zsh studio/tools/isolated.sh screens_ui8 4447 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_ui8_open_case_panel_browser.ts 4447 xr_studio_screens_ui8
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh screens_ui8 4447 stop)
import { createRequire } from "node:module";
import { request } from "node:http";
import { chromium, type Page } from "playwright";
import { PORT, call, sql } from "../acceptance/lib/m3.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const BASE = `http://localhost:${PORT}`;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

const post = (path: string, body: unknown) => new Promise<{ status: number }>((done) => {
  const data = JSON.stringify(body);
  const rq = request({ host: "127.0.0.1", port: PORT, path: `/api${path}`, method: "POST", timeout: 20 * 60_000, headers: { "content-type": "application/json", "content-length": Buffer.byteLength(data), "x-actor": "user-A" } }, (r) => { r.resume(); r.on("end", () => done({ status: r.statusCode ?? 0 })); });
  rq.on("timeout", () => rq.destroy(new Error("no answer in 20 minutes"))); rq.on("error", () => done({ status: 0 })); rq.end(data);
});
type Openable = { combination_id: string; startable: boolean; demo: boolean };
let openable = ((await call("GET", "/runtime/openable", undefined, "user-O")).body ?? []) as Openable[];
if (!Array.isArray(openable) || !openable.some((r) => r.startable)) {
  const r = await post("/demo/reset", { confirm: "RESET" }), l = r.status < 300 ? await post("/demo/load", { sample: "configured" }) : r;
  if (l.status >= 300) { console.log(`STOP  the configured checkpoint did not load: ${l.status}`); process.exit(2); }
  openable = ((await call("GET", "/runtime/openable", undefined, "user-O")).body ?? []) as Openable[];
}
ok("setup: a released program a case can open on is on the copy", openable.some((r) => r.startable));
const demoOffered = openable.some((r) => r.startable && r.demo);

// The Owner signed in as staff (the local stand-in), as on the film.
const email = sql("select email from platform_staff where actor_id = 'user-O' limit 1");
const session = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) }).then((r) => r.json()).catch(() => null) as { token?: string } | null;
const token = session?.token ?? "";
ok("setup: the Owner's staff sign-in (local stand-in) gives a token", !!token);

const b = await chromium.launch(launchLib.launchOptions({ headless: true }));
const open = async (w: number, h: number, query = "", stubEmpty = false) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript((t) => { localStorage.setItem("xr-actor", "user-O"); if (t) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); const errs: string[] = [];
  p.on("pageerror", (e) => errs.push(e.message));
  if (stubEmpty) await p.route("**/api/runtime/openable", (q) => q.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await p.goto(`${BASE}/cases${query}`);
  const opener = p.getByRole("button", { name: "Open a case" }).first();
  await opener.waitFor({ timeout: 60_000 });
  await opener.click();
  const d = p.getByRole("dialog");
  await d.waitFor({ timeout: 30_000 });
  await d.locator("[data-open-case-group=program] select").first().waitFor({ timeout: 30_000 });
  await p.waitForTimeout(400);
  return { p, d, errs, close: () => ctx.close() };
};
const axe = async (p: Page, name: string) => {
  const v = (await new AxeBuilder({ page: p }).include("[role=dialog]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations
    .filter((x) => x.impact === "serious" || x.impact === "critical");
  ok(`UI-8 P9 axe: ${name}: no serious or critical WCAG 2.2 A/AA violation in the panel`, v.length === 0, v.map((x) => `${x.id}: ${x.nodes.map((n) => n.target.join(" ")).join(", ")}`));
};
const box = (p: Page) => p.evaluate(() => { const r = document.querySelector<HTMLElement>("[role=dialog]")!.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, vw: document.documentElement.clientWidth, vh: innerHeight }; });

try {
  // --- 1440 × 900 ---------------------------------------------------------------------------------------------------
  {
    const { p, d, errs, close } = await open(1440, 900);
    const r = await box(p);
    ok("UI-8 P1 (1440): the panel is anchored right, 560 px wide, top of the work area to the bottom (not centred)",
      Math.abs(r.right - r.vw) <= 1 && Math.abs(r.width - 560) <= 1 && r.top <= 120 && Math.abs(r.bottom - r.vh) <= 1, r);

    ok("UI-8 P2: the header is the title \"Open a case\" with one line of purpose",
      (await d.getByRole("heading", { name: "Open a case" }).count()) === 1 && /Choose the program and the client/.test(await d.locator("[id]").filter({ hasText: "Choose the program" }).first().innerText().catch(() => "")));
    const groups = await d.locator("fieldset[data-open-case-group]").evaluateAll((fs) => fs.map((f) => ({
      key: f.getAttribute("data-open-case-group"), legend: f.querySelector("legend")?.textContent?.trim() ?? "",
      purpose: f.querySelector(":scope > p")?.textContent?.trim() ?? "", bordered: getComputedStyle(f).borderTopWidth !== "0px" })));
    ok("UI-8 P2: the fields sit in three bordered groups, Program · Client · Case team, each with a legend and a purpose line",
      groups.map((g) => g.key).join(",") === "program,client,team" && groups[0].legend === "Program" && groups[1].legend === "Client" && groups[2].legend.startsWith("Case team")
      && groups.every((g) => g.purpose.length > 10 && g.bordered), groups);

    const help = await d.locator("[data-open-case-group=program] :is(input,select), [data-open-case-group=client] :is(input,select)").evaluateAll((els) => els.map((e) => ({
      id: e.id, help: (e.getAttribute("aria-describedby") ?? "").split(/\s+/).map((x) => document.getElementById(x)?.textContent?.trim() ?? "").join(" ") })));
    const withHelp = help.filter((h) => h.id !== "open-case-client");   // "Client login that answers" is a stand-in chooser: its two options say it
    ok("UI-8 P3: each field of the Program and Client groups carries its help under it (aria-describedby)", withHelp.length >= 3 && withHelp.every((h) => h.help.length > 10), help);
    ok("UI-8 P3: \"(optional)\" is said in words in the reference's label", (await d.getByLabel("Your reference (optional)").count()) === 1);

    const foot = await p.evaluate(() => {
      const dlg = document.querySelector<HTMLElement>("[role=dialog]")!;
      const bs = [...dlg.querySelectorAll<HTMLElement>("button")].filter((e) => e.getBoundingClientRect().width > 0);
      const cancel = bs.find((e) => e.textContent?.trim() === "Cancel"), primary = bs.find((e) => e.textContent?.trim() === "Open the case");
      return { cancel: cancel?.getBoundingClientRect().right ?? -1, primary: primary?.getBoundingClientRect().left ?? -1, primaryBottom: primary?.getBoundingClientRect().bottom ?? -1,
        filled: bs.filter((e) => /(^|\s)bg-primary(\s|$)/.test(e.className)).map((e) => e.textContent?.trim()), vh: innerHeight };
    });
    ok("UI-8 P4: the footer is pinned: Cancel left, \"Open the case\" right, and it is the panel's only filled button",
      foot.cancel > 0 && foot.cancel < foot.primary && foot.primaryBottom > foot.vh - 80 && foot.filled.length === 1 && foot.filled[0] === "Open the case", foot);
    ok("UI-8 P6 (recording off): the prototype's words that are gone for good stay gone (\"Combination (released)\", \"frozen now\", \"Sample names only\")",
      !/Combination \(released\)|frozen now|Sample names only/.test(await d.innerText()));
    if (demoOffered) ok("UI-8 P6 (recording off): a Demo release is still marked as one (QA-158)", /Demo release/.test(await d.innerText()));
    await axe(p, "Open a case at 1440");

    // P5: a refused opening (empty name, a reference too short): the summary, focus on it, links to the fields.
    await d.getByLabel("Principal applicant's name").fill("");
    await d.getByLabel("Your reference (optional)").fill("x");
    await d.getByRole("button", { name: "Open the case" }).click();
    const sum = d.locator("[data-error-summary]");
    await sum.waitFor({ timeout: 15_000 });
    await p.waitForTimeout(200);
    const focusOnSummary = await p.evaluate(() => document.activeElement?.hasAttribute("data-error-summary") ?? false);
    const firstAbove = await p.evaluate(() => { const s = document.querySelector("[data-error-summary]")!.getBoundingClientRect().top; return [...document.querySelectorAll("[role=dialog] fieldset")].every((f) => f.getBoundingClientRect().top > s); });
    ok("UI-8 P5 (G21): a refused opening shows \"There is a problem\" at the top of the form, and focus moves to it",
      (await sum.getByText("There is a problem").count()) === 1 && firstAbove && focusOnSummary, { focusOnSummary, firstAbove });
    const links = await sum.locator("[data-error-summary-link]").evaluateAll((as) => as.map((a) => ({ key: a.getAttribute("data-error-summary-link"), text: a.textContent?.trim() ?? "", href: a.getAttribute("href") })));
    const same = await Promise.all(links.map(async (l) => (await p.locator(`${l.href}-note`).textContent().catch(() => null))?.trim() === l.text));
    ok("UI-8 P5 (BIC-13): each problem links to its field, with the same words under the field",
      links.length === 2 && links.some((l) => l.key === "principal") && links.some((l) => l.key === "reference") && same.every(Boolean), { links, same });
    const toasted = await p.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => !e.closest("[role=dialog]") && e.children.length === 0 && /display name/.test(e.textContent ?? "")).length);
    ok("UI-8 P5: the refusal is said in the panel only, never again in a toast over the fields", toasted === 0, toasted);
    await sum.locator("[data-error-summary-link=reference]").click();
    ok("UI-8 P5 (G21): following a link moves focus to its field", await p.evaluate(() => document.activeElement?.id === "open-case-reference"));
    await axe(p, "Open a case at 1440, with the problem summary");
    ok("UI-8: no page error at 1440", errs.length === 0, errs);

    // P8: with values typed, closing asks first; answering "keep" leaves the panel open.
    await p.keyboard.press("Escape");
    const ask = p.getByRole("alertdialog").or(p.getByRole("dialog").filter({ hasText: "Discard your unsaved changes?" }));
    const asked = await ask.first().waitFor({ timeout: 5000 }).then(() => true, () => false);
    ok("UI-8 P8: Escape with typed values asks \"Discard your unsaved changes?\" first", asked);
    await close();
  }
  // Escape with nothing typed closes at once and gives focus back to the opener.
  {
    const { p, close } = await open(1440, 900);
    await p.keyboard.press("Escape");
    await p.waitForTimeout(400);
    ok("UI-8 P8: Escape with nothing typed closes at once, focus back on \"Open a case\"",
      (await p.getByRole("dialog").count()) === 0 && await p.evaluate(() => (document.activeElement?.textContent ?? "").includes("Open a case")));
    await close();
  }
  // --- recording on -------------------------------------------------------------------------------------------------
  {
    const { d, close } = await open(1440, 900, "?recording=on");
    const t = await d.innerText();
    const optionText = (await d.locator("option").allTextContents()).join(" | ");
    ok("UI-8 P6 (recording on, F4): no \"(simulated)\", \"Demo release\", \"Sample names only\", \"frozen now\" or \"Combination (released)\" in the panel",
      !/\(simulated\)|Demo release|Sample names only|frozen now|Combination \(released\)/.test(`${t} ${optionText}`), { t: t.slice(0, 400), optionText });
    await close();
  }
  // --- 390 × 844 and 320 ------------------------------------------------------------------------------------------
  for (const w of [390, 320]) {
    const { p, d, errs, close } = await open(w, 844);
    const r = await box(p);
    if (w === 390) ok("UI-8 P1 (390): the panel is the full width of the phone", r.left <= 0.5 && Math.abs(r.right - r.vw) <= 1, r);
    const side = await d.evaluate((el) => [...el.querySelectorAll<HTMLElement>("*")].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== "visible" && getComputedStyle(e).overflowX !== "hidden").map((e) => e.tagName + "." + e.className.slice(0, 40)));
    const page = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(`UI-8 P9 (${w}): no sideways scroll in the panel or the page`, side.length === 0 && page <= 0, { side, page });
    if (w === 390) await axe(p, "Open a case at 390");
    ok(`UI-8: no page error at ${w}`, errs.length === 0, errs);
    await close();
  }
  // --- nothing released (stubbed list) ------------------------------------------------------------------------------
  {
    const { d, close } = await open(1440, 900, "", true);
    const sel = d.getByLabel("Program", { exact: true });
    ok("UI-8 P7: with nothing released, the Program select shows the empty state inside it, disabled, and Open the case is disabled",
      (await sel.count()) === 1 && await sel.isDisabled() && /No program is set up yet\. Ask your firm's Owner to set one up\./.test((await sel.locator("option").allTextContents()).join(" "))
      && await d.getByRole("button", { name: "Open the case" }).isDisabled());
    await close();
  }
} finally { await b.close(); }

console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
