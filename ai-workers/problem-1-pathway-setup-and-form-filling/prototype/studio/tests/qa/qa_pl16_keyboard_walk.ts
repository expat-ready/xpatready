// qa after-merge 10 Dec (PL-16-RELAND, #6041): an independent walk of the client's country pick lists, as a person with a
// keyboard only, at 400 and 1024 px, twice each: the Client A link opens their own Visitor visa part, the country of
// citizenship is picked by typing on the list (Kenya, mid-list), the page is reloaded, the pick reads back as Kenya on the
// page, in the client's view and in the Agent view (never Afghanistan, the list's first entry). Also: the questions on the
// principal's own part read "you"; a stranger client cannot read the case's questionnaire.
// Loads the configured checkpoint (saved AI answers only, US$0, live AI off). Never the demo.
//   zsh studio/tools/isolated.sh qa_pl16 4471 start && tsx studio/tests/qa/qa_pl16_keyboard_walk.ts 4471 xr_studio_qa_pl16
import { chromium } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2]), DB = process.argv[3] ?? "";
if (!PORT || PORT === 4400 || !/^xr_studio_(?!demo)[a-z0-9_]+$/.test(DB)) { console.log("usage: <port of an isolated copy, never 4400> <its database>"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { call, sql } = client(PORT, DB);
const OFFICER = "user-O", AUTHOR = "user-A", CLIENT = "user-P";
type Q = { fact: string; label: string; subjectId: string; options: { key: string; label: string }[] | null; answer?: { id: string; value: unknown } | null };
type View = { sections: { subjectId: string; questions: Q[] }[] };

if (sql(`select count(*) from config_release r join combination c on c.id=r.combination_id where c.combination_key='vv.single'`) === "0") {
  const l = await call("POST", "/demo/load", { sample: "configured" }, AUTHOR);
  if (l.status >= 300) { ok("the configured checkpoint loads", false, l.status); process.exit(summary() ? 1 : 0); }
}
const combo = sql(`select c.id from combination c join config_release r on r.combination_id=c.id where c.combination_key='vv.single' limit 1`);
const open = await call("POST", "/runtime/cases", { combinationId: combo, reference: `qa-pl16-${Date.now()}`, clientActor: CLIENT, principal: { displayName: "Sample Applicant A" } }, OFFICER);
const id = open.body?.id as string | undefined;
ok("a Visitor visa case opens for Client A", !!id, open.status);
if (!id) process.exit(summary() ? 1 : 0);
const qs = async (actor: string, agent = false) => ((await call("GET", `/runtime/cases/${id}/questionnaire${agent ? "?mode=agent" : ""}`, undefined, actor)).body as View).sections.flatMap((s) => s.questions);
const mine = await qs(CLIENT);
const principal = mine.find((q) => q.fact === "person.citizenship")?.subjectId;
ok("the client's view holds the principal's country of citizenship as a pick list", !!principal && (mine.find((q) => q.fact === "person.citizenship")?.options?.length ?? 0) > 200);
const ownLabels = mine.filter((q) => q.subjectId === principal).map((q) => q.label);
const thirdPerson = ownLabels.filter((l) => /\bthe person\b|^Whether\b/i.test(l));
ok(`the principal's own questions read "you", never "the person" / "Whether" (${ownLabels.length} questions)`, ownLabels.length > 10 && thirdPerson.length === 0, thirdPerson.slice(0, 5));
const stranger = await call("GET", `/runtime/cases/${id}/questionnaire`, undefined, "user-Q");
ok("another client cannot read this case's questionnaire (wrong role by URL)", [401, 403, 404].includes(stranger.status), stranger.status);

const browser = await chromium.launch(launchLib.chromiumOptions());
try {
  for (const width of [400, 1024]) for (const round of [1, 2]) {
    const target = round === 1 ? "Kenya" : "India";
    const ctx = await browser.newContext({ viewport: { width, height: 900 } }), page = await ctx.newPage();
    await page.goto(BASE); await page.evaluate((a) => localStorage.setItem("xr-actor", a), CLIENT);
    let part = 0;
    for (let p = 1; p <= 40 && !part; p++) {
      await page.goto(`${BASE}/cases/${id}/questionnaire?part=${p}`);
      await page.locator("h1").first().waitFor({ timeout: 30_000 }); await page.waitForLoadState("networkidle");
      if (await page.getByLabel(/^Country of citizenship/).count()) part = p;
    }
    ok(`${width}px #${round}: the part with the country of citizenship is reached`, part > 0);
    if (!part) { await ctx.close(); continue; }
    const box = page.getByLabel(/^Country of citizenship/).first();
    // Keyboard only: Tab until the list has focus, then type the country's first letters as a person does on a <select>, and Save.
    await page.locator("body").click({ position: { x: 1, y: 1 } });
    let focused = false;
    for (let i = 0; i < 120 && !focused; i++) { await page.keyboard.press("Tab"); focused = await box.evaluate((e) => e === document.activeElement); }
    ok(`${width}px #${round}: the country list is reached with Tab`, focused);
    await page.keyboard.type(target, { delay: 40 });
    ok(`${width}px #${round}: typing on the list picks ${target}`, (await box.inputValue()) === target, await box.inputValue());
    // The page says "Each answer is saved when you press Save": Save and come back later, by keyboard.
    const later = page.getByRole("button", { name: "Save and come back later" });
    await later.focus(); await page.keyboard.press("Enter");
    const toast = await page.getByText(/Saved\. You can close this page/).waitFor({ timeout: 15_000 }).then(() => true, () => false);
    ok(`${width}px #${round}: Save and come back later (Enter) says it saved`, toast);
    await page.goto(`${BASE}/cases/${id}/questionnaire?part=${part}`); await page.locator("h1").first().waitFor(); await page.waitForLoadState("networkidle");
    const after = await page.getByLabel(/^Country of citizenship/).first().inputValue();
    ok(`${width}px #${round}: back on the part the page still shows ${target}`, after === target, after);
    const c = (await qs(CLIENT)).find((q) => q.subjectId === principal && q.fact === "person.citizenship")?.answer?.value;
    const a = (await qs(OFFICER, true)).find((q) => q.subjectId === principal && q.fact === "person.citizenship")?.answer?.value;
    ok(`${width}px #${round}: saved as ${target} in the client's and the Agent's views (never Afghanistan)`, c === target && a === target, { c, a });
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(`${width}px #${round}: no sideways scroll`, sideways <= 0, sideways);
    if (round === 1) await page.screenshot({ path: `/tmp/qa-pl16-${width}.png`, fullPage: false });
    await ctx.close();
  }
} finally { await browser.close(); }
process.exit(summary() ? 1 : 0);
