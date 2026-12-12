// IR-14 (second track; design/second-track-IR-rows-2026-12-07.md): the coverage page in a real browser on an isolated
// copy, compared row by row with the configuration API (no fake API). A pass and a fail each:
//   CV1 every combination's live release is one row on /coverage, compared with the configuration API: the Program ›
//       Category › Sub-category and "Release N" as GET /api/combinations/:id names them (its structure path and its
//       RELEASED release's label, the pack release, G13), and the forms as GET /api/combinations/:id/config?mode=published
//       holds them, in the same order with the same number, title, edition and Always / When it applies; one row per
//       combination, never a superseded release beside it. (The page shows the release's own path: a rename after the
//       release would differ from the structure here; this check renames nothing.)
//   CV2 a combination with no release (unpublished) is not on the page; a retired one leaves it and comes back when
//       restored (P-116).
//   CV3 P-170: a release the configuration API calls demo is marked Sample (the page may mark more, never fewer: the safe
//       side), and every form without a citation in the release carries Sample; the page names the Sample meaning once.
//   CV4 public: the read answers with no person (200) and carries no firm, case or person field; the page opens signed
//       out with no page error; axe (no serious or critical) at 1440 and at 375, where the form tables scroll inside
//       their card; each scrolling table is reached by Tab (WCAG 2.1.1); no sideways scroll of the page at 375.
// Loads the configured sample when the copy has no release (about 2 min). US$0, live AI off, no priced button.
//   zsh studio/tools/isolated.sh screens_ir14 4614 start && tsx studio/tests/check_ir14_coverage_browser.ts 4614 xr_studio_screens_ir14
import "reflect-metadata";
import { createRequire } from "node:module";
import { chromium, type Browser, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { coverageOf } from "../api/src/coverage-rows.ts";
import { PATHWAY_TYPE_LABEL } from "../contracts/structure.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4614), DBNAME = process.argv[3] ?? "xr_studio_screens_ir14";
const BASE = `http://localhost:${PORT}`, AUTHOR = "user-A";
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { call, sql } = client(PORT, DBNAME);

type Snap = { combination: { key: string }; forms: { form_number: string; title: string; status: string }[]; field_maps: { form_number: string; form_edition: string }[] };
type Expected = { id: string; key: string; group: string; path: string; release: string; demo: boolean; forms: { number: string; title: string; editions: string; needed: string }[] };
type Shown = { key: string; group: string; path: string; release: string; sample: boolean; forms: { number: string; title: string; editions: string; needed: string; sample: boolean }[] };

// The configuration API's answer, read as a person who configures (never the coverage read itself).
async function expected(): Promise<Expected[]> {
  const rel = await call("GET", "/releases", undefined, AUTHOR);
  if (rel.status !== 200) throw new Error(`STOP  GET /releases answered ${rel.status}`);
  const live = new Map<string, boolean>();
  for (const r of rel.body as { combination_id: string; status: string; demo: boolean }[]) if (r.status === "RELEASED") live.set(r.combination_id, !!r.demo);
  const retired = new Set(sql("select id from combination where retired_at is not null").split("\n").filter(Boolean));
  const out: Expected[] = [];
  for (const [id, demo] of live) {
    if (retired.has(id)) continue;
    const over = (await call("GET", `/combinations/${id}`, undefined, AUTHOR)).body as { pathway: { label: string; client_type: keyof typeof PATHWAY_TYPE_LABEL } | null; path: { label: string; level: string }[]; releases: { label: string; status: string }[] };
    const s = (await call("GET", `/combinations/${id}/config?mode=published`, undefined, AUTHOR)).body.snapshot as Snap;
    out.push({ id, key: s.combination.key, group: over.pathway ? `${PATHWAY_TYPE_LABEL[over.pathway.client_type]} › ${over.pathway.label}` : "(none)", path: over.path.filter((n) => n.level !== "Pathway").map((n) => n.label).join(" › "), release: over.releases.find((r) => r.status === "RELEASED")?.label ?? "(none)", demo,
      forms: s.forms.map((f) => ({ number: f.form_number, title: f.title, needed: f.status === "always" ? "Always" : "When it applies", editions: [...new Set(s.field_maps.filter((m) => m.form_number === f.form_number).map((m) => m.form_edition))].join(", ") })) });
  }
  return out;
}

async function shown(page: Page): Promise<Shown[]> {
  await page.goto(`${BASE}/coverage`);
  await page.waitForSelector("[data-coverage-row], [data-coverage-empty]", { timeout: 30_000 });
  return page.$$eval("[data-coverage-row]", (els) => els.map((el) => ({
    key: el.getAttribute("data-coverage-row") ?? "", group: el.closest("[data-coverage-pathway]")?.getAttribute("data-coverage-pathway") ?? "", path: el.querySelector("[data-path]")?.textContent?.trim() ?? "",
    release: el.querySelector("[data-release]")?.textContent?.trim() ?? "", sample: !!el.querySelector("[data-sample-row]"),
    forms: [...el.querySelectorAll("tr[data-form]")].map((tr) => ({ number: tr.getAttribute("data-form") ?? "", title: tr.querySelector("[data-title]")?.textContent?.trim() ?? "", editions: tr.querySelector("[data-editions]")?.textContent?.trim() ?? "", needed: tr.querySelector("[data-needed]")?.textContent?.trim() ?? "", sample: !!tr.querySelector("[data-sample-form]") })),
  })));
}

function compare(label: string, want: Expected[], got: Shown[]) {
  const keys = got.map((g) => g.key);
  ok(`IR-14 CV1 ${label}: one row per published combination (${want.length})`, got.length === want.length && new Set(keys).size === keys.length, { want: want.map((w) => `${w.key} ${w.release}`), got: got.map((g) => `${g.key} ${g.release}`) });
  for (const w of want) {
    const g = got.find((x) => x.key === w.key);
    if (!ok(`IR-14 CV1 ${label}: ${w.key} is on the page`, !!g)) continue;
    ok(`IR-14 CV1 ${label}: ${w.key} sits under its client type and pathway, "${w.group}" (P-104)`, g!.group === w.group, g!.group);
    ok(`IR-14 CV1 ${label}: ${w.key} path is the release's`, g!.path === w.path, { want: w.path, got: g!.path });
    ok(`IR-14 CV1 ${label}: ${w.key} names its live release as the app does, "${w.release}"`, g!.release.startsWith(`${w.release} ·`), g!.release);
    const same = g!.forms.length === w.forms.length && w.forms.every((f, i) => g!.forms[i].number === f.number && g!.forms[i].title === f.title && g!.forms[i].editions === f.editions && g!.forms[i].needed === f.needed);
    ok(`IR-14 CV1 ${label}: ${w.key} forms, in order, with number, title, edition and Needed as released`, same, same ? undefined : { want: w.forms, got: g!.forms.map((f) => ({ number: f.number, title: f.title, editions: f.editions, needed: f.needed })) });
    ok(`IR-14 CV3 ${label}: ${w.key} is marked Sample when the configuration API calls its release demo (${w.demo})`, !w.demo || g!.sample);
    ok(`IR-14 CV3 ${label}: ${w.key} every uncited form carries Sample (P-170)`, g!.forms.every((f) => f.sample));
  }
}

// CV1 (no server; breaker F1, F7): two pathways of one name under different client types stay apart, and a category
// named like its sub-category keeps its place in the path.
{
  const snap = (key: string, type: string, path: string[]) => ({ combination: { key, label: path[path.length - 1], program: path[1], pathway: path[0], path, client_type: type }, forms: [], field_maps: [] });
  const at = new Date("2026-12-01T00:00:00Z");
  const c = coverageOf([
    { combinationId: "a", version: 1, releasedAt: at, snapshot: snap("r.x", "INDIVIDUAL", ["Temporary residence", "Work", "Work"]), packVersion: { version: 4 } },
    { combinationId: "b", version: 1, releasedAt: at, snapshot: snap("c.x", "CORPORATE", ["Temporary residence", "Work", "Open", "Open", "Open"]), packVersion: null },
  ]);
  ok("IR-14 CV1 (pure): same-named pathways of two client types are two programs, each named by its type", c.programs === 2 && c.rows.map((r) => r.client_type).join("|") === "Corporate and employers|Retail", c.rows.map((r) => r.client_type));
  ok("IR-14 CV1 (pure): a category named like its sub-category stays in the path", JSON.stringify(c.rows[0].category) === JSON.stringify(["Open", "Open"]), c.rows[0].category);
  ok("IR-14 CV1 (pure): the release label is the pack's when there is one, else the row's own", c.rows.map((r) => r.release.label).join("|") === "Release 1|Release 4");
  // Copilot on #6511: a program named like its pathway is not repeated as a category; the "different forms" total counts
  // filed forms (data_form) only, never document, guide or checklist lines.
  const d = coverageOf([{ combinationId: "d", version: 1, releasedAt: at, packVersion: null, snapshot: { ...snap("s.x", "INDIVIDUAL", ["Study", "Study", "Outside Canada", "Outside Canada"]),
    forms: [{ form_number: "IMM 1294", title: "Study permit", form_kind: "data_form", status: "always" }, { form_number: "Passport", title: "Passport copy", form_kind: "document", status: "always" }, { form_number: "IMM 5483", title: "Document checklist", form_kind: "checklist", status: "always" }] } }]);
  ok("IR-14 CV1 (pure): a program named like its pathway is not repeated as a category", JSON.stringify(d.rows[0].category) === JSON.stringify(["Outside Canada"]), d.rows[0].category);
  ok("IR-14 CV1 (pure): the forms total counts filed forms only (data_form), not document or checklist lines", d.forms === 1 && d.rows[0].forms.length === 3, { forms: d.forms, lines: d.rows[0].forms.length });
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
  const axe = async (at: string) => { const ax = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    const bad = ax.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    ok(`IR-14 CV4: axe finds no serious or critical WCAG A/AA violation at ${at}`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`).join(" | ") || undefined); };
  await axe("1440");
  await page.setViewportSize({ width: 375, height: 800 });
  await shown(page);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const scrolls = await page.$$eval("[data-forms-scroll]", (els) => els.filter((e) => e.scrollWidth > e.clientWidth).length);
  ok("IR-14 CV4: at 375 the form tables scroll inside their cards", scrolls > 0, scrolls);
  await axe("375");
  let reached = false;
  for (let i = 0; i < 40 && !reached; i++) { await page.keyboard.press("Tab"); reached = await page.evaluate(() => document.activeElement?.hasAttribute("data-forms-scroll") ?? false); }
  ok("IR-14 CV4: Tab reaches a scrolling form table, named for its application (WCAG 2.1.1)", reached && /^Forms in /.test(await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? "")));
  ok("IR-14 CV4: no sideways scroll of the page at 375 (tables scroll inside their card)", wide <= 0, wide);
  ok("IR-14 CV4: no page error", errors.length === 0, errors);
} catch (e) { ok(`IR-14: the check ran to the end`, false, String((e as Error).message ?? e)); }
finally { await browser?.close(); }
process.exit(summary() ? 1 : 0);
