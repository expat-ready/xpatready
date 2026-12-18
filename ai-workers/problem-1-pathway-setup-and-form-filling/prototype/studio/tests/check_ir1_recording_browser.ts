// IR-1 (second track; design/second-track-IR-rows-2026-12-07.md "IR-1 · Demo-recording mode" and "IR-1 widened"):
// demo-recording mode, walked in a real browser at 1440 px on one isolated copy.
//   1. Local, recording off (the control): the Content area shows the Prototype pill, the "Simulated people…" box and
//      the Demo menu; the staff sign-in card shows its "Local stand-in" block; the case page shows "Acting as".
//   2. Local, `?recording=on`: the address loses the word at once; screens 8 (the case list and the family case's page),
//      9 (the client's questionnaire, reached by the officer's own hand-off button, toast included) and 10 (the case
//      page's Submission to IRCC section) show none of the demo chrome strings (CHROME below); the Content area shows no
//      pill, box or Demo menu; the sign-in card shows no "Local stand-in". The hand-off still moves the film to the client.
//   3. `?recording=off`: all of it is back.
//   IR-1c (founder via the desk, 16 Dec 06:12 IST; Lead 4): with recording on, no "Sample data" ribbon
//      ([data-sample-ribbon]) on a configuration page (the Content area), a firm page (the signed-in staff frame) and a
//      client page (the client's questionnaire), its CSS variable cleared and the header at the very top (no empty gap);
//      off (1 and 3), the ribbon is there once and pushes the header down (the control).
//   4. The same copy restarted with PLATFORM_ENVIRONMENT=production (every required setting made by this run, never a
//      real key), recording off: no pill, no box, no "Local stand-in" (IR-1 widened).
// Loads the finished story (reset first) on its own copy. US$0, no model call, never :4400. Screenshots (git-ignored):
// product/screens/IR-1/screenshots/. Starts and stops its own copy:
//   tsx --tsconfig api/tsconfig.json tests/check_ir1_recording_browser.ts [name=ir1rec] [port=4479]   (from studio/)
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";

const NAME = process.argv[2] ?? "ir1rec", PORT = Number(process.argv[3] ?? 4479);
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const STUDIO = join(import.meta.dirname, ".."), BASE = `http://127.0.0.1:${PORT}`;
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "IR-1", "screenshots"); mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const iso = (action: string, args: string[] = []) => execFileSync("zsh", [join(STUDIO, "tools", "isolated.sh"), NAME, String(PORT), action, ...args], { cwd: STUDIO, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 300_000 });
const ready = async () => { for (let i = 0; i < 90; i++) { const s = await fetch(`${BASE}/api/health/ready`, { signal: AbortSignal.timeout(5_000) }).then((r) => r.status, () => 0); if (s === 200) return true; await new Promise((r) => setTimeout(r, 1_000)); } return false; };
const rand = (n: number) => randomBytes(n).toString("hex").slice(0, n);
function readTail() { try { return readFileSync(join(STUDIO, "var", `isolated-${NAME}`, "api.log"), "utf8").slice(-600); } catch { return ""; } }
const call = async (method: string, path: string, body?: unknown, actor = "user-A") => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "x-actor": actor, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) as Record<string, any> | null }; // eslint-disable-line @typescript-eslint/no-explicit-any -- route answers read loosely, as the other API checks do
};
/** Every setting a production configuration requires, made by this run (as check_demo_menu_browser.ts). */
const production = () => Object.entries({
  PLATFORM_ENVIRONMENT: "production", PLATFORM_COGNITO_USER_POOL_ID: `ca-central-1_${rand(9)}`, PLATFORM_COGNITO_CLIENT_ID: rand(26),
  PLATFORM_STRIPE_SECRET_KEY: ["sk", "test", rand(32)].join("_"), PLATFORM_STRIPE_WEBHOOK_SECRET: ["whsec", rand(32)].join("_"),
  PLATFORM_SES_REGION: "ca-central-1", PLATFORM_SES_SENDER: "no-reply@sample.example", PLATFORM_BOLDSIGN_API_KEY: rand(40),
  PLATFORM_ZOOM_CLIENT_ID: rand(22), PLATFORM_ZOOM_CLIENT_SECRET: rand(32), PLATFORM_ZOOM_WEBHOOK_SECRET_TOKEN: rand(22),
  PLATFORM_SECRET_BOX_KEYS: `1:${randomBytes(32).toString("base64")}`, PLATFORM_SECRET_BOX_KEY_VERSION: "1",
  PLATFORM_FILES: "local",
}).map(([k, v]) => `${k}=${v}`);

/** The demo chrome strings the brief names (IR-1): none may show on screens 8-10 with recording on. */
const CHROME: [string, RegExp][] = [
  ["Acting as", /Acting as/], ["Simulated", /\bSimulated\b/], ["(simulated)", /\(simulated\)/i], ["Prototype pill", /Prototype · demo workspace/],
  ["Simulated people box", /Simulated people|Not production/], ["Stand-in chip", /Stand-in/], ["(as …) suffix", /\(as [A-Z][^)]*\)/],
  ["Release 1 screens box", /Release 1 screens/],   // Lead 56's addition (FD-8's viewer-visible part)
];
const chromeIn = (text: string) => CHROME.filter(([, re]) => re.test(text)).map(([w]) => w);
/** The page's visible words, the toast region included (the notice lives outside the routes). */
const words = (p: Page) => p.evaluate(() => document.body.innerText);
/** IR-1c: the Sample data ribbon on this page — how many, its CSS variable and the frame header's top edge (px). */
const ribbonOf = (p: Page) => p.evaluate(() => {
  const head = document.querySelector("header[data-app-name]") ?? document.querySelector("header");
  return { ribbons: document.querySelectorAll("[data-sample-ribbon]").length, cssVar: document.documentElement.style.getPropertyValue("--sample-ribbon-h"), headTop: head ? Math.round(head.getBoundingClientRect().top) : -1 };
});
type Ribbon = Awaited<ReturnType<typeof ribbonOf>>;
/** IR-1c, recording on: no ribbon, its variable cleared, the header at the very top. */
const noRibbon = (r: Ribbon) => r.ribbons === 0 && r.cssVar === "" && r.headTop === 0;
/** IR-1c, recording off (the control): one ribbon, and the header sits below it. */
const oneRibbon = (r: Ribbon) => r.ribbons === 1 && r.headTop > 0;
const settle = (p: Page) => p.waitForResponse((r) => r.url().endsWith("/api/demo/status"), { timeout: 30_000 }).then((r) => r.status(), () => -1);

/** The Content area at "/content" (IR-12: "/" is the front door now): the pill, the box, the Demo menu. */
async function content(ctx: BrowserContext, shot: string, query = "") {
  const p = await ctx.newPage(), errors: string[] = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  const status = settle(p);
  await p.goto(`${BASE}/content${query}`);
  // STRAY-SIGNIN-GATE: off a local copy (the 404 signal, production) Content asks for the firm sign-in first, in the firm's
  // frame: the page has drawn once either shows.
  const header = await p.getByRole("link", { name: "Content home" }).or(p.locator("[data-sign-in-card]")).first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const answered = await status;
  await p.waitForTimeout(700);
  const text = await words(p);
  const r = { header, answered, url: p.url(), ribbon: await ribbonOf(p), picker: await p.locator("[data-person-picker]").count(), acting: /Acting as/.test(text), pill: /Prototype · demo workspace/.test(text), box: await p.locator("[data-demo-footer]").count(), demoMenu: await p.getByRole("button", { name: /^Demo/ }).count(), errors };
  await p.screenshot({ path: join(SHOTS, `ir1-content-${shot}-1440.png`) });
  await p.close();
  return r;
}
/** The staff sign-in card, signed out (My account): its "Local stand-in" block. */
async function signInCard(ctx: BrowserContext, shot: string) {
  const p = await ctx.newPage();
  const status = settle(p);
  await p.goto(`${BASE}/account`);
  const card = await p.locator("[data-sign-in-card]").first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const answered = await status;
  await p.waitForTimeout(700);
  const r = { card, answered, block: await p.locator("[data-stand-in-sign-in]").count(), words: /Local stand-in/.test(await words(p)) };
  await p.screenshot({ path: join(SHOTS, `ir1-sign-in-${shot}-1440.png`) });
  await p.close();
  return r;
}

/** The signed-in staff frame (My account's left menu, the Sample firm's Owner, local sign-in): Acting as, the Release 1
 *  screens box and the demo chrome strings; the Work group must still show (real navigation, BK-384). */
async function staffFrame(ctx: BrowserContext, token: string, shot: string, query = "") {
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage();
  const status = settle(p);
  await p.goto(`${BASE}/account${query}`);
  const work = await p.getByRole("navigation", { name: "Work", exact: true }).waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const answered = await status;
  await p.waitForTimeout(700);
  const r = { work, answered, ribbon: await ribbonOf(p), chrome: chromeIn(await words(p)), demoNav: await p.getByRole("navigation", { name: "Demo", exact: true }).count() };
  await p.screenshot({ path: join(SHOTS, `ir1-staff-${shot}-1440.png`) });
  await p.close();
  return r;
}

let browser: Browser | null = null;
try {
  iso("start", ["--ttl", "40", "PLATFORM_IDENTITY=local", "AI_LIVE=off"]);
  ok("setup: the local copy answers /api/health/ready", await ready(), readTail());

  // The finished story (screens 8-10 of the audit are its family case).
  const reset = await call("POST", "/demo/reset", { confirm: "RESET" });
  const started = await call("POST", "/demo/checkpoints/finished-story", { confirm: "RESET" });
  let story: Record<string, any> | null = null; // eslint-disable-line @typescript-eslint/no-explicit-any -- the job's answer read loosely
  for (const until = Date.now() + 900_000; Date.now() < until;) {
    await new Promise((res) => setTimeout(res, 3000));
    story = (await call("GET", "/demo/status")).body?.story ?? null;
    if (story?.state !== "running") break;
  }
  const caseId: string | null = story?.cases?.family ?? null;
  ok("setup: the demo resets and the finished story loads its family case", reset.status < 300 && started.status === 202 && story?.state === "done" && !!caseId, [reset.status, started.status, story?.state, story?.error]);

  const signIn = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId: "user-T", secondStep: true }) }).then((r) => r.json() as Promise<{ token?: string }>, () => ({} as { token?: string }));
  ok("setup: a staff member signs in locally (the Sample firm)", !!signIn.token);
  browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  const fresh = () => browser!.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-CA", colorScheme: "light", reducedMotion: "reduce" });

  /** Screens 8-10 as the case officer: the list, the case page (its Submission section), then the officer's own hand-off
   *  to the client, landing on the client's questionnaire. Returns the chrome found on each. */
  async function walk(ctx: BrowserContext, shot: string) {
    const p = await ctx.newPage(), errors: string[] = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    await p.goto(`${BASE}/sign-in`); await p.evaluate(() => localStorage.setItem("xr-actor", "user-O"));
    await p.goto(`${BASE}/cases`);
    await p.locator("table").first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(800);
    const list = chromeIn(await words(p));
    await p.screenshot({ path: join(SHOTS, `ir1-s8-cases-${shot}-1440.png`) });
    // UI-9 (UI-SHELL-POLISH §11.3): the case page's sections are tabs; the case page is read on Overview, Submission on its tab.
    await p.goto(`${BASE}/cases/${caseId}`);
    await p.locator("#overview").waitFor({ timeout: 60_000 }); await p.waitForTimeout(800);
    const casePage = chromeIn(await words(p));
    await p.screenshot({ path: join(SHOTS, `ir1-s8-case-${shot}-1440.png`) });
    await p.locator("[data-case-tab=submission]").click();
    await p.locator("[data-submission] [data-submission-group]").first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(800);
    await p.locator("[data-submission]").scrollIntoViewIfNeeded();
    const submission = chromeIn(await p.locator("[data-submission]").innerText());
    await p.screenshot({ path: join(SHOTS, `ir1-s10-submission-${shot}-1440.png`) });
    await p.locator("[data-case-tab=overview]").click(); await p.locator("#overview").waitFor({ timeout: 30_000 });
    // The officer's hand-off to the case's client (Client A or B, lib/simulated-people.ts).
    const hand = p.locator(`[data-handoff-to="user-P"] [data-handoff-button], [data-handoff-to="user-Q"] [data-handoff-button]`).first();
    const client = (await hand.count()) ? await hand.evaluate((e) => e.closest("[data-handoff-to]")?.getAttribute("data-handoff-to") ?? null) : null;
    const handWords = (await hand.count()) ? (await hand.innerText()).trim() : "";
    let questionnaire: string[], arrived: boolean, qRibbon: Ribbon;
    let via = "hand-off";
    if (!handWords) {   // the finished story may show no hand-off now: the client opens the questionnaire as Client A
      via = "address";
      await p.evaluate(() => localStorage.setItem("xr-actor", "user-P"));
      await p.goto(`${BASE}/cases/${caseId}/questionnaire`);
    } else {
      await hand.click();
      // The "Now: …" notice shows on the change and lives 4.5 s: read it now (up to 2 s for it to appear; none while recording).
      await p.locator("[data-toaster] p").first().waitFor({ timeout: 2_000 }).catch(() => undefined);
    }
    const toast = (await p.locator("[data-toaster] p").allInnerTexts().catch(() => [])).join(" | ");
    {
      arrived = await p.waitForURL(/\/questionnaire/, { timeout: 30_000 }).then(() => true, () => false);
      await p.getByText(/parts done/).first().waitFor({ timeout: 60_000 }).catch(() => undefined);
      questionnaire = chromeIn(await words(p));
      qRibbon = await ribbonOf(p);
      await p.screenshot({ path: join(SHOTS, `ir1-s9-questionnaire-${shot}-1440.png`) });
    }
    const actor = await p.evaluate(() => localStorage.getItem("xr-actor"));
    await p.close();
    return { via, list, casePage, submission, handWords, client, arrived, questionnaire, qRibbon, toast, actor, errors };
  }

  // 1. Local, recording off: the control.
  const ctxOff = await fresh();
  const c1 = await content(ctxOff, "local-off");
  ok("IR-1 pass (local, off): the Content area shows the Prototype pill, the Simulated people box, the Demo menu and the person picker", c1.header && c1.answered === 200 && c1.pill && c1.box === 1 && c1.demoMenu === 1 && c1.picker === 1 && !c1.errors.length, c1);
  const s1 = await signInCard(ctxOff, "local-off");
  ok("IR-1 pass (local, off): the staff sign-in card shows its Local stand-in block", s1.card && s1.answered === 200 && s1.block === 1 && s1.words, s1);
  const f1 = await staffFrame(await fresh(), signIn.token ?? "", "local-off");
  ok("IR-1 pass (local, off): the signed-in staff frame shows its Work group and its Demo group", f1.work && f1.answered === 200 && f1.demoNav === 1, f1);
  ok("IR-1c pass (local, off): the Content area shows the Sample data ribbon once, the header below it (the control)", oneRibbon(c1.ribbon), c1.ribbon);
  ok("IR-1c pass (local, off): the signed-in staff frame shows the Sample data ribbon once, the header below it (the control)", oneRibbon(f1.ribbon), f1.ribbon);
  const w1 = await walk(ctxOff, "off");
  ok("IR-1c pass (local, off): the client's questionnaire shows the Sample data ribbon once (the control)", oneRibbon(w1.qRibbon), w1.qRibbon);
  ok("IR-1 pass (local, off): the case page shows the demo chrome (Acting as, Simulated)", w1.casePage.includes("Acting as") && w1.casePage.includes("Simulated"), w1);
  ok("IR-1 pass (local, off): the hand-off's \"Now: … (simulated)\" notice is read by the walk (so the recording-on read is real)", /Now: .*\(simulated\)/.test(w1.toast), w1.toast);
  await ctxOff.close();

  // 2. Local, recording on.
  const ctxOn = await fresh();
  const c2 = await content(ctxOn, "local-on", "?recording=on");
  ok("IR-1 pass (recording on): the address loses ?recording=on at once", !/recording=/.test(c2.url), c2.url);
  ok("IR-1 fail (recording on): the Content area shows no pill, no Simulated people box, no Demo menu and no person picker", c2.header && c2.answered === 200 && !c2.pill && c2.box === 0 && c2.demoMenu === 0 && c2.picker === 0 && !c2.acting && !c2.errors.length, c2);
  ok("IR-1c fail (recording on, configuration page): the Content area shows no Sample data ribbon and leaves no gap above its header", noRibbon(c2.ribbon), c2.ribbon);
  const s2 = await signInCard(ctxOn, "local-on");
  ok("IR-1 fail (recording on): the staff sign-in card shows no Local stand-in block", s2.card && s2.block === 0 && !s2.words, s2);
  const f2ctx = await fresh();
  const f2 = await staffFrame(f2ctx, signIn.token ?? "", "local-on", "?recording=on");
  ok("IR-1 fail (recording on): the signed-in staff frame shows none of the demo chrome strings (Acting as, Release 1 screens included) and no Demo group; its Work group stays", f2.work && f2.chrome.length === 0 && f2.demoNav === 0, f2);
  ok("IR-1c fail (recording on, firm page): the signed-in staff frame shows no Sample data ribbon and leaves no gap above its header", noRibbon(f2.ribbon), f2.ribbon);
  await f2ctx.close();
  const w2 = await walk(ctxOn, "on");
  ok("IR-1 fail (recording on, screen 8): the case list shows none of the demo chrome strings", w2.list.length === 0, w2.list);
  ok("IR-1 fail (recording on, screen 8): the family case's page shows none of the demo chrome strings", w2.casePage.length === 0, w2.casePage);
  ok("IR-1 fail (recording on, screen 10): the Submission to IRCC section shows none of the demo chrome strings", w2.submission.length === 0, w2.submission);
  ok(`IR-1 pass (recording on): the client's questionnaire is reached (by ${w2.via}) as the client${w2.handWords ? ", the hand-off's words without (simulated)" : ""}`, w2.arrived && !!w2.handWords && !/simulated/i.test(w2.handWords) && w2.actor === w2.client, { via: w2.via, hand: w2.handWords, arrived: w2.arrived, actor: w2.actor, client: w2.client });
  ok("IR-1 fail (recording on, screen 9): the client's questionnaire (toast included) shows none of the demo chrome strings", w2.arrived && w2.questionnaire.length === 0 && !/simulated/i.test(w2.toast), { found: w2.questionnaire, toast: w2.toast });
  ok("IR-1c fail (recording on, client page): the client's questionnaire shows no Sample data ribbon and leaves no gap above its header", w2.arrived && noRibbon(w2.qRibbon), w2.qRibbon);
  ok("IR-1 pass (recording on): no script error on the walk", w2.errors.length === 0, w2.errors);

  // IR-1c: the switch flipped while a page is open (another tab, the storage event): the open page drops the ribbon and
  // clears its CSS variable (panels pinned under the header use it), then gets both back when the switch goes off.
  const ctxFlip = await fresh();
  const open = await ctxFlip.newPage(), other = await ctxFlip.newPage();
  await open.goto(`${BASE}/content`); await open.getByRole("link", { name: "Content home" }).first().waitFor({ timeout: 30_000 });
  await open.locator("[data-sample-ribbon]").waitFor({ timeout: 10_000 }).catch(() => undefined);
  const flipBefore = await ribbonOf(open);
  await other.goto(`${BASE}/content?recording=on`);
  const flipOn = await open.waitForFunction(() => !document.querySelector("[data-sample-ribbon]"), undefined, { timeout: 10_000 }).then(() => ribbonOf(open), () => ribbonOf(open));
  await other.goto(`${BASE}/content?recording=off`);
  const flipOff = await open.waitForFunction(() => !!document.querySelector("[data-sample-ribbon]") && document.documentElement.style.getPropertyValue("--sample-ribbon-h") !== "", undefined, { timeout: 10_000 }).then(() => ribbonOf(open), () => ribbonOf(open));
  ok("IR-1c pass (switch flipped on an open page): the ribbon and its variable are there before", oneRibbon(flipBefore) && flipBefore.cssVar !== "", flipBefore);
  ok("IR-1c fail (switch flipped on, open page): the ribbon goes, its variable is cleared and the header moves to the top", noRibbon(flipOn), flipOn);
  ok("IR-1c pass (switch flipped off, open page): the ribbon and its variable come back", oneRibbon(flipOff) && flipOff.cssVar !== "", flipOff);
  await ctxFlip.close();

  // 3. `?recording=off`: all of it is back, in the same browser.
  const c3 = await content(ctxOn, "local-back", "?recording=off");
  ok("IR-1 pass (recording off again): the pill, the box and the Demo menu are back; the address loses the word", c3.pill && c3.box === 1 && c3.demoMenu === 1 && !/recording=/.test(c3.url), c3);
  ok("IR-1c pass (recording off again): the Sample data ribbon is back, once, the header below it", oneRibbon(c3.ribbon), c3.ribbon);
  const s3 = await signInCard(ctxOn, "local-back");
  ok("IR-1 pass (recording off again): the Local stand-in block is back", s3.block === 1, s3);
  const w3 = await walk(ctxOn, "back");
  ok("IR-1 pass (recording off again): the case page shows Acting as again", w3.casePage.includes("Acting as"), w3.casePage);
  await ctxOn.close();

  // 4. Production, the same copy, recording off: the three are gone (IR-1 widened).
  await browser.close(); browser = null;
  iso("restart", ["--ttl", "20", ...production()]);
  ok("setup: the same copy restarts with PLATFORM_ENVIRONMENT=production and answers /api/health/ready", await ready(), readTail());
  browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  const ctxProd = await fresh();
  const c4 = await content(ctxProd, "production");
  ok("IR-1 fail (production, recording off): the Content area shows no Prototype pill, no Simulated people box and no person picker (Acting as)", c4.header && c4.answered === 404 && !c4.pill && c4.box === 0 && c4.picker === 0 && !c4.acting, c4);
  const s4 = await signInCard(ctxProd, "production");
  ok("IR-1 fail (production, recording off): the staff sign-in card shows no Local stand-in block", s4.card && s4.answered === 404 && s4.block === 0 && !s4.words, s4);
} catch (e) {
  fail++; console.log(`FAIL  IR-1: the check stopped — ${String((e as Error).stack ?? e).slice(0, 1200)}`);
} finally {
  try { await browser?.close(); } catch { /* closed */ }
  try { iso("stop"); } catch { /* the copy stops itself by its ttl */ }
}
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
