// qa RETEST-MAJORS-F (15 Dec): QA-1080 (demo scene 9, the guardrail) and QA-1082 (demo scene 5, the won prospect) walked
// by screens on a golden copy (tools/demo-golden.sh), the way the demo script films them. Each step FAILs on main before its
// fix and passes after it; step 1080-b waits on a saved AI review of the story's values (one recorded live review, the
// founder's go-ahead: #7086 Question 1), so it FAILs until then. Isolated copy only (never :4400); AI_LIVE=off; US$0.
//   zsh studio/tools/isolated.sh qa_seed 4475 start --ttl 45 PLATFORM_IDENTITY=local AI_LIVE=off && trap 'zsh studio/tools/isolated.sh qa_seed 4475 stop' EXIT &&
//   npx tsx studio/tests/qa/check_qa_demo_seed_1080_1082.ts 4475
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2] ?? 4475), BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..", "..");
if (PORT === 4400 || !Number.isInteger(PORT)) { console.log("refused: an isolated copy's port, never the demo on :4400"); process.exit(2); }
let fails = 0; const ok = (l: string, c: boolean, info?: unknown) => { if (!c) fails++; console.log(`${c ? "PASS" : "FAIL"}  ${l}${info === undefined ? "" : "  " + JSON.stringify(info).slice(0, 400)}`); };
const api = async (method: string, path: string, actor: string, body?: unknown, token?: string) => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", "x-actor": actor, ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) as any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- read loosely, as the other qa checks
};

console.log("reset: tools/demo-golden.sh (a few minutes)…");
try { console.log(execFileSync("bash", [join(STUDIO, "tools", "demo-golden.sh"), String(PORT)], { cwd: STUDIO, encoding: "utf8", timeout: 900_000 }).trim().split("\n").slice(-2).join("\n")); }
catch (e) { console.log(`STOP  demo-golden.sh failed: ${String((e as { stdout?: string }).stdout ?? e).slice(-400)}`); process.exit(3); }
const family = String((await api("GET", "/demo/status", "user-A")).body?.story?.cases?.family ?? "");
const owner = String((await api("POST", "/platform/session/local", "user-A", { firmKey: "sample-firm", actorId: "user-R", secondStep: true })).body?.token ?? "");
if (!family || !owner) { console.log(`STOP  set-up: family case ${family || "none"}, Owner token ${owner ? "yes" : "none"}`); process.exit(3); }

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
const page = async (actor: string, token?: string): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await ctx.addInitScript(([a, t]) => { localStorage.setItem("xr-actor", a); localStorage.setItem("xr-demo-recording", "on"); if (t) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, [actor, token ?? ""] as const);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e).slice(0, 200))); return p;
};
const words = async (p: Page) => (await p.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ");

// ---- QA-1082 (scene 5): the Owner opens the pipeline, sees one Won – client, opens it: "Won by: A signed retainer", Signed.
{
  const p = await page("user-R", owner);
  await p.goto(`${BASE}/front-office/pipeline`); await p.waitForLoadState("networkidle").catch(() => undefined); await p.waitForTimeout(1_500);
  const board = await words(p);
  const won = ((await api("GET", "/front-office/prospects", "user-R", undefined, owner)).body ?? []) as { id: string; name: string; stage: { key: string } }[];
  const w = won.filter((r) => r.stage?.key === "RETAINER_SIGNED");
  ok("QA-1082 S1: the pipeline shows a Won – client prospect (the board's own read: exactly one)", w.length === 1 && board.includes(w[0]?.name ?? "§"), { won: w.map((x) => x.name), boardHasName: board.includes(w[0]?.name ?? "§") });
  if (w.length === 1) {
    await p.getByText(w[0].name).first().click().catch(() => p.goto(`${BASE}/front-office/prospects/${w[0].id}`));
    await p.waitForURL(/\/front-office\/prospects\//, { timeout: 20_000 }).catch(() => p.goto(`${BASE}/front-office/prospects/${w[0].id}`));
    await p.waitForLoadState("networkidle").catch(() => undefined); await p.waitForTimeout(1_500);
    const t = await words(p);
    ok("QA-1082 S2: the won prospect's page shows Won by: A signed retainer, and its retainer reads Signed", /Won by\s*A signed retainer/.test(t) && /\bSigned\b/.test(t), t.slice(0, 500));
  }
}

// ---- QA-1080 (scene 9): as the Case officer, the family case's staff questionnaire › Fill this from documents shows a
//      replayed value waiting for Confirm & use (a); a saved AI review of the family's forms replays (b).
{
  const p = await page("user-O");
  // The section of the Agent view (case page) that asks the amount of funds: its "Fill this from documents" opens the drawer.
  const view = (await api("GET", `/runtime/cases/${family}/questionnaire?mode=agent`, "user-O")).body;
  const sec = ((view?.sections ?? []) as { subjectId: string; section: string; questions: { fact: string }[] }[]).find((x) => x.questions?.some((q) => q.fact === "case.funds_available_cad"));
  let drawer = "";
  if (sec) {
    await p.goto(`${BASE}/cases/${family}#a-${sec.subjectId}-case-funds_available_cad`); await p.waitForLoadState("networkidle").catch(() => undefined);
    const btn = p.locator(`#s-${sec.subjectId}-${sec.section} [data-fill-from-documents]`);
    await btn.waitFor({ timeout: 60_000 }).catch(() => undefined);
    if (await btn.count()) { await btn.click(); const d = p.locator("[data-documents-drawer]"); await d.waitFor({ timeout: 30_000 }).catch(() => undefined); await p.waitForTimeout(1_500); drawer = (await d.innerText().catch(() => "")).replace(/\s+/g, " "); }
  }
  const shown = /Confirm & use/.test(drawer) && /14,200/.test(drawer) && /Replayed|replayed/.test(drawer);
  ok("QA-1080 (a): a value read from a document (CAD 14,200), replayed (US$0), waits for Confirm & use in Fill this from documents", shown, { section: sec?.section ?? "none", drawer: drawer.slice(0, 500) });
  const kids = ((await api("GET", `/runtime/cases/${family}`, "user-O")).body?.people ?? []) as { subject_id: string; role: string }[];
  const plans = await Promise.all(kids.filter((k) => k.role !== "case").map(async (k) => (await api("POST", `/runtime/cases/${family}/review-runs/plan`, "user-O", { forms: ["IMM 5257"], subject: k.subject_id })).body));
  ok("QA-1080 (b): a saved AI review of a family member's IMM 5257 replays (Review shows \"Replayed\", US$0)", plans.some((x) => x?.replay_available === true), plans.map((x) => x?.replay_available ?? x?.detail ?? x?.title).slice(0, 4));
}
ok("no page error", errors.length === 0, errors);
await browser.close();
console.log(`${fails ? "FAIL" : "PASS"}  ${fails} failed`); process.exit(fails ? 1 : 0);
