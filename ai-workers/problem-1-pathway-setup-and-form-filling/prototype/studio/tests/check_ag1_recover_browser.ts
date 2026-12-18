// AG1-RECOVER (R1.5; AG-1-77, AG-1-78): "Forgot your password?" in a real browser, on the Cognito path. The API is the
// recover doors (session/recover.ts) and the sign-in doors over the recorded fake Cognito (tests/fixtures/pf4bs-cognito),
// with Cognito's custom email sender mailing the code into a fake MailPort, listening in this process; the pages are the
// built web/dist, served beside it on one port that passes /api/* through (as check_pf4bs3b_set_password_page.ts). Each
// "Done when" line of the row's browser part, with a pass and a fail:
//   (a) the link: the staff sign-in card shows "Forgot your password?" and it opens /sign-in/forgot with the typed email;
//   (b) the forgot page: a staff email and an unknown one show the same words on the next page;
//   (c) the reset page: a wrong code, a weak password and two passwords that differ are each said beside their field and
//       change nothing; the right code and a new password change it, the old session ends, and the sign-in card then signs
//       in with the new password and the authenticator code (the authenticator is not reset);
//   (d) the whole journey keyboard-only (Tab, typing, Enter; no click), and axe-core clean (WCAG 2.2 AA) on each page and
//       state at 1440 px; no code or password in any address, sessionStorage or localStorage.
// A scratch database, made-up keys, no network beyond 127.0.0.1, no AWS account, no model call, US$0. web/dist must be
// built (CI builds it first; on a copy: bash studio/tools/web-fresh.sh ensure).
//   tsx studio/tests/check_ag1_recover_browser.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { createServer, request as httpRequest } from "node:http";
import type { AddressInfo } from "node:net";
import { createRequire } from "node:module";
import { extname, join, normalize } from "node:path";
import { chromium, type Browser, type Page, type Request } from "playwright";
import { fakeMail } from "../ports/mail.ts";
import { fakeSignIn, fromBase32, totpAt } from "./fixtures/pf4bs-cognito/fake-sign-in.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), DIST = join(STUDIO, "web", "dist");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "AG1-RECOVER", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_ag1recb_scratch_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
if (!existsSync(join(DIST, "index.html"))) { console.log("STOP  web/dist is not built: bash studio/tools/web-fresh.sh ensure"); process.exit(1); }

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { CognitoIdentityAdmin, IDENTITY_ADMIN_PORT, PASSWORD_RULE_WORDS } = await import("../api/src/platform/identity/session/provider.ts");
const { MAIL_PORT } = await import("../api/src/platform/identity/session/mail.ts");
const { PlatformSession } = await import("../api/src/platform/identity/session/service.ts");
const { PlatformSessionController, PlatformSignInController } = await import("../api/src/platform/identity/session/routes.ts");
const SI = await import("../api/src/platform/identity/session/sign-in.ts");
const RC = await import("../api/src/platform/identity/session/recover.ts");
const { handleCustomEmail } = await import("../api/src/platform/identity/session/email-sender.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");
const { CognitoSignIn } = await import("../api/src/platform/identity/session/cognito-sign-in.ts");
const { CognitoIdentity } = await import("../api/src/platform/identity/cognito.ts");

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const clock = new (class extends PlatformClock { override now() { return Date.now(); } })();   // real time: the browser's TOTP and the server's agree
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("test ring", randomBytes(32).toString("base64"))]]) });
const POOL = "ca-central-1_AG1RecoverWeb", CLIENT = "ag1recoverweb0123456789", KEYS = { accessKeyId: "AKIDAG1RECWEBTEST", secretAccessKey: "ag1-recover-web-made-up" };
const cfg = { userPoolId: POOL, clientId: CLIENT, mfaRequired: true };
const fake = fakeSignIn(POOL, CLIENT, () => clock.now());
const cogId = new CognitoIdentity(cfg); cogId.cacheJwks(fake.jwks as never);
const admin = new CognitoIdentityAdmin(cfg, { requestHandler: fake.requestHandler as never, credentials: KEYS, box, now: () => clock.now() });
const signInPort = new CognitoSignIn(cfg, { requestHandler: fake.requestHandler as never, credentials: KEYS, serverName: "studio.example.test" });
const mail = fakeMail();
const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: cogId }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
  { provide: IDENTITY_ADMIN_PORT, useValue: admin }, { provide: MAIL_PORT, useValue: mail }, PlatformSession,
  { provide: SI.SIGN_IN_PORT, useValue: signInPort }, { provide: SI.SIGN_IN_BOX, useValue: box }, SI.SignInDoor, RC.RecoverDoor];
@Module({ controllers: [PlatformIdentityController, PlatformSessionController, PlatformSignInController, RC.PlatformRecoverController] as never[], providers: providers as never[] }) class TestApp {}

/** web/dist as the studio serves it (a page address answers index.html), /api/* passed to the Nest app. */
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".json": "application/json", ".wasm": "application/wasm", ".ico": "image/x-icon" };
function webServer(apiPort: number) {
  return createServer((req, res) => {
    const url = (req.url ?? "/").split("?")[0];
    if (url.startsWith("/api/")) {
      const up = httpRequest({ host: "127.0.0.1", port: apiPort, method: req.method, path: req.url, headers: req.headers }, (r) => { res.writeHead(r.statusCode ?? 502, r.headers); r.pipe(res); });
      up.on("error", () => { res.writeHead(502); res.end(); }); req.pipe(up); return;
    }
    const file = normalize(join(DIST, decodeURIComponent(url)));
    const real = file.startsWith(DIST) && existsSync(file) && !file.endsWith("/") && extname(file) ? file : join(DIST, "index.html");
    res.writeHead(200, { "content-type": TYPES[extname(real)] ?? "application/octet-stream" }); res.end(readFileSync(real));
  });
}

const secrets: string[] = [];
let nest: Awaited<ReturnType<typeof NestFactory.create>> | null = null, browser: Browser | null = null, web: ReturnType<typeof webServer> | null = null;
try {
  nest = await NestFactory.create(TestApp, { logger: false }); await nest.listen(0, "127.0.0.1");
  const apiPort = (nest.getHttpServer().address() as AddressInfo).port;
  const w = web = webServer(apiPort);
  await new Promise<void>((r) => w.listen(0, "127.0.0.1", () => r()));
  const BASE = `http://127.0.0.1:${(w.address() as AddressInfo).port}`;
  await seedSampleFirms(db);
  const door = nest.get(RC.RecoverDoor);
  const [pid, email, name] = sql(`select s.id, s.email, s.display_name from platform_staff s join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.status = 'ACTIVE' order by s.email limit 1`).split("|");
  const firmId = sql(`select firm_id from platform_staff where id = '${pid}'`);
  fake.onCustomEmail((e) => handleCustomEmail(e, { decrypt: async (c) => Buffer.from(c, "base64").toString("utf8"), mail, firmOf: async (who) => (who.email === email ? firmId : null) }));
  const OLD_PW = `Old-Pass-${randomBytes(5).toString("hex")}A1`, NEW_PW = `New-Pass-${randomBytes(5).toString("hex")}A1`; secrets.push(OLD_PW, NEW_PW);
  const u = fake.add(email, OLD_PW); sql(`update platform_staff set identity_subject = '${u.sub}' where id = '${pid}'`);
  const api = async (path: string, body: unknown, token?: string) => { const r = await fetch(`${BASE}${path}`, { method: body === undefined ? "GET" : "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }); const t = await r.text(); let b: { step?: string; token?: string; key?: string; attempt?: string; detail?: string } = { detail: t }; try { b = JSON.parse(t) as typeof b; } catch { /* text */ } return { status: r.status, body: b }; };
  // The person sets up their authenticator once (by the doors), so the browser later signs in with password + code.
  const s1 = await api("/api/platform/session/sign-in", { email, password: OLD_PW });
  const key = String(s1.body.key ?? ""), codeAt = (dt = 0) => totpAt(fromBase32(key), Math.floor((Date.now() + dt) / 30_000));
  const s2 = await api("/api/platform/session/sign-in/code", { attempt: s1.body.attempt, code: codeAt() });
  const oldToken = String(s2.body.token ?? "");
  ok("setup: the person has set up their authenticator and holds a session (another device)", s1.body.step === "set-up" && !!oldToken && (await api("/api/platform/me", undefined, oldToken)).status === 200, [s1.body.step, s2.status]);

  browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  const errors: string[] = [], seen: { url: string; body: string | null }[] = [];
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }), p: Page = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("request", (r: Request) => seen.push({ url: r.url(), body: r.postData() }));
  // The submit button fades back from its busy look (opacity, a 150 ms transition): axe reads the settled page.
  const axe = async () => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).withTags(TAGS).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(" ")} ${n.html.slice(0, 300)} ${n.failureSummary?.split("\n").slice(1).join(" ") ?? ""}`).join("; ")}`);
  const focused = () => p.evaluate(() => { const e = document.activeElement as HTMLElement | null; return e ? [...e.attributes].map((a) => a.name).filter((n) => n.startsWith("data-")).join(" ") + `|${e.tagName}|${(e as HTMLInputElement).value ?? ""}|${e.textContent?.trim().slice(0, 40) ?? ""}` : ""; });
  /** Tab until the focused element has this data- attribute (at most 40 presses): keyboard only, never a click. */
  const tabTo = async (attr: string) => { for (let i = 0; i < 40; i++) { if ((await focused()).split("|")[0].split(" ").includes(attr)) return true; await p.keyboard.press("Tab"); } return false; };
  const noteOf = (attr: string) => p.locator(`[${attr}]`).evaluate((e) => { const id = e.getAttribute("aria-describedby"); return id ? document.getElementById(id)?.textContent?.trim() ?? "" : ""; });
  const kept = () => p.evaluate(() => location.href + JSON.stringify({ ...sessionStorage }) + JSON.stringify({ ...localStorage }));

  // ------------------------------------------------------------------ (a) the link on the sign-in card
  await p.goto(`${BASE}/home`);
  await p.locator("[data-email-field]").waitFor({ timeout: 20_000 });
  const link = p.locator("[data-forgot-link]");
  ok("AG1-RECOVER (a) pass: the staff sign-in card shows \"Forgot your password?\" under the password", (await link.count()) === 1 && (await link.innerText()).trim() === "Forgot your password?");
  const a0 = await axe(); ok("AG1-RECOVER (d): axe clean at 1440 on the sign-in card with the link", a0.length === 0, a0.join(" | ") || undefined);
  ok("AG1-RECOVER (d) keyboard: Tab reaches the email field", await tabTo("data-email-field"));
  await p.keyboard.type(email);
  await p.keyboard.press("Tab"); await p.keyboard.press("Tab");
  ok("AG1-RECOVER (d) keyboard: from the email, Tab, Tab lands on \"Forgot your password?\" (after the password field)", (await focused()).startsWith("data-forgot-link"), await focused());
  await p.keyboard.press("Enter");
  await p.waitForURL((x) => x.pathname === "/sign-in/forgot", { timeout: 15_000 });
  await p.waitForFunction(() => document.activeElement?.hasAttribute("data-forgot-email"), undefined, { timeout: 15_000 });
  ok("AG1-RECOVER (a) pass: Enter on the link opens /sign-in/forgot with the typed email filled in and focused; the email is not in the address",
    (await p.locator("[data-forgot-email]").inputValue()) === email && (await focused()).startsWith("data-forgot-email") && !p.url().includes(encodeURIComponent(email)) && !p.url().includes(email), [p.url(), await focused()]);
  const a1 = await axe(); ok("AG1-RECOVER (d): axe clean at 1440 on the forgot page", a1.length === 0, a1.join(" | ") || undefined);
  await p.screenshot({ path: join(SHOTS, "forgot-1440.png"), fullPage: true });

  // ------------------------------------------------------------------ (b) the same words for every email
  // fail first: an unknown email, typed by keyboard
  await p.keyboard.press("Control+A"); await p.keyboard.type("nobody.here@example.com"); await p.keyboard.press("Enter");
  await p.locator("[data-reset-sent]").waitFor({ timeout: 15_000 });
  const unknownWords = await p.locator("[data-reset-sent]").innerText();
  ok("AG1-RECOVER (b) fail: an unknown email still opens the code page with the same words (nothing says it is unknown) and nobody is mailed",
    p.url().endsWith("/sign-in/reset") && unknownWords === RC.RECOVER_WORDS.sent && mail.sent.length === 0 && !/no staff|not found|unknown/i.test(await p.locator("body").innerText()), unknownWords);
  // back to the forgot page by keyboard ("Send a new code"), the staff email
  ok("AG1-RECOVER (d) keyboard: Tab reaches \"Send a new code\"", await tabTo("data-new-code"));
  await p.keyboard.press("Enter");
  await p.waitForFunction(() => document.activeElement?.hasAttribute("data-forgot-email"), undefined, { timeout: 15_000 });   // the page focuses its field: type only then
  await p.keyboard.press("Control+A"); await p.keyboard.type(email); await p.keyboard.press("Enter");
  await p.waitForFunction(() => document.activeElement?.hasAttribute("data-reset-code"), undefined, { timeout: 15_000 });
  const knownWords = await p.locator("[data-reset-sent]").innerText();
  await door.idle();
  const code = /is (\d{6})\./.exec(mail.inbox(email).filter((m) => m.subject === "Reset your password").at(-1)?.text ?? "")?.[1] ?? ""; secrets.push(code);
  ok("AG1-RECOVER (b) pass: a staff email shows exactly the same words, and the code reaches them by email (\"Reset your password\")", knownWords === unknownWords && /^\d{6}$/.test(code), [knownWords, code.length]);
  ok("AG1-RECOVER (d) keyboard: with the email known, the code field has the focus", (await focused()).startsWith("data-reset-code"), await focused());
  const a2 = await axe(); ok("AG1-RECOVER (d): axe clean at 1440 on the reset page", a2.length === 0, a2.join(" | ") || undefined);
  await p.screenshot({ path: join(SHOTS, "reset-1440.png"), fullPage: true });

  // ------------------------------------------------------------------ (c) the reset page: refusals, then success
  const fill = async (c: string, pw: string, again = pw) => {   // from the code field, by keyboard only
    await tabTo("data-reset-code"); await p.keyboard.press("Control+A"); await p.keyboard.type(c);
    await p.keyboard.press("Tab"); await p.keyboard.press("Control+A"); await p.keyboard.type(pw);
    await p.keyboard.press("Tab"); await p.keyboard.press("Control+A"); await p.keyboard.type(again);
    await p.keyboard.press("Enter");
  };
  const wrong = String((Number(code) + 1) % 1_000_000).padStart(6, "0");
  await fill(wrong, NEW_PW);
  await p.waitForFunction(() => { const e = document.querySelector("[data-reset-code]"); return e?.getAttribute("aria-invalid") === "true"; }, undefined, { timeout: 15_000 });
  ok("AG1-RECOVER (c) fail: a wrong code is said beside the code field (focused, the fields emptied) and the password is unchanged",
    (await noteOf("data-reset-code")) === RC.RECOVER_WORDS.code && (await focused()).startsWith("data-reset-code") && (await p.locator("[data-reset-password]").inputValue()) === "" && fake.users.get(email)?.password === OLD_PW, await noteOf("data-reset-code"));
  const a3 = await axe(); ok("AG1-RECOVER (d): axe clean at 1440 with the code refused", a3.length === 0, a3.join(" | ") || undefined);
  await p.screenshot({ path: join(SHOTS, "reset-wrong-code-1440.png"), fullPage: true });
  await fill(code, "short1A");
  await p.waitForFunction(() => document.querySelector("[data-reset-password]")?.getAttribute("aria-invalid") === "true", undefined, { timeout: 15_000 });
  ok("AG1-RECOVER (c) fail: a weak password shows the policy beside the password field, focused; nothing changes and the code still works",
    (await noteOf("data-reset-password")) === PASSWORD_RULE_WORDS && (await focused()).startsWith("data-reset-password") && fake.users.get(email)?.password === OLD_PW && fake.resetCode(email) === code, await noteOf("data-reset-password"));
  const before = seen.filter((s) => s.url.endsWith("/api/platform/session/reset")).length;
  await fill(code, NEW_PW, `${NEW_PW}x`);
  await p.waitForFunction(() => document.querySelector("[data-reset-confirm]")?.getAttribute("aria-invalid") === "true", undefined, { timeout: 15_000 });
  ok("AG1-RECOVER (c) fail: two passwords that differ are said beside the second field and nothing is sent",
    (await noteOf("data-reset-confirm")) === "The two passwords are not the same. Type it again." && seen.filter((s) => s.url.endsWith("/api/platform/session/reset")).length === before);
  await fill(code, NEW_PW);
  await p.locator("[data-reset-done]").waitFor({ timeout: 15_000 });
  ok("AG1-RECOVER (c) pass: the right code and a new password: \"Password changed\" with the words (signed out everywhere; sign in with the new password and the code), focused, and the sign-in card below",
    (await p.locator("[data-reset-done-words]").innerText()) === RC.RECOVER_WORDS.done && fake.users.get(email)?.password === NEW_PW && (await p.locator("[data-email-field]").count()) === 1
      && (await p.evaluate(() => !!document.activeElement?.closest("[data-reset-done]"))), await p.locator("[data-reset-done-words]").innerText());
  ok("AG1-RECOVER (c) fail: the session held on another device has ended (its token → 401)", (await api("/api/platform/me", undefined, oldToken)).status === 401);
  const a4 = await axe(); ok("AG1-RECOVER (d): axe clean at 1440 on the changed-password page", a4.length === 0, a4.join(" | ") || undefined);
  await p.screenshot({ path: join(SHOTS, "reset-done-1440.png"), fullPage: true });

  // sign in with the new password and the authenticator code, keyboard only
  ok("AG1-RECOVER (d) keyboard: Tab reaches the sign-in card's email field", await tabTo("data-email-field"));
  await p.keyboard.type(email); await p.keyboard.press("Tab"); await p.keyboard.type(NEW_PW); await p.keyboard.press("Enter");
  await p.locator("[data-code-field]").waitFor({ timeout: 15_000 });
  ok("AG1-RECOVER (c) pass: the new password leads to the authenticator code step (not set-up: the authenticator is not reset), the code field focused",
    (await p.locator('[data-password-sign-in][data-step="code"]').count()) === 1 && (await focused()).startsWith("data-code-field"));
  if ((fake.users.get(email)?.lastStep ?? -1) >= Math.floor(Date.now() / 30_000)) await p.waitForTimeout(30_000 - (Date.now() % 30_000) + 100);   // the setup's code step is used once
  const c2 = codeAt(); secrets.push(c2);
  await p.keyboard.type(c2); await p.keyboard.press("Enter");
  const shown = await p.getByRole("button", { name: "Sign out" }).first().waitFor({ timeout: 20_000 }).then(() => true, () => false);
  ok("AG1-RECOVER (c) pass: signed in as that person with the new password and their code (their name and Sign out in the frame)", shown && (await p.locator("[data-staff-name]").innerText()).trim() === name, (await p.locator("body").innerText()).slice(0, 300));
  const store = await kept();
  ok("AG1-RECOVER (d): no code or password in the address, sessionStorage or localStorage, nor in any request address", !secrets.some((s) => store.includes(s)) && !secrets.some((s) => seen.some((x) => x.url.includes(s))));
  ok("AG1-RECOVER (d): no page error", errors.length === 0, errors);
  await p.screenshot({ path: join(SHOTS, "signed-in-after-reset-1440.png"), fullPage: true });

  // Fresh review on 53f373e8 (Important): a remembered session that has been refreshed or has gone dormant keeps its handle
  // while its live token changes or runs out. Resetting from such a tab shows "Password changed", never a jump to Home.
  // The tab signed in above keeps its session (memory only): it moves to the forgot page inside the app, no reload.
  await p.evaluate(() => { history.pushState({}, "", "/sign-in/forgot"); dispatchEvent(new PopStateEvent("popstate")); });
  await p.locator("[data-forgot-email]").waitFor({ timeout: 20_000 });
  await ctx.clock.install();
  await p.clock.fastForward(61 * 60_000);   // the access token runs out, unused: the session is dormant, its handle kept
  await p.locator("[data-forgot-email]").focus(); await p.keyboard.press("Control+A"); await p.keyboard.type(email); await p.keyboard.press("Enter");
  await p.waitForFunction(() => document.activeElement?.hasAttribute("data-reset-code"), undefined, { timeout: 15_000 });
  await door.idle();
  const code2 = /is (\d{6})\./.exec(mail.inbox(email).filter((m) => m.subject === "Reset your password").at(-1)?.text ?? "")?.[1] ?? ""; secrets.push(code2);
  const NEW_PW2 = `New-Pass-${randomBytes(5).toString("hex")}B2`; secrets.push(NEW_PW2);
  await fill(code2, NEW_PW2);
  await Promise.race([p.locator("[data-reset-done]").waitFor({ timeout: 15_000 }), p.waitForURL((x) => x.pathname === "/home", { timeout: 15_000 })]).catch(() => {});
  ok("AG1-RECOVER (c) fail: a tab whose remembered session went dormant (its handle kept, no live token: handle and token differ) shows \"Password changed\" after the reset, not Home",
    new URL(p.url()).pathname === "/sign-in/reset" && (await p.locator("[data-reset-done]").count()) === 1 && fake.users.get(email)?.password === NEW_PW2, [p.url(), fake.users.get(email)?.password === NEW_PW2]);

  // fail: the console and "Confirm it's you" never show the link (the firm's own sign-in card only)
  const src = readFileSync(join(STUDIO, "web", "src", "modules", "platform", "password-sign-in.tsx"), "utf8");
  ok("AG1-RECOVER (a) fail: the link is drawn only on the firm's own card (plane firm, no fixed email): never on the console or Confirm it's you",
    /plane === "firm" && fixed === undefined \? <Link[^>]*to="\/sign-in\/forgot"/.test(src));
  const pageSrc = readFileSync(join(STUDIO, "web", "src", "modules", "platform", "recover-pages.tsx"), "utf8");
  ok("AG1-RECOVER: the page's policy words are the server's (provider.ts PASSWORD_RULE_WORDS)", pageSrc.includes(`const PASSWORD_RULE_WORDS = "${PASSWORD_RULE_WORDS}";`));
} catch (e) {
  ok("the check ran to the end", false, String((e as Error)?.stack ?? e));
} finally {
  await browser?.close().catch(() => {});
  web?.close();
  await nest?.close().catch(() => {});
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for prune-test-dbs.sh */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
