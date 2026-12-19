// PF-4bs3b (part 3b; R1.1, R1.5): the set-password page on /sign-in/callback in a real browser, on the Cognito path. The API
// is PF-4bs part 4's own classes over the recorded fake Cognito (tests/fixtures/pf4bs-cognito/fake-sign-in.ts, as
// check_pf4bs_callback.ts builds it), listening in this process; the pages are the built web/dist, served beside it on one
// port that passes /api/* through. Each "Done when" line of the row, with a pass and a fail:
//   (a) the first Owner's emailed link → the form shows the invited email → a valid password → the authenticator set-up →
//       /home, signed in as that Owner;
//   (b) a password the rule refuses (the page's own check, then the pool's) shows the rule beside the field, the form stays,
//       and the same link then works; two passwords that differ are said on the page and nothing is sent;
//   (c) the link opened a second time after success shows the used link and "Ask your firm's Owner…";
//   (d) the code is never in the address after load, in localStorage or in sessionStorage, nor in any request but the
//       callback's body.
// A scratch database, a random sealing key, no network beyond 127.0.0.1, no AWS account, no model call, US$0. web/dist must
// be built (CI builds it first; on a copy: bash studio/tools/web-fresh.sh ensure).
//   tsx studio/tests/check_pf4bs3b_set_password_page.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { createServer, request as httpRequest } from "node:http";
import type { AddressInfo } from "node:net";
import { createRequire } from "node:module";
import { extname, join, normalize } from "node:path";
import shell from "./lib/shell.cjs"; // UI-3a: the shell's Sign out (UI-SHELL-TESTS)
import { chromium, type Browser, type Page, type Request } from "playwright";
import { fakeMail } from "../ports/mail.ts";
import { fakeSignIn, fromBase32, totpAt } from "./fixtures/pf4bs-cognito/fake-sign-in.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), DIST = join(STUDIO, "web", "dist");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "PF-4bs3b", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf4bs3b_scratch_${process.pid}`;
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
const PUBLIC = "https://studio.example.test";
process.env.STUDIO_PUBLIC_URL = PUBLIC;

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { CognitoIdentityAdmin, IDENTITY_ADMIN_PORT, PASSWORD_RULE_WORDS } = await import("../api/src/platform/identity/session/provider.ts");
const { MAIL_PORT } = await import("../api/src/platform/identity/session/mail.ts");
const { PlatformSession } = await import("../api/src/platform/identity/session/service.ts");
const { PlatformSessionController, PlatformSignInController, PublicInvitationController } = await import("../api/src/platform/identity/session/routes.ts");
const SI = await import("../api/src/platform/identity/session/sign-in.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");
const { CognitoSignIn } = await import("../api/src/platform/identity/session/cognito-sign-in.ts");
const { CognitoIdentity } = await import("../api/src/platform/identity/cognito.ts");
const FO = await import("../api/src/platform/identity/session/first-owner.ts");

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const clock = new (class extends PlatformClock { skew = 0; override now() { return Date.now() + this.skew; } })();   // real time (the browser's TOTP and the server's agree), moved on only for the expired-link check
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("test ring", randomBytes(32).toString("base64"))]]) });
const POOL = "ca-central-1_PF4bs3bPage", CLIENT = "pf4bs3bpage0123456789ab", KEYS = { accessKeyId: "AKIDPF4BS3BTESTONLY", secretAccessKey: "pf4bs3b-made-up-secret" };
const cfg = { userPoolId: POOL, clientId: CLIENT, mfaRequired: true };
const fake = fakeSignIn(POOL, CLIENT, () => clock.now());
const cogId = new CognitoIdentity(cfg); cogId.cacheJwks(fake.jwks as never);
const admin = new CognitoIdentityAdmin(cfg, { requestHandler: fake.requestHandler as never, credentials: KEYS, box, now: () => clock.now() });
const signInPort = new CognitoSignIn(cfg, { requestHandler: fake.requestHandler as never, credentials: KEYS, serverName: "studio.example.test" });
const mail = fakeMail();
const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: cogId }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
  { provide: IDENTITY_ADMIN_PORT, useValue: admin }, { provide: MAIL_PORT, useValue: mail }, PlatformSession,
  { provide: SI.SIGN_IN_PORT, useValue: signInPort }, { provide: SI.SIGN_IN_BOX, useValue: box }, SI.SignInDoor];
@Module({ controllers: [PlatformIdentityController, PlatformSessionController, PlatformSignInController, PublicInvitationController] as never[], providers: providers as never[] }) class TestApp {}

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
  // PRICING-APPLY (P-1044): the Team plan is the "Up to 4 users" band now; the Sample firm seeds 4 people on it, and this
  // suite's first Owner and its invitations was written for its old 5 seats, so on this suite's own database the plan is lent its fifth seat back
  // (as PF-17 and the seat helper do; the database owner may, the app's roles may not). Idempotent.
  sql(`update platform_plan set seats_limit = 5 where code = 'team' and seats_limit < 5`);
  const appDb = nest.get(Db);
  const firmA = await db.platformFirm.findFirstOrThrow({ where: { key: "sample-firm" }, select: { id: true } });
  const deps = { db: appDb, mail, admin, environment: "test", now: () => clock.now(), env: { STUDIO_PUBLIC_URL: PUBLIC } as NodeJS.ProcessEnv };
  const good = () => { const p = `Set-Pass-${randomBytes(6).toString("hex")}A1`; secrets.push(p); return p; };
  /** An invitation accepted at the public door → the set-password link's path and code (the hand-off). */
  const accept = async (token: string) => {
    const r = await fetch(`${BASE}/api/public/invitations/${token}/accept`, { method: "POST" }); const b = await r.json() as { handOff?: { url?: string }; detail?: string };
    const url = String(b.handOff?.url ?? ""), code = decodeURIComponent(/#code=(.+)$/.exec(url)?.[1] ?? "");
    if (!code) throw new Error(`STOP  accept gave no set-password code: ${JSON.stringify(b)}`);
    secrets.push(code); const u = new URL(url, BASE); return { path: u.pathname + u.hash, code };   // the hand-off is a path on this server
  };
  const inviteBy = async (byStaffId: string, email: string) => {   // an invitation from the signed-in Owner, by its token
    const token = randomBytes(32).toString("base64url");
    sql(`insert into platform_invitation (id, firm_id, email, roles, token_hash, invited_by, expires_at) values (gen_random_uuid(), '${firmA.id}', '${email}', '{CASE_OFFICER}', '${createHash("sha256").update(token).digest("hex")}', 'staff:${byStaffId}', now() + interval '72 hours')`);
    return accept(token);
  };

  browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  const errors: string[] = [], seen: { page: Page; url: string; body: string | null }[] = [];
  const newPage = async (): Promise<Page> => {
    const ctx = await browser!.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }), p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(String(e)));
    p.on("request", (r: Request) => seen.push({ page: p, url: r.url(), body: r.postData() }));
    return p;
  };
  const kept = (p: Page) => p.evaluate(() => ({ url: location.href, s: JSON.stringify({ ...sessionStorage }), l: JSON.stringify({ ...localStorage }) }));
  const callbacks = (p: Page) => seen.filter((s) => s.page === p && s.url.endsWith("/api/platform/session/callback")).map((s) => JSON.parse(s.body ?? "{}") as { code?: string; password?: string });
  const axe = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(TAGS).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id);
  const fieldError = (p: Page) => p.locator("[data-new-password]").evaluate((e) => { const id = e.getAttribute("aria-describedby"); return id ? document.getElementById(id)?.textContent?.trim() ?? "" : ""; });
  const setPassword = async (p: Page, pw: string, again = pw) => {
    await p.locator("[data-new-password]").fill(pw); await p.locator("[data-confirm-password]").fill(again);
    await p.getByRole("button", { name: "Set password" }).click();
  };
  const finishSetUp = async (p: Page) => {
    await p.locator('[data-step="set-up"]').waitFor({ timeout: 15_000 });
    const key = (await p.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, "");
    const c = totpAt(fromBase32(key), Math.floor(Date.now() / 30_000)); secrets.push(c);
    await p.locator("[data-code-field]").fill(c); await p.getByRole("button", { name: "Finish set-up" }).click();
  };

  // ------------------------------------------------------------------ (a) the first Owner: link → form → set-up → /home
  const OWNER = "first.owner@example.com";
  const inv = await FO.firstOwner(deps, { firm: "sample-firm", email: OWNER, name: "First Owner" });
  const token = /\/invitation#t=([A-Za-z0-9_-]{43})/.exec(mail.inbox(OWNER).at(-1)?.text ?? "")?.[1] ?? "";
  ok("setup: the first-Owner tool mails an invitation", inv.ok && token.length === 43, inv);
  const link = await accept(token);
  const p = await newPage();
  await p.goto(`${BASE}${link.path}`);
  await p.locator("[data-set-password]").waitFor({ timeout: 20_000 });
  const k0 = await kept(p);
  ok("PF-4bs3b (a) pass: a fresh set-password link shows the form with the invited email read-only, the rule in words, a password and a confirm field",
    (await p.locator("[data-set-password-email]").inputValue()) === OWNER && (await p.locator("[data-set-password-email]").getAttribute("readonly")) !== null
      && (await p.getByText(PASSWORD_RULE_WORDS).count()) === 1 && (await p.getByLabel("New password").count()) === 1 && (await p.getByLabel("Type the password again").count()) === 1);
  ok("PF-4bs3b (d) pass: after load the code is not in the address, sessionStorage or localStorage", !k0.url.includes("code=") && !k0.url.includes(link.code) && !k0.s.includes(link.code) && !k0.l.includes(link.code), { url: k0.url, inSession: k0.s.includes(link.code), inLocal: k0.l.includes(link.code) });
  ok("PF-4bs3b: the code alone was posted once, in the body, and set nothing (Cognito still waits for the first password)",
    callbacks(p).length === 1 && callbacks(p)[0].code === link.code && callbacks(p)[0].password === undefined && fake.users.get(OWNER)?.status === "FORCE_CHANGE_PASSWORD");
  const a0 = await axe(p); ok("PF-4bs3b: axe clean at 1440 on the set-password form", a0.length === 0, a0.join(" | ") || undefined);
  await p.screenshot({ path: join(SHOTS, "set-password-1440.png"), fullPage: true });

  // show/hide (SHOW-PASSWORD: each field has its own "Show password" button, in place of one checkbox for both)
  await p.locator("[data-new-password]").fill("Visible-Check-01");
  const toggles = p.locator("[data-set-password] [data-password-toggle]");
  await toggles.nth(0).click(); await toggles.nth(1).click();
  ok("PF-4bs3b pass: Show password shows both fields as text; pressed again, they are hidden again",
    (await toggles.count()) === 2 && (await p.locator("[data-new-password]").getAttribute("type")) === "text" && (await p.locator("[data-confirm-password]").getAttribute("type")) === "text"
      && await toggles.nth(0).click().then(() => toggles.nth(1).click()).then(() => p.locator("[data-new-password]").getAttribute("type")) === "password");

  // (b) fail: two passwords that differ → said on the page, nothing sent
  const before = callbacks(p).length, pwOwner = good();
  await setPassword(p, pwOwner, `${pwOwner}x`);
  ok("PF-4bs3b (b) fail: two passwords that differ are said on the page and nothing is sent",
    (await p.getByText("The two passwords are not the same. Type it again.").count()) === 1 && callbacks(p).length === before);

  // (b) fail: the rule refused by the server's own check → the rule beside the field, the form and the code stay
  await setPassword(p, "short1A");
  await p.waitForFunction((w) => { const e = document.querySelector("[data-new-password]"); const id = e?.getAttribute("aria-describedby"); return !!id && document.getElementById(id)?.getAttribute("role") === "alert" && document.getElementById(id)?.textContent?.trim() === w; }, PASSWORD_RULE_WORDS, { timeout: 15_000 });
  ok("PF-4bs3b (b) fail: a password the rule refuses (422) shows the rule beside the password field, the form stays, the fields are emptied",
    (await fieldError(p)) === PASSWORD_RULE_WORDS && (await p.locator("[data-set-password]").count()) === 1 && (await p.locator("[data-new-password]").inputValue()) === "" && fake.users.get(OWNER)?.status === "FORCE_CHANGE_PASSWORD");
  // (b) fail: the pool's own policy refuses it (InvalidPasswordException) → the same words, never Cognito's
  fake.failAt("AdminSetUserPassword", { status: 400, type: "InvalidPasswordException", message: "Password does not conform to policy: Password must have symbol characters" });
  await setPassword(p, good());
  await p.waitForFunction(() => document.querySelector("[data-set-password] [role=alert]") !== null && !document.querySelector("[data-set-password] button[aria-busy=true]"), undefined, { timeout: 15_000 });
  await p.waitForTimeout(200);
  ok("PF-4bs3b (b) fail: a password the pool refuses shows our rule beside the field (never Cognito's words) and the form stays",
    (await fieldError(p)) === PASSWORD_RULE_WORDS && !(await p.content()).includes("symbol characters") && (await p.locator("[data-set-password]").count()) === 1, await fieldError(p));
  const a1 = await axe(p); ok("PF-4bs3b: axe clean at 1440 with the rule shown beside the field", a1.length === 0, a1.join(" | ") || undefined);
  await p.screenshot({ path: join(SHOTS, "set-password-refused-1440.png"), fullPage: true });

  // (b) fail, break m3: a password over 256 characters is sent whole (never cut by the field) and refused in words
  const long = `Aa1${"x".repeat(297)}`;
  await p.locator("[data-new-password]").fill(long);
  ok("PF-4bs3b (b) fail (break m3): the field keeps a 300-character password whole (no silent cut to 256)", (await p.locator("[data-new-password]").inputValue()).length === 300);
  await setPassword(p, long);
  await p.waitForFunction(() => !document.querySelector("[data-set-password] button[aria-busy=true]") && (document.querySelector("[data-new-password]") as HTMLInputElement | null)?.value === "", undefined, { timeout: 15_000 });
  ok("PF-4bs3b (b) fail (break m3): the server refuses it with the rule beside the field, and the form stays",
    (await fieldError(p)) === PASSWORD_RULE_WORDS && callbacks(p).at(-1)?.password?.length === 300 && fake.users.get(OWNER)?.status === "FORCE_CHANGE_PASSWORD");

  // (b)+(a) pass: the same link, a valid password → set-up → /home signed in
  await setPassword(p, pwOwner);
  await p.locator('[data-step="set-up"]').waitFor({ timeout: 15_000 });
  ok("PF-4bs3b (a)/(b) pass: after the refusals the same link still works: a valid password is set and the authenticator set-up shows (the key as text)",
    fake.users.get(OWNER)?.status === "CONFIRMED" && (await p.locator("[data-set-up-key]").count()) === 1 && (await p.getByText("Your password is set.").count()) === 1);
  const a2 = await axe(p); ok("PF-4bs3b: axe clean at 1440 on the set-up step after the password", a2.length === 0, a2.join(" | ") || undefined);
  await p.screenshot({ path: join(SHOTS, "set-up-after-password-1440.png"), fullPage: true });
  await finishSetUp(p);
  await p.waitForURL((u) => u.pathname === "/home", { timeout: 20_000 });   // a timeout throws: the check fails loudly
  const owner = await db.platformStaff.findFirstOrThrow({ where: { email: OWNER }, select: { id: true } });
  const k1 = await kept(p);
  const signedOut = shell.signOutControl(p);   // UI-3a: Sign out is in the user menu; its button is the frame's control
  const shown = await signedOut.first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
  ok("PF-4bs3b (a) pass: the authenticator code finishes it and the person lands on /home, signed in as the first Owner (their name and Sign out in the frame)",
    new URL(p.url()).pathname === "/home" && shown && (await p.locator("[data-staff-name]").innerText()).trim() === "First Owner", { url: p.url(), body: (await p.locator("body").innerText()).slice(0, 300) });
  ok("PF-4bs3b (d) pass: signed in, the code is in neither storage nor the address, and no request but the callback's body carried it",
    !k1.s.includes(link.code) && !k1.l.includes(link.code) && !k1.url.includes(link.code)
      && seen.filter((s) => (s.url.includes(link.code.slice(0, 40))) || ((s.body ?? "").includes(link.code.slice(0, 40)) && !s.url.endsWith("/api/platform/session/callback"))).length === 0, k1.url);
  await p.screenshot({ path: join(SHOTS, "home-after-set-password-1440.png"), fullPage: true });

  // ------------------------------------------------------------------ (c) the same link a second time → used, ask the Owner
  const p2 = await newPage();
  await p2.goto(`${BASE}${link.path}`);
  await p2.locator("[data-callback-refused]").waitFor({ timeout: 20_000 });
  ok("PF-4bs3b (c) fail: the link opened again after success shows the used link at once, never the form, and no password is asked",
    (await p2.locator("[data-callback-refused]").innerText()).includes("This sign-in link has been used or has expired") && (await p2.locator("[data-set-password]").count()) === 0);

  // (c) on submit: a code refused between the form and Set password → the used link plus "ask your Owner"
  const B = "case.officer@example.com", linkB = await inviteBy(owner.id, B);
  const p3 = await newPage(); await p3.goto(`${BASE}${linkB.path}`); await p3.locator("[data-set-password]").waitFor({ timeout: 20_000 });
  ok("PF-4bs3b (a) pass: a person the Owner invited gets the form with their own email", (await p3.locator("[data-set-password-email]").inputValue()) === B);
  const pwB = good();
  const other = await fetch(`${BASE}/api/platform/session/callback`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: linkB.code, password: pwB }) });   // the link used in another tab meanwhile
  await setPassword(p3, good());
  await p3.locator("[data-ask-owner]").waitFor({ timeout: 15_000 });
  ok("PF-4bs3b (c) fail: a link used meanwhile (401 SIGN_IN_CODE_REFUSED on Set password) shows the used link and \"Ask your firm's Owner to send a new set-password link.\"",
    other.status === 200 && (await p3.locator("[data-ask-owner]").innerText()) === "Ask your firm's Owner to send a new set-password link." && (await p3.locator("[data-set-password]").count()) === 0
      && fake.users.get(B)?.password === pwB);
  const a3 = await axe(p3); ok("PF-4bs3b: axe clean at 1440 on the used link with ask-your-Owner", a3.length === 0, a3.join(" | ") || undefined);
  await p3.screenshot({ path: join(SHOTS, "used-link-ask-owner-1440.png"), fullPage: true });

  // (c) fail, review I1: a link past its 60 minutes is refused at the first post, before any form → the ask-your-Owner line too
  const C = "late.person@example.com", linkC = await inviteBy(owner.id, C);
  clock.skew = 61 * 60_000;
  const p4 = await newPage(); await p4.goto(`${BASE}${linkC.path}`);
  await p4.locator("[data-callback-refused]").waitFor({ timeout: 20_000 });
  const askC = await p4.locator("[data-ask-owner]").count() ? await p4.locator("[data-ask-owner]").innerText() : "";
  clock.skew = 0;
  ok("PF-4bs3b (c) fail (review I1): a set-password link past its 60 minutes shows the used link and \"Ask your firm's Owner to send a new set-password link.\", never the form",
    askC === "Ask your firm's Owner to send a new set-password link." && (await p4.locator("[data-set-password]").count()) === 0 && fake.users.get(C)?.status === "FORCE_CHANGE_PASSWORD", askC);

  // fail, review I2: the password is set but the sign-in step after it is refused → "may already be set, sign in below", never
  // "Password not set" and never "ask your Owner" (the Owner's new link could no longer help)
  const D = "after.set@example.com", linkD = await inviteBy(owner.id, D);
  const p5 = await newPage(); await p5.goto(`${BASE}${linkD.path}`); await p5.locator("[data-set-password]").waitFor({ timeout: 20_000 });
  fake.failAt("AdminInitiateAuth", { status: 400, type: "NotAuthorizedException", message: "Incorrect username or password." });
  await setPassword(p5, good());
  await p5.locator("[data-callback-refused]").waitFor({ timeout: 15_000 });
  const wordsD = await p5.locator("[data-callback-refused]").innerText();
  ok("PF-4bs3b fail (review I2): a refusal after the password is set says it may already be set and to sign in below with it; no ask-your-Owner line, no \"Password not set\", the sign-in card is there",
    fake.users.get(D)?.status === "CONFIRMED" && wordsD.includes("Your password may already be set: sign in below with your email and the password you chose.")
      && (await p5.locator("[data-ask-owner]").count()) === 0 && (await p5.getByText("Password not set").count()) === 0 && (await p5.getByLabel("Password", { exact: true }).count()) === 1, wordsD);

  // fail (Copilot on #6242): the password's lock held elsewhere → 503 FIRM_BUSY: nothing set, the form and the link stay, and
  // the same link works once the lock is free
  const E = "busy.person@example.com", linkE = await inviteBy(owner.id, E);
  const subE = sql(`select identity_subject from platform_staff where email = '${E}'`);
  const p6 = await newPage(); await p6.goto(`${BASE}${linkE.path}`); await p6.locator("[data-set-password]").waitFor({ timeout: 20_000 });
  const holder = spawn(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-c", `begin; select pg_advisory_xact_lock(hashtext('${subE}')); select pg_sleep(9); commit;`], { stdio: "ignore" });
  const held = new Promise<void>((r) => holder.on("exit", () => r()));
  for (let i = 0; i < 50 && sql(`select count(*) from pg_locks where locktype = 'advisory' and granted`) === "0"; i++) await new Promise((r) => setTimeout(r, 100));
  const pwE = good();
  await setPassword(p6, pwE);
  await p6.locator("[data-set-password-error]").waitFor({ timeout: 20_000 });
  ok("PF-4bs3b fail (Copilot on #6242): a password post that waits too long for the lock (503 FIRM_BUSY) keeps the form and the link, says try again, and sets nothing",
    (await p6.locator("[data-set-password]").count()) === 1 && (await p6.locator("[data-ask-owner]").count()) === 0 && (await p6.locator("[data-set-password-error]").innerText()).includes("Try again")
      && fake.users.get(E)?.status === "FORCE_CHANGE_PASSWORD", await p6.locator("[data-set-password-error]").innerText());
  await held;
  await setPassword(p6, pwE);
  await p6.locator('[data-step="set-up"]').waitFor({ timeout: 15_000 });
  ok("PF-4bs3b pass (Copilot on #6242): once the lock is free, the same link and form set the password", fake.users.get(E)?.status === "CONFIRMED");

  ok("PF-4bs3b: no page error on any page", errors.length === 0, errors);
  const printed = seen.map((s) => s.url).join("\n");
  ok("PF-4bs3b: no password and no code in any request address", secrets.length > 4 && !secrets.some((v) => printed.includes(v)));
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
