// MINOR-BATCH-S6 (the Desk's bug plan, PR 1): refused, feature-off and not-found pages, one line per bug class; every
// "fix" line FAILS on main 3bc0a01d7 (mutation: run it on main's files, as the PR body records) and passes here.
//   A  a page whose own data call is refused shows the shared not-allowed state (QA-1180 Automatic messages, QA-1181 Timings)
//   B  the firm guard's 403 says the permission in words, never the raw key; the key stays in `missing` (QA-504, Team)
//   C  the feature-off banner offers a way on, still with no trust word (QA-1162, To move)
//   D  the Trust refusal says why an invoice permission guards it, no trust word (QA-1161)
//   E  a staff address no route matches has no area in its trail (QA-1164, /platform/no-such-page)
// Usage (isolated copy only, never :4400):
//   zsh studio/tools/isolated.sh s6 4461 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_s6_refusal_states_browser.ts 4461 xr_studio_s6
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Browser, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { keyWords, missingWords } from "../api/src/platform/identity/keys.ts";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { readCrumbs } = shell;

const { ok, summary } = recorder();
// B, pure: the words rule (pass and fail side) before any copy is needed.
ok("S6 B words: one key reads \"Staff: manage\" with the ask, no raw key", missingWords(["agent/staff:manage"]) === "You need the \"Staff: manage\" permission. Ask your firm's Owner or Admin.", missingWords(["agent/staff:manage"]));
ok("S6 B words: two keys are joined in words, plural", missingWords(["agent/invoice:show", "agent/firm-credential:manage"]) === "You need the \"Invoice: show\" and \"Firm credential: manage\" permissions. Ask your firm's Owner or Admin.");
ok("S6 B words fail side: a raw key is caught by the same test the browser lines use", /agent\//.test("Your roles do not include the permission this needs (agent/staff:manage).") && !/agent\//.test(missingWords(["agent/staff:manage"])) && keyWords("agent/template:configure") === "Template: configure");
if (process.argv[2] === "--words-only") process.exit(summary());

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4461), process.argv[3] ?? "xr_studio_s6"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const signIn = async (firmKey: string, who: { actorId: string } | { email: string }): Promise<string> => {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, ...who, secondStep: true }) });
  const j = await r.json().catch(() => null) as { token?: string } | null;
  if (j?.token) return j.token;
  console.error(`STOP  local sign-in refused for ${JSON.stringify(who)} (start the copy with PLATFORM_IDENTITY=local)`); process.exit(2);
};
await fetch(`${BASE}/api/platform/me`).catch(() => null);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}` }) });
const firm = await db.platformFirm.findUniqueOrThrow({ where: { key: "sample-firm" } }), soloFirm = await db.platformFirm.findUniqueOrThrow({ where: { key: "sample-solo" } }), run = Date.now().toString(36).slice(-5);
const person = async (role: string, at = { firm, key: "sample-firm" }) => {   // as check_adopt19_no_access_browser.ts: a fresh person of one role, terms accepted
  const s = await db.platformStaff.create({ data: { firmId: at.firm.id, email: `s6-${role.toLowerCase()}-${run}@${at.key}.example.com`, displayName: `Sample ${role.toLowerCase()} ${run}`, status: "ACTIVE" } });
  await db.platformRoleGrant.create({ data: { firmId: at.firm.id, staffId: s.id, role: role as never, grantedBy: "test:s6" } });
  const t = await signIn(at.key, { email: s.email });
  const pending = await (await fetch(`${BASE}/api/platform/me/terms`, { headers: { authorization: `Bearer ${t}` } })).json().catch(() => ({})) as { pending?: { id?: string; versionId?: string }[] };
  const ids = (pending.pending ?? []).map((x) => x.versionId ?? x.id).filter(Boolean);
  if (ids.length) await fetch(`${BASE}/api/platform/me/terms/accept`, { method: "POST", headers: { authorization: `Bearer ${t}`, "content-type": "application/json" }, body: JSON.stringify({ versionIds: ids }) });
  return t;
};
const [TREAD, TOFFICER, TSOLOREAD] = [await person("READ_ONLY"), await person("CASE_OFFICER"), await person("READ_ONLY", { firm: soloFirm, key: "sample-solo" })];
await db.$disconnect();
const TOWNER = await signIn("sample-firm", { actorId: "user-R" }), TSOLO = await signIn("sample-solo", { actorId: "user-S" });
const RAW = /agent\/[a-z-]+:/, TRUSTWORD = /\btrust\b/i;

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  return p;
};
const settle = async (p: Page, path: string, sel: string) => { await p.goto(`${BASE}${path}`); await p.locator(sel).first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(300); };

let failed = 0;
try {
  // A: QA-1180, QA-1181 (pass side: the Case Officer; fail side: the Owner sees the page's rows, no not-allowed state)
  for (const [qa, path, rows] of [["QA-1180", "/platform/automatic-messages", "[data-auto-row]"], ["QA-1181", "/platform/advanced/timings", "[data-timings-message]"]] as const) {
    const p = await tab(TOFFICER);
    await settle(p, path, `main [data-no-access], main [data-auto-error], main [data-timings-error], main ${rows}`);
    const state = p.locator("main [data-no-access]"), n = await state.count(), main = await p.locator("main").innerText();
    ok(`S6 A ${qa} pass: a Case Officer at ${path} sees the one not-allowed state naming "Template: configure", no error box, no raw key`,
      n === 1 && (await state.innerText()).includes("\"Template: configure\"") && !/Could not load/.test(main) && !RAW.test(main), { n, main: main.slice(0, 240) });
    await p.context().close();
    const o = await tab(TOWNER); await settle(o, path, `main ${rows}`);
    ok(`S6 A ${qa} fail side: the Owner at ${path} sees the rows and no not-allowed state`, (await o.locator(`main ${rows}`).count()) > 0 && (await o.locator("main [data-no-access]").count()) === 0);
    await o.context().close();
    // Break m1: a 403 that is not a missing permission (here NOT_LICENSED, answered by the browser) stays the page's error
    const m = await tab(TOWNER);
    await m.route("**/api/front-office/automation/recipes", (r) => r.fulfill({ status: 403, contentType: "application/problem+json", body: JSON.stringify({ status: 403, title: "Not allowed", detail: "Only a licensed consultant can do this", code: "NOT_LICENSED" }) }));
    await settle(m, path, "main [data-no-access], main [data-auto-error], main [data-timings-error]");
    ok(`S6 A ${qa} break m1: a 403 NOT_LICENSED at ${path} shows the page's error with the server's words, not the not-allowed state`,
      (await m.locator("main [data-no-access]").count()) === 0 && /Only a licensed consultant can do this/.test(await m.locator("main").innerText()));
    await m.context().close();
  }

  // B: QA-504 — the API's words and the Team page that shows them word for word
  const r = await fetch(`${BASE}/api/platform/staff`, { headers: { authorization: `Bearer ${TOFFICER}` } }), body = await r.json() as { detail?: string; code?: string; missing?: string[] };
  ok("S6 B QA-504 pass: GET /api/platform/staff as a Case Officer is 403 MISSING_PERMISSION, its words name \"Staff: manage\" and no raw key; the key is in `missing`",
    r.status === 403 && body.code === "MISSING_PERMISSION" && body.detail === missingWords(["agent/staff:manage"]) && JSON.stringify(body.missing) === "[\"agent/staff:manage\"]", body);
  {
    const p = await tab(TOFFICER); await settle(p, "/platform/team", "[data-team-refused]");
    const t = await p.locator("[data-team-refused]").innerText();
    ok("S6 B QA-504 pass: /platform/team as a Case Officer shows the server's words, \"Staff: manage\", no raw key", t === body.detail && !RAW.test(await p.locator("main").innerText()), t);
    await p.context().close();
  }

  // C: QA-1162 — trust off at sample-solo: To move's banner has a way home, still one sentence and no trust word
  {
    const p = await tab(TSOLO); await settle(p, "/money/to-move", "main [data-feature-off]");
    const home = p.locator("main [data-feature-off] [data-feature-off-home]"), main = await p.locator("main").innerText();
    ok("S6 C QA-1162 pass: the feature-off banner offers \"Go to your home\", keeps its one sentence and no trust word",
      (await home.count()) === 1 && (await home.innerText()) === "Go to your home" && (await p.locator("main [data-feature-off-title]").innerText()) === "This page is not available for your firm." && !TRUSTWORD.test(main), main.slice(0, 200));
    if (await home.count()) { await home.focus(); await p.keyboard.press("Enter"); await p.waitForURL((u) => !u.pathname.startsWith("/money/"), { timeout: 15_000 }).catch(() => undefined); }
    ok("S6 C QA-1162 pass: Enter on it leaves the Money page", !new URL(p.url()).pathname.startsWith("/money/"), p.url());
    await p.context().close();
  }

  // D: QA-1161 — Read only at Trust: why, in words, with no trust word (the heading stays Money: AG-6-59)
  {
    const p = await tab(TREAD); await settle(p, "/money/trust", "main [data-no-access]");
    const t = await p.locator("main [data-no-access]").innerText(), main = await p.locator("main").innerText();
    ok("S6 D QA-1161 pass: the Trust refusal says the page reads clients' invoices, so it needs \"Invoice: show\"; no trust word, no raw key",
      t.includes("\"Invoice: show\"") && t.includes("This page reads your clients' invoices, so it needs that permission.") && !TRUSTWORD.test(main) && !RAW.test(main), t);
    await p.context().close();
    // Review I1: the same refusal in a trust-off firm (Sample solo) says nothing true only of a trust account, and no trust word
    const q = await tab(TSOLOREAD); await settle(q, "/money/trust", "main [data-no-access], main [data-feature-off]");
    const solo = await q.locator("main").innerText();
    ok("S6 D QA-1161 review I1: a Read-only person in the trust-off Sample solo firm reads the same why line, no \"money held\", no trust word",
      (await q.locator("main [data-no-access]").count()) === 1 && solo.includes("This page reads your clients' invoices, so it needs that permission.") && !/money held/i.test(solo) && !TRUSTWORD.test(solo), solo.slice(0, 300));
    await q.context().close();
  }

  // E: QA-1164 — the trail of a staff address no route matches (fail side: a real Settings page keeps its area)
  {
    const p = await tab(TOWNER); await settle(p, "/platform/no-such-page", "main h1");
    // UI-1b: the crumb row lists the parents only; the place itself (its words before, the tab's words) is readCrumbs' `place`.
    const nf = await readCrumbs(p), where = `${nf.place ?? ""} ${nf.text}`.trim();
    ok("S6 E QA-1164 pass: /platform/no-such-page's place is \"Page not found\" alone, no \"My account\"", nf.place === "Page not found" && !/My account/.test(where), where);
    await settle(p, "/platform/team", "[data-seat-line]");
    const tw = await readCrumbs(p), team = `${tw.text} › ${tw.place ?? ""}`.trim();
    ok("S6 E QA-1164 fail side: a real page under /platform keeps its area in the trail (Settings above Team)", JSON.stringify(tw.crumbs) === '["Settings"]' && tw.place === "Team", team);
    await p.context().close();
  }
  ok("S6: no page error", errs.length === 0, errs);
} catch (e) { failed++; console.log(`STOP  ${(e as Error).message}`); }
finally { await browser.close(); }
process.exit(summary() + failed);
