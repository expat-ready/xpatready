// ELIG-OFF-CASE (R1.80; P-1095 (3), founder 18 Dec: "CR-283 the eligibility check is switched off on the case; the engine
// stays for the AG-03 qualifier (Unconfirmed: no counsel)"; the team's rule, 15 Dec set: "No eligibility or score on a case
// (AG07-D49)"). A case that has a stored eligibility result, walked in a real browser at 1440 px on an isolated copy:
//   pass  the case page shows no eligibility word, no case check card, no link to /eligibility and no score;
//   pass  its timeline (Notes) names no case check run or override (the stored run stays, read through the API only);
//   pass  the old address /cases/:id/eligibility lands on the case itself, never an error or not-found page;
//   pass  the engine and its API are kept: the case's stored run is still read whole (GET /runtime/cases/:id/assessments);
//   pass  the lead's assessment (the AG-03 qualifier, FO-15b) still runs and gives its result for each program.
// Each "no" line also fails on origin/main before this row (the card "Case check from confirmed facts (staff only)" and
// its "Open case check" link sit in the case's Documents section, and the old address opens the case check page).
// Sample data only (AGENTS rule 4); rules only, no model call (US$0). The copy is set up when empty (the Visitor visa
// release, then the M3 setup that releases its Sample gates), as check_qa140_release_number.ts does.
//   zsh studio/tools/isolated.sh screens_eligoff 4587 start PLATFORM_IDENTITY=local && tsx studio/tests/check_elig_off_case_browser.ts 4587 xr_studio_screens_eligoff
import "reflect-metadata";
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import { DB, OFFICER, PORT, call, main, needVisitorVisa, ok, openCase, sql, yearsAgo } from "../acceptance/lib/m3.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";

if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "ELIG-OFF-CASE", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const tsx = (file: string) => spawnSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, file), String(PORT), DB], { encoding: "utf8", timeout: 600_000, maxBuffer: 1 << 26 });
const gated = () => !!sql("select 1 from config_release r join combination c on c.id = r.combination_id where c.combination_key = 'vv.single' and jsonb_array_length(coalesce(r.snapshot->'eligibility'->'gates', '[]')) > 0 limit 1");
/** What a person must not read on a case (P-1095 (3), AG07-D49): the check's names, its three outcomes, a score. */
const WORDS = /eligib|case check|\bqualif|can't tell yet|can’t tell yet|\bscores?\b|pass mark/i;

/** UI-9: the case page is seven tabs, each its own address; a person must not read the check on any of them. */
const TABS = ["overview", "people", "documents", "forms", "review", "submission", "notes"] as const;
/** One tab of the case with every section drawn: the lazy sections open after the case's reads, or when scrolled to. */
async function tabDrawn(p: Page, caseId: string, key: (typeof TABS)[number]) {
  await p.locator("[data-case-title]").waitFor({ timeout: 30_000 });
  if (key === "overview") ok(`setup: the case page is the case's own (${caseId.slice(0, 8)})`, p.url().endsWith(`/cases/${caseId}`), p.url());
  else await p.locator(`[data-case-tabs] [data-case-tab="${key}"]`).first().click();
  await p.locator(`[data-case-tabs] [aria-current=page][data-case-tab="${key}"]`).waitFor({ timeout: 30_000 });
  for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, 4000); await p.waitForTimeout(400); }
  await p.waitForLoadState("networkidle");
  await p.waitForFunction(() => !document.querySelector('[aria-busy="true"]'), null, { timeout: 30_000 });
  await p.waitForTimeout(800);
}

await main("ELIG-OFF-CASE", "No eligibility check on a case; the lead's assessment keeps its engine", async () => {
  if (!sql("select 1 from combination where combination_key='vv.single'")) ok("setup: the Visitor visa released on this copy (setup_visitor_visa.ts)", tsx("tests/runtime/setup_visitor_visa.ts").status === 0);
  if (!gated()) { const out = tsx("acceptance/lib/setup_vv_m3.ts").stdout ?? ""; ok("setup: M3 setup S7 and S8 (the Visitor visa's Sample gates saved and released)", gated(), out.split("\n").filter((l) => l.startsWith("FAIL")).slice(0, 3)); }
  const vv = needVisitorVisa();
  const c = await openCase(vv, [{ role: "principal", name: "Sample Client E", dob: yearsAgo(35) }]);
  const principal = Object.values(c.subjects)[0];

  // A case that HAS an eligibility result: one run stored through the kept API (the engine stays, P-1095 (3)).
  const run = await call("POST", `/runtime/cases/${c.id}/assessments`, { person: principal }, OFFICER);
  ok("setup: the case has a stored eligibility result (the kept API runs the engine)", run.status === 201 && !!run.body?.id && Array.isArray(run.body?.results) && run.body.results.length > 0, { status: run.status, body: run.body });
  const stored = Number(sql(`select count(*) from assessment where case_id = '${c.id}'`) ?? "0");
  ok("setup: the run is stored in the database", stored > 0, stored);

  const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
    const p = await ctx.newPage(); const errs: string[] = [];
    p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(BASE); await p.evaluate((a) => localStorage.setItem("xr-actor", a), OFFICER);

    // 1. The case: no card, no link, no tab, no word, no score.
    // UI-9: every tab in turn (each opened tab stays drawn, so the counts below read all seven), its words read while shown.
    await p.goto(`${BASE}/cases/${c.id}`);
    let text = "";
    for (const key of TABS) {
      await tabDrawn(p, c.id, key);
      if (key === "overview") await p.screenshot({ path: join(SHOTS, "case-1440.png"), fullPage: true });
      text += `\n[${key}]\n${(await p.locator("main").innerText()) ?? ""}`;
    }
    ok("setup: all seven tabs of the case were opened and drawn", (await p.locator("[data-case-tab-panel]").count()) === TABS.length, await p.locator("[data-case-tab-panel]").count());
    ok("ELIG-OFF-CASE pass: the case page shows no case check card (section[aria-labelledby=eligibility])", (await p.locator("section[aria-labelledby=eligibility]").count()) === 0);
    const links = await p.locator('a[href*="/eligibility"]').evaluateAll((as) => as.map((a) => a.getAttribute("href")));
    ok("ELIG-OFF-CASE pass: no link or tab on the case leads to /eligibility", links.length === 0, links);
    ok("ELIG-OFF-CASE pass: no eligibility word, outcome or score is printed on the case", !WORDS.test(text), text.match(WORDS)?.[0] ? text.slice(Math.max(0, text.search(WORDS) - 120), text.search(WORDS) + 120) : "");
    const titleAttrs = await p.locator("main [title], main [aria-label]").evaluateAll((es) => es.map((e) => `${e.getAttribute("title") ?? ""} ${e.getAttribute("aria-label") ?? ""}`).join(" | "));
    ok("ELIG-OFF-CASE pass: no help text or label on the case names it either", !WORDS.test(titleAttrs), titleAttrs.match(WORDS)?.[0]);

    // 3. The old address lands on the case.
    await p.goto(`${BASE}/cases/${c.id}/eligibility`);
    const moved = await p.waitForURL((u) => u.pathname === `/cases/${c.id}`, { timeout: 15_000 }).then(() => "", (e: Error) => e.message.split("\n")[0]);
    ok("ELIG-OFF-CASE pass: the old address /cases/:id/eligibility lands on the case's own page", !moved && new URL(p.url()).pathname === `/cases/${c.id}`, `${p.url()} ${moved}`);
    const titled = await p.locator("[data-case-title]").waitFor({ timeout: 30_000 }).then(() => "", (e: Error) => e.message.split("\n")[0]);
    const landed = (await p.locator("main").innerText()) ?? "";
    ok("ELIG-OFF-CASE pass: it shows the case (its title), never an error or not-found page", !titled && (await p.locator("[data-case-title]").count()) === 1 && (await p.locator("[data-not-found]").count()) === 0 && !/could not be opened|not found/i.test(landed), landed.slice(0, 200));
    ok("ELIG-OFF-CASE pass: no page error on the case", errs.length === 0, errs);
    await ctx.close();
  } finally { await browser.close(); }

  // 4. The engine, its data and its API are kept.
  const list = await call("GET", `/runtime/cases/${c.id}/assessments`, undefined, OFFICER);
  ok("ELIG-OFF-CASE pass: the stored run is kept and read whole through the API", list.status === 200 && ((list.body?.assessments ?? []) as { id: string }[]).some((a) => a.id === run.body?.id), { status: list.status });

  // 5. The lead's assessment (the AG-03 qualifier) still gives its result.
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DB}`, options: "-c TimeZone=UTC" }) });
  try {
    await seedSampleFirms(db); await seedSampleFirmsFrontOffice(db);
    const firm = sql("select id from platform_firm where key = 'sample-firm'");
    const [staffId, email] = (sql(`select id || '|' || email from platform_staff where actor_id = 'user-R' and firm_id = '${firm}' limit 1`) ?? "|").split("|");
    const tag = Date.now().toString(36);
    // psql -Atc prints the command tag after the returned id ("<id>\nINSERT 0 1"): the first line only (review r1 I1).
    const pid = (sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firm}', 'Client E${tag}', 'Sample', 'eligoff-${tag}@example.com', 'test', now()) returning id`) ?? "").split("\n")[0].trim();
    const lid = (sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, created_by, updated_at) values (gen_random_uuid(), '${firm}', '${pid}', 'MANUAL', 'WEBSITE', '${staffId}', 'test', now()) returning id`) ?? "").split("\n")[0].trim();
    ok("setup: a Sample lead in the firm (its person and lead rows written)", /^[0-9a-f-]{36}$/.test(pid) && /^[0-9a-f-]{36}$/.test(lid), { pid, lid });
    const si = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) });
    const token = ((await si.json().catch(() => null)) as { token?: string } | null)?.token;
    ok("setup: the firm's Owner signs in (the copy started with PLATFORM_IDENTITY=local)", !!token && !!pid, si.status);
    // The case's timeline (Notes, staff sign-in) names no case check run; the run itself stays stored (step 4).
    const tl = await fetch(`${BASE}/api/runtime/cases/${c.id}/timeline`, { headers: { authorization: `Bearer ${token}` } });
    const tlb = await tl.json().catch(() => null) as { lines?: { summary?: string; type?: string }[] } | null;
    const lines = tlb?.lines ?? [];
    ok("setup: the case timeline has lines to read (the case's own opening at least)", tl.status === 200 && lines.length > 0, { status: tl.status, n: lines.length });
    ok("ELIG-OFF-CASE pass: the case timeline names no case check run or override (the stored run is kept)", tl.status === 200 && !lines.some((l) => WORDS.test(l.summary ?? "") || /^assessment/.test(l.type ?? "")), { status: tl.status, hit: lines.filter((l) => WORDS.test(l.summary ?? "") || /^assessment/.test(l.type ?? "")).map((l) => l.summary) });
    const fo = async (method: string, path: string, body?: unknown) => { const r = await fetch(`${BASE}/api/front-office/people/${pid}/assessment${path}`, { method, headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: body === undefined ? undefined : JSON.stringify(body) }); return { status: r.status, body: await r.json().catch(() => null) as Record<string, unknown> | null }; };
    const can = await fo("GET", "/assessable");
    const releases = ((can.body?.releases ?? []) as { release_id?: string; id?: string }[]).map((r) => r.release_id ?? r.id).filter(Boolean) as string[];
    ok("ELIG-OFF-CASE pass: the lead's assessment lists the programs it can assess against", can.status === 200 && releases.length > 0, can);
    const res = await fo("POST", "/run", { release_ids: releases.slice(0, 1) });
    const results = (Array.isArray(res.body?.assessments) ? res.body?.assessments : Array.isArray(res.body) ? res.body : [res.body]) as { outcome?: string | null }[];
    ok("ELIG-OFF-CASE pass: the lead's assessment runs and gives its result (the engine kept for the AG-03 qualifier)", res.status === 201 && results.length > 0, res);
    const hist = await fo("GET", "/history");
    ok("ELIG-OFF-CASE pass: the lead's run is in its history with an outcome", hist.status === 200 && ((hist.body?.items ?? []) as { outcome?: string | null }[]).some((x) => !!x.outcome), { status: hist.status, items: hist.body?.items });
  } finally { await db.$disconnect(); }
});
