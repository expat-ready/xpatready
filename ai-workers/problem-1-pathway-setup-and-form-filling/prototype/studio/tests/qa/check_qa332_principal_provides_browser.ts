// qa after-merge 14 Dec (#7015, R1.80 QA332-NO-MINOR-PROVIDER; P-1025): the case officer's Documents panel, by screens,
// at 400, 1024 and 1440 px. (1) A principal of unknown age and a spouse of 17: the shared marriage line is provided by the
// principal, "The principal applicant, as no one else can provide it", never the spouse; the Change providers dialog says
// "when no one else can, the principal applicant provides it" and the spouse of 17 cannot be ticked. (2) A principal and
// a spouse both 17: "Provided by nobody yet", "the case officer chooses who provides it". The words match the API's
// providers_words. US$0, no AI. Screenshots to QA_SHOTS (default studio/var/qa332-shots).
// Needs first: the configured checkpoint, and C6.14's pack run once on the same copy (it sets the document type's roles):
//   GATE_B_PORT=… or: zsh studio/tools/isolated.sh qa332 4473 start; POST /api/demo/reset then /api/demo/load {sample:"configured"};
//   tsx studio/acceptance/C6.14.test.ts 4473 xr_studio_qa332
//   tsx studio/tests/qa/check_qa332_principal_provides_browser.ts 4473 xr_studio_qa332
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { answer, call, needVisitorVisa, ok, openCase, rec, sql, yearsAgo, type Person } from "../../acceptance/lib/m3.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = Number(process.argv[2] ?? 4440);
const SHOTS = process.env.QA_SHOTS ?? join(import.meta.dirname, "..", "..", "var", "qa332-shots"); mkdirSync(SHOTS, { recursive: true });
type Line = { document: { key: string }; providers?: { label: string }[]; providers_rule?: string | null; providers_words?: string | null };

const vv = needVisitorVisa();
const MARRIAGE = sql(`select document_type_key from document_requirement where combination_id = '${vv}' and applies_to_roles = 'couple_once' and status <> 'RETIRED' order by version desc limit 1`);
if (!MARRIAGE) { console.log("Setup missing: load the configured checkpoint first."); process.exit(2); }
const married = async (people: Person[]) => {
  const c = await openCase(vv, people);
  for (const p of people) if (c.subjects[p.name]) await answer(c.id, c.subjects[p.name], "person.marital_status", "married");
  return c;
};
const apiLine = async (caseId: string, actor: string) => ((await call("GET", `/runtime/cases/${caseId}/checklist`, undefined, actor)).body?.people ?? [])
  .flatMap((p: { lines: Line[] }) => p.lines).find((l: Line) => l.document.key === MARRIAGE) as Line | undefined;

const one = await married([{ role: "principal", name: "Sample Client Q", dob: null }, { role: "spouse_or_partner", name: "Sample Spouse Q", dob: yearsAgo(17) }]);
const two = await married([{ role: "principal", name: "Sample Client R", dob: yearsAgo(17) }, { role: "spouse_or_partner", name: "Sample Spouse R", dob: yearsAgo(17) }]);
const a1 = await apiLine(one.id, one.officer), a2 = await apiLine(two.id, two.officer);
ok("QA-332 API 1: unknown-age principal, spouse 17 → the principal, rule principal", (a1?.providers ?? []).map((x) => x.label).join("|") === "Sample Client Q" && a1?.providers_rule === "principal", a1);
ok("QA-332 API 2: principal 17, spouse 17 → nobody named", (a2?.providers ?? []).length === 0, a2);

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
for (const width of [400, 1024, 1440]) {
  const page = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage();
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: "networkidle" });
  await page.evaluate((a: string) => { try { localStorage.setItem("xr-actor", a); } catch { /* storage blocked */ } }, one.officer);
  await page.goto(`http://localhost:${PORT}/cases/${one.id}`, { waitUntil: "networkidle" });
  const docs = page.locator("[data-documents-panel]"); await docs.waitFor({ timeout: 30_000 });
  const shared = docs.locator("[data-shared]").first(); await shared.waitFor({ timeout: 30_000 }); await shared.scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(SHOTS, `${width}-1-principal-line.png`) });
  const t1 = await shared.innerText();
  ok(`QA-332 ${width}px 1: the line names the principal, never the spouse of 17, and says why`, /Provided by Sample Client Q\b/.test(t1) && !/Sample Spouse Q/.test(t1) && /The principal applicant, as no one else can provide it/.test(t1), t1);
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  ok(`QA-332 ${width}px 1b: no sideways scroll`, !sideways);
  const row = docs.locator("li[data-line]").filter({ has: page.locator("[data-shared]") }).first();
  await row.getByRole("button", { name: /Actions for / }).click();
  await page.getByRole("menuitem", { name: "Change providers…" }).click();
  const dlg = page.getByRole("dialog"); await dlg.waitFor({ timeout: 10_000 });
  await page.screenshot({ path: join(SHOTS, `${width}-2-dialog.png`) });
  const d = await dlg.innerText();
  ok(`QA-332 ${width}px 2: the dialog says the principal provides when no one else can; the spouse of 17 cannot be ticked`,
    /when no one else can, the principal applicant provides it/.test(d) && await dlg.locator(`[data-provider-option="${one.subjects["Sample Spouse Q"]}"]`).isDisabled(), d);
  await page.keyboard.press("Escape");

  await page.evaluate((a: string) => { try { localStorage.setItem("xr-actor", a); } catch { /* storage blocked */ } }, two.officer);
  await page.goto(`http://localhost:${PORT}/cases/${two.id}`, { waitUntil: "networkidle" });
  const s2 = page.locator("[data-documents-panel] [data-shared]").first(); await s2.waitFor({ timeout: 30_000 }); await s2.scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(SHOTS, `${width}-3-nobody-line.png`) });
  const t2 = await s2.innerText();
  ok(`QA-332 ${width}px 3: both 17 → "Provided by nobody yet" and the case officer chooses; nobody under 18 named`,
    /Provided by nobody yet/.test(t2) && /the case officer chooses who provides it/.test(t2) && !/Sample (Client|Spouse) R/.test(t2.split("\n").find((x) => /Provided by/.test(x)) ?? ""), t2);
  await page.context().close();
}
await browser.close();
process.exitCode = rec.summary() ? 1 : 0;
