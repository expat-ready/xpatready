// PL-14 (R1.80; CR-831): the Trust page's "By the numbers" strip, generated from the published releases, never typed.
// On an isolated copy, in a real browser, against the same copy's open read (no fake API). A pass and a fail each:
//   PN1 the strip's three numbers (programs, form editions covered, fee lines with an official citation) equal what
//       GET /api/public/coverage answers on the same copy (the check reads both); fail: a planted wrong answer for that
//       read (page.route) shows on the strip, so the strip is the read's and not typed.
//   PN2 tools/proof-numbers.ts prints the same three numbers as one markdown line; fail: pointed at a closed port it exits 1.
//   PN3 a planted release of one more program (a copy of a live release, on an unpublished combination, by SQL on the
//       isolated copy) raises the programs number on the read and on the strip by one with no code change; removed, it goes back.
//   PN4 no number is typed in the strip's source: no digit in its words (JSX text, string literals outside className)
//       and no numeric literal; fail: the same scan finds a planted "12 programs".
//   PN5 pure (no server): editions count distinct form and edition pairs of filed forms; the fee count takes only the
//       published combinations' fee lines with an official citation (canada.ca, page, IRCC's words, date read); a summary
//       quote, a non-canada.ca address or an unpublished combination adds none.
//   PN6 axe (WCAG 2.2 A/AA, every impact) clean on /trust at 375 and 1440, no sideways scroll, no page error.
// Loads the configured sample when the copy has no release (about 2 min), after a reset if the copy holds a Structure (QA-1118). US$0, live AI off.
//   zsh studio/tools/isolated.sh screens_pl14 4616 start && tsx studio/tests/check_pl14_proof_numbers_browser.ts 4616 xr_studio_screens_pl14
import "reflect-metadata";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { chromium, type Browser, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { citedFeeLines, coverageOf, officialCitation } from "../api/src/coverage-rows.ts";
import type { FeeTable } from "../engine/runtime/filings.ts";
import { PROOF_KEYS, proofWord } from "../web/src/modules/platform/trust/proof-words.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4616), DBNAME = process.argv[3] ?? "xr_studio_screens_pl14";
const BASE = `http://localhost:${PORT}`, AUTHOR = "user-A";
// Review I1: the setup may reset the copy (QA-1118), so the demo is refused before any call.
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: an isolated copy only, never the demo (:4400, xr_studio_demo)"); process.exit(2); }
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const STRIP = fileURLToPath(new URL("../web/src/modules/platform/trust/proof-numbers.tsx", import.meta.url));
const TOOL = fileURLToPath(new URL("../tools/proof-numbers.ts", import.meta.url));
const { ok, summary } = recorder();
const { call, sql } = client(PORT, DBNAME);
type Numbers = Record<(typeof PROOF_KEYS)[number] | "sample_editions" | "sample_programs", number>;
const SAMPLES = ["sample_programs", "sample_editions"] as const;

// PN4: digits a person would read in the file: JSX text, string and template text outside className, numeric literals.
function typedDigits(file: string, src: string): string[] {
  const out: string[] = [];
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const inClassName = (n: ts.Node) => { for (let p = n.parent; p; p = p.parent) { if (ts.isJsxAttribute(p)) return p.name.getText(sf) === "className"; if (ts.isJsxElement(p) || ts.isJsxSelfClosingElement(p)) return false; } return false; };
  const inImport = (n: ts.Node) => { for (let p = n.parent; p; p = p.parent) if (ts.isImportDeclaration(p)) return true; return false; };
  const visit = (n: ts.Node) => {
    if (ts.isNumericLiteral(n) || ts.isBigIntLiteral(n)) out.push(n.getText(sf));
    else if (ts.isJsxText(n) && /\d/.test(n.text)) out.push(n.text.trim());
    else if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) && /\d/.test(n.text) && !inClassName(n) && !inImport(n)) out.push(n.text);
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

async function strip(page: Page): Promise<Numbers> {
  await page.goto(`${BASE}/trust`);
  await page.waitForSelector("[data-proof] [data-proof-value], [data-proof-error]", { timeout: 30_000 });
  const got = await page.$$eval("[data-proof]", (els) => els.map((el) => [el.getAttribute("data-proof") ?? "", el.querySelector("[data-proof-value]")?.textContent?.trim() ?? "", el.querySelector("dt")?.textContent?.trim() ?? ""] as const));
  const label = async (k: string) => { const t = await page.locator(`[data-proof="${k}"] [data-proof-sample]`).textContent({ timeout: 1000 }).catch(() => null);   // absent is a valid answer (no Sample value)
    return t === null ? 0 : Number(/^Sample: ([\d,]+) without an official source$/.exec(t.trim())?.[1]?.replace(/,/g, "") ?? NaN); };
  const out = { sample_programs: await label("programs"), sample_editions: await label("editions") } as Numbers;
  if (await page.locator('[data-proof="cited_fees"] [data-proof-sample]').count()) out.cited_fees = NaN;   // cited lines are never Sample
  for (const k of PROOF_KEYS) { const g = got.find((x) => x[0] === k); const v = g?.[1].replace(/,/g, "") ?? ""; out[k] = /^\d+$/.test(v) ? Number(v) : NaN; if (g && g[2] !== proofWord(k, out[k])) out[k] = NaN; }
  return out;
}
const api = async (): Promise<Numbers> => { const r = await call("GET", "/public/coverage", undefined, null); if (r.status !== 200) throw new Error(`STOP  GET /api/public/coverage answered ${r.status}`); return Object.fromEntries([...PROOF_KEYS, ...SAMPLES].map((k) => [k, r.body[k]])) as Numbers; };
const same = (a: Numbers, b: Numbers) => [...PROOF_KEYS, ...SAMPLES].every((k) => Number.isInteger(a[k]) && a[k] === b[k]);

// PN4 (no server).
{
  const src = readFileSync(STRIP, "utf8");
  const found = typedDigits(STRIP, src);
  ok("PL-14 PN4: no number is typed in the strip's source (no digit in its words, no numeric literal)", found.length === 0, found);
  const planted = typedDigits(STRIP, src.replace(">By the numbers<", ">By the numbers: 12 programs<"));
  ok("PL-14 PN4 fail: the same scan finds a planted \"12 programs\"", planted.some((t) => t.includes("12 programs")), planted);
  ok("PL-14 PN4 fail: the same scan finds a planted numeric literal", src.includes("{q.data[k].toLocaleString(") && typedDigits(STRIP, src.replace("{q.data[k].toLocaleString(", "{(q.data[k] + 3).toLocaleString(")).includes("3"));
}

// PN5 (no server).
{
  const src = (over: Record<string, unknown> = {}) => ({ page: "IRCC fee list", url: "https://ircc.canada.ca/english/information/fees/fees.asp", quote: "Processing fee", quote_kind: "IRCC's words", read: "2026-11-02", checked: "", ...over });
  const table = { as_of: "", read: "", status: "", lines: [
    { key: "a", source: src() }, { key: "b", source: src({ quote_kind: "summary of the Lead-checked record" }) }, { key: "c", source: src({ url: "https://example.com/fees" }) },
    { key: "d", source: src() }, { key: "e", source: src({ read: "" }) }, { key: "f", source: src() },
  ], combinations: { "x.one": { label: "", lines: ["a", "b", "c", "e"] }, "x.two": { label: "", lines: ["a"], fees_by_role: { principal: { lines: ["d"] } } }, "x.unpublished": { label: "", lines: ["f"] } } } as unknown as FeeTable;
  ok("PL-14 PN5: an official citation needs canada.ca, page, IRCC's words and a read date", officialCitation(src()) && !officialCitation(src({ url: "http://www.canada.ca/x" })) && !officialCitation(src({ url: "https://canada.ca.example.com/x" })) && !officialCitation(src({ page: "" })) && !officialCitation(null));
  ok("PL-14 PN5: cited fee lines of the published combinations only, each once (a, d)", JSON.stringify(citedFeeLines(["x.one", "x.two", "x.none"], table)) === JSON.stringify(["a", "d"]), citedFeeLines(["x.one", "x.two"], table));
  const at = new Date("2026-12-01T00:00:00Z");
  const snap = (key: string, program: string, forms: { form_number: string; form_kind: string }[], maps: [string, string][]) => ({ combination: { key, label: key, program, pathway: "P", path: ["P", program, key], client_type: "INDIVIDUAL" }, forms: forms.map((f) => ({ ...f, title: "t", status: "always" })), field_maps: maps.map(([form_number, form_edition]) => ({ form_number, form_edition })) });
  const c = coverageOf([
    { combinationId: "1", version: 1, releasedAt: at, packVersion: null, snapshot: snap("x.one", "One", [{ form_number: "IMM 1", form_kind: "data_form" }, { form_number: "Doc", form_kind: "document" }], [["IMM 1", "01-2024"], ["IMM 1", "01-2024"], ["IMM 1", "06-2025"], ["Doc", "x"]]) },
    { combinationId: "2", version: 1, releasedAt: at, packVersion: null, snapshot: snap("x.two", "Two", [{ form_number: "IMM 1", form_kind: "data_form" }], [["IMM 1", "01-2024"]]) },
  ], table);
  ok("PL-14 PN5: editions are distinct form and edition pairs of filed forms (2), programs 2, cited fee lines 2", c.editions === 2 && c.programs === 2 && c.cited_fees === 2, { editions: c.editions, programs: c.programs, cited_fees: c.cited_fees });
  ok("PL-14 PN5: an uncited form's editions are all Sample (2 of 2); no release here is Sample content (0 programs)", c.sample_editions === 2 && c.sample_programs === 0, { e: c.sample_editions, p: c.sample_programs });
}

let browser: Browser | null = null;
let planted: string | null = null;
try {
  if (Number(sql("select count(*) from config_release") || "0") === 0) {
    // QA-1118: a copy that holds a Structure but no release refuses a load (409 "Reset the demo first"): reset it first,
    // as PL-1's and PL-20's checks do (the copy has no release, so the reset loses nothing this check reads).
    const named = Number(sql("select count(*) from program_def") || "0");
    if (named > 0) {
      const reset = await call("POST", "/demo/reset", { confirm: "RESET" }, AUTHOR);
      ok("PL-14 setup (QA-1118): a copy holding a Structure but no release is reset before the load", reset.status < 300, { named, reset: reset.status });
    }
    console.log("loading the configured sample (about 2 min)…");
    const r = await call("POST", "/demo/load", { sample: "configured" }, AUTHOR);
    if (r.status >= 300) throw new Error(`STOP  the configured sample did not load: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
  }
  browser = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED }));
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await ctx.newPage();
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message));

  // PN1
  const want = await api();
  ok("PL-14 PN1: the copy has published programs, editions and cited fee lines to count", want.programs > 0 && want.editions > 0 && want.cited_fees > 0, want);
  const got = await strip(page);
  ok("PL-14 PN1: the strip's three numbers equal GET /api/public/coverage's on the same copy", same(got, want), { want, got });
  await page.route("**/api/public/coverage", async (r) => { const real = await r.fetch(); const b = await real.json(); await r.fulfill({ response: real, json: { ...b, programs: b.programs + 40, editions: b.editions + 40, cited_fees: b.cited_fees + 40 } }); });
  const fake = await strip(page);
  ok("PL-14 PN1 fail: a planted answer for the read shows on the strip (the strip is the read's, not typed)", PROOF_KEYS.every((k) => fake[k] === want[k] + 40), fake);
  await page.unroute("**/api/public/coverage");
  // P-170 (reviewer round 1, Important): the editions figure carries Sample with the read's own count while any edition is Sample.
  ok("PL-14 PN1: the editions figure carries \"Sample: N without an official source\" with the read's count (every form is Sample today)", want.sample_editions === want.editions && got.sample_editions === want.sample_editions, { want: want.sample_editions, got: got.sample_editions });
  // Fresh reviewer FR-1: the programs figure too (every sample release is Sample content).
  ok("PL-14 PN1: the programs figure carries \"Sample: N without an official source\" with the read's count", want.sample_programs > 0 && got.sample_programs === want.sample_programs, { want: want.sample_programs, got: got.sample_programs });
  await page.route("**/api/public/coverage", async (r) => { const real = await r.fetch(); const b = await real.json(); await r.fulfill({ response: real, json: { ...b, sample_editions: 0, sample_programs: 0 } }); });
  ok("PL-14 PN1 fail: with no Sample program or edition in the read, every Sample label is gone (it is the read's, not typed)", (await strip(page)).sample_editions === 0 && (await page.locator("[data-proof-sample]").count()) === 0);
  await page.unroute("**/api/public/coverage");
  // Breaker F3: an impossible count (not a whole number of zero or more) shows the error line, never "1.5 programs".
  await page.route("**/api/public/coverage", async (r) => { const real = await r.fetch(); const b = await real.json(); await r.fulfill({ response: real, json: { ...b, programs: 1.5 } }); });
  await strip(page);
  ok("PL-14 PN1 fail: a read with 1.5 programs shows the error line and no number", (await page.locator("[data-proof-error]").count()) === 1 && (await page.locator("[data-proof-value]").count()) === 0);
  await page.unroute("**/api/public/coverage");

  // PN2
  const md = spawnSync("npx", ["tsx", TOOL, String(PORT)], { encoding: "utf8", timeout: 120_000 });
  const line = md.stdout.trim();
  const printed = Object.fromEntries(PROOF_KEYS.map((k) => [k, Number(new RegExp(`\\*\\*(\\d+)\\*\\* ${proofWord(k, want[k])}(?: ·| \\()`).exec(line)?.[1] ?? NaN)])) as Numbers;
  for (const [k, s] of [["programs", "sample_programs"], ["editions", "sample_editions"]] as const) printed[s] = Number(new RegExp(`\\*\\*\\d+\\*\\* ${proofWord(k, want[k])} \\(Sample: (\\d+) without an official source\\)`).exec(line)?.[1] ?? 0);
  ok("PL-14 PN2: the markdown tool prints the same three numbers, in markdown, exit 0", md.status === 0 && same(printed, want) && line.split("\n").length === 1, { status: md.status, line, stderr: md.stderr.slice(0, 300) });
  const closed = spawnSync("npx", ["tsx", TOOL, "1"], { encoding: "utf8", timeout: 120_000 });
  ok("PL-14 PN2 fail: pointed at a closed port the tool exits 1 and prints no line", closed.status === 1 && !closed.stdout.trim(), { status: closed.status, out: closed.stdout.slice(0, 200) });

  // PN3: one more program, by data only.
  const from = sql("select r.id from config_release r join combination c on c.id = r.combination_id where r.status = 'RELEASED' and c.retired_at is null order by r.released_at limit 1");
  const to = sql("select c.id from combination c where c.retired_at is null and not exists (select 1 from config_release r where r.combination_id = c.id) limit 1");
  if (!ok("PL-14 PN3: the copy has a live release to copy and an unpublished combination to plant it on", !!from && !!to, { from, to })) throw new Error("STOP  nothing to plant on");
  planted = sql(`with n as (select gen_random_uuid() as id) insert into config_release (id, workspace_id, combination_id, version, status, snapshot, sha256, summary, author_id, submitter_id, approver_id, basis, released_at, pack_version_id)
    select n.id, r.workspace_id, '${to}'::uuid, 1, 'RELEASED', jsonb_set(jsonb_set(r.snapshot, '{combination,program}', '"PL-14 planted program"'), '{combination,key}', '"pl14.planted"'), r.sha256, r.summary, 'pl14-check', 'pl14-check', 'pl14-check', r.basis, now(), r.pack_version_id
    from config_release r, n where r.id = '${from}'::uuid returning id`).split("\n")[0];
  const up = await api(), upShown = await strip(page);
  ok("PL-14 PN3: a planted release of one more program raises the read's programs by one", up.programs === want.programs + 1, { before: want.programs, after: up.programs });
  ok("PL-14 PN3: the strip shows the raised number with no code change", upShown.programs === want.programs + 1 && same(upShown, up), { up, upShown });
  sql(`delete from config_release where id = '${planted}'::uuid`); planted = null;
  ok("PL-14 PN3: removed, the strip goes back", same(await strip(page), want));

  // PN6
  for (const w of [1440, 1024, 768, 640, 375]) {
    await page.setViewportSize({ width: w, height: 900 });
    await strip(page);
    // Reviewer round 2 (R2-1): every part of a figure stays inside its own card (the Sample label ran into the next card at 640-768).
    const spill = await page.$$eval("[data-proof]", (els) => els.flatMap((el) => { const c = el.getBoundingClientRect(); return [...el.querySelectorAll("*")].filter((x) => { const b = x.getBoundingClientRect(); return b.width > 0 && (b.right > c.right + 0.5 || b.left < c.left - 0.5); }).map((x) => `${el.getAttribute("data-proof")}: ${x.textContent?.trim().slice(0, 40)}`); }));
    ok(`PL-14 PN6: at ${w} every part of each figure stays inside its card`, spill.length === 0, spill);
    const ax = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    const side = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(`PL-14 PN6: axe (WCAG 2.2 A/AA) finds no violation on /trust at ${w}, no sideways scroll`, ax.violations.length === 0 && side <= 0, { v: ax.violations.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`), side });
  }
  ok("PL-14 PN6: no page error", errors.length === 0, errors);
} catch (e) { ok("PL-14: the check ran to the end", false, String((e as Error).message ?? e)); }
finally {
  if (planted) try { sql(`delete from config_release where id = '${planted}'::uuid`); } catch { /* reported by the run */ }
  await browser?.close();
}
process.exit(summary() ? 1 : 0);
