// C9.5 Adopt a published update on an open case, by screens (B145; board screens/B145/design/draft-release-update.html),
// on the configured checkpoint plus one later Sample release made through the author's routes (IMM 5475's form fields
// filled differently, so a draft is "to fill again"). The case officer's journey, keyboard first: opens the Sample family
// case on release 1 → reads the notice under the header (its tooltip on focus) → "What changes for this case" opens the
// side panel (What changes per person, old → new; the work groups with counts and tooltips; the pre-filled reason) →
// "Not now" stores nothing → a release published while the panel is open: Move is refused "read the list again" (the
// conflict state), nothing changed → Read the list again → Move → the toast → Prepare application shows what the move did
// → Fill on a form to fill again makes its copy on the new release. Then the newest release: no notice. axe (WCAG 2.2
// A/AA) per state, 1440 and 1024 px, no sideways scroll; screenshots (deviceScaleFactor 1) in
// product/screens/B145/screenshots/. No model call (US$0).
// QA-1241 (P-1021; closes QA-1241, and QA-1242 for the move): then the golden family case (tools/demo-golden.sh, run
// here: three filings recorded as submitted, one open) with IMM 5476 (11-2021)'s accepted-until date recorded and the
// held IMM 5476 (11-2025) released as Release 8 through the author's own routes (the qa report's steps 1-9). Only the
// open filing moves: the panel says which filings move and which stay on the release they were filed on, Move is on, the
// open filing goes to Release 8 and stops asking to "Adopt update"; each submitted filing, its record, its filed facts
// and everything Prepare shows of it are byte-equal before and after (but the case's own read token, the pin revision);
// a request that names a submitted filing changes nothing of it; a case whose every filing is submitted answers 409
// nothing_open in plain words with no pin and no audit line; a copy being filled still refuses with fill_running.
//   zsh studio/tools/isolated.sh screens_c95b 4443 start && tsx studio/tests/check_c95_release_update_browser.ts 4443 xr_studio_screens_c95b
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { request } from "node:http";
import { join } from "node:path";
import { chromium, type Locator } from "playwright";
import { APPROVER, AUTHOR, CLIENT, OFFICER, PORT, REVIEWER, call, sql } from "../acceptance/lib/m3.ts";
import { sampleRelease } from "../acceptance/lib/sample-release.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import caseDetails from "./lib/case-details.cjs"; // PL-22-K5: the release pill is in the case's Details

const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "B145", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 1200)}` : ""}`); return !!c; };
const post = (path: string, body: unknown) => new Promise<{ status: number }>((done) => {
  const data = JSON.stringify(body);
  const rq = request({ host: "127.0.0.1", port: PORT, path: `/api${path}`, method: "POST", timeout: 1_200_000, headers: { "content-type": "application/json", "x-actor": AUTHOR, "content-length": Buffer.byteLength(data) } }, (r) => { r.resume(); r.on("end", () => done({ status: r.statusCode ?? 0 })); });
  rq.on("timeout", () => rq.destroy(new Error("no answer in 20 minutes"))); rq.on("error", () => done({ status: 0 })); rq.end(data);
});

const reset = await post("/demo/reset", { confirm: "RESET" });
const load = reset.status < 300 ? await post("/demo/load", { sample: "configured" }) : reset;
const vv = sql("select id from combination where combination_key='vv.single'") ?? "";
const r1 = sql(`select id from config_release where combination_id='${vv}' and version=1`) ?? "";
const fam = sql(`select case_id from pack_work_pin p where p.config_release_id='${r1}' and p.revision = (select max(z.revision) from pack_work_pin z where z.case_id = p.case_id) limit 1`) ?? "";
const later = load.status < 300 && fam ? await sampleRelease(vv, { map: "IMM 5475" }) : { version: null, steps: [] };
ok("setup: the configured checkpoint (the family case on release 1) and a later Sample release that fills IMM 5475 differently", load.status < 300 && !!fam && !!later.version, { load: load.status, fam, steps: later.steps });
if (!fam || !later.version) process.exit(1);
const pins = () => Number(sql(`select count(*) from pack_work_pin where case_id='${fam}'`) ?? 0);

const b = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
const p = await ctx.newPage(); const errs: string[] = [];
p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|status of 4\d\d/.test(m.text())) errs.push(m.text()); });
const as = async (actor: string) => { await p.goto(BASE); await p.evaluate((a) => localStorage.setItem("xr-actor", a), actor); };
const settle = async () => { await p.waitForFunction(() => !document.querySelector('[aria-busy="true"]') && !document.querySelector(".animate-spin"), null, { timeout: 30_000 }); await p.waitForTimeout(300); };
const press = async (loc: Locator) => { await loc.focus(); await p.keyboard.press("Enter"); await settle(); };
const notice = () => p.locator("[data-release-notice]"), panel = () => p.locator("[data-release-panel]");
let n = 0;
async function state(name: string, scope: string, widths = [1440, 1024]) {
  n++; await settle();
  for (const w of widths) {
    await p.setViewportSize({ width: w, height: w === 1440 ? 900 : 768 }); await p.waitForTimeout(250);
    await p.screenshot({ path: join(SHOTS, `C95-${String(n).padStart(2, "0")}-${name}-${w}.png`) });
    ok(`${w} px: ${name} has no sideways page scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    if (name === "notice") {   // review r1 I1: the same-style links beside "How this is worked out", named (not counted): the case header's
      // Details fold-out, and, when the case shows them, the Deadline card's steps link and the notes link; each 24 × 24 px by its own box
      const links = await p.locator("[data-overview-how], [data-case-details] > summary, [data-case-section='overview'] a, [data-overview-notes]").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { t: (e.textContent ?? "").trim().slice(0, 30), how: e.hasAttribute("data-overview-how"), details: e.tagName === "SUMMARY", w: Math.round(r.width), h: Math.round(r.height) }; }).filter((x) => x.w > 0));
      ok(`${w} px: How this is worked out and the same-style links beside it are each at least 24 × 24 px (WCAG 2.5.8)`, links.some((x) => x.how) && links.some((x) => x.details) && links.every((x) => x.w >= 24 && x.h >= 24), links);
    }
  }
  // NIGHTLY 50412764114 (job 155543165568): axe judges the page from its top, as UI-1b (check_c44) and BK-3 (check_forms_s4) do. Left
  // where the focus and the 1440 → 1024 resize put it (measured: scrollY 378, steady from 50 ms after the resize), the overview's
  // "How this is worked out" link (y 78–102) sat half under the sticky section index (y 56–101): axe "partially obscured, 150.6 × 7.7 px".
  // Which control straddles the bar's edge depends only on how tall the content above it is that run (the link's top was 78 in one
  // run, 94 in the next), not on its own size, and the page had settled. At the top nothing sits under either bar. The notice's
  // tooltip is portalled outside <main>, so this scope never scanned it.
  await p.evaluate(() => window.scrollTo(0, 0)); await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(null))));
  const v = (await new AxeBuilder({ page: p }).include(scope).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations;
  // On a fail, say what axe measured (size, offset, what covers the target) and the target's box and what sits on its corners, so a nightly log shows the cause.
  const boxes = v.length ? await Promise.all(v.flatMap((x) => x.nodes.slice(0, 2).map((nd) => p.evaluate((sel) => {
    const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect();
    const at = (x: number, y: number) => { const t = document.elementFromPoint(x, y); return t === el || el.contains(t) ? "self" : t ? `${t.tagName.toLowerCase()}${t.id ? "#" + t.id : ""}.${[...t.classList].slice(0, 4).join(".")}` : "none"; };
    return { box: [r.x, r.y, r.width, r.height].map(Math.round), tl: at(r.x + 1, r.y + 1), br: at(r.right - 1, r.bottom - 1), vh: innerHeight, scrollY };
  }, String(nd.target[0])).catch(() => null)))) : [];   // review r1 Nit: a target in a shadow root is not a plain selector
  ok(`axe: ${name}: no WCAG 2.2 A/AA violation`, v.length === 0, v.map((x) => ({ rule: `${x.id} (${x.nodes.length}): ${x.nodes[0]?.target}`, why: x.nodes[0]?.failureSummary, data: [...(x.nodes[0]?.any ?? []), ...(x.nodes[0]?.none ?? [])].map((c) => c.data) })).concat(boxes as never[]));
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(150);
}

await as(OFFICER); await p.goto(`${BASE}/cases/${fam}`); await notice().waitFor({ timeout: 60_000 });
const nt = await notice().innerText();
ok("C9.5 BR-1, BR-8: the notice under the case header says the newer release is out and the case stays on release 1 until it is moved", /Release \d+ of Visitor visa is out( Demo release)? \(released /.test(nt) && /This case stays on Release 1 until you move it/.test(nt), nt);
const demo = sql(`select count(*) from config_release where combination_id='${vv}' and version=${later.version}`) === "1" ? (await call("GET", `/runtime/cases/${fam}/release-update`, undefined, OFFICER)).body?.target?.demo : null;
ok("BR-2 (break m6): a Demo release says so on the notice", demo === true ? /Demo release/.test(nt) : demo === false && !/Demo release/.test(nt), { demo, nt });
await p.locator("[data-release-notice] button[aria-label='What a release is']").focus(); await p.waitForTimeout(400);
ok("BIC-14: the ⓘ tooltip opens on keyboard focus and explains a release", /frozen set of the combination's forms/.test(await p.locator("[data-slot='tooltip-content']").first().innerText().catch(() => "")));
await state("notice", "main");

await press(p.locator("[data-release-open]"));
await panel().waitFor({ timeout: 60_000 }); await p.locator("[data-change-group='forms']").waitFor({ timeout: 60_000 }); await settle();
const count = async (g: string) => Number(await p.locator(`[data-effect-group='${g}']`).getAttribute("data-count"));
ok("C9.5 BR-3: the panel lists What changes per group (forms named with people and old → new; the fees line says fees are not part of a release)",
  Number(await p.locator("[data-change-group='forms']").getAttribute("data-count")) > 0 && /→|becomes/.test(await p.locator("[data-change-line]").first().innerText()) && /not part of a release/.test(await p.locator("[data-release-fees]").innerText()));
ok("C9.5 BR-4: What happens to work already done shows the groups with counts: to fill again, filed another way now, no longer required (each non-empty here)", (await count("fill_again")) > 0 && (await count("filed_another_way")) > 0 && (await count("no_longer_required")) > 0);
ok("C9.5 BR-5: the reason is pre-filled and the one primary button names the action", (await p.locator("[data-release-reason]").inputValue()) === "Adopting the current release" && /^Move this case to Release \d+$/.test((await p.locator("[data-release-move]").innerText()).trim()));
ok("BIC-20: the panel opens on its first field (the reason), so the keyboard starts there", await p.locator("[data-release-reason]").evaluate((el) => el === document.activeElement));
await state("panel", "[role='dialog']");
const more = p.getByRole("button", { name: /^Show all \d+ items$/ }).first();
if (await more.count()) { await press(more); await state("panel-long-list", "[role='dialog']", [1440]); }
await press(p.locator("[data-release-later]"));
ok("C9.5 BR-8: \"Not now\" closes the panel and stores nothing; the notice stays and focus returns to its button", (await panel().count()) === 0 && pins() === 1 && await notice().isVisible() && await p.locator("[data-release-open]").evaluate((el) => el === document.activeElement));

// A release published while the panel is open: the move is refused with "read the list again", nothing changed.
await press(p.locator("[data-release-open]")); await p.locator("[data-change-group='forms']").waitFor({ timeout: 60_000 });
const newer = await sampleRelease(vv, { map: "IRM 0002" });
await press(p.locator("[data-release-move]"));
await p.locator("[data-release-conflict]").waitFor({ timeout: 30_000 }).catch(() => null);
ok("C9.5 BR-5 fail (conflict): a release published meanwhile makes Move answer \"read the list again\"; nothing changed", !!newer.version && await p.locator("[data-release-conflict]").isVisible() && pins() === 1, newer.steps);
await state("conflict", "[role='dialog']");
// C9.5-fix (review m2): right after Enter on Read the list again, while the list is read, Move stays off (main turned it on
// at once over the old list); this fails on main whatever the machine's speed. Then focus lands on Move (review m1).
// Re-review n1: first let the read the 409 started land (Move names the newest release), so the read Enter starts is a fresh
// one of a second or more and the check below cannot race it. A timeout here fails loudly.
const newestNow = (await call("GET", `/runtime/cases/${fam}/release-update`, undefined, OFFICER)).body?.target?.label ?? "(none)";
await p.waitForFunction((w) => document.querySelector("[data-release-move]")?.textContent?.trim() === w, `Move this case to ${newestNow}`, { timeout: 30_000 });
await p.locator("[data-release-reread]").focus(); await p.keyboard.press("Enter");
const moveOffWhileReading = await p.locator("[data-release-move]").isDisabled();
await settle(); await p.waitForTimeout(800);
ok("conflict recovery: while the list is read again, Move stays off (no Move on the old list)", moveOffWhileReading);
// C9.5-fix (P-641): the button must name the release the server now answers as newest, not any release (main failed here:
// the old list and an enabled Move showed for ~2 s while the read ran, so Move sent the old release and was refused again).
const moveWords = (await p.locator("[data-release-move]").innerText()).trim(), noConflict = !(await p.locator("[data-release-conflict]").count());
const newestLabel = (await call("GET", `/runtime/cases/${fam}/release-update`, undefined, OFFICER)).body?.target?.label ?? "(none)";
ok("conflict recovery: Read the list again shows the newest release on the button, and the conflict is gone", moveWords === `Move this case to ${newestLabel}` && noConflict, { moveWords, newestLabel, noConflict });
ok("conflict recovery (keyboard): after the read, focus is on Move", await p.locator("[data-release-move]").evaluate((el) => el === document.activeElement));
await p.keyboard.press("Enter");
await p.locator("[data-release-moved]").waitFor({ timeout: 60_000 });
const toast = await p.getByText(/^Moved to Release \d+\./).first().innerText({ timeout: 5_000 }).catch(() => "");
const focusedMoved = await p.waitForFunction(() => document.activeElement?.id === "release-moved-h", null, { timeout: 5_000 }).then(() => true).catch(() => false);
await settle();
ok("C9.5 BR-5, BR-6: Move writes revision 2 on the newest release; the toast counts what it did (to fill again, press Fill); Prepare application shows the groups and takes focus",
  pins() === 2 && /Moved to Release \d+\..*to fill again \(press Fill\)/.test(toast) && focusedMoved, { pins: pins(), toast, focusedMoved });
await caseDetails.openCaseDetails(p);
ok("C9.5 BR-1: the case's release (in Details, PL-22-K5) now reads the new release", /Release \d+/.test(await p.locator("[data-case-release]").first().innerText()) && !(await notice().count()));
await state("moved-prepare", "[data-release-moved]");
const before = await count("fill_again");
const fillBtn = p.locator("[data-release-fill]").first(), copyId = await fillBtn.getAttribute("data-release-fill");
const subj = sql(`select subject_id || '|' || form_number from form_instance where id='${copyId}'`) ?? "";
await press(fillBtn);
const made = await (async () => { for (let i = 0; i < 60; i++) { const id = sql(`select config_release_id from form_instance where case_id='${fam}' and subject_id='${subj.split("|")[0]}' and form_number='${subj.split("|")[1]}' order by created_at desc limit 1`); if (id && id !== r1) return id; await p.waitForTimeout(500); } return null; })();
await p.waitForTimeout(1500); await settle();
ok("C9.5 BR-6 (challenge B1): Fill on a form to fill again makes its copy on the new release (the move filled nothing), and the group shrinks", !!made && made === sql(`select config_release_id from pack_work_pin where case_id='${fam}' and revision=2`) && (await count("fill_again").catch(() => 0)) < before, { made, before });
await state("after-fill", "[data-release-moved]", [1440]);

const rev = Number(sql(`select max(revision) from pack_work_pin where case_id='${fam}'`) ?? 0), newestV = Number(sql(`select max(version) from config_release where combination_id='${vv}'`) ?? 0);
const again = await call("POST", `/runtime/cases/${fam}/release-update`, { target_version: newestV, from_revision: rev, reason: "Adopting the current release" }, OFFICER);
ok("C9.5 BR-2 fail (POST): on the newest release a move is refused 409 \"newest\", nothing changed", again.status === 409 && again.body?.code === "newest" && pins() === rev, { status: again.status, code: again.body?.code });
await p.reload(); await p.locator("h1").waitFor(); await p.waitForTimeout(1500);
ok("C9.5 BR-2: on the newest release there is no notice", (await notice().count()) === 0);
await as(CLIENT); await p.goto(`${BASE}/cases/${fam}`); await p.waitForTimeout(1200);
ok("BR-9: the client never sees the notice or the panel", (await notice().count()) === 0 && (await p.locator("[data-release-open]").count()) === 0);

// ── QA-1241 (P-1021): the golden family case: only the filings not yet submitted move ──
{
  const num = (q: string) => Number(sql(q) ?? 0), text = (r: { body: any }) => String(r.body?.detail ?? r.body?.message ?? ""); // eslint-disable-line @typescript-eslint/no-explicit-any -- responses read loosely, as above
  const golden = spawnSync("bash", [join(STUDIO, "tools", "demo-golden.sh"), String(PORT)], { encoding: "utf8", timeout: 25 * 60_000 });
  const gfam = (sql("select id from runtime_case where reference='SAMPLE-VV-FAMILY-1'") ?? "").trim(), gready = (sql("select id from runtime_case where reference='SAMPLE-VV-READY-1'") ?? "").trim();
  ok("QA-1241 setup: the golden script passes on this copy (the family case: three filings submitted, one open)", golden.status === 0 && !!gfam && !!gready, `${golden.stdout ?? ""}${golden.stderr ?? ""}`.trim().split("\n").slice(-2).join(" | "));
  // IRCC's accepted-until date for the old edition (the qa report's step 13; QA-1240-FIX records it at the accept step),
  // then the held edition released as Release 8 by the author, the content reviewer and the approver.
  const oldEd = sql("select id from form_edition where edition_label='IMM 5476 (11-2021)'") ?? "";
  const until = await call("PATCH", `/editions/${oldEd}/accepted-until`, { acceptedUntil: "2026-03-12", reason: "IRCC's form page gives this date for the previous versions of the form." }, AUTHOR);
  const heldId = sql("select id from intake_item where outcome='new_edition_held' and status='HELD' and code='IMM 5476' limit 1") ?? "";
  const impact = (await call("GET", `/intake/held/${heldId}/impact`, undefined, AUTHOR)).body;
  const accepted = await call("POST", `/intake/held/${heldId}/impact/accept`, { expected: impact?.counts?.form_fields }, AUTHOR);
  const newEd = sql("select id from form_edition where edition_label='IMM 5476 (11-2025)'") ?? "";
  let undecided = 0;
  for (const f of (((await call("GET", `/editions/${newEd}/form-fields`, undefined, AUTHOR)).body?.fields ?? []) as { dataPath: string; outcome: string }[]).filter((x) => x.outcome === "unresolved"))
    if ((await call("POST", `/editions/${newEd}/form-fields/decision`, { dataPath: f.dataPath, decision: "by_hand", reason: "Sample: written by hand until it is mapped (QA-1241 check)" }, AUTHOR)).status >= 300) undecided++;
  const gvv = sql("select id from combination where combination_key='vv.single'") ?? "", vBefore = num(`select max(version) from config_release where combination_id='${gvv}'`);
  const submitted = await call("POST", `/combinations/${gvv}/submit`, { note: "QA-1241 check: IMM 5476 (11-2025)" }, AUTHOR);
  for (const ch of (((await call("GET", `/combinations/${gvv}/review`, undefined, REVIEWER)).body?.submission?.changeSummary ?? []) as { kind: string; key: string }[])) await call("POST", `/combinations/${gvv}/signoff`, { items: [`${ch.kind}|${ch.key}`], action: "signed" }, REVIEWER);
  const approved = await call("POST", `/combinations/${gvv}/approve`, {}, APPROVER);
  const v8 = num(`select max(version) from config_release where combination_id='${gvv}'`);
  if (!ok("QA-1241 setup: IMM 5476 (11-2021)'s accepted-until date is recorded and IMM 5476 (11-2025) is released as a later release of Visitor visa (the qa report's steps 1-9)", until.status === 200 && accepted.status === 201 && undecided === 0 && submitted.status === 201 && approved.status < 300 && v8 === vBefore + 1,
    { until: until.status, accepted: accepted.status, undecided, submitted: submitted.status, approved: approved.status, words: text(approved), vBefore, v8 })) { await b.close(); console.log(`\n${pass}/${pass + fail} passed`); process.exit(1); }

  type Prep = { filings: { id: string; label: string; status: string }[]; items: { filing: string; kind: string; form?: string; release_note?: string }[]; readiness: { filing: string; pin_revision?: number; warns: { code: string; words: string }[] }[]; figures: { filing: string }[]; stage1: { filing: string }[]; fees: { filing: string }[] };
  type Ru = { current: { label: string; revision: number }; target: { version: number; label: string } | null; refused: { code: string; reason: string } | null; moves: { filing: string; label: string }[]; stays: { filing: string; label: string; release: { label: string }; filed_on: string }[];
    changes: Record<string, { who: string[]; before: string; after: string }[]>; effects: Record<string, { what: string; who: string }[] | { count: number }>; touched: { label: string }[]; last_move: { effects: Record<string, { who: string }[] | { count: number }> } | null };
  const prep = async () => (await call("GET", `/runtime/cases/${gfam}/prepare`, undefined, OFFICER)).body as Prep;
  const list = async (id = gfam) => (await call("GET", `/runtime/cases/${id}/release-update`, undefined, OFFICER)).body as Ru;
  const gpins = (id = gfam) => num(`select count(*) from pack_work_pin where case_id='${id}'`), audits = (id = gfam) => num(`select count(*) from audit_event where action='moved_release' and entity_key='${id}'`);
  /** Everything Prepare shows of one filing, but the case's own read token (the pin revision a write is checked against). */
  const shown = (v: Prep, id: string) => JSON.stringify({ filing: v.filings.find((f) => f.id === id), items: v.items.filter((i) => i.filing === id), readiness: v.readiness.find((r) => r.filing === id), figure: v.figures.find((f) => f.filing === id), stage1: v.stage1.find((f) => f.filing === id), fees: v.fees.filter((f) => f.filing === id) }, (k, x) => (k === "pin_revision" ? undefined : x));
  /** The stored rows of one filing, as text: the filing, its record with the filed facts, its items, reviews and passes. */
  const stored = (id: string) => ["filing where id", "filing_record where filing_id", "filing_item where filing_id", "filing_review where filing_id", "readiness_pass where filing_id", "filing_applicant where filing_id"]
    .map((t) => sql(`select coalesce(md5(string_agg(x::text, '|' order by x::text)), 'none') from ${t.split(" ")[0]} x where ${t.split(" where ")[1]}='${id}'`)).join(",");
  const linesOf = (v: Prep, id: string) => (v.readiness.find((r) => r.filing === id)?.warns ?? []);
  const p0 = await prep(), l0 = await list();
  const kiran = p0.filings.find((f) => /Kiran/.test(f.label)), filed = p0.filings.filter((f) => f.status === "submitted");
  const before = new Map(filed.map((f) => [f.id, { shown: shown(p0, f.id), stored: stored(f.id) }])), rev0 = l0?.current?.revision ?? 0, pins0 = gpins(), audits0 = audits(); // the story's own earlier move left its pin and line
  const names = (g: unknown) => (Array.isArray(g) ? (g as { who: string | string[] }[]).flatMap((x) => x.who) : []).join(" ");
  const everyLine = [...Object.values(l0?.changes ?? {}).map(names), ...Object.values(l0?.effects ?? {}).map(names), ...(l0?.touched ?? []).map((t) => t.label)].join(" ");
  ok("QA-1241 setup: the family case is on Release 7 with Kiran's filing open and Priya's, Arjun's and Meera's recorded as submitted, and a later release is out", !!kiran && kiran.status !== "submitted" && filed.length === 3 && ["Priya", "Arjun", "Meera"].every((w) => filed.some((f) => f.label.includes(w))) && l0?.current?.label === "Release 7" && l0?.target?.version === v8, { filings: p0.filings.map((f) => `${f.label}: ${f.status}`), current: l0?.current, target: l0?.target });
  ok("QA-1241 pass: the list no longer refuses the move: Kiran's filing moves, and each submitted filing is named as staying on Release 7 with the day it was filed", l0?.refused === null && l0.moves.length === 1 && l0.moves[0].filing === kiran?.id && l0.stays.length === 3 && l0.stays.every((x) => x.release.label === "Release 7" && /^\d{4}-\d{2}-\d{2}$/.test(x.filed_on) && filed.some((f) => f.id === x.filing)), { refused: l0?.refused, moves: l0?.moves, stays: l0?.stays });
  ok("QA-1241 fail (QA-1242): no line of What changes, of the work groups or of the touched filings is about a submitted filing's person; Kiran's IMM 5476 goes from (11-2021) to (11-2025)",
    !/Priya|Arjun|Meera/.test(everyLine) && (l0?.changes?.forms ?? []).some((c) => c.who.join() === "Kiran Raman" && c.before === "IMM 5476 (11-2021)" && c.after === "IMM 5476 (11-2025)"), everyLine);
  const adopt0 = linesOf(p0, kiran?.id ?? "").filter((w) => w.code === "edition_expired");
  ok("QA-1241 setup (the bug's line): before the move Ready to file asks Kiran's filing to adopt the update (edition IMM 5476 (11-2021) past IRCC's date)", adopt0.length === 1 && /IMM 5476 \(11-2021\) was accepted by IRCC until 2026-03-12\. Adopt update/.test(adopt0[0].words), linesOf(p0, kiran?.id ?? "").map((w) => w.code));

  // A copy being filled still refuses the move, beside the recorded filings (unchanged refusal): one of the case's copies
  // stands in as queued for the read, then is put back (past the guard that keeps a generated copy as it is, as a
  // replica session; the move is sent only while the stand-in is in place).
  const aCopy = sql(`select id from form_instance where case_id='${gfam}' and status='GENERATED' order by created_at desc limit 1`) ?? "";
  sql(`set session_replication_role = replica; update form_instance set status='QUEUED' where id='${aCopy}'`);
  const queued = num(`select count(*) from form_instance where id='${aCopy}' and status='QUEUED'`) === 1;
  const busy = queued ? await list() : null, busyMove = queued ? await call("POST", `/runtime/cases/${gfam}/release-update`, { target_version: v8, from_revision: rev0, reason: "Adopting the current release" }, OFFICER) : { status: 0, body: null };
  sql(`set session_replication_role = replica; update form_instance set status='GENERATED' where id='${aCopy}'`);
  ok("QA-1241 fail (unchanged refusal): a copy being filled still refuses the move (409 fill_running), nothing changed", queued && num(`select count(*) from form_instance where case_id='${gfam}' and status<>'GENERATED'`) === 0 && busy?.refused?.code === "fill_running" && busyMove.status === 409 && busyMove.body?.code === "fill_running" && gpins() === pins0 && audits() === audits0, { code: busy?.refused?.code, status: busyMove.status });

  // By screens: the panel says which filings move and which stay; Move is on (it was off, with "Can't move").
  // UI-9: Ready to file is on the Forms tab, the release notice on Overview.
  await as(OFFICER); await p.goto(`${BASE}/cases/${gfam}/forms`);
  const kiranReady = () => p.locator(`[data-readiness-filing="${kiran?.id}"]`);
  await kiranReady().waitFor({ timeout: 60_000 }); await settle();
  ok("QA-1241 setup (by screens): Ready to file shows Kiran's line \"Adopt update to the current edition\" before the move", /Adopt update to the current edition/.test(await kiranReady().innerText()));
  await p.locator("[data-case-tab=overview]").click(); await notice().waitFor({ timeout: 60_000 });
  await press(p.locator("[data-release-open]")); await p.locator("[data-release-filings]").waitFor({ timeout: 60_000 }); await settle();
  const movesText = await p.locator("[data-release-moves]").allInnerTexts(), staysText = await p.locator("[data-release-stays]").allInnerTexts();
  ok("QA-1241 pass (by screens): the panel lists Kiran's filing as moving to Release 8 and each submitted filing as \"Stays on Release 7, filed <day>\"",
    movesText.length === 1 && /Kiran Raman's filing/.test(movesText[0]) && /Moves to Release 8/.test(movesText[0]) && staysText.length === 3 && staysText.every((x) => /Stays on Release 7, filed \d{1,2} \w{3}$/.test(x.trim())) && ["Priya", "Arjun", "Meera"].every((w) => staysText.some((x) => x.includes(w))), { movesText, staysText });
  ok("QA-1241 pass (by screens): Move is on, names the release, and no refusal shows", await p.locator("[data-release-move]").isEnabled() && (await p.locator("[data-release-move]").innerText()).trim() === "Move this case to Release 8" && (await p.locator("[data-release-refused]").count()) === 0);
  ok("QA-1241 fail (QA-1242, by screens): the work groups name no submitted filing's person", !/Priya|Arjun|Meera/.test(await p.locator("[aria-labelledby='ru-work']").innerText()) && !/Priya|Arjun|Meera/.test(await p.locator("[aria-labelledby='ru-changes']").innerText()));
  await state("family-partial-move", "[role='dialog']");
  // The move is pressed on the screen, and its request is crafted on the way to name the submitted filings as well: the
  // body takes no filing, so they are never moved.
  let craftedSent = false;
  await p.route(`**/api/runtime/cases/${gfam}/release-update`, async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    craftedSent = true;
    await route.continue({ postData: JSON.stringify({ ...JSON.parse(route.request().postData() ?? "{}"), filing: filed[0].id, filings: filed.map((f) => f.id), include_submitted: true }) });
  });
  await press(p.locator("[data-release-move]"));
  await p.locator("[data-release-moved]").waitFor({ timeout: 60_000 });
  await p.unroute(`**/api/runtime/cases/${gfam}/release-update`);
  const gToast = await p.getByText(/^Moved to Release 8\./).first().innerText({ timeout: 5_000 }).catch(() => "");
  await settle();
  ok("QA-1241 pass (by screens): Move writes one new pin and the toast counts the filings: 1 moved, 3 submitted stay", gpins() === pins0 + 1 && /^Moved to Release 8\. 1 filing moved; 3 submitted filings stay on the release they were filed on\./.test(gToast), { pins: gpins(), gToast });

  const p1 = await prep(), l1 = await list();
  const same = filed.map((f) => ({ label: f.label, shown: shown(p1, f.id) === before.get(f.id)!.shown, stored: stored(f.id) === before.get(f.id)!.stored }));
  ok("QA-1241 pass: each submitted filing, its record with the filed facts, its items, reviews and passes, and all Prepare shows of it are byte-equal before and after the move", same.every((x) => x.shown && x.stored), same);
  ok("QA-1241 pass: after the move the case is on Release 8 and each submitted filing still reads Release 7", l1?.current?.label === "Release 8" && l1.current.revision === rev0 + 1 && l1.stays.length === 3 && l1.stays.every((x) => x.release.label === "Release 7") && l1.moves.length === 0, { current: l1?.current, stays: l1?.stays });
  const filedEditions = filed.flatMap((f) => linesOf(p1, f.id).filter((w) => /^edition_/.test(w.code)).map((w) => w.words));
  ok("QA-1241 fail: a submitted filing is never moved, though the request was crafted to name it: where it names its IMM 5476 edition it is still (11-2021), never (11-2025), and nothing of it is marked out of date because of Release 8",
    craftedSent && filedEditions.length > 0 && filedEditions.every((w) => /IMM 5476 \(11-2021\)/.test(w)) && !filed.some((f) => /11-2025|Release 8/.test(shown(p1, f.id))), filedEditions);
  const kLines = linesOf(p1, kiran!.id), kNote = p1.items.find((i) => i.filing === kiran!.id && i.form === "IMM 5476" && i.release_note)?.release_note ?? "";
  ok("QA-1241 pass: Kiran's open filing is on Release 8 and reads IMM 5476 (11-2025): its copy is to fill again on Release 8", /Release 8 files IMM 5476 on IMM 5476 \(11-2025\)/.test(kNote), { kNote });
  const did = Object.values(l1.last_move?.effects ?? {}).map(names).join(" ");
  ok("QA-1241 fail: what the move did (Prepare's list after it) names Kiran's work only, never a submitted filing's", /Kiran Raman/.test(did) && !/Priya|Arjun|Meera/.test(did), did);
  ok("QA-1241 pass: Ready to file no longer asks Kiran's filing to adopt the update (no expired-edition line, no \"Adopt update\")", !kLines.some((w) => w.code === "edition_expired" || w.code === "edition_superseded" || w.code === "release_update" || /Adopt update/.test(w.words)), kLines.map((w) => `${w.code}: ${w.words.slice(0, 80)}`));
  await p.goto(`${BASE}/cases/${gfam}/forms`); await kiranReady().waitFor({ timeout: 60_000 }); await settle();
  ok("QA-1241 pass (by screens): Ready to file shows no \"Adopt update\" for Kiran, and the notice is gone", !/Adopt update/.test(await kiranReady().innerText()) && (await notice().count()) === 0);
  await state("family-after-move", "main", [1440]);
  const line = sql(`select summary from audit_event where action='moved_release' and entity_key='${gfam}' order by at desc limit 1`) ?? "";
  ok("QA-1241 pass: one audit line names both groups: the filing moved and the filings kept as filed, each with its release", audits() === audits0 + 1 && /moved Kiran Raman's filing; kept as filed /.test(line) && ["Priya Raman's filing (Release 7)", "Arjun Nair's filing (Release 7)", "Meera Raman's filing (Release 7)"].every((w) => line.includes(w)), line);

  // Every filing submitted: nothing to move. The golden copy's ready case (one filing, on Release 7) with a record of
  // its submission standing in (the row "Record the submission" writes, as tests/check_csc1_close.ts makes it).
  const rf = sql(`select id from filing where case_id='${gready}' limit 1`) ?? "";
  sql(`set session_replication_role = replica; update filing set status='SUBMITTED' where id='${rf}'; insert into filing_record (id, workspace_id, case_id, filing_id, submission_group_id, our_reference, submitted_on, application_number, prepared_by, recorded_by, filed_facts, firm_id)
    select gen_random_uuid(), f.workspace_id, f.case_id, f.id, f.submission_group_id, 'SAMPLE-REF', current_date, 'V300009999', 'user-O', 'user-O', '[]', c.firm_id from filing f join runtime_case c on c.id = f.case_id where f.id = '${rf}'`);
  const rl = await list(gready), rPins = gpins(gready);
  const rMove = await call("POST", `/runtime/cases/${gready}/release-update`, { target_version: v8, from_revision: rl?.current?.revision, reason: "Adopting the current release" }, OFFICER);
  const NOTHING = "Every filing of this case is recorded as submitted, so there is nothing to move. Nothing was changed.";
  ok("QA-1241 fail: a case whose every filing is recorded as submitted → 409 nothing_open with the plain words; no new pin, no audit line", !!rf && num(`select count(*) from filing where case_id='${gready}'`) === 1 && rl?.refused?.code === "nothing_open" && rl.refused.reason === NOTHING && rl.moves.length === 0 && rl.stays.length === 1
    && rMove.status === 409 && rMove.body?.code === "nothing_open" && text(rMove) === NOTHING && gpins(gready) === rPins && audits(gready) === 0, { refused: rl?.refused, status: rMove.status, words: text(rMove) });
  await p.goto(`${BASE}/cases/${gready}`); await notice().waitFor({ timeout: 60_000 }); await press(p.locator("[data-release-open]")); await p.locator("[data-release-refused]").waitFor({ timeout: 60_000 }); await settle();
  ok("QA-1241 fail (by screens): that case's panel says there is nothing to move, in the plain words, and Move is off", (await p.locator("[data-release-refused]").innerText()).trim() === NOTHING && await p.locator("[data-release-move]").isDisabled());
  await state("nothing-open", "[role='dialog']", [1440]);
  await press(p.locator("[data-release-later]"));
}
ok("no page error or console error during the walk", errs.length === 0, errs.slice(0, 3));
await b.close();
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
