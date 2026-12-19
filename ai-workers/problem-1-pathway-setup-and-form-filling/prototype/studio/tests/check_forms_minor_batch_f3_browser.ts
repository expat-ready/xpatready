// MINOR-BATCH-F3 (forms lane), the checks that need a copy's database. No model call (US$0).
//   QA-404 (C4.11 step 5): Draft questions and documents › Saved never re-proposes a condition the question already has in
//     the library (its Accept answered 409 "already has this condition"): it is said as in force and not proposed. The
//     saved real conditions run (#531) is replayed on Visitor visa's draft (engine/qd-conditions.ts conditionsFromRounds).
//   QA-516 (C7.2, P-46, BK-19): by screens at 1440 px as the case officer, "Read back the validated copy" with the copy the
//     product made, unchanged: the refusal's words stay on the line (not only in a toast) until the next upload; then the
//     file as Adobe's Validate leaves it: the line says its barcodes in words ("Barcodes 5 of 5 read").
//   zsh studio/tools/isolated.sh forms_f3 4452 start && tsx studio/tests/check_forms_minor_batch_f3_browser.ts 4452 xr_studio_forms_f3
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { adobeValidated, call, copyBytes, DB, fillEverything, firms, main, needVisitorVisa, ok, openCase, sql, yearsAgo } from "../acceptance/lib/m3.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { buildSnapshot } from "../engine/snapshot.ts";
import { withHeldConditions } from "../engine/held-conditions.ts";
import { conditionsFromRounds, type CondAnswer, type CondRound } from "../engine/qd-conditions.ts";
import { namesOf } from "../engine/fact-words.ts";

const PORT = process.argv[2] ?? "4452", BASE = `http://localhost:${PORT}`;
const T = { timeout: 30_000 };
const REASON = "The client cannot use the IRCC account: an accommodation (Sample)";
const studio = join(import.meta.dirname, ".."), prototype = join(studio, ".."), solution = join(prototype, "..");
const releases = () => { try { return Number(sql(`select coalesce(max(r.version), 0) from config_release r join combination c on c.id = r.combination_id where c.combination_key = 'vv.single'`)); } catch { return 0; } };
const tsx = join(studio, "node_modules", ".bin", "tsx");
const setup = (file: string) => spawnSync(tsx, ["--tsconfig", join(studio, "api", "tsconfig.json"), join(studio, file), String(PORT), DB], { cwd: prototype, stdio: "ignore", timeout: 900_000 });
if (releases() < 1) setup("tests/runtime/setup_visitor_visa.ts");
if (releases() < 2) setup("acceptance/lib/setup_vv_m3.ts");
/** The saved real conditions run (#531, Visitor visa, Guide 5256), as check_forms_qa162_saved_matching.ts replays it. */
const COND = { draft: "studio-qd-conditions-temporary-residence-visitors-visitor-vis-477759eb-live-20261102t130144620z-2e8c49.json", check: "studio-qd-conditions-check-temporary-residence-visitors-visitor-vis-477759eb-live-20261102t130158741z-1b68c1.json" };
const GUIDE = "prototype/p1/inventory/guide-5256.text.inventory.json";
const saved = (f: string) => ({ output: JSON.parse(String(JSON.parse(readFileSync(join(prototype, "p2", "runs", f), "utf8")).raw_output)) as CondAnswer, from: "replay" as const, runFile: `prototype/p2/runs/${f}`, costUsd: 0 }) as CondRound;

await main("MINOR-BATCH-F3", "QA-404 conditions in force; QA-516 read-back words on the line (1440 px)", async () => {
  // ---- QA-404
  const vv = sql(`select id from combination where combination_key='vv.single'`) ?? "";
  if (!vv) throw new Error("QA-404 setup: Visitor visa (vv.single) is not configured on this copy");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DB}` }) } as never);
  const s = withHeldConditions((await buildSnapshot(db as never, sql(`select workspace_id from combination where id='${vv}'`) ?? "", vv, "draft")).snapshot);
  await db.$disconnect();
  const guide = { file: GUIDE, sha256: "0".repeat(64), text: String(JSON.parse(readFileSync(join(solution, GUIDE), "utf8")).text), code: "Guide 5256" };
  const at = { runId: "00000000-0000-4000-8000-000000000000", combinationId: vv };
  const names = namesOf(s.placements as { fact: string; question_text?: string | null }[]);
  const rounds = { draft: saved(COND.draft), check: saved(COND.check) };
  const before = conditionsFromRounds(s, rounds, guide, at, names);
  const target = (x: (typeof before.items)[number]) => (x.payload as { target: { key: string } }).target.key;
  const agreed = before.items.filter((x) => x.agreement === "agreed");
  ok("QA-404 setup: the saved run proposes conditions on Visitor visa's questions, some agreed by both readings", agreed.length >= 2, before.items.map(target));
  // The library now holds those conditions (as the configured checkpoint does after they were accepted and approved).
  const inForce = new Map(agreed.map((x) => [target(x), (x.payload as { condition: { tree: unknown } }).condition.tree]));
  const s2 = { ...s, placements: (s.placements as { fact: string }[]).map((p) => inForce.has(p.fact) ? { ...p, condition: inForce.get(p.fact), condition_effect: "SHOW" } : p) } as typeof s;
  const after = conditionsFromRounds(s2, rounds, guide, at, names);
  ok("C4.11 fail (QA-404): a condition the question already has in the library is not proposed again (no Accept that answers 409)", !after.items.some((x) => inForce.has(target(x))), after.items.map(target));
  ok("C4.11 pass (QA-404): each is said as in force in the library, with the question's name", after.dropped.filter((x) => /in force in the library/.test(x.why)).length === inForce.size, after.dropped.filter((x) => /in force/.test(x.why)).map((x) => x.why.slice(0, 120)));
  ok("C4.11 pass (QA-404): every other condition is still proposed as before", after.items.length === before.items.length - inForce.size);

  // ---- QA-516
  const vvc = needVisitorVisa(), f = await firms(), officer = f.officer!;
  const c = await openCase(vvc, [{ role: "principal", name: "Sample Client A", dob: yearsAgo(40) }], { representative: f.rep, caseOfficers: [officer] });
  const P = c.subjects["Sample Client A"];
  await fillEverything(c.id);
  const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  const errors: string[] = [];
  const dir = mkdtempSync(join(tmpdir(), "f3-"));
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    await ctx.addInitScript((a) => { localStorage.setItem("xr-actor", a); }, officer);
    const r = await ctx.newPage();
    r.on("pageerror", (e) => errors.push(e.message));
    const row = r.locator("li").filter({ has: r.getByRole("heading", { name: "IMM 5257 for Sample Client A" }) }).first();
    await r.goto(`${BASE}/cases/${c.id}/documents`); // UI-9: "How each form is filed" is on Documents, the form's copy on Forms
    await r.getByRole("button", { name: "Change channel: IMM 5257 for Sample Client A" }).click(T);
    const dlg = r.getByRole("dialog");
    await dlg.getByLabel("Paper", { exact: true }).check(T);
    await dlg.getByRole("button", { name: "Save" }).click(T);
    await dlg.getByLabel(/Why on paper/).fill(REASON);
    await dlg.getByRole("button", { name: "Save" }).click(T);
    await dlg.waitFor({ state: "detached", ...T });
    await r.locator('[data-case-tabs] [data-case-tab="forms"]').first().click(T);
    await row.scrollIntoViewIfNeeded();
    await row.getByRole("button", { name: /Generate a copy/ }).click(T);
    await row.getByRole("button", { name: "Read back the validated copy" }).waitFor(T);
    const copyId = (await call("GET", `/runtime/cases/${c.id}/forms`, undefined, officer)).body?.forms?.find((x: { form: string; subject_id: string }) => x.form === "IMM 5257" && x.subject_id === P)?.copies?.[0]?.id as string;
    const made = await copyBytes(copyId, officer);
    const send = async (name: string, bytes: Buffer) => {
      const file = join(dir, `${name}.pdf`); writeFileSync(file, bytes);
      await row.getByLabel("Validated copy of IMM 5257").setInputFiles(file);
      await r.waitForFunction(() => !document.querySelector("[aria-busy='true']"), undefined, T);
    };
    await send("unchanged", made);
    const refused = row.locator("[data-validated-refused]");
    await refused.waitFor(T);
    await r.waitForTimeout(9_000); // the toast's own time is over: the words must still be on the line
    const words1 = await refused.innerText();
    ok("C7.2 fail (QA-516): the unchanged copy's refusal stays on the line in words after the toast, saying what to do", /unchanged: it was not validated/.test(words1) && /press Validate/.test(words1) && await refused.isVisible(), words1.slice(0, 300));
    ok("C7.2 (QA-516): the line still offers \"Read back the validated copy\" and nothing was recorded", await row.getByRole("button", { name: "Read back the validated copy" }).count() === 1 && await row.locator("[data-validated='none']").count() === 1);
    // Fresh review F1: the refusal belongs to the copy it was about; a new copy's line starts without it.
    const copies = async () => ((await call("GET", `/runtime/cases/${c.id}/forms`, undefined, officer)).body?.forms?.find((x: { form: string; subject_id: string }) => x.form === "IMM 5257" && x.subject_id === P)?.copies ?? []) as { id: string }[];
    const before = (await copies()).length;
    // As when generation is quick: the page's own "Generate a new copy" call answers only once the new copy is generated,
    // so the page swaps one generated copy for the other with no "Generating…" in between (the case the state survived).
    const isNew = (l: { status?: string }[]) => l.length === before + 1 && l[0]?.status === "GENERATED";
    await r.route("**/generate", async (route) => {
      const res = await route.fetch();
      for (let i = 0; i < 120 && !isNew(await copies() as { status?: string }[]); i++) await new Promise((x) => setTimeout(x, 500));
      await route.fulfill({ response: res });
    });
    await row.getByRole("button", { name: "Generate a new copy" }).click(T);
    await r.waitForFunction(() => !document.querySelector("[aria-busy='true']"), undefined, { timeout: 90_000 });
    await r.unroute("**/generate");
    const list = await copies() as { id: string; status?: string }[];
    const fresh = list[0]?.id;
    ok("C7.2 setup (fresh review F1): a new copy of IMM 5257 is generated by the button", isNew(list), { copies: list.length, status: list[0]?.status });
    ok("C7.2 fail (fresh review F1): after \"Generate a new copy\", the new copy's line carries no refusal of the old copy", (await copies()).length === before + 1 && await refused.count() === 0, { before, now: (await copies()).length, refused: await refused.count() });
    const madeNew = await copyBytes(fresh, officer);
    await send("adobe", adobeValidated(madeNew));
    const counted = row.locator("[data-validated-barcodes]");
    await counted.waitFor(T);
    const words2 = await counted.innerText();
    ok("C7.2 pass (QA-516, P-46): after a good read-back the line says the barcode count in words, and the refusal is gone", /^Barcodes 5 of 5 read$/.test(words2.trim()) && await refused.count() === 0 && await row.locator("[data-validated='current']").count() === 1, words2);
    ok("C7.2 (QA-516): no sideways scroll at 1440 px", !(await r.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
    ok("C7.2 (QA-516): no page error", !errors.length, errors.slice(0, 3));
  } finally { await browser.close(); }
});
