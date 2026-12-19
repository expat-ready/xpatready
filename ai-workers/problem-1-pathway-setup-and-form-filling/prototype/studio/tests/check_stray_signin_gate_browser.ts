// STRAY-SIGNIN-GATE (R1.80; QA-1340, QA-1341, Major, film path): off a local copy the case workspace and every Content
// address need a firm sign-in. One isolated copy (PLATFORM_IDENTITY=local, so the card's email-and-password door works),
// walked in a browser at 1440 px; "run as staging" is the browser seeing the off-local signal, GET /api/demo/status
// answering 404 (as check_demo_menu_browser.ts step 2: the web's only signal; the server's own refusal off local is
// check_ij3_no_actor_header.ts's):
//   G1  staging, signed out: each address of QA-1340 (the case area) and QA-1341 (Content: its 15 routes, each with a trailing slash)
//       lands on the firm's sign-in card at the same address, with its line ("Sign in to open Cases", "… Content"); no
//       simulated person, no "Acting as", nothing stored as xr-actor. Fail side on main: the old demo frame. The same for
//       /cases and /content when the status answers 503, 502 or 500 (review I1: a server error is never a local copy), or
//       anything that is not our API's JSON: a 403 HTML page, a 429, a 200 HTML page, a 204 (break m1, review N3).
//   G2  staging: signed in on that card at a case address (email, password, authenticator set-up), the same address opens
//       in the firm's frame (the signed-in person's name, no picker).
//   G3  staging: signed in on that card at /content (the code step), /content stays and shows the firm's frame with
//       "Content is not one of your firm's pages" and "Go to your home".
//   G4  staging, the firm's Owner signed in (G3's tab, each load restoring the session): every Content address opens in
//       the firm's frame (their name), never the configurator as the simulated Configuration author.
//   G6  (break M1) staging: Sign out on a case page, the server slow to answer, never shows the simulated case area or
//       stores a simulated person; the front door `/` follows (SIGNIN-LANDING, R1.80; was the card at the same address).
//   G7  (break M2) staging: a session ended by a sign-in elsewhere keeps the open case area (no gate card in its place).
//   G8  (Lead 8 on #7491: desk 3 saw "Simulated people work only on a local copy" in the Open a case dialog on staging)
//       staging, with the browser's API answering as the server does off a local copy (core.ts refuseActorHeader: a
//       call naming a simulated person, x-actor, with no staff session is 401 ACTOR_HEADER_REFUSED with that text):
//       signed out, /cases, /cases?open=<id> (the dialog's own address), /cases/clients/<key>, /clients and
//       /clients/<id> show the firm's sign-in card and never that text; signed in (G2's tab), /cases › Open a case and
//       /cases/clients/<key> › Open a case for … open their dialogs, and /clients (› a client's New case panel, when the
//       copy holds a client) shows no such text. G1 and G4 also never show it.
//   G5  the Local copy is unchanged: signed out, /cases is the simulated case area (the person picker) and /content the
//       Content area ("Content home"), with no sign-in card.
// US$0, no model call, never :4400. Starts and stops its own copy:
//   tsx --tsconfig api/tsconfig.json tests/check_stray_signin_gate_browser.ts [name=signingate] [port=4583]   (from studio/)
import { execFileSync } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { signOutViaUserMenu } = shell;

const NAME = process.argv[2] ?? "signingate", PORT = Number(process.argv[3] ?? 4583);
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const STUDIO = join(import.meta.dirname, ".."), BASE = `http://127.0.0.1:${PORT}`;
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "STRAY-SIGNIN-GATE", "screenshots"); mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const iso = (action: string, args: string[] = []) => execFileSync("zsh", [join(STUDIO, "tools", "isolated.sh"), NAME, String(PORT), action, ...args], { cwd: STUDIO, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 600_000 });
const ready = async () => { for (let i = 0; i < 90; i++) { const s = await fetch(`${BASE}/api/health/ready`, { signal: AbortSignal.timeout(5_000) }).then((r) => r.status, () => 0); if (s === 200) return true; await new Promise((r) => setTimeout(r, 1_000)); } return false; };
function readTail() { try { return readFileSync(join(STUDIO, "var", `isolated-${NAME}`, "api.log"), "utf8").slice(-600); } catch { return ""; } }

// Pinned from api/src/platform/identity/session/sign-in.ts (the stand-in's Sample password), as check_pf4bs_signin_page_browser.ts.
const LOCAL_SAMPLE_PASSWORD = "Sample-pass-01";
/** RFC 6238 (SHA-1, 30-second steps, 6 digits), written from the RFC. */
function totp(secret: Buffer, at: number): string {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(at));
  const h = createHmac("sha1", secret).update(c).digest(), o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
function unbase32(s: string): Buffer {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, v = 0; const out: number[] = [];
  for (const ch of s.replace(/[\s=]/g, "").toUpperCase()) { v = (v << 5) | A.indexOf(ch); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(out);
}
const step = () => Math.floor(Date.now() / 30_000);

// QA-1340's and QA-1341's addresses (reports/2026-12-16-explore-stray-addresses.md §4 areas 1 and 3). The case id is a
// well-formed id this copy does not hold: the gate stands before the case routes, so a real case's address is gated alike.
const CASE = randomUUID();
const CASES = ["/cases", "/cases/", "/Cases", "/cases/clients", `/cases/${CASE}`, `/cases/${CASE}/eligibility`, `/cases/${CASE}/review`, `/cases/${CASE}/questionnaire`];
const CONTENT_ROUTES = ["/content", "/review", "/release", "/releases", "/structure", "/start", "/library/fields", "/library/sections", "/library/documents", "/library/forms", "/library/checks", "/library/rules", "/ai", "/activity", "/review/proposals"];
const CONTENT = CONTENT_ROUTES.flatMap((a) => [a, `${a}/`]);

/** G8: the server's own refusal off a local copy (api/src/core.ts ConfigReadGuard + refuseActorHeader), answered in the
 *  browser so "run as staging" also refuses a simulated person's calls, as staging's API does. */
const REFUSAL = "Simulated people work only on a local copy. Sign in as yourself, then try again.";
const CASE_SIDE = /^\/api\/(runtime(\/|$)|releases\/?$|activity\/?$)/i;
const NOT_STUDIO = /^\/api\/(platform|front-office|system|portal|link|health|public|hooks|demo)(\/|$)/i;
const OWN_GUARD = /^\/api\/(platform|front-office|system|portal)(\/|$)/i;
// Review N1: three edges differ from core.ts, none weakening a check: a /api/runtime/* route declaring permission keys
// (the platform guard's, core.ts) and a Bearer call (403 link-only there) are refused here too, and the own-guard paths
// match in any letter case.
function refusedOffLocal(path: string, h: Record<string, string>): boolean {
  if (!/^\/api(\/|$)/i.test(path) || OWN_GUARD.test(path) || h["x-actor"] === undefined || /^\/api\/(link|health)(\/|$)/i.test(path)) return false;
  if (CASE_SIDE.test(path) && h["x-staff-session"] !== undefined) return false;
  const studio = !NOT_STUDIO.test(path) && !CASE_SIDE.test(path);
  if ((h["x-system-session"] !== undefined || h["x-staff-session"] !== undefined) && studio) return false;
  return true;
}
const refusedText = (t: string) => /Simulated people work only on a local copy/.test(t);
const words = (p: Page) => p.locator("body").innerText().catch(() => "");
/** An element's text, or "" at once when it is not there (innerText alone would wait for it). */
const textOf = async (p: Page, sel: string) => ((await p.locator(sel).count()) ? (await p.locator(sel).first().innerText().catch(() => "")).trim() : "");
/** What an address shows once it has drawn: the gate's card or the firm frame's page, or the old frame's picker. */
async function look(p: Page, address: string) {
  await p.goto(`${BASE}${address}`);
  // Lead 7 on #7491: a wait fails loudly: `drawn` is false when nothing drew in time, and every caller asserts it.
  const drawn = await p.locator("[data-sign-in-card], [data-gate-content], [data-person-picker], [data-staff-name]").first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
  await p.waitForTimeout(300);
  const text = await words(p);
  return {
    address, drawn, path: new URL(p.url()).pathname, card: await p.locator("[data-sign-in-card]").count(),
    goal: await textOf(p, "[data-sign-in-goal]"),
    refused: refusedText(text),
    picker: await p.locator("[data-person-picker]").count(), acting: /Acting as/.test(text), simulated: /\(simulated\)|Simulated/.test(text),
    stored: await p.evaluate(() => localStorage.getItem("xr-actor")), staffName: await textOf(p, "[data-staff-name]"),
    gateContent: await p.locator("[data-gate-content]").count(), contentHome: await p.getByRole("link", { name: "Content home" }).count(),
  };
}
async function typePassword(p: Page, email: string) {
  await p.getByLabel("Email", { exact: true }).fill(email); await p.getByLabel("Password", { exact: true }).fill(LOCAL_SAMPLE_PASSWORD);
  await p.getByRole("button", { name: "Next", exact: true }).click();
}

let browser: Browser | null = null;
try {
  iso("start", ["--ttl", "30", "PLATFORM_IDENTITY=local", "AI_LIVE=off"]);
  ok("setup: the copy answers /api/health/ready", await ready(), readTail());
  browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  const fresh = () => browser!.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-CA", deviceScaleFactor: 1 });
  /** "Run as staging": the browser sees /api/demo/status answer 404, as off a local copy. */
  // G8: every other /api call answered as staging's server would (a refused one never reaches this copy's local API).
  const refusedCalls: string[] = [];
  const staging = async () => {
    const c = await fresh();
    await c.route("**/api/**", (r) => {
      const u = new URL(r.request().url());
      if (!refusedOffLocal(u.pathname, r.request().headers())) return r.fallback();
      refusedCalls.push(`${r.request().method()} ${u.pathname}`);
      return r.fulfill({ status: 401, contentType: "application/problem+json", body: JSON.stringify({ type: "https://expatready.local/problems/actor-header-refused", title: "Sign in first", status: 401, code: "ACTOR_HEADER_REFUSED", detail: REFUSAL }) });
    });
    await c.route("**/api/demo/status", (r) => r.fulfill({ status: 404, body: "" }));
    return c;
  };
  const signIn = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId: "user-R", secondStep: true }) }).then((r) => r.json() as Promise<{ token?: string }>, () => ({} as { token?: string }));
  const me = signIn.token ? await fetch(`${BASE}/api/platform/me`, { headers: { authorization: `Bearer ${signIn.token}` } }).then((r) => r.json() as Promise<{ email?: string; roles?: string[] }>) : {};
  const OWNER = me.email ?? "";
  ok("setup: the Sample firm's Owner signs in locally (their email read back)", !!OWNER && (me.roles ?? []).includes("OWNER"), me);

  // G1: staging, signed out.
  {
    const ctx = await staging(), p = await ctx.newPage();
    for (const [list, goal] of [[CASES, "Cases"], [CONTENT, "Content"]] as const) {
      for (const a of list) {
        const r = await look(p, a);
        ok(`G1 (staging, signed out) ${a}: the firm's sign-in card at the same address, "Sign in to open ${goal}", no simulated person`,
          r.drawn && r.card === 1 && r.goal === `Sign in to open ${goal}` && r.path === a && !r.refused && r.picker === 0 && !r.acting && !r.simulated && r.stored === null && r.contentHome === 0, r);
        if (a === "/cases" || a === "/content") await p.screenshot({ path: join(SHOTS, `g1-${goal.toLowerCase()}-signed-out-1440.png`), fullPage: true });
      }
    }
    // G8 signed out: the Open a case dialog's own address, and the clients tab beside the cases.
    for (const a of ["/cases?open=" + randomUUID(), "/cases/clients/user-P", "/clients", `/clients/${randomUUID()}`]) {
      const r = await look(p, a);
      ok(`G8 (staging, signed out) ${a}: the firm's sign-in card, never "Simulated people work only on a local copy", no simulated person`,
        r.drawn && r.card === 1 && !r.refused && r.picker === 0 && !r.acting && !r.simulated && r.stored === null, { ...r, refusedCalls: refusedCalls.slice(-5) });
    }
    await ctx.close();
    // Review I1: a server error on the status (a 503 while it warms up or is in maintenance, a 502 from a proxy) is not a
    // local copy either: the card, never the simulated frame.
    // Break m1 (review N3): an answer that is not our API's JSON (a firewall's 403 page, a rate limiter's 429, a 200 HTML
    // page, an empty 204) is not a local copy either.
    const answers: { status: number; contentType?: string; body: string }[] = [{ status: 503, body: "" }, { status: 502, body: "" }, { status: 500, body: "" },
      { status: 403, contentType: "text/html", body: "<html><body>Request blocked</body></html>" }, { status: 429, body: "" },
      { status: 200, contentType: "text/html", body: "<!doctype html><title>x</title>" }, { status: 204, body: "" }];
    for (const { status, contentType, body } of answers) {
      const c = await fresh(); await c.route("**/api/demo/status", (r) => r.fulfill({ status, contentType, body }));
      const q = await c.newPage();
      for (const [a, goal] of [["/cases", "Cases"], ["/content", "Content"]] as const) {
        const r = await look(q, a);
        ok(`G1 (the demo status answers ${status}${contentType ? ` ${contentType}` : ""}, signed out) ${a}: the firm's sign-in card, "Sign in to open ${goal}", no simulated person`,
          r.drawn && r.card === 1 && r.goal === `Sign in to open ${goal}` && r.picker === 0 && !r.acting && !r.simulated && r.stored === null, r);
      }
      await c.close();
    }
  }

  // G2: staging, sign in on the card at a case address (first sign-in: authenticator set-up).
  let secret: Buffer | null = null, used = 0, g2: { close: () => Promise<void>; p: Page } | null = null;
  {
    // ELIG-OFF-CASE (P-1095 (3)): was the case's eligibility address, which now lands on the case itself; the case address.
    const ctx = await staging(), p = await ctx.newPage(), at = `/cases/${CASE}`;
    await look(p, at);
    await typePassword(p, OWNER);
    const setUp = await p.locator('[data-step="set-up"]').waitFor({ timeout: 15_000 }).then(() => true, () => false);
    if (setUp) {
      secret = unbase32((await p.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, ""));
      used = step(); await p.locator("[data-code-field]").fill(totp(secret, used)); await p.getByRole("button", { name: "Finish set-up" }).click();
    }
    ok("G2 setup: the card's password door asks the Owner to set up an authenticator (a fresh copy)", setUp);
    const drawn = await p.locator("[data-staff-name]").first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
    await p.waitForTimeout(800);
    const text = await words(p);
    const r = { drawn, path: new URL(p.url()).pathname, card: await p.locator("[data-sign-in-card]").count(), name: await textOf(p, "[data-staff-name]"), picker: await p.locator("[data-person-picker]").count(), acting: /Acting as/.test(text) };
    ok(`G2 (staging) signed in on the card at ${at}: the same address opens in the firm's frame (the person's name, no picker, no card)`, r.drawn && r.path === at && r.card === 0 && !!r.name && r.picker === 0 && !r.acting, r);
    await p.screenshot({ path: join(SHOTS, "g2-case-after-sign-in-1440.png"), fullPage: true });
    // G8 signed in: /cases › Open a case, and /clients › a client › Open a case for …: the dialogs load, no refusal text.
    {
      // R1.72 (SELF-SERVE-CASE-DOOR, Lead 21's brief): off a local copy the Cases page's "Open a case" is a link to Clients
      // with the line "Open a case from the client's page." (its panel's door refuses off a local copy); the dialog is the
      // client page's (r2 below).
      await p.goto(`${BASE}/cases`);
      const link = p.locator('[data-open-case-door="clients"]').getByRole("link", { name: "Open a case", exact: true }).first();
      const listed = await link.waitFor({ timeout: 30_000 }).then(() => true, () => false);
      const line = listed && /Open a case from the client's page\./.test(await words(p));
      const panelButton = await p.getByRole("button", { name: "Open a case", exact: true }).count();
      if (listed) await link.click();
      const toClients = await p.waitForURL((u) => u.pathname === "/clients", { timeout: 15_000 }).then(() => true, () => false);
      await p.waitForTimeout(2_500);
      const text = await words(p);
      const r = { listed, line, panelButton, toClients, refused: refusedText(text), picker: await p.locator("[data-person-picker]").count(), acting: /Acting as/.test(text) };
      ok("G8 (staging, signed in) /cases › Open a case: a link to Clients with \"Open a case from the client's page.\" (no panel that would refuse), never \"Simulated people work only on a local copy\"", r.listed && r.line && r.panelButton === 0 && r.toClients && !r.refused && r.picker === 0 && !r.acting, { ...r, refusedCalls: refusedCalls.slice(-5) });
      await p.screenshot({ path: join(SHOTS, "g8-open-a-case-signed-in-1440.png"), fullPage: true });
      await p.keyboard.press("Escape");
      // /cases/clients/<key> › Open a case for … (the case area's client page; review I1: /cases/clients alone redirects to /cases).
      await p.goto(`${BASE}/cases/clients/user-P`);
      const frame2 = await p.locator("[data-staff-name]").first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
      const forBtn = p.locator("[data-client-open-case]");
      const offered = await forBtn.waitFor({ timeout: 30_000 }).then(() => true, () => false);
      if (offered) await forBtn.click();
      const dialog2 = offered ? await p.getByRole("dialog", { name: "Open a case" }).waitFor({ timeout: 15_000 }).then(() => true, () => false) : null;
      await p.waitForTimeout(2_500);
      const t2 = await words(p);
      const r2 = { frame2, offered, dialog2, path: new URL(p.url()).pathname, refused: refusedText(t2), picker: await p.locator("[data-person-picker]").count(), acting: /Acting as/.test(t2) };
      ok("G8 (staging, signed in) /cases/clients/user-P › Open a case for …: the dialog opens, never \"Simulated people work only on a local copy\"", r2.frame2 && r2.offered && r2.dialog2 === true && r2.path === "/cases/clients/user-P" && !r2.refused && r2.picker === 0 && !r2.acting, { ...r2, refusedCalls: refusedCalls.slice(-5) });
      await p.keyboard.press("Escape");
      // /clients (the firm's clients) › a client › New case, when the copy holds a client.
      await p.goto(`${BASE}/clients`);
      const frame3 = await p.locator("[data-staff-name]").first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
      await p.waitForTimeout(2_000);
      const row = p.locator("[data-client-row] a").first(), hasClient = (await row.count()) > 0;
      let panel: boolean | null = null;
      if (hasClient) { await row.click(); const nb = p.locator("[data-new-case]"); panel = await nb.waitFor({ timeout: 30_000 }).then(() => true, () => false); if (panel) await nb.click(); await p.waitForTimeout(2_500); }
      const t3 = await words(p);
      const r3 = { frame3, hasClient, panel, path: new URL(p.url()).pathname, refused: refusedText(t3), picker: await p.locator("[data-person-picker]").count(), acting: /Acting as/.test(t3) };
      ok("G8 (staging, signed in) /clients (and a client's New case, when the copy holds a client): never \"Simulated people work only on a local copy\"", r3.frame3 && panel !== false && !r3.refused && r3.picker === 0 && !r3.acting, { ...r3, refusedCalls: refusedCalls.slice(-5) });
      console.log(`      G8 detail: ${JSON.stringify({ casesClients: r2, clients: r3 })}`);
      console.log(`      G8: calls refused as staging would (signed out and signed in so far): ${JSON.stringify(refusedCalls.slice(0, 20))}`);
      // Back to the case address G2 signed in at, so G7 still moves on from inside the case area.
      await p.goto(`${BASE}${at}`);
      const back = await p.locator("[data-staff-name]").first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
      // Review I2: a wait fails loudly; G7 must start from inside the case area.
      ok(`G8 (staging, signed in) back at ${at} in the firm's frame before G7`, back && new URL(p.url()).pathname === at, { back, path: new URL(p.url()).pathname });
    }
    g2 = { close: () => ctx.close(), p };   // kept open: G7 needs this tab's session ended by G3's sign-in elsewhere
  }

  // G3: staging, sign in on the card at /content (the code step: the authenticator set up in G2).
  {
    const ctx = await staging(), p = await ctx.newPage();
    await look(p, "/content");
    await typePassword(p, OWNER);
    const code = await p.locator('[data-step="code"]').waitFor({ timeout: 15_000 }).then(() => true, () => false);
    if (code && secret) { await p.locator("[data-code-field]").fill(totp(secret, Math.max(step(), used) + 1)); await p.getByRole("button", { name: "Verify" }).click(); }
    const drawn = await p.locator("[data-gate-content]").waitFor({ timeout: 30_000 }).then(() => true, () => false);
    const text = await words(p);
    const r = { code, drawn, path: new URL(p.url()).pathname, gate: await p.locator("[data-gate-content]").count(), name: await textOf(p, "[data-staff-name]"), home: (await p.locator("[data-gate-home]").count()) ? await p.locator("[data-gate-home]").getAttribute("href") : null, acting: /Acting as/.test(text), demo: await p.getByRole("button", { name: /^Demo/ }).count() };
    ok("G3 (staging) signed in on the card at /content: /content stays, in the firm's frame, with \"Content is not one of your firm's pages\" and Go to your home",
      r.code && r.drawn && r.path === "/content" && r.gate === 1 && !!r.name && r.home === "/home" && !r.acting && r.demo === 0 && /Content is not one of your firm's pages/.test(text), r);
    await p.screenshot({ path: join(SHOTS, "g3-content-after-sign-in-1440.png"), fullPage: true });
    // G4: the Owner, signed in in this tab, types every Content address (each load restores the session, as a person's would).
    for (const addr of CONTENT) {
      const r = await look(p, addr);
      ok(`G4 (staging, the Owner signed in) ${addr}: the firm's frame (their name), Content not offered, no simulated Configuration author`,
        r.drawn && r.gateContent === 1 && !!r.staffName && !r.refused && r.card === 0 && r.picker === 0 && !r.acting && !r.simulated && r.contentHome === 0 && r.path === addr, r);
    }
    // G6 (break M1): Sign out on a case page never shows the simulated case area, even while the server's sign-out is slow,
    // and stores no simulated person; the card follows at the same address.
    const at = `/cases/${CASE}`;
    await p.goto(`${BASE}${at}`);
    const shown = await p.locator("[data-staff-name]").first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
    await p.route("**/api/platform/session/sign-out", async (r) => { await new Promise((res) => setTimeout(res, 2_000)); await r.continue().catch(() => undefined); });
    await signOutViaUserMenu(p);   // UI-3a: Sign out is in the header's user menu
    let sawPicker = 0, sawSimulated = false;
    for (let i = 0; i < 25; i++) { sawPicker = Math.max(sawPicker, await p.locator("[data-person-picker]").count()); sawSimulated ||= /\(simulated\)|Acting as/.test(await words(p)); await p.waitForTimeout(100); }
    // SIGNIN-LANDING (R1.80, P-1073; amends G6): an explicit Sign out opens the front door `/`, no longer the card in place.
    const doorBack = await p.locator("[data-door-sign-in]").first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
    const after = { shown, doorBack, sawPicker, sawSimulated, path: new URL(p.url()).pathname, stored: await p.evaluate(() => localStorage.getItem("xr-actor")) };
    ok(`G6 (staging, break M1) Sign out on ${at}, the server slow to answer: never the simulated case area, nothing stored; then the front door / (SIGNIN-LANDING)`,
      after.shown && after.doorBack && after.sawPicker === 0 && !after.sawSimulated && after.path === "/" && after.stored === null, after);
    await ctx.close();
  }

  // G7 (break M2): G3's sign-in as the same Owner ended G2's session ("signed in elsewhere"). Moving on inside G2's case
  // area keeps the case area (its own words on the ended session, QA-1302's keepsPage), never this gate's card in its place.
  if (g2) {
    const p = g2.p;
    await p.getByRole("link", { name: "Cases", exact: true }).first().click({ timeout: 15_000 });
    await p.waitForTimeout(3_000);
    const text = await words(p);
    const r = { path: new URL(p.url()).pathname, goal: await textOf(p, "[data-sign-in-goal]"), picker: await p.locator("[data-person-picker]").count(), simulated: /\(simulated\)|Acting as/.test(text), stored: await p.evaluate(() => localStorage.getItem("xr-actor")), ended: /elsewhere|sign in again/i.test(text) };
    ok("G7 (staging, break M2) the session ended elsewhere while a case page was open: the case area stays (no gate card), no simulated person",
      r.path.startsWith("/cases") && r.goal === "" && r.picker === 0 && !r.simulated && r.stored === null, r);
    await p.screenshot({ path: join(SHOTS, "g7-case-session-ended-elsewhere-1440.png"), fullPage: true });
    await g2.close();
  }

  // G5: the Local copy is unchanged (no 404 signal).
  {
    const ctx = await fresh(), p = await ctx.newPage();
    const c = await look(p, "/cases");
    ok("G5 (local) /cases signed out: the simulated case area as before (the person picker), no sign-in card", c.drawn && c.picker >= 1 && c.card === 0 && c.path === "/cases", c);
    const s = await look(p, "/content");
    const homeDrawn = await p.getByRole("link", { name: "Content home" }).first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
    const home = await p.getByRole("link", { name: "Content home" }).count();
    ok("G5 (local) /content: the Content area as before (Content home), no sign-in card", homeDrawn && home >= 1 && s.card === 0 && s.gateContent === 0, { ...s, home, homeDrawn });
    await ctx.close();
  }
} catch (e) {
  fail++; console.log(`FAIL  STRAY-SIGNIN-GATE: the check stopped — ${String((e as Error).stack ?? e).slice(0, 1200)}`);
} finally {
  try { await browser?.close(); } catch { /* closed */ }
  try { iso("stop"); } catch { /* the copy stops itself by its ttl */ }
}
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
