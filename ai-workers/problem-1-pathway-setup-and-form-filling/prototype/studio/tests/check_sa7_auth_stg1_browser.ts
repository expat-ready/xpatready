// SA7-AUTH-STG1 (R1.93; tech lead, Lead 4, 15 Dec): the console's sign-in card in a browser, as the server's door says.
//   C1 Cognito: the card shows email, then password, then the code (no stand-in, no stand-in words); a person signs in with
//      password plus the code from their app and reaches /system (their name in the header, /api/system/me underneath);
//      fail: a wrong code stays on the code step with the door's words, no session kept;
//   C2 Cognito, first time: the set-up key is shown; the app's code from that key finishes set-up and signs in;
//   S  stand-in: the stand-in form and its words show where the stand-in exists, and it still signs in;
//   N  no sign-in on the server: "not set up", and no stand-in words.
// One process: a scratch database, small Nest apps of the feature's own classes serving the built web app (web/dist),
// the recorded fake Cognito (tests/fixtures/pf4bs-cognito) on our staff's own pool; never :4400, no network, US$0.
// Needs the web app built (tools/web-fresh.sh build). Screenshots (deviceScaleFactor 1) in product/screens/SA7-AUTH-STG1/.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_sa7_auth_stg1_browser.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { fakeSignIn, fromBase32, totpAt } from "./fixtures/pf4bs-cognito/fake-sign-in.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), WEB = join(STUDIO, "web", "dist");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "SA7-AUTH-STG1", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_sa7stg1b_scratch_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
if (!existsSync(join(WEB, "index.html"))) { console.log("STOP  the web app is not built (tools/web-fresh.sh build)"); process.exit(2); }

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { PlatformClock, IdentityRefused } = await import("../api/src/platform/identity/port.ts");
const { CognitoIdentity } = await import("../api/src/platform/identity/cognito.ts");
const { CognitoSignIn } = await import("../api/src/platform/identity/session/cognito-sign-in.ts");
const { SystemLocalIdentity } = await import("../api/src/platform/system-identity/local.ts");
const { SYSTEM_IDENTITY_PORT, SystemIdentity } = await import("../api/src/platform/system-identity/service.ts");
const { SystemGuard, SystemPlaneWall } = await import("../api/src/platform/system-identity/guard.ts");
const { SystemIdentityController } = await import("../api/src/platform/system-identity/routes.ts");
const { SystemStaffAccess } = await import("../api/src/platform/system-identity/staff.ts");
const { SYSTEM_SESSION_POLICY } = await import("../api/src/platform/system-identity/keys.ts");
const { STAFF_DEPLOYMENT, StaffSessionController, StaffSessionPolicy, deploymentFromConfig } = await import("../api/src/platform/system-identity/session-policy.ts");
const { SYSTEM_SIGN_IN_BOX, SYSTEM_SIGN_IN_PORT, SystemCognitoDoor } = await import("../api/src/platform/system-identity/cognito-door.ts");
const { PlatformSettingService } = await import("../api/src/platform/platform-settings/service.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { serveWeb } = await import("../api/src/platform/http/web-static.ts");
const { COPY } = await import("../web/src/modules/system/contract.ts");

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const POOL = "ca-central-1_SA7Browser", CLIENT = "sa7browserclient", KEYS = { accessKeyId: "AKIDSA7STG1BROWSER", secretAccessKey: "sa7-made-up-secret-not-a-key" };
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("sa7 browser key", randomBytes(32).toString("base64"))]]) });

async function makeApp(o: { systemPort: unknown; signIn?: unknown }) {
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, PlatformClock,
    { provide: SYSTEM_IDENTITY_PORT, useValue: o.systemPort }, SystemIdentity, SystemStaffAccess, SystemPlaneWall, PlatformSettingService,
    { provide: SYSTEM_SIGN_IN_PORT, useValue: o.signIn ?? null }, { provide: SYSTEM_SIGN_IN_BOX, useValue: box }, SystemCognitoDoor,
    { provide: STAFF_DEPLOYMENT, useFactory: deploymentFromConfig }, StaffSessionPolicy, { provide: SYSTEM_SESSION_POLICY, useExisting: StaffSessionPolicy },
    SystemGuard, { provide: APP_GUARD, useExisting: SystemGuard }];
  @Module({ controllers: [SystemIdentityController, StaffSessionController], providers: providers as never[] }) class TestApp {}
  const app = await NestFactory.create<NestExpressApplication>(TestApp, { logger: false });
  serveWeb(app, WEB);
  await app.listen(0, "127.0.0.1");
  return { app, base: `http://localhost:${(app.getHttpServer().address() as { port: number }).port}` };
}

const apps: { close(): Promise<void> }[] = [];
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
// `localCopy`: GET /api/demo/status answers as on a local copy (this check's app has no demo routes), so `useDemoChrome`
// is on (QA-1301: the stand-in's words show only there, and only while not recording).
const pageAt = async (base: string, localCopy = false) => { const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }); const p = await ctx.newPage(); if (localCopy) await p.route("**/api/demo/status", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" })); await p.goto(`${base}/system/firms`); return p; };
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
const cardText = (p: Page) => p.locator("[data-system-sign-in]").innerText({ timeout: 15_000 }).catch(() => "");
try {
  sql(`insert into plat_setting_version (id, key, version, value, changed_by, changed_by_name, reason) values (gen_random_uuid(), 'staff.approved_email_domains', 2, '["expatready.example"]', 'staff:sa7-check', 'sa7 check', 'the check''s Sample domain')`);
  const fake = fakeSignIn(POOL, CLIENT, () => Date.now());
  const PW = "Sample-Staff-pass-0202";
  const person = async (email: string, name: string) => {
    const u = fake.add(email, PW);
    await db.platSystemStaff.create({ data: { email, displayName: name, identitySubject: u.sub, grants: { create: [{ roleCode: "platform-owner" }] } } });
    return u;
  };
  const owner = await person("owner@expatready.example", "Sample Owner"); owner.secret = randomBytes(20);
  await person("newbie@expatready.example", "Sample Newbie");
  const cogId = new CognitoIdentity({ userPoolId: POOL, clientId: CLIENT, mfaRequired: true }); cogId.cacheJwks(fake.jwks as never);
  const port = new CognitoSignIn({ userPoolId: POOL, clientId: CLIENT, mfaRequired: true }, { requestHandler: fake.requestHandler as never, credentials: KEYS, serverPath: "/api/system/session/cognito" });
  const C = await makeApp({ systemPort: cogId, signIn: port }); apps.push(C.app);

  // ---- C1: email → password → code → /system
  const p1 = await pageAt(C.base);
  await p1.locator("[data-system-sign-in][data-door='cognito']").waitFor({ timeout: 15_000 });
  const t1 = await cardText(p1);
  ok("SA7-STG1 C1 the Cognito card: email and password fields, no stand-in form", await p1.locator("[data-email-field]").isVisible() && await p1.locator("[data-password-field]").isVisible() && (await p1.locator("[data-stand-in-sign-in]").count()) === 0);
  ok("SA7-STG1 C1 the Cognito card: no 'stand-in' words anywhere on it (closes the film Minor)", !/stand-in/i.test(t1) && t1.includes(COPY.cognitoLead), t1);
  ok("SA7-STG1 C1 the Cognito card: no passkey button (SA7-AUTH keeps passkeys)", (await p1.locator("[data-passkey-button]").count()) === 0);
  await shot(p1, "c1-password-step-1440");
  await p1.locator("[data-email-field]").fill("owner@expatready.example");
  await p1.locator("[data-password-field]").fill(PW);
  await p1.getByRole("button", { name: "Next" }).click();
  await p1.locator("[data-password-sign-in][data-step='code']").waitFor({ timeout: 15_000 });
  ok("SA7-STG1 C1 code step shown after the password, for the person's email", (await p1.locator("[data-password-sign-in]").innerText()).includes("owner@expatready.example"));
  await shot(p1, "c1-code-step-1440");
  const wrong = fake.code("owner@expatready.example") === "000000" ? "111111" : "000000";
  await p1.locator("[data-code-field]").fill(wrong);
  await p1.getByRole("button", { name: "Verify" }).click();
  const wrongWords = await p1.locator("[data-sign-in-error]").innerText({ timeout: 15_000 }).catch(() => "");
  const keptAfterWrong = await p1.evaluate(() => sessionStorage.getItem("xr-system-session"));
  ok("SA7-STG1 C1 fail: a wrong code stays on the code step with the door's words, no session kept", /code didn't work/i.test(wrongWords) && keptAfterWrong === null && (await p1.locator("[data-password-sign-in][data-step='code']").count()) === 1, { wrongWords, keptAfterWrong });
  await p1.locator("[data-code-field]").fill(fake.code("owner@expatready.example"));
  await p1.getByRole("button", { name: "Verify" }).click();
  const who = await p1.locator("[data-system-who]").innerText({ timeout: 15_000 }).catch(() => "");
  const kept = await p1.evaluate(() => JSON.parse(sessionStorage.getItem("xr-system-session") ?? "null") as { token?: string } | null);
  const me = kept?.token ? await fetch(`${C.base}/api/system/me`, { headers: { authorization: `Bearer ${kept.token}` } }).then((r) => r.json() as Promise<{ name?: string }>) : null;
  ok("SA7-STG1 C1 pass: password plus the code signs in and reaches /system (the name in the header, /api/system/me underneath)", who === "Sample Owner" && /\/system\//.test(p1.url()) && me?.name === "Sample Owner" && (await p1.locator("[data-system-sign-in]").count()) === 0, { who, url: p1.url(), me });
  await shot(p1, "c1-signed-in-1440");

  // ---- C2: first time: set-up key, then the app's code
  const p2 = await pageAt(C.base);
  await p2.locator("[data-email-field]").fill("newbie@expatready.example");
  await p2.locator("[data-password-field]").fill(PW);
  await p2.getByRole("button", { name: "Next" }).click();
  await p2.locator("[data-password-sign-in][data-step='set-up']").waitFor({ timeout: 15_000 });
  const key = (await p2.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, "");
  const setUpText = await p2.locator("[data-set-up]").innerText();
  ok("SA7-STG1 C2 set-up: the key is shown, in the console's words (not a firm's)", /^[A-Z2-7]{16,}=*$/.test(key) && /console/i.test(setUpText) && !/your firm/i.test(setUpText), { key, setUpText: setUpText.slice(0, 200) });
  await shot(p2, "c2-set-up-1440");
  await p2.locator("[data-code-field]").fill(totpAt(fromBase32(key), Math.floor(Date.now() / 30_000)));
  await p2.getByRole("button", { name: "Finish set-up" }).click();
  const who2 = await p2.locator("[data-system-who]").innerText({ timeout: 15_000 }).catch(() => "");
  ok("SA7-STG1 C2 pass: the app's code finishes set-up and reaches /system", who2 === "Sample Newbie" && /\/system\//.test(p2.url()), { who2, url: p2.url() });

  // ---- C3 (review N1, breaker m1): a refusal after the right code (a domain off the list) starts again at the password, in words
  const off = await person("someone@not-approved.example", "Sample Off-list"); off.secret = randomBytes(20);
  const p3 = await pageAt(C.base);
  await p3.locator("[data-email-field]").fill("someone@not-approved.example");
  await p3.locator("[data-password-field]").fill(PW);
  await p3.getByRole("button", { name: "Next" }).click();
  await p3.locator("[data-password-sign-in][data-step='code']").waitFor({ timeout: 15_000 });
  await p3.locator("[data-code-field]").fill(fake.code("someone@not-approved.example"));
  await p3.getByRole("button", { name: "Verify" }).click();
  await p3.locator("[data-password-sign-in][data-step='password'] [data-sign-in-error]").waitFor({ timeout: 15_000 }).catch(() => undefined);
  const offWords = await p3.locator("[data-sign-in-error]").innerText().catch(() => "");
  ok("SA7-STG1 C3 a domain off the list: back to the password step with the server's words, no session kept", /domain is not approved/i.test(offWords) && (await p3.locator("[data-password-sign-in][data-step='password']").count()) === 1 && (await p3.evaluate(() => sessionStorage.getItem("xr-system-session"))) === null, offWords);
  await shot(p3, "c3-domain-refused-1440");

  // ---- S: the stand-in where it exists
  const S = await makeApp({ systemPort: new SystemLocalIdentity("sa7-local-standin-key-0123456789abcdef", () => Date.now()) }); apps.push(S.app);
  const pl = await pageAt(S.base);   // QA-1301: off a local copy (no demo status) the form stays, its words go
  await pl.locator("[data-system-sign-in][data-door='stand-in']").waitFor({ timeout: 15_000 });
  await pl.waitForTimeout(500);
  const tl = await cardText(pl);
  ok("SA7-STG1 S the stand-in card off a local copy (QA-1301): the form, but no stand-in words", (await pl.locator("[data-stand-in-sign-in]").count()) === 1 && !/stand-in/i.test(tl) && (await pl.locator("[data-system-sign-in-stand-in]").count()) === 0, tl);
  await pl.context().close();
  const ps = await pageAt(S.base, true);
  await ps.locator("[data-system-sign-in][data-door='stand-in']").waitFor({ timeout: 15_000 });
  await ps.locator("[data-system-sign-in-stand-in]").waitFor({ timeout: 15_000 }).catch(() => undefined);
  const ts = await cardText(ps);
  ok("SA7-STG1 S the stand-in card: the stand-in form and its words, no password field", (await ps.locator("[data-stand-in-sign-in]").count()) === 1 && ts.includes(COPY.standInLead) && (await ps.locator("[data-password-field]").count()) === 0, ts);
  await shot(ps, "s-stand-in-1440");
  await ps.getByLabel("Work email").fill("owner@expatready.example");
  await ps.getByRole("button", { name: "Sign in" }).click();
  ok("SA7-STG1 S pass: the stand-in still signs in locally", (await ps.locator("[data-system-who]").innerText({ timeout: 15_000 }).catch(() => "")) === "Sample Owner");

  // ---- N: no sign-in on this server
  const none = { via: "cognito" as const, async verify(): Promise<never> { throw new IdentityRefused("not set up", "SIGN_IN_NOT_SET_UP"); } };
  const N = await makeApp({ systemPort: none }); apps.push(N.app);
  const pn = await pageAt(N.base);
  await pn.locator("[data-system-sign-in][data-door='none']").waitFor({ timeout: 15_000 });
  const tn = await cardText(pn);
  ok("SA7-STG1 N no sign-in: 'not set up', no form, no stand-in words", tn.includes(COPY.standInOff) && !/stand-in/i.test(tn) && (await pn.locator("form").count()) === 0, tn);
  await shot(pn, "n-not-set-up-1440");
} catch (e) {
  fail++; console.log(`FAIL  unexpected error — ${(e as Error)?.stack ?? e}`);
} finally {
  await browser.close();
  for (const a of apps) await a.close().catch(() => undefined);
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the cluster's sweep */ }
}
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
