// R1.82 READINESS-STATE (founder P-1095 (2), 18 Dec: "the readiness percentage becomes a Not ready / Attention / Ready
// chip before the final Film 1"; the team's rule AG07-D51: "Readiness is a state, never a percentage: Not ready,
// Attention or Ready, with what is blocking it"). One planted Visitor visa case is walked by the product's own routes
// through the three states; at each, the case page is read at 1440 and 390 px:
//   S1  no "%" a person can see or hear in the case's readiness chip, the Overview's Readiness card or Ready to file
//       (text, aria-label and title), and no drawn ring;
//   S2  the chip and Ready to file's row say the server's state (GET /prepare `figures[]`, `case_figure`) with its reason:
//       Not ready → "Blocking: <the first item the server marks blocking>" (review round 1, I1: never an item with only
//       a plain warning), Attention → "Needs attention: <the first item not done>", Ready → "Nothing stands before Ready
//       to file"; the chip names the filing;
//   S3  the API keeps its fields (`score`, `done`, `countable`): no contract breaks; the state rules are C7.10's.
// Planted: Not ready (the facts answered, the forms not yet validated or signed, the review missing); Not ready held only
// by the review (forms validated and signed, the other CRITICAL warnings passed: "Blocking: The representative's review",
// the forms' plain warnings not named); Attention (the
// forms validated and signed, the review done, the CRITICAL warnings passed with a reason, a plain warning left open);
// Ready (every warning passed with a reason). Fails on origin/main 05a5c7bc1 (the chip read "Not ready · 77%").
// Synthetic Sample data; live AI off, US$0. SHOTS=<folder> saves each width's case page (deviceScaleFactor 2).
// Usage, from prototype/:
//   zsh studio/tools/isolated.sh r182 4497 start && tsx studio/tests/check_r182_readiness_state_browser.ts 4497 xr_studio_r182
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { DB, PORT, call, expectedFor, fillEverything, firms, needVisitorVisa, ok, openCase, prepare, readinessOf, rec, signByHand, sql, validateRoundTrip, yearsAgo, type Prepare } from "../acceptance/lib/m3.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, ".."), SHOTS = process.env.SHOTS;
if (PORT === 4400) { console.log("usage: tsx studio/tests/check_r182_readiness_state_browser.ts <port of an isolated copy, never 4400> <db>"); process.exit(2); }
type Item = { kind: string; label: string; done: boolean; blocking?: boolean };
type Figure = { filing: string; state: "not_ready" | "attention" | "ready"; score: number; done: number; countable: number; items: Item[] };
type View = Prepare & { figures?: Figure[]; case_figure?: { state: string; state_filing: string; score: number } | null };
type Line = { code: string; key: string; severity?: string };
const WORDS = { not_ready: "Not ready", attention: "Attention", ready: "Ready" } as const;
const REASON = { not_ready: "Blocking: ", attention: "Needs attention: ", ready: "Nothing stands before Ready to file" } as const;

// Set-up: the Visitor visa released twice (the M3 packs' setup), as the other suites on lib/m3.ts do.
const releases = () => Number(sql(`select coalesce(max(r.version), 0) from config_release r join combination c on c.id = r.combination_id where c.combination_key = 'vv.single'`) ?? 0);
const setup = (file: string) => spawnSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, file), String(PORT), DB], { cwd: join(STUDIO, ".."), stdio: "ignore", timeout: 900_000 });
if (releases() < 1) setup("tests/runtime/setup_visitor_visa.ts");
if (releases() < 2) setup("acceptance/lib/setup_vv_m3.ts");
ok("setup: the copy has Visitor visa release 2 (the M3 packs' setup)", releases() >= 2, releases());
const vv = needVisitorVisa();
const f = await firms();
const officer = f.officer ?? "user-O";
const c = await openCase(vv, [{ role: "principal", name: "Sample Client R", dob: yearsAgo(41) }], { representative: f.rep, caseOfficers: [officer] });
ok("setup: the facts answered and confirmed (lib/m3.ts fillEverything)", await fillEverything(c.id));
const view = async () => (await prepare(c.id, officer)).p as View | null;
let v = await view();
const fid = v?.filings[0]?.id ?? "";
const fig = () => v?.figures?.find((g) => g.filing === fid);
const label = (v?.filings.find((x) => x.id === fid) as { label?: string } | undefined)?.label ?? "";
ok("S3 the API keeps its fields: each figure still carries score, done and countable; the case figure its score (no contract breaks)",
  !!fig() && typeof fig()!.score === "number" && typeof fig()!.done === "number" && typeof fig()!.countable === "number" && typeof v?.case_figure?.score === "number", fig());

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

/** Everything a person sees or hears in the three places: text, plus aria-label and title on the element and inside it. */
const heard = (p: Page, sel: string) => p.locator(sel).evaluateAll((els) => els.map((e) => [e.textContent ?? "", ...[e, ...e.querySelectorAll("*")].flatMap((x) => [x.getAttribute("aria-label") ?? "", x.getAttribute("title") ?? ""])].join(" ")).join(" | "));

async function look(state: Figure["state"], width: number, exact?: string) {
  const g = fig()!, first = g.items.find((i) => !i.done && (state !== "not_ready" || i.blocking))?.label ?? "";
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1, baseURL: BASE, locale: "en-CA", reducedMotion: "reduce" });
  await ctx.addInitScript((a) => { try { localStorage.setItem("xr-actor", a); } catch { /* private window */ } }, officer);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(`${width}: ${String(e).slice(0, 200)}`));
  try {
    // UI-9: the chip is in the header and the readiness line on Overview; Ready to file is on the Forms tab.
    await p.goto(`/cases/${c.id}`);
    await p.locator('#overview [data-overview-readiness]:not([data-overview-readiness="loading"])').waitFor({ timeout: 60_000 });
    await p.locator("[data-case-figure]").waitFor({ timeout: 30_000 });
    const chip = await heard(p, "[data-case-figure]"), overview = await heard(p, "#overview [data-overview-readiness]");
    const pill = (await p.locator("[data-case-figure]").innerText()).replace(/\s+/g, " ");
    if (SHOTS) { await p.locator("#overview").scrollIntoViewIfNeeded(); await p.screenshot({ path: join(SHOTS, `${state}-${width}-overview.png`) }); }
    await p.locator('[data-case-tabs] [data-case-tab="forms"]').first().click();
    await p.locator(`[data-figure="${fid}"]`).waitFor({ timeout: 60_000 });
    const ready = await heard(p, "[data-readiness]");
    const pct = [chip, overview, ready].filter((t) => /%/.test(t));
    ok(`S1 ${WORDS[state]} at ${width} px: no "%" in the chip, the Overview or Ready to file (text, aria-label, title), no drawn ring`,
      !pct.length && (await p.locator("[data-overview-ring], #overview svg[role=img]").count()) === 0 && chip.length > 0 && overview.length > 0 && ready.length > 0, pct.map((t) => t.slice(0, 200)));
    const row = (await p.locator(`[data-figure="${fid}"]`).innerText()).replace(/\s+/g, " ");
    const reason = exact ?? (state === "ready" ? REASON.ready : `${REASON[state]}${first}`);
    ok(`S2 ${WORDS[state]} at ${width} px: Ready to file's row and the chip say "${WORDS[state]}" with "${reason.slice(0, 80)}", as the server (${g.state}); the chip names the filing`,
      g.state === state && (await p.locator(`[data-figure="${fid}"]`).getAttribute("data-figure-state")) === state && row.startsWith(WORDS[state]) && !!first === (state !== "ready") && row.includes(reason) && (!exact || (!row.includes(`${exact};`) && !row.includes(`${exact} and`))) && row.includes(`${g.done} of ${g.countable} done`)
        && pill.startsWith(`${WORDS[state]} (`) && pill.includes(reason) && !!label && pill.includes(`(${label})`), { row, pill, server: { state: g.state, first } });
    if (SHOTS) { await p.locator(`[data-figure="${fid}"]`).scrollIntoViewIfNeeded(); await p.screenshot({ path: join(SHOTS, `${state}-${width}-ready-to-file.png`) }); }
  } catch (e) { ok(`S1/S2 ${WORDS[state]} at ${width} px: the case page`, false, String(e).split("\n")[0]); }
  await ctx.close();
}

try {
  // Not ready: the representative's review is missing (a CRITICAL warning).
  ok("plant Not ready: the server says not_ready", fig()?.state === "not_ready", fig()?.state);
  for (const w of [1440, 390]) await look("not_ready", w);

  // Attention: blocks cleared by the product's routes, the review done, the CRITICAL warnings passed; a plain one left.
  const e = (await expectedFor(c.id))?.["Sample Client R"];
  for (const i of (v?.items ?? []).filter((x) => x.kind === "form" && !["ready", "done"].includes(x.state))) {
    if (i.channel === "PDF_UPLOAD" && e?.forms.some((l) => l.form === i.form && l.barcode)) await validateRoundTrip(c.id, i.form!, i.subject);
    if (i.signature === "HAND_SCANNED") await signByHand(c.id, i.id, i.form!, i.subject);
  }
  for (const l of (readinessOf(await view(), fid)?.warns ?? []) as Line[]) if (l.severity === "critical" && l.code !== "representative_review") await call("POST", `/runtime/filings/${fid}/warnings/${l.code}/pass`, { reason: "Passed for the check (Sample)", key: l.key }, officer);
  v = await view();
  // Review round 1, I1: Not ready held only by the review. Forms with plain warnings stay not done but are not blocking.
  const only = readinessOf(v, fid), heldBy = (fig()?.items ?? []).filter((i) => i.blocking).map((i) => i.kind);
  ok("plant Not ready held only by the review: no block, the review the one CRITICAL line, plain warnings on the forms; the server marks only the review blocking",
    fig()?.state === "not_ready" && (only?.blocks ?? []).length === 0 && ((only?.warns ?? []) as Line[]).filter((l) => l.severity === "critical").map((l) => l.code).join() === "representative_review"
      && heldBy.join() === "review" && (fig()?.items ?? []).some((i) => i.kind === "form" && !i.done), { heldBy, warns: ((only?.warns ?? []) as Line[]).map((l) => `${l.code}:${l.severity}`) });
  for (const w of [1440, 390]) await look("not_ready", w, "Blocking: The representative's review");
  await call("POST", `/runtime/filings/${fid}/review`, { note: "Reviewed (Sample)", facts_hash: readinessOf(await view(), fid)?.facts_hash }, f.rep ?? "");
  for (const l of (readinessOf(await view(), fid)?.warns ?? []) as Line[]) if (l.severity === "critical") await call("POST", `/runtime/filings/${fid}/warnings/${l.code}/pass`, { reason: "Passed for the check (Sample)", key: l.key }, officer);
  v = await view();
  const plain = ((readinessOf(v, fid)?.warns ?? []) as Line[]).filter((l) => l.severity !== "critical");
  ok("plant Attention: no block, no CRITICAL warning, a plain warning open; the server says attention", fig()?.state === "attention" && plain.length > 0 && (readinessOf(v, fid)?.blocks ?? []).length === 0, { state: fig()?.state, plain: plain.map((l) => l.code), blocks: readinessOf(v, fid)?.blocks });
  for (const w of [1440, 390]) await look("attention", w);

  // Ready: every warning passed with a reason.
  for (const l of plain) await call("POST", `/runtime/filings/${fid}/warnings/${l.code}/pass`, { reason: "Passed for the check (Sample)", key: l.key }, officer);
  v = await view();
  ok("plant Ready: nothing open; the server says ready", fig()?.state === "ready" && readinessOf(v, fid)?.ready === true, fig()?.state);
  for (const w of [1440, 390]) await look("ready", w);
} catch (e) { ok("RUN", false, String(e).split("\n")[0]); }
ok("no page error during the walk", errors.length === 0, errors);
await browser.close();
process.exitCode = rec.summary() ? 1 : 0;
