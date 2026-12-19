// CL-L (bug cluster L, R1.80; qa/BUGS.md QA-1114, QA-412): one display-name helper, web/src/lib/display-name.ts, names a
// case's client, a person and a filing; Prepare application (forms.tsx) and Record the submission (submission.tsx) use
// it. One line per row: the rule (FIX, and main's own expression failing the same test), the wiring, then the screens in
// a real browser at 1440 and 390 px with axe (WCAG 2.2 AA) on both parts. The case page (runtime/cases.tsx) waits for
// UI-9: its patch is in the PR body, so QA-1114's case-page lines ("Client A answers on their phone") are not read here.
// Fails on main: the helper does not exist there (the import stops the run, exit 1). Sample data, no model call (US$0).
// It loads the configured checkpoint itself when the copy has none (as check_a24_2_case_list_browser.ts does).
//   zsh studio/tools/isolated.sh screens_cll 4446 start && tsx studio/tests/check_cluster_l_display_name.ts 4446 xr_studio_screens_cll
//   (run-suites.sh adds --tsconfig studio/api/tsconfig.json; by hand, add it after tsx.)
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "playwright";
import { NO_NAME, atStart, clientDisplayName, filingDisplayName, personDisplayName } from "../web/src/lib/display-name.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { PORT, call, sql } from "../acceptance/lib/m3.ts";

if (!process.argv[2] || !process.argv[3] || String(PORT) === "4400") { console.log("usage: <port> <database> of an isolated copy, never 4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
const src = (p: string) => readFileSync(fileURLToPath(new URL(`../web/src/${p}`, import.meta.url)), "utf8");
const BAD = /\bClient A\b|\bA person\b|\bthis['’]s\b/;

// ---- the rule (no browser)
{
  const sponsor = { applicants: [], owner: { subject: "s", label: "Sample Sponsor S" } };
  const empty = { applicants: [], owner: null };
  ok("QA-412 FIX: a co-filed sponsorship (no applicants) is named by its owner, the sponsor", filingDisplayName(sponsor) === "Sample Sponsor S", filingDisplayName(sponsor));
  ok("QA-412 FIX: a filing with no name anywhere reads NO_NAME, never \"A person\" or \"this\"", filingDisplayName(empty) === NO_NAME && `Add a form to ${filingDisplayName(empty)}'s filing` === "Add a form to the unnamed person's filing");
  ok("QA-412 FIX: a blank applicant label is skipped for the next name", filingDisplayName({ applicants: [{ label: "  ", mode: "applying" }, { label: "Sample Child" }] }) === "Sample Child");
  ok("QA-412 FIX: the principal (the owner) wins over another applying person", filingDisplayName({ applicants: [{ label: "Sample Spouse", subject: "s", mode: "applying" }, { label: "Sample Principal S", subject: "p", mode: "applying" }], owner: { subject: "p", label: "Sample Principal S" } }) === "Sample Principal S");
  const mainWho = (f: { applicants: { label: string }[] }, fallback: string) => f.applicants[0]?.label ?? fallback;   // main before MINOR-BATCH-B, kept as the fail side
  ok("QA-412 main (evidence, always true: main's own expression copied here; the run's real fail on main is the import and the WIRED lines): a bare fallback reads \"this's filing\"", `Add a form to ${mainWho(empty, "this")}'s filing` === "Add a form to this's filing");
  ok("QA-412 FIX: at the start of a legend the no-name words start upper case, a name unchanged", atStart(NO_NAME) === "The unnamed person" && atStart("Priya Raman") === "Priya Raman");

  const family = { people: [{ role: "case", label: "Application" }, { role: "principal", label: "Priya Raman" }, { role: "child", label: "Meera Raman" }], client_record: { display_kind: "PERSON", display_name: "Priya Raman" } };
  ok("QA-1114 FIX: the case's client is its own Sample name, never the simulated persona", clientDisplayName(family, "Client A") === "Priya Raman", clientDisplayName(family, "Client A"));
  ok("QA-1114 FIX: the person marked client wins over the principal", clientDisplayName({ people: [{ role: "principal", label: "Sample P" }, { role: "spouse_or_partner", label: "Sample Q", client: true }] }, "Client A") === "Sample Q");
  ok("QA-1114 FIX: a company client by its record's name", clientDisplayName({ people: [{ role: "principal", label: "Sample P" }], client_record: { display_kind: "COMPANY", display_name: "Sample Ltd" } }) === "Sample Ltd");
  ok("QA-1114 FIX: a case with no person falls back to the persona, then NO_NAME", clientDisplayName({ people: [] }, "Client A") === "Client A" && clientDisplayName({ people: [] }) === NO_NAME && personDisplayName({ label: " " }) === NO_NAME);
  const persona = { name: "Client A" }, clientName = "Priya Raman";
  const mainStep = persona?.name ?? clientName;   // main's runtime/cases.tsx:558 `client?.name ?? clientName`
  ok("QA-1114 main (evidence, always true: main's cases.tsx:558 expression copied here; its patch waits for UI-9): the next step names the persona over the case's name", mainStep === "Client A");
}

// ---- the wiring
{
  const f = src("runtime/forms.tsx"), s = src("runtime/submission.tsx");
  ok("QA-412 WIRED: forms.tsx names each filing through filingDisplayName, with no \"this\" fallback", /filingDisplayName\(f\)/.test(f) && !/filingWho\(|,\s*"this"\)/.test(f));
  ok("QA-412 WIRED: submission.tsx names each filing through filingDisplayName, with no \"A person\" fallback", /filingDisplayName\(f\)/.test(s) && !/filingWho\(|,\s*"A person"\)/.test(s));
  // Review N3: a name that starts a sentence or a legend goes through atStart (WhoOf), so no line starts "the unnamed person".
  ok("QA-412 WIRED: submission.tsx starts the legend, the receipt toast, the missed-receipt line and the correction dialog with WhoOf (atStart)",
    />\{WhoOf\(f\)\}’s filing<\/legend>/.test(s) && /text: `\$\{WhoOf\(f\)\}’s fee receipt/.test(s) && /missed\.push\(`\$\{WhoOf\(f\)\}’s Transaction/.test(s) && /description=\{<>\{WhoOf\(filing\)\}’s recorded/.test(s) && /const WhoOf = \(f: Filing\) => atStart\(/.test(s));
}

// ---- the screens, 1440 and 390 px (the configured checkpoint: the family case C-2026-00001 and the Spouse release)
if (!sql("select c.id from combination c where c.combination_key='vv.single' and exists (select 1 from config_release r where r.combination_id=c.id)")) {
  const l = await call("POST", "/demo/load", { sample: "configured" }, "user-A");
  if (l.status >= 300) { console.log(`STOP  the configured checkpoint did not load: ${l.status}`); process.exit(2); }
}
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errs: string[] = [];
const page = async (width: number) => {
  const ctx = await browser.newContext({ viewport: { width, height: 1000 } });
  await ctx.addInitScript(() => { localStorage.setItem("xr-actor", "user-O"); });
  const p = await ctx.newPage(); p.setDefaultTimeout(30_000); p.on("pageerror", (e) => errs.push(String(e))); return p;
};
// Review N4: each part is its own <section aria-labelledby> (forms-h, submission-h).
const SECTION: Record<string, string> = { "Prepare application": "section[aria-labelledby=forms-h]", "Submission to IRCC": "section[aria-labelledby=submission-h]" };
const part = (p: Page, heading: string) => p.locator(SECTION[heading]);
const text = async (p: Page, heading: string) => (await part(p, heading).innerText()).replace(/\s+/g, " ");
const axe = async (p: Page, w: number, heading: string) => {
  await part(p, heading).evaluate((el) => el.setAttribute("data-cll-axe", ""));
  const r = await new AxeBuilder({ page: p }).include("[data-cll-axe]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  ok(`axe at ${w} px: ${heading} has no WCAG A/AA violation`, r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`));
  await part(p, heading).evaluate((el) => el.removeAttribute("data-cll-axe"));
};
const caseUrl = async (p: Page, number: string) => {
  await p.goto(`${BASE}/cases`); await p.waitForLoadState("networkidle");
  return p.locator("a[href^='/cases/']", { hasText: number }).first().getAttribute("href");
};

try {
  // The Spouse or common-law partner case with its co-filed sponsor, opened once by screens (QA-412's own steps).
  const s = await page(1440);
  await s.goto(`${BASE}/cases`); await s.waitForLoadState("networkidle");
  await s.getByRole("button", { name: /^Open a case$/ }).first().click();
  const dlg = s.getByRole("dialog"); await dlg.waitFor(); await s.waitForTimeout(1500);
  const sel = dlg.getByLabel("Program", { exact: true });
  const spouse = (await sel.locator("option").allInnerTexts()).find((o) => /Spouse or common-law partner/.test(o));
  ok("setup: Spouse or common-law partner is released on this copy (the configured checkpoint)", !!spouse);
  let spouseUrl: string | null = null;
  if (spouse) {
    await sel.selectOption({ label: spouse });
    await dlg.getByLabel("Your reference (optional)").fill(`CL-L-${Date.now().toString(36)}`); await dlg.getByLabel("Principal applicant's name").fill("Sample Principal S");
    await dlg.getByRole("button", { name: /^Open the case$/ }).click(); await s.waitForURL(/\/cases\/[0-9a-f-]{36}$/); await s.waitForLoadState("networkidle");
    const caseAt = new URL(s.url()).pathname;
    await s.locator('[data-case-tabs] [data-case-tab="people"]').first().click(); // UI-9: People and filings is on the People tab
    await s.getByRole("button", { name: /^Add sponsor$/ }).click();
    const add = s.getByRole("dialog"); await add.waitFor(); await add.getByLabel(/^Name/).fill("Sample Sponsor S"); await add.getByRole("button", { name: /^Add$/ }).click();
    await s.waitForTimeout(1500); spouseUrl = caseAt;
  }
  await s.context().close();

  for (const w of [1440, 390]) {
    const p = await page(w);
    // QA-1114 (forms and submission parts): the family case names its people by their Sample names.
    const fam = await caseUrl(p, "C-2026-00001");
    ok(`setup at ${w} px: the configured family case C-2026-00001 is listed`, !!fam);
    if (fam) {
      // UI-9: Prepare application is the Forms tab, Submission to IRCC the Submission tab.
      await p.goto(`${BASE}${fam}/forms`); await p.waitForLoadState("networkidle"); await p.getByRole("heading", { name: "Prepare application", exact: true }).waitFor(); await p.waitForTimeout(1000);
      const prep = await text(p, "Prepare application");
      const adds = await p.getByRole("button", { name: /^Add a form to .*['’]s filing$/ }).allInnerTexts();
      ok(`QA-1114 at ${w} px: Prepare application names the family by Sample name (Priya Raman), never "Client A"`, /Priya Raman/.test(prep) && !BAD.test(prep), prep.match(BAD)?.[0]);
      ok(`QA-1114 at ${w} px: every "Add a form to …'s filing" names a person of the case`, adds.length > 0 && adds.every((t) => /^Add a form to [A-Z][\w-]+(?: [A-Z][\w-]+)+['’]s filing$/.test(t) && !BAD.test(t)), adds);
      await axe(p, w, "Prepare application");
      await p.goto(`${BASE}${fam}/submission`); await p.waitForLoadState("networkidle"); await p.getByRole("heading", { name: "Submission to IRCC", exact: true }).waitFor(); await p.waitForTimeout(1000);
      const sub = await text(p, "Submission to IRCC");
      ok(`QA-1114 at ${w} px: Submission to IRCC never names "Client A" or "A person"`, !BAD.test(sub), sub.slice(0, 300));
      await axe(p, w, "Submission to IRCC");
    }
    if (spouseUrl) {
      await p.goto(`${BASE}${spouseUrl}/submission`); await p.waitForLoadState("networkidle"); await p.getByRole("heading", { name: "Submission to IRCC", exact: true }).waitFor(); await p.waitForTimeout(1000);
      const body = (await p.locator("body").innerText()).replace(/\s+/g, " ");
      const opens = body.match(/Opens once every filing is Ready to file: [^.]*\./)?.[0] ?? "no line";
      ok(`QA-412a at ${w} px: Record the submission names the sponsor's filing "Sample Sponsor S", never "A person"`, /Sample Sponsor S \(Not started\)/.test(opens) && !BAD.test(opens), opens);
      await p.goto(`${BASE}${spouseUrl}/forms`); await p.waitForLoadState("networkidle"); await p.getByRole("heading", { name: "Prepare application", exact: true }).waitFor(); await p.waitForTimeout(1000);
      const adds = await p.getByRole("button", { name: /^Add a form to .*['’]s filing$/ }).allInnerTexts();
      ok(`QA-412b at ${w} px: Prepare application offers "Add a form to Sample Sponsor S's filing", never "this's filing"`, adds.some((t) => /Sample Sponsor S['’]s filing/.test(t)) && !adds.some((t) => BAD.test(t)), adds);
      await axe(p, w, "Prepare application");
    }
    await p.context().close();
  }
  ok("no page error on any screen", errs.length === 0, errs);
} finally { await browser.close(); }
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
