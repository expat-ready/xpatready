// QA140-RELEASE-NUMBER (R1.80; P-1024; bug QA-140): one release, one number. The Studio names a release by its content
// pack's number ("Released as Release 2"); a case on that release names it the same way wherever the case prints its
// release: the header's release pill, the case check tab's line and each case check run. The internal counter
// (`config_release.version`) stays internal. A pass and a fail per place, on an isolated copy it sets up when empty
// (the Visitor visa release, then the M3 setup that releases its Sample gates).
// So the two numbers always differ here, the case's release is moved for this check onto a pack number that is not its
// internal counter when they happen to match (a Sample pack row, restored at the end whatever happened). API, then the
// case page and its case check tab in a real browser at 1440 and 375 px with axe. Rules only, no model call (US$0).
//   zsh studio/tools/isolated.sh qa140 4486 start && tsx studio/tests/check_qa140_release_number.ts 4486 xr_studio_qa140
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { DB, OFFICER, PORT, call, main, needVisitorVisa, ok, openCase, sql, yearsAgo } from "../acceptance/lib/m3.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const tsx = (file: string) => spawnSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, file), String(PORT), DB], { encoding: "utf8", timeout: 600_000, maxBuffer: 1 << 26 });
const gated = () => !!sql("select 1 from config_release r join combination c on c.id = r.combination_id where c.combination_key = 'vv.single' and jsonb_array_length(coalesce(r.snapshot->'eligibility'->'gates', '[]')) > 0 limit 1");

async function axe(p: Page, what: string) {
  const v = (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations;
  ok(`R1.80 axe: ${what} has no WCAG 2.2 A/AA violation`, v.length === 0, v.map((x) => `${x.id}: ${x.nodes[0]?.target}`));
}

await main("R1.80 QA140-RELEASE-NUMBER", "One release, one number: the case names its release by the pack's number", async () => {
  if (!sql("select 1 from combination where combination_key='vv.single'")) ok("setup: the Visitor visa released on this copy (setup_visitor_visa.ts)", tsx("tests/runtime/setup_visitor_visa.ts").status === 0);
  if (!gated()) { const out = tsx("acceptance/lib/setup_vv_m3.ts").stdout ?? ""; ok("setup: M3 setup S7 and S8 (the Visitor visa's Sample gates saved and released)", gated(), out.split("\n").filter((l) => l.startsWith("FAIL")).slice(0, 3)); }
  const vv = needVisitorVisa();
  const c = await openCase(vv, [{ role: "principal", name: "Sample Client R", dob: yearsAgo(35) }]);
  const rel = sql(`select config_release_id from pack_work_pin where case_id='${c.id}' order by revision desc limit 1`)!;
  const internal = Number(sql(`select version from config_release where id='${rel}'`));
  const wasPack = sql(`select coalesce(pack_version_id::text, '') from config_release where id='${rel}'`) ?? "";
  let pack = Number(sql(`select coalesce((select p.version from pack_version p join config_release r on r.pack_version_id = p.id where r.id='${rel}'), 0)`));
  let made: string | null = null;
  if (!pack || pack === internal) {
    // Sample test state: a pack row whose number is not the release's internal counter, as the QA-140 copy had (Release 2, version 1).
    pack = Number(sql(`select greatest(coalesce(max(version), 0), ${internal}) + 1 from pack_version where workspace_id = (select workspace_id from config_release where id='${rel}')`));
    made = sql(`insert into pack_version (id, workspace_id, version, author_ids, approver_id, summary) select gen_random_uuid(), workspace_id, ${pack}, array['user-A'], 'user-B', '{"sample": "QA140 check"}'::jsonb from config_release where id='${rel}' returning id`);
    sql(`update config_release set pack_version_id='${made}' where id='${rel}'`);
  }
  const want = `Release ${pack}`, wrong = new RegExp(`\\b[Rr]elease ${internal}\\b`);
  try {
    ok("setup: the case's release has a pack number that is not its internal counter", pack > 0 && pack !== internal, { pack, internal });
    const info = await call("GET", `/runtime/cases/${c.id}`, undefined, OFFICER);
    ok("R1.80 pass (API): the case names its release by the pack's number", info.body?.release?.label === want, info.body?.release);
    const principal = Object.values(c.subjects)[0];
    const run = await call("POST", `/runtime/cases/${c.id}/assessments`, { person: principal }, OFFICER);
    ok("R1.80 pass (API): a new case check run names the pack's release", run.status === 201 && run.body?.release_label === want, { status: run.status, label: run.body?.release_label });
    ok("R1.80 fail (API): the run's record keeps the internal counter as written (never rewritten)", run.body?.packVersion === internal, run.body?.packVersion);
    const list = await call("GET", `/runtime/cases/${c.id}/assessments`, undefined, OFFICER);
    const runs = (list.body?.assessments ?? []) as { release_label?: string }[];
    ok("R1.80 pass (API): every run in the list names the pack's release, never the internal counter", runs.length > 0 && runs.every((x) => x.release_label === want), runs.map((x) => x.release_label));
    const one = await call("GET", `/runtime/assessments/${run.body?.id}`, undefined, OFFICER);
    ok("R1.80 pass (API): one run read alone names the pack's release", one.body?.release_label === want, one.body?.release_label);

    const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
    try {
      for (const width of [1440, 375]) {
        const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
        const p = await ctx.newPage(); const errs: string[] = [];
        p.on("pageerror", (e) => errs.push(e.message));
        await p.goto(BASE); await p.evaluate((a) => localStorage.setItem("xr-actor", a), OFFICER);
        await p.goto(`${BASE}/cases/${c.id}`);
        // The release pill lives in the case's "Details" fold-out (closed by default): opened as a person would.
        const details = p.locator("[data-case-details]").first();
        await details.waitFor({ timeout: 30_000 });
        if ((await details.getAttribute("data-case-details")) !== "open") await details.locator("summary").click();
        const pill = p.locator("[data-case-release]:visible").first();
        await pill.waitFor({ timeout: 30_000 });
        const pillText = (await pill.textContent()) ?? "";
        ok(`R1.80 pass (browser ${width} px): the case header's release pill reads "${want}"`, pillText.includes(want), pillText);
        ok(`R1.80 fail (browser ${width} px): the case page never prints the internal counter as a release`, !wrong.test((await p.locator("main").innerText()) ?? ""), (await p.locator("main").innerText()).match(wrong)?.[0]);
        await axe(p, `the case page (${width} px)`);
        await p.goto(`${BASE}/cases/${c.id}/eligibility`);
        const head = p.locator("[data-case-check-release]");
        await head.waitFor({ timeout: 30_000 });
        await p.locator("[data-run-release]").first().waitFor({ timeout: 30_000 });
        const runTexts = await p.locator("[data-run-release]").allTextContents();
        ok(`R1.80 pass (browser ${width} px): the case check tab names the case's release "${want}"`, (await head.textContent()) === want, await head.textContent());
        ok(`R1.80 pass (browser ${width} px): each case check run names "${want}"`, runTexts.length > 0 && runTexts.every((t) => t === want), runTexts);
        const tab = (await p.locator("main").innerText()) ?? "";
        ok(`R1.80 fail (browser ${width} px): the case check tab never prints the internal counter as a release`, !wrong.test(tab), tab.match(wrong)?.[0]);
        await axe(p, `the case check tab (${width} px)`);
        ok(`R1.80 (browser ${width} px): no page error`, errs.length === 0, errs);
        await ctx.close();
      }
    } finally { await browser.close(); }
  } finally {
    if (made) { sql(`update config_release set pack_version_id=${wasPack ? `'${wasPack}'` : "null"} where id='${rel}'`); sql(`delete from pack_version where id='${made}'`); }
  }
});
