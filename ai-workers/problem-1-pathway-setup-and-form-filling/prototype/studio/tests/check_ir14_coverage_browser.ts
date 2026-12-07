// IR-14 (second track; design/second-track-IR-rows-2026-12-07.md): the coverage page in a real browser on an isolated
// copy, compared row by row with the configuration API (no fake API). A pass and a fail each:
//   CV1 every combination's newest release (GET /api/releases, then GET /api/combinations/:id/config?mode=published) is
//       one row on /coverage with the same Program › Category › Sub-category, release number, and forms in the same
//       order with the same numbers, titles and editions; one row per combination, never an older release beside it.
//   CV2 a combination with no release (unpublished) is not on the page; a retired one leaves it and comes back when
//       restored (P-116).
//   CV3 P-170: a release the configuration API calls demo is marked Sample, and every form without a citation in the
//       release carries Sample; the page names the Sample meaning once.
//   CV4 public: the read answers with no person (200) and carries no firm, case or person field; the page opens signed
//       out with no page error; axe (no serious or critical) at 1440; no sideways scroll at 375.
// Loads the configured sample when the copy has no release (about 2 min). US$0, live AI off, no priced button.
//   zsh studio/tools/isolated.sh screens_ir14 4614 start && tsx studio/tests/check_ir14_coverage_browser.ts 4614 xr_studio_screens_ir14
import "reflect-metadata";
import { createRequire } from "node:module";
import { chromium, type Browser, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4614), DBNAME = process.argv[3] ?? "xr_studio_screens_ir14";
const BASE = `http://localhost:${PORT}`, AUTHOR = "user-A";
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { call, sql } = client(PORT, DBNAME);

type Snap = { combination: { key: string; label: string; program: string; pathway: string | null; path: string[] }; forms: { form_number: string; title: string }[]; field_maps: { form_number: string; form_edition: string }[] };
type Expected = { id: string; key: string; path: string; version: number; demo: boolean; forms: { number: string; title: string; editions: string }[] };
type Shown = { key: string; path: string; release: string; sample: boolean; forms: { number: string; title: string; editions: string; sample: boolean }[] };

// The configuration API's answer, read as a person who configures (never the coverage read itself).
async function expected(): Promise<Expected[]> {
  const rel = await call("GET", "/releases", undefined, AUTHOR);
  if (rel.status !== 200) throw new Error(`STOP  GET /releases answered ${rel.status}`);
  const newest = new Map<string, { version: number; demo: boolean }>();
  for (const r of rel.body as { combination_id: string; version: number; status: string; demo: boolean }[]) {
    if (r.status !== "RELEASED") continue;
    const was = newest.get(r.combination_id); if (!was || r.version > was.version) newest.set(r.combination_id, { version: r.version, demo: !!r.demo });
  }
  const retired = new Set(sql("select id from combination where retired_at is not null").split("\n").filter(Boolean));
  const out: Expected[] = [];
  for (const [id, r] of newest) {
    if (retired.has(id)) continue;
    const cfg = await call("GET", `/combinations/${id}/config?mode=published`, undefined, AUTHOR);
    const s = cfg.body.snapshot as Snap;
    const c = s.combination, at = c.path.indexOf(c.program);
    const path = [c.program, ...c.path.slice(at + 1).filter((x) => x !== c.label), c.label].join(" › ");
    out.push({ id, key: c.key, path, version: cfg.body.release.version, demo: r.demo, forms: s.forms.map((f) => ({ number: f.form_number, title: f.title, editions: [...new Set(s.field_maps.filter((m) => m.form_number === f.form_number).map((m) => m.form_edition))].join(", ") })) });
  }
  return out;
}

async function shown(page: Page): Promise<Shown[]> {
  await page.goto(`${BASE}/coverage`);
  await page.waitForSelector("[data-coverage-row], [data-coverage-empty]", { timeout: 30_000 });
  return page.$$eval("[data-coverage-row]", (els) => els.map((el) => ({
    key: el.getAttribute("data-coverage-row") ?? "", path: el.querySelector("[data-path]")?.textContent?.trim() ?? "",
    release: el.querySelector("[data-release]")?.textContent?.trim() ?? "", sample: !!el.querySelector("[data-sample-row]"),
    forms: [...el.querySelectorAll("tr[data-form]")].map((tr) => ({ number: tr.getAttribute("data-form") ?? "", title: tr.querySelector("[data-title]")?.textContent?.trim() ?? "", editions: tr.querySelector("[data-editions]")?.textContent?.trim() ?? "", sample: !!tr.querySelector("[data-sample-form]") })),
  })));
}

function compare(label: string, want: Expected[], got: Shown[]) {
  const keys = got.map((g) => g.key);
  ok(`IR-14 CV1 ${label}: one row per published combination (${want.length})`, got.length === want.length && new Set(keys).size === keys.length, { want: want.map((w) => `${w.key} v${w.version}`), got: got.map((g) => `${g.key} ${g.release}`) });
  for (const w of want) {
    const g = got.find((x) => x.key === w.key);
    if (!ok(`IR-14 CV1 ${label}: ${w.key} is on the page`, !!g)) continue;
    ok(`IR-14 CV1 ${label}: ${w.key} path is the release's`, g!.path === w.path, { want: w.path, got: g!.path });
    ok(`IR-14 CV1 ${label}: ${w.key} shows its newest release, ${w.version}`, g!.release.startsWith(`Release ${w.version} ·`), g!.release);
    const same = g!.forms.length === w.forms.length && w.forms.every((f, i) => g!.forms[i].number === f.number && g!.forms[i].title === f.title && g!.forms[i].editions === f.editions);
    ok(`IR-14 CV1 ${label}: ${w.key} forms, in order, with number, title and edition as released`, same, same ? undefined : { want: w.forms, got: g!.forms.map((f) => ({ number: f.number, title: f.title, editions: f.editions })) });
    ok(`IR-14 CV3 ${label}: ${w.key} is marked Sample exactly when the configuration API calls its release demo (${w.demo})`, g!.sample === w.demo);
    ok(`IR-14 CV3 ${label}: ${w.key} every uncited form carries Sample (P-170)`, g!.forms.every((f) => f.sample));
  }
}

let browser: Browser | null = null;
try {
  if (Number(sql("select count(*) from config_release") || "0") === 0) {
    console.log("loading the configured sample (about 2 min)…");
    const r = await call("POST", "/demo/load", { sample: "configured" }, AUTHOR);
    if (r.status >= 300) throw new Error(`STOP  the configured sample did not load: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
  }
  // CV4: the read with no person.
  const open = await call("GET", "/public/coverage", undefined, null);
  ok("IR-14 CV4: GET /api/public/coverage answers with no person (200)", open.status === 200, open.status);
  const raw = JSON.stringify(open.body);
  ok("IR-14 CV4: the open read carries no firm, case, person or release-author field", !/"(firm|firmId|case|caseId|author|approver|submitter|email|sha256|combination_id)"\s*:/.test(raw));

  browser = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED }));
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await ctx.newPage();
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message));

  const want = await expected();
  ok("IR-14 CV1: the copy has published releases to compare", want.length > 0, want.length);
  compare("1440", want, await shown(page));
  ok("IR-14 CV3: the page names the Sample meaning once", (await page.locator("[data-coverage-sample]").count()) === 1);

  // CV2: unpublished and retired.
  const unpublished = sql("select combination_key from combination c where not exists (select 1 from config_release r where r.combination_id = c.id)").split("\n").filter(Boolean);
  const keysNow = (await shown(page)).map((g) => g.key);
  ok("IR-14 CV2: the copy has an unpublished combination to look for", unpublished.length > 0, unpublished);
  ok("IR-14 CV2: no unpublished combination is on the page", unpublished.every((k) => !keysNow.includes(k)), { unpublished, keysNow });
  const target = want[0];
  sql(`update combination set retired_at = now(), retired_by = 'ir14-check' where id = '${target.id}'`);
  try {
    const after = await shown(page);
    ok(`IR-14 CV2: retired ${target.key} leaves the page`, !after.some((g) => g.key === target.key) && after.length === want.length - 1, after.map((g) => g.key));
  } finally { sql(`update combination set retired_at = null, retired_by = null where id = '${target.id}'`); }
  ok(`IR-14 CV2: restored ${target.key} comes back`, (await shown(page)).some((g) => g.key === target.key));

  // CV4: the page itself.
  const ax = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const bad = ax.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok("IR-14 CV4: axe finds no serious or critical WCAG A/AA violation at 1440", bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`).join(" | ") || undefined);
  await page.setViewportSize({ width: 375, height: 800 });
  await shown(page);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok("IR-14 CV4: no sideways scroll of the page at 375 (tables scroll inside their card)", wide <= 0, wide);
  ok("IR-14 CV4: no page error", errors.length === 0, errors);
} catch (e) { ok(`IR-14: the check ran to the end`, false, String((e as Error).message ?? e)); }
finally { await browser?.close(); }
process.exit(summary() ? 1 : 0);
