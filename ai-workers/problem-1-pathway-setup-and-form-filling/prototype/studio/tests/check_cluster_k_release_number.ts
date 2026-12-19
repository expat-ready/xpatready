// Cluster K (R1.80; rows QA-310, QA-408; night brief 2026-12-18-3): one release number, the pack's "Release N", as
// founder decision P-1028 (QA-140) says, and a combination named by more than its last level. Tonight's scope is the
// source, api/src/runtime.ts (the case page's header and the Open a case panel, web/src/runtime/cases.tsx, belong to
// other lanes: their wiring is a patch note in the PR). One line per row, each a pass and a fail:
//   K1 QA-408 (part 1, API): GET /runtime/openable gives each combination its place, its name first and then the rest of
//      its trail ("Outside Canada · Retail › Temporary residence › Study permits › Study permit"); no two places read
//      alike, and `combination` stays the bare name (the qa checks find rows by it).
//   K2 QA-310 (audit part, API): the case-opened audit line says the release as every screen does, the pack's
//      "Release N" (the same words as the case view's release label and the Open a case list), never the combination's
//      own counter ("released version 2"), and names the combination by its place.
//   K3 QA-310 (browser, 1440 and 390 px): on the case page, the timeline's "Case opened" line, opened, says the same
//      "Release N" as the case header's release pill; axe WCAG 2.2 A/AA (no serious or critical) on the notes and
//      timeline panel at both widths; no sideways scroll at 390.
// Mutation (PR): put back `released version ${release!.version}` in api/src/runtime.ts → K2 and K3 fail; drop `place`
// from openable() → K1 fails. On main ec1e19bec3 K1, K2 and K3's release lines fail.
// No model call (US$0); never :4400. Needs a released Visitor visa (the configured checkpoint, loaded when missing).
//   zsh studio/tools/isolated.sh screens_clk 4461 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_cluster_k_release_number.ts 4461 xr_studio_screens_clk
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh screens_clk 4461 stop)
import { createRequire } from "node:module";
import { request } from "node:http";
import { chromium, type Page } from "playwright";
import { PORT, call, sql } from "../acceptance/lib/m3.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const post = (path: string, body: unknown) => new Promise<{ status: number }>((done) => {
  const data = JSON.stringify(body);
  const rq = request({ host: "127.0.0.1", port: PORT, path: `/api${path}`, method: "POST", timeout: 20 * 60_000, headers: { "content-type": "application/json", "content-length": Buffer.byteLength(data), "x-actor": "user-A" } }, (r) => { r.resume(); r.on("end", () => done({ status: r.statusCode ?? 0 })); });
  rq.on("timeout", () => rq.destroy(new Error("no answer in 20 minutes"))); rq.on("error", () => done({ status: 0 })); rq.end(data);
});

type Openable = { combination_id: string; combination: string; place?: string; label: string; startable: boolean };
const readOpenable = async () => ((await call("GET", "/runtime/openable", undefined, "user-O")).body ?? []) as Openable[];
let openable = await readOpenable();
if (!Array.isArray(openable) || !openable.some((r) => r.startable && r.combination === "Visitor visa")) {
  const r = await post("/demo/reset", { confirm: "RESET" }), l = r.status < 300 ? await post("/demo/load", { sample: "configured" }) : r;
  if (l.status >= 300) { console.log(`STOP  the configured checkpoint did not load: ${l.status}`); process.exit(2); }
  openable = await readOpenable();
}
const vv = openable.find((r) => r.startable && r.combination === "Visitor visa");
ok("setup: a released Visitor visa a case can open on is on the copy", !!vv, openable.map((r) => r.combination));
if (!vv) { console.log(`\n${pass}/${pass + fail} passed`); process.exit(1); }

// --- K1 QA-408 part 1: each combination's place -----------------------------------------------------------------------
const trailOf = (id: string) => {
  // The one trail rule, read underneath: the program nodes from the pathway down to the combination's own program node.
  const rows = sql(`with recursive up as (select p.program_node_key, p.parent_node_key, p.label, 0 as d from program_def p join combination c on c.program_def_id = p.id where c.id = '${id}'
    union all select p.program_node_key, p.parent_node_key, p.label, up.d + 1 from program_def p join up on p.program_node_key = up.parent_node_key and p.workspace_id = (select workspace_id from combination where id = '${id}')) select string_agg(label, ' › ' order by d desc) from up`);
  return rows ?? "";
};
const places = openable.map((r) => r.place ?? "");
ok("K1 QA-408 pass (API): every Open a case row has a place, its name first, then the rest of its trail", openable.length > 1 && openable.every((r) => typeof r.place === "string" && r.place.startsWith(`${r.combination} · `) && r.place.includes(" › ")), openable.map((r) => [r.combination, r.place]));
ok("K1 QA-408 pass (API): a place carries the levels above the name, read underneath (Outside Canada says it is a study permit)", openable.every((r) => { const t = trailOf(r.combination_id).split(" › ").filter((x) => x !== r.combination); return t.length > 0 && t.every((x) => (r.place ?? "").includes(x)); }), openable.map((r) => [r.place, trailOf(r.combination_id)]));
ok("K1 QA-408 fail (API): no two rows read alike, and the bare name alone is never the whole place", new Set(places).size === places.length && openable.every((r) => r.place !== r.combination), places);
ok("K1 QA-408 (API): `combination` stays the bare name (the qa checks find a row by it)", openable.some((r) => r.combination === "Visitor visa") && openable.every((r) => !r.combination.includes(" › ")), openable.map((r) => r.combination));

// --- K2 QA-310: the case-opened audit line ------------------------------------------------------------------------------
const ref = `CLK-${process.pid}`;
const opened = await call("POST", "/runtime/cases", { combinationId: vv.combination_id, reference: ref, clientActor: "user-P", principal: { displayName: "Sample Client CLK" }, representative: "user-R", caseOfficers: ["user-O"] }, "user-O");
const caseId = (opened.body as { id?: string } | null)?.id ?? "";
ok("setup: a Visitor visa case opens (201)", opened.status === 201 && !!caseId, opened);
const view = (await call("GET", `/runtime/cases/${caseId}`, undefined, "user-O")).body as { release?: { label: string; version: number }; pin?: { release_version: number } } | null;
const label = view?.release?.label ?? "";
const pack = sql(`select pv.version from config_release r join pack_version pv on pv.id = r.pack_version_id where r.combination_id = '${vv.combination_id}' order by r.version desc limit 1`);
ok("K2 setup: the case's release label is the pack's \"Release N\" (P-1028), the Open a case list's words", label === `Release ${pack}` && label === vv.label, { label, pack, list: vv.label });
const line = sql(`select summary from audit_event where entity = 'case' and action = 'opened' and entity_key = '${caseId}' order by at desc limit 1`) ?? "";
ok("K2 QA-310 pass (API): the case-opened audit line says the release in the one wording, the pack's \"Release N\"", line.includes(`, ${label} (`), line);
ok("K2 QA-310 fail (API): it never says the combination's own counter (\"released version N\") beside the pack number", !/released version \d/.test(line) && !(view?.pin && Number(pack) !== view.pin.release_version && new RegExp(`\\b[Rr]elease ${view.pin.release_version}\\b`).test(line)), line);
ok("K2 QA-408 pass (API): the line names the combination by its place, not its last level only", line.includes(`on "${vv.place ?? "(no place)"}"`), { line, place: vv.place });

// --- K3 QA-310 on screen: header pill and the timeline's "Case opened" line -------------------------------------------
const email = sql("select email from platform_staff where actor_id = 'user-O' limit 1");
const session = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) }).then((r) => r.json()).catch(() => null) as { token?: string } | null;
const token = session?.token ?? "";
ok("setup: the case officer's staff sign-in (local stand-in) gives a token", !!token);

const b = await chromium.launch(launchLib.launchOptions({ headless: true }));
const axe = async (p: Page, name: string) => {
  const v = (await new AxeBuilder({ page: p }).include("[data-case-notes]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations
    .filter((x) => x.impact === "serious" || x.impact === "critical");
  ok(`K3 axe: ${name}: no serious or critical WCAG 2.2 A/AA violation on the notes and timeline panel`, v.length === 0, v.map((x) => `${x.id}: ${x.nodes.map((n) => n.target.join(" ")).join(", ")}`));
};
try {
  for (const [w, h] of [[1440, 900], [390, 844]] as const) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript((t) => { localStorage.setItem("xr-actor", "user-O"); if (t) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
    const p = await ctx.newPage(); const errs: string[] = [];
    p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(`${BASE}/cases/${caseId}/notes`); // UI-9: the timeline is on the Notes tab; the pill stays in the header
    const pill = p.locator("[data-case-release]").first();
    // The pill sits in the header's fold of IDs (attached, shown when opened): its words are read either way.
    await pill.waitFor({ state: "attached", timeout: 60_000 });
    const pillText = ((await pill.textContent()) ?? "").trim();
    const opener = p.locator('[data-case-notes] li[data-timeline-type="case:opened"]').first();
    await opener.waitFor({ timeout: 60_000 });
    await opener.locator("summary").first().click();
    const details = (await opener.innerText()).replace(/\s+/g, " ");
    ok(`K3 QA-310 setup (${w}): the header's release pill says the pack's "${label}"`, pillText.startsWith(label), pillText);
    ok(`K3 QA-310 pass (${w}): the timeline's "Case opened" line, opened, says the same "${label}" as the header`, /Case opened/.test(details) && details.includes(`, ${label} (`), details);
    ok(`K3 QA-310 fail (${w}): the line never says the combination's own counter ("released version N")`, !/released version \d/.test(details), details);
    if (w === 390) ok("K3 (390): no sideways scroll on the case page", await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
    await axe(p, `case page at ${w}`);
    ok(`K3 (${w}): no page error`, errs.length === 0, errs);
    await ctx.close();
  }
} finally { await b.close(); }

console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
