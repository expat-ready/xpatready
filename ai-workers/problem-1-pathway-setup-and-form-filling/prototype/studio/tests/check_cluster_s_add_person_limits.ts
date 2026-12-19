// CL-S (bug cluster S, Add-person limits and filing rows; Lead 19's brief and answer, 18 Dec): one browser line per row,
// at 1440 and 390 px, with axe-core (WCAG 2.2 A/AA) on each screen it reads. QA-433, QA-284 and QA-313 were fixed on
// main by MINOR-BATCH-B (e75520fc6b, 8b64e5245d); their lines guard that fix on screen. QA-248 is this PR's: the Add
// person dialog says "Biometrics waits for the date of birth" (only a name is asked), never for a sponsor (a co-filing
// sponsor has no biometrics step); its FIX lines fail on main (the dialog there shows no such line).
// The check loads the configured checkpoint itself (Reset, then Load) when its copy has no released Family sponsorship,
// as check_b115_add_sponsor.cjs does. Sample data, no live AI, US$0.
//   zsh studio/tools/isolated.sh scr_cls 4447 start && tsx studio/tests/check_cluster_s_add_person_limits.ts 4447
import { createRequire } from "node:module";
import { request } from "node:http";
import { randomUUID } from "node:crypto";
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";

const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = process.argv[2] ?? "4447", BASE = `http://localhost:${PORT}`;
const OFFICER = "user-O", T = { timeout: 20000 };
const BIO = "Biometrics waits for the date of birth";
const results: boolean[] = [];
const ok = (name: string, pass: boolean, detail: unknown = "") => { results.push(pass); console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail === "" ? "" : ` — ${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 400)}`}`); };
// node:http, not fetch: the checkpoint load can outlast fetch's 300 s header wait on a busy machine.
const call = (method: string, path: string, body?: unknown, actor = OFFICER) => new Promise<{ status: number; body: unknown }>((done) => {
  const data = body === undefined ? "" : JSON.stringify(body);
  const rq = request({ host: "localhost", port: PORT, path: `/api${path}`, method, headers: { "x-actor": actor, "content-type": "application/json", "content-length": Buffer.byteLength(data) } }, (r) => {
    let t = ""; r.setEncoding("utf8"); r.on("data", (c) => (t += c)); r.on("end", () => { let b = null; try { b = JSON.parse(t); } catch { /* not JSON */ } done({ status: r.statusCode ?? 0, body: b }); });
  });
  rq.on("error", (e) => done({ status: 0, body: { detail: e.message } })); if (data) rq.write(data); rq.end();
});
const run = Date.now().toString(36);

async function openCase(p: Page, which: RegExp, ref: string): Promise<string> {
  await p.goto(`${BASE}/cases`);
  await p.getByRole("button", { name: "Open a case" }).click(T);
  const dlg = p.getByRole("dialog");
  const select = dlg.getByLabel("Program", { exact: true });
  await select.waitFor(T);
  const options = await select.locator("option").evaluateAll((os) => os.map((o) => ({ value: (o as HTMLOptionElement).value, text: o.textContent ?? "" })));
  const opt = options.find((o) => which.test(o.text));
  if (!opt) throw new Error(`no released combination ${which} in Open a case: ${options.map((o) => o.text).join(" | ")}`);
  await select.selectOption(opt.value);
  await dlg.getByLabel("Your reference (optional)").fill(ref);
  await dlg.getByLabel("Principal applicant's name").fill("Sample Client A");
  await dlg.getByRole("button", { name: "Open the case" }).click();
  await p.waitForURL(/\/cases\/[0-9a-f-]{36}$/, T);
  const id = p.url().split("/").pop()!;
  // UI-9: People and filings is on the People tab (its address is kept by the reloads below).
  await p.locator('[data-case-tabs] [data-case-tab="people"]').first().click(T);
  await p.getByRole("heading", { name: "People and filings" }).waitFor(T);
  return id;
}
const addPerson = (caseId: string, role: string, name: string) => call("POST", `/runtime/cases/${caseId}/people`, { role, displayName: name, idempotencyKey: randomUUID() });

(async () => {
  const released = async () => (((await call("GET", "/runtime/openable")).body ?? []) as { combination: string; startable: boolean }[]).some((r) => r.combination === "Spouse or common-law partner" && r.startable);
  if (!(await released())) {
    await call("POST", "/demo/reset", { confirm: "RESET" }, "user-A");
    const l = await call("POST", "/demo/load", { sample: "configured" }, "user-A");
    if (l.status >= 300) { console.error("STOP  the configured checkpoint did not load", l.status, JSON.stringify(l.body).slice(0, 400)); process.exit(2); }
  }
  const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  for (const width of [1440, 390]) {
    const W = `${width} px`;
    const ctx = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 844 } });
    await ctx.addInitScript(() => { localStorage.setItem("xr-actor", "user-O"); });
    const p = await ctx.newPage();
    const errors: string[] = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const axe = async (name: string) => {
      const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      ok(`axe (${W}): ${name} has no WCAG A/AA violation`, r.violations.length === 0, r.violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes[0]?.target?.join(" ")}`).join(" | "));
    };
    const noSideways = async (name: string) => ok(`(${W}) ${name}: no sideways scroll`, !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
    try {
      // ---- Visitor visa: the principal only, so Add spouse and Add child are offered.
      const vv = await openCase(p, /^Visitor visa · Release/, `CLS-${run}-${width}`);
      // QA-248 FIX: Add spouse asks only a name and says the biometrics step waits for the date of birth.
      await p.getByRole("button", { name: /^Add spouse or partner/ }).click(T);
      const dlg = p.getByRole("dialog", { name: /^Add a spouse or partner/ });
      await dlg.waitFor(T);
      const line = dlg.locator("[data-biometrics-waits]");
      await line.waitFor({ timeout: 10000 }).catch(() => undefined);
      const words = (await line.count()) ? await line.innerText() : "";
      ok(`QA-248 FIX (${W}): Add spouse or partner says "${BIO}" under the one Name field`, words.startsWith(BIO) && (await dlg.getByRole("textbox").count()) === 1, words || "no line");
      // Review Nit 2: the line is read with the Name box (its aria-describedby), not only in reading mode.
      const described = await dlg.getByLabel("Name", { exact: true }).evaluate((el) => (el.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" "));
      ok(`QA-248 FIX (${W}): the Name box's description includes "${BIO}"`, described.includes(BIO), described);
      await axe("the Add a spouse or partner dialog");
      await dlg.getByLabel("Name", { exact: true }).fill(`Sample Spouse ${width}`);
      await dlg.getByRole("button", { name: "Add", exact: true }).click();
      await dlg.waitFor({ state: "hidden", ...T });
      // QA-248 FIX: Add child says it too.
      await p.getByRole("button", { name: /^Add child/ }).click(T);
      const cdlg = p.getByRole("dialog", { name: /^Add a child/ });
      await cdlg.waitFor(T);
      const cline = cdlg.locator("[data-biometrics-waits]");
      await cline.waitFor({ timeout: 10000 }).catch(() => undefined);
      ok(`QA-248 FIX (${W}): Add child says "${BIO}"`, (await cline.count()) === 1 && (await cline.innerText()).startsWith(BIO), (await cline.count()) ? await cline.innerText() : "no line");
      await cdlg.getByRole("button", { name: "Cancel" }).click();
      await cdlg.waitFor({ state: "hidden", ...T });

      // QA-433 (main e75520fc6b): with its one spouse, Add spouse or partner is disabled with the release's limit beside it.
      const spouseBtn = p.getByRole("button", { name: /^Add spouse or partner/ });
      await p.locator("[data-add-full]").getByText(/at most 1 spouse or partner/).waitFor(T);
      ok(`QA-433 (${W}): with its one spouse, Add spouse or partner is disabled and says the release allows 1`, await spouseBtn.isDisabled(), await p.locator("[data-add-full]").first().innerText());
      await axe("People and filings with a full role");
      await noSideways("the Visitor visa case page");

      // QA-313 (main 8b64e5245d): after Add filing back, the spouse's row shows the add-back and its reason.
      const view = (await call("GET", `/runtime/cases/${vv}`)).body as { people?: { role: string; subject_id: string }[] } | null;
      const spouse = (view?.people ?? []).find((x: { role: string }) => x.role === "spouse_or_partner")?.subject_id;
      const change = async (kind: string, reason: string) => {
        const pre = await call("POST", `/runtime/cases/${vv}/filing-changes`, { kind, subject: spouse, preview: true });
        return pre.status < 300 ? call("POST", `/runtime/cases/${vv}/filing-changes`, { kind, subject: spouse, basis: (pre.body as { basis?: unknown } | null)?.basis, reason }) : pre;
      };
      const removed = await change("remove_filing", "Stays home");
      const back = await change("add_back", `Travelling after all ${width}`);
      await p.reload();
      const row = p.locator("section[aria-labelledby=people] tr", { hasText: `Sample Spouse ${width}` });
      await row.waitFor(T);
      const reason = row.locator("[data-change-reason]");
      await reason.first().waitFor({ timeout: 10000 }).catch(() => undefined);
      const rowWords = (await reason.count()) ? await reason.first().innerText() : "";
      ok(`QA-313 (${W}): after Add filing back, the spouse's row shows "Added back … : “Travelling after all”"`, removed.status < 300 && back.status < 300 && /^Added back .*“Travelling after all \d+”$/.test(rowWords), { removed: removed.status, back: back.status, rowWords, why: back.status >= 300 ? back.body : removed.status >= 300 ? removed.body : undefined });

      // ---- Family sponsorship: QA-284 and QA-248's fail side (a sponsor gets no biometrics step, so no line).
      const fs = await openCase(p, /^Spouse or common-law partner · Release/, `CLSF-${run}-${width}`);
      await p.getByRole("button", { name: "Add sponsor", exact: true }).click(T);
      const sdlg = p.getByRole("dialog", { name: "Add a sponsor" });
      await sdlg.waitFor(T);
      await p.waitForTimeout(1500);   // the prepare read has had time to answer: the line must still be absent
      ok(`QA-248 fail side (${W}): Add sponsor says nothing about biometrics (a co-filing sponsor has no biometrics step)`, (await sdlg.locator("[data-biometrics-waits]").count()) === 0);
      await sdlg.getByRole("button", { name: "Cancel" }).click();
      const added = await addPerson(fs, "sponsor", `Sample Sponsor ${width}`);
      await p.reload();
      await p.getByRole("heading", { name: "People and filings" }).waitFor(T);
      await p.locator("[data-add-full]").getByText(/at most 1 sponsor/).waitFor(T).catch(() => undefined);
      ok(`QA-284 (${W}): with its one sponsor, Add sponsor is disabled and says the release allows 1`, added.status < 300 && (await p.getByRole("button", { name: "Add sponsor", exact: true }).isDisabled()) && (await p.locator("[data-add-full]").getByText(/at most 1 sponsor/).count()) === 1, { status: added.status, why: added.status >= 300 ? added.body : undefined });
      await noSideways("the Family sponsorship case page");
    } catch (e) {
      ok(`(${W}) the journey ran to the end`, false, String((e as Error)?.message ?? e));
    }
    ok(`(${W}) no page error`, errors.length === 0, errors);
    await ctx.close();
  }
  await browser.close();
  const failed = results.filter((x) => !x).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
