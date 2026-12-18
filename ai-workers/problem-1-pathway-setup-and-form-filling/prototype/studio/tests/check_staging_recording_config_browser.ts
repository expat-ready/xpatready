// STAGING-RECORDING-CONFIG (P-1047, IR-1, IR-1c; film path, stream 1 of P-1093): recording mode is switched on per browser
// on staging with `?recording=on` (paired with `?recording=off`), never on by default and never on production. The web
// asks the open GET /api/health/ready which server it is (`environment`) once per page load; only `local` and `test`
// (staging's PLATFORM_ENVIRONMENT) keep the switch (web/src/lib/demo-chrome.ts). One rule per block, walked in a real
// browser at 1440 px on one isolated copy, on a configuration page (the Content area, /content), where the root-mounted
// "Sample data" ribbon ([data-sample-ribbon]) shows:
//   R1  off by default: a fresh browser shows the ribbon once; nothing is stored, and with the switch off the page does
//       not ask /api/health/ready at all (a public page sends no extra request: IR-8's BR-8).
//   R2  on by the switch: with the server answering as staging (`test`), `?recording=on` leaves the address, no ribbon,
//       the switch kept after the answer and on a reload; the copy's own answer (`local`) keeps it too.
//   R3  off again by `?recording=off`: the ribbon is back once, the switch cleared.
//   R4  production refuses it: the server answering `production` (and a server with no clear answer) turns the switch
//       off and clears it, whether it came from the address or was already stored; the same copy restarted with
//       PLATFORM_ENVIRONMENT=production (every required setting made by this run, never a real key) refuses it end to end.
// Mutation (Done when): add "production" to RECORDING_PLACES in web/src/lib/demo-chrome.ts → R4 fails.
// US$0, no model call, live AI off, never :4400. Screenshots (git-ignored): product/screens/STAGING-RECORDING-CONFIG/.
// Starts and stops its own copy:
//   tsx --tsconfig api/tsconfig.json tests/check_staging_recording_config_browser.ts [name=stgrec] [port=4478]   (from studio/)
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";

const NAME = process.argv[2] ?? "stgrec", PORT = Number(process.argv[3] ?? 4478);
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const STUDIO = join(import.meta.dirname, ".."), BASE = `http://127.0.0.1:${PORT}`;
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "STAGING-RECORDING-CONFIG"); mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const iso = (action: string, args: string[] = []) => execFileSync("zsh", [join(STUDIO, "tools", "isolated.sh"), NAME, String(PORT), action, ...args], { cwd: STUDIO, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 300_000 });
const ready = async () => { for (let i = 0; i < 90; i++) { const s = await fetch(`${BASE}/api/health/ready`, { signal: AbortSignal.timeout(5_000) }).then((r) => r.status, () => 0); if (s === 200) return true; await new Promise((r) => setTimeout(r, 1_000)); } return false; };
const readTail = () => { try { return readFileSync(join(STUDIO, "var", `isolated-${NAME}`, "api.log"), "utf8").slice(-600); } catch { return ""; } };
const rand = (n: number) => randomBytes(n).toString("hex").slice(0, n);
/** Every setting a production configuration requires, made by this run (as check_ir1_recording_browser.ts). */
const production = () => Object.entries({
  PLATFORM_ENVIRONMENT: "production", PLATFORM_COGNITO_USER_POOL_ID: `ca-central-1_${rand(9)}`, PLATFORM_COGNITO_CLIENT_ID: rand(26),
  PLATFORM_STRIPE_SECRET_KEY: ["sk", "test", rand(32)].join("_"), PLATFORM_STRIPE_WEBHOOK_SECRET: ["whsec", rand(32)].join("_"),
  PLATFORM_SES_REGION: "ca-central-1", PLATFORM_SES_SENDER: "no-reply@sample.example", PLATFORM_BOLDSIGN_API_KEY: rand(40),
  PLATFORM_ZOOM_CLIENT_ID: rand(22), PLATFORM_ZOOM_CLIENT_SECRET: rand(32), PLATFORM_ZOOM_WEBHOOK_SECRET_TOKEN: rand(22),
  PLATFORM_SECRET_BOX_KEYS: `1:${randomBytes(32).toString("base64")}`, PLATFORM_SECRET_BOX_KEY_VERSION: "1",
  PLATFORM_FILES: "local",
}).map(([k, v]) => `${k}=${v}`);

/** How the server answers GET /api/health/ready for this browser: its own answer, as `environment`, or no answer. */
type Answer = "own" | "test" | "production" | "none";
async function browserAs(b: Browser, answer: Answer, stored = false) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-CA", colorScheme: "light", reducedMotion: "reduce" });
  if (stored) await ctx.addInitScript(() => { if (!sessionStorage.getItem("stgrec-init")) { localStorage.setItem("xr-demo-recording", "on"); sessionStorage.setItem("stgrec-init", "1"); } });
  if (answer === "none") await ctx.route("**/api/health/ready", (r) => r.abort());
  else if (answer !== "own") await ctx.route("**/api/health/ready", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "ok", environment: answer, failing: [], checks: {} }) }));
  return ctx;
}
/** A configuration page (/content) once the server has answered: the ribbon, the stored switch and the address. */
async function look(ctx: BrowserContext, query: string, shot: string, reload = false, expectAsk = true) {
  const p = await ctx.newPage(), errors: string[] = [];
  let asks = 0;
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("request", (r) => { if (r.url().endsWith("/api/health/ready")) asks++; });
  const asked = p.waitForEvent("requestfinished", { predicate: (r) => r.url().endsWith("/api/health/ready"), timeout: 30_000 }).then(() => true, () => false);
  const failed = p.waitForEvent("requestfailed", { predicate: (r) => r.url().endsWith("/api/health/ready"), timeout: 30_000 }).then(() => true, () => false);
  await p.goto(`${BASE}/content${query}`);
  const answered = expectAsk ? await Promise.race([asked, failed]) : false;
  if (reload) { const again = p.waitForEvent("requestfinished", { predicate: (r) => r.url().endsWith("/api/health/ready"), timeout: 30_000 }); await p.reload(); await again.catch(() => undefined); }
  await p.locator("header").first().waitFor({ timeout: 30_000 }).catch(() => undefined);
  await p.waitForTimeout(700);
  const r = await p.evaluate(() => ({ ribbons: document.querySelectorAll("[data-sample-ribbon]").length, stored: localStorage.getItem("xr-demo-recording"), search: location.search }));
  await p.screenshot({ path: join(SHOTS, `recording-${shot}-1440.png`) });
  await p.close();
  return { ...r, answered, asks, errors };
}
const shown = (r: { ribbons: number; stored: string | null }) => r.ribbons === 1 && r.stored === null;
const hidden = (r: { ribbons: number; stored: string | null; search: string }) => r.ribbons === 0 && r.stored === "on" && !/recording/.test(r.search);

let browser: Browser | null = null;
try {
  iso("start", ["--ttl", "30", "PLATFORM_IDENTITY=local", "AI_LIVE=off"]);
  ok("setup: the local copy answers /api/health/ready", await ready(), readTail());
  browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));

  // R1 off by default.
  { const ctx = await browserAs(browser, "test"); const r = await look(ctx, "", "staging-default", false, false); await ctx.close();
    ok("R1 off by default: on staging a fresh browser shows the Sample band once and stores no switch", shown(r), r);
    ok("R1 off by default: with the switch off the page never asks /api/health/ready (BR-8: no extra request)", r.asks === 0, r); }

  // R2 on by the switch; R3 off again by ?recording=off (the same browser).
  { const ctx = await browserAs(browser, "test");
    const on = await look(ctx, "?recording=on", "staging-on");
    ok("R2 on by the switch: on staging ?recording=on leaves the address, the Sample band is gone, the switch is kept after the server answered", hidden(on) && on.answered, on);
    const again = await look(ctx, "", "staging-on-reload", true);
    ok("R2 on by the switch: it holds on a new page and a reload (this browser)", hidden(again), again);
    const off = await look(ctx, "?recording=off", "staging-off", false, false);
    ok("R3 off by ?recording=off: the Sample band is back once, the switch cleared, the address clean", shown(off) && !/recording/.test(off.search), off);
    await ctx.close(); }
  { const ctx = await browserAs(browser, "own"); const r = await look(ctx, "?recording=on", "local-on"); await ctx.close();
    ok("R2 on by the switch: a local copy's own answer (`local`) keeps it too", hidden(r), r); }

  // R4 production refuses it.
  { const ctx = await browserAs(browser, "production"); const r = await look(ctx, "?recording=on", "production-switch"); await ctx.close();
    ok("R4 production refuses: ?recording=on on a server answering `production` leaves the Sample band shown and nothing stored", shown(r) && r.answered && !/recording/.test(r.search), r); }
  { const ctx = await browserAs(browser, "production", true); const r = await look(ctx, "", "production-stored"); await ctx.close();
    ok("R4 production refuses: a switch already stored in the browser is cleared once the server answers `production`", shown(r), r); }
  { const ctx = await browserAs(browser, "none"); const r = await look(ctx, "?recording=on", "no-answer"); await ctx.close();
    ok("R4 fail closed: with no answer from /api/health/ready the switch is refused too", shown(r), r); }

  // R4 end to end: the same copy as a production configuration.
  iso("restart", ["--ttl", "30", "AI_LIVE=off", ...production()]);
  const env = await (async () => { await ready(); return fetch(`${BASE}/api/health/ready`).then((r) => r.json(), () => null) as Promise<{ environment?: string } | null>; })();
  ok("setup: the copy restarted as production answers environment `production`", env?.environment === "production", env ?? readTail());
  { const ctx = await browserAs(browser, "own"); const r = await look(ctx, "?recording=on", "production-copy"); await ctx.close();
    ok("R4 production refuses (a real production configuration): ?recording=on stores nothing and the Sample band stays", shown(r) && r.answered, r); }
} catch (e) {
  ok("the run finished without an exception", false, String(e));
} finally {
  await browser?.close().catch(() => undefined);
  try { iso("stop"); } catch { /* already stopped */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
