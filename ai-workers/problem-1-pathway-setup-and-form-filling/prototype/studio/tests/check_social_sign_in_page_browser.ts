// SOCIAL-SIGN-IN part c (design product/screens/social-sign-in/concept.md §4, §5): the sign-in card's "Continue with Google"
// (and Microsoft) and the /sign-in/social page, in a real browser on the built web (web/dist, served by this check), with the
// social doors answered by this check (Playwright routes; part b's real doors are checked in process by
// tests/check_social_sign_in.ts). Each rule with a pass and a fail:
//   * the buttons: only the providers the server offers; none (and no "or") when it offers none or cannot answer; each a
//     plain link to the server's start door (no token, code or verifier on the page);
//   * every refusal code in the address shows its words in an alert, then the sign-in card; an unknown code shows the
//     general words, never the code itself;
//   * the set-up step: the key and the steps, heading focused; a wrong code says so and keeps the step; the right code
//     goes on to the provider's next round; the code step shows no key; an ended attempt says so;
//   * signed in: the refresh cookie becomes the tab's session through POST session/refresh (X-Requested-With), then Home;
//     no token in localStorage or sessionStorage;
//   * axe (WCAG 2.2 AA) at 1440 and 375 px on the set-up step and a refusal.
// The page's words equal the server's (api social-door.ts SOCIAL_WORDS) once part b is on the branch; until then the
// pinned copy below. US$0, no model call, no network.
//   (cd studio/web && vite build) && tsx --tsconfig studio/api/tsconfig.json studio/tests/check_social_sign_in_page_browser.ts
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, resolve, sep } from "node:path";
import { chromium, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const STUDIO = join(import.meta.dirname, ".."), DIST = join(STUDIO, "web", "dist");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "social-sign-in", "screenshots"); mkdirSync(SHOTS, { recursive: true });

/** Pinned from the page (web social-sign-in.tsx SOCIAL_PAGE_WORDS) and the server (social-door.ts SOCIAL_WORDS). */
const WORDS: Record<string, string> = {
  not_invited: "We couldn't find an invitation for this account. Ask your firm's Owner or Admin to invite this email address.",
  not_verified: "Your provider hasn't confirmed this email address. Confirm it with them, or sign in with your email and password.",
  not_active: "This staff account has been deactivated. Ask your firm's Owner or Admin.",
  firm_locked: "This firm's ExpatReady account is locked, so sign-in is not possible at the moment. ExpatReady will contact the firm's Owner.",
  firm_closed: "This firm's ExpatReady account is closed. Sign-in is no longer possible.",
  provider_off: "Your firm signs in with email and password.",
  other_account: "Your staff account is already linked to another account with this provider. Sign in with that account, or with your email and password.",
  expired: "That took too long. Start again.",
  cancelled: "Sign-in was cancelled. Start again, or sign in with your email and password.",
  refused: "That didn't work. Start again, or sign in with your email and password.",
  off: "Sign-in with Google is not set up on this server. Sign in with your email and password.",
  not_linked: "This account isn't linked yet. Sign in with your email and password, then link it on your Profile page.",
  link_mismatch: "This account's email isn't the one you're signed in with. Choose the account with your work email.",
};
const SERVER = join(STUDIO, "api", "src", "platform", "identity", "session", "social-door.ts");
if (existsSync(SERVER)) {
  const { SOCIAL_WORDS } = await import(SERVER) as { SOCIAL_WORDS: Record<string, string> };
  ok("the page's words are the server's, code for code", Object.keys(WORDS).every((k) => SOCIAL_WORDS[k] === WORDS[k]), Object.keys(WORDS).filter((k) => SOCIAL_WORDS[k] !== WORDS[k]));
} else console.log("NOTE  the server's social door is not on this branch yet: the words are checked against the pinned copy only");
const pageWords = readFileSync(join(STUDIO, "web", "src", "modules", "platform", "social-sign-in.tsx"), "utf8");
ok("the page's source holds every pinned refusal sentence", Object.values(WORDS).every((w) => pageWords.includes(JSON.stringify(w).slice(1, -1)) || pageWords.includes(w)), Object.entries(WORDS).filter(([, w]) => !pageWords.includes(w)).map(([k]) => k));

if (!existsSync(join(DIST, "index.html"))) { console.log("FAIL  web/dist is not built: run vite build in studio/web first"); process.exit(1); }
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2", ".png": "image/png", ".wasm": "application/wasm" };
const server = createServer((req, res) => {
  let path = "/"; try { path = decodeURIComponent((req.url ?? "/").split("?")[0]); } catch { /* the app's page */ }
  // only files inside web/dist (CodeQL: a path from the request never leaves it); anything else is the app's page
  const file = resolve(DIST, `.${path}`), inside = file.startsWith(DIST + sep);
  const real = inside && path !== "/" && !path.endsWith("/") && existsSync(file) ? file : join(DIST, "index.html");
  res.writeHead(200, { "content-type": TYPES[extname(real)] ?? "application/octet-stream" }); res.end(readFileSync(real));
});
await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
const BASE = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
const NEXT = "https://expatready-staging-staff.auth.ca-central-1.amazoncognito.com/oauth2/authorize?identity_provider=Google&code_challenge_method=S256&state=s&nonce=n&code_challenge=c";
const KEY = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
const LINK_AGAIN = "After you sign in, choose Link again.";
// A made-up unsigned token for the page (header, claims, no signature), built from parts so the push guard never reads it
// as a secret.
const TOKEN = [Buffer.from('{"alg":"none"}').toString("base64url"), Buffer.from('{"sub":"social-page"}').toString("base64url"), ""].join(".");

type Mock = { providers: unknown; step: { status: number; body: unknown }; code: (c: string) => { status: number; body: unknown };
  /** A signed-in person's other doors (Profile, Security): an answer, or undefined for the 404 below. */
  more?: (path: string, method: string, body: string | null) => { status: number; body: unknown } | undefined;
  /** ms the refresh door waits before answering (a slow session restore on a full page load). */
  refreshDelay?: number };
const calls: { path: string; method: string; headers: Record<string, string>; body: string | null }[] = [];
const browser = await chromium.launch(launchLib.launchOptions({ headless: true }));
async function open(m: Mock, path: string, width = 1440): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.route("https://expatready-staging-staff.auth.ca-central-1.amazoncognito.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<title>Provider</title><p data-provider-page>The provider's page</p>" }));
  await page.route(`${BASE}/api/**`, async (r) => {
    const u = new URL(r.request().url()), p = u.pathname;
    calls.push({ path: p, method: r.request().method(), headers: r.request().headers(), body: r.request().postData() });
    const json = (status: number, body: unknown) => r.fulfill({ status, contentType: status >= 400 ? "application/problem+json" : "application/json", body: JSON.stringify(body) });
    if (p === "/api/platform/session/social/providers") return m.providers === "down" ? json(503, { title: "Not set up" }) : json(200, { providers: m.providers });
    if (p === "/api/platform/session/social/step") return json(m.step.status, m.step.body);
    if (p === "/api/platform/session/social/code") { const c = (JSON.parse(r.request().postData() ?? "{}") as { code?: string }).code ?? ""; const a = m.code(c); return json(a.status, a.body); }
    if (p === "/api/platform/session/refresh") { if (m.refreshDelay) await new Promise((r) => setTimeout(r, m.refreshDelay)); return json(200, { token: TOKEN, tokenType: "Bearer", expiresIn: 3600 }); }
    const extra = m.more?.(p, r.request().method(), r.request().postData());
    if (extra) return json(extra.status, extra.body);
    if (p === "/api/platform/me") return json(401, { title: "Sign in", detail: "Sign in first.", code: "UNAUTHORIZED" });
    return json(404, { title: "Not found" });
  });
  await page.goto(`${BASE}${path}`);
  return page;
}
const google: Mock = { providers: ["google"], step: { status: 200, body: { step: "set-up", provider: "google", key: KEY, otpauth: `otpauth://totp/x?secret=${KEY}` } }, code: (c) => c === "123456" ? { status: 200, body: { next: NEXT } } : { status: 401, body: { title: "Code not accepted", detail: "That code didn't work. Check the code in your authenticator app and try again.", code: "CODE_REFUSED" } } };
const axe = async (page: Page, name: string) => { const r = await new AxeBuilder({ page }).withTags(TAGS).analyze(); ok(`axe: ${name}`, r.violations.length === 0, r.violations.map((v) => v.id)); };

try {
  // ---------------------------------------------------------------- the buttons on the sign-in card
  let page = await open(google, "/sign-in/social?social_error=expired");
  const g = page.locator("[data-social-button=google]");
  await g.waitFor();
  ok("pass: Google offered → one \"Continue with Google\" link to the server's start door", (await g.textContent())?.trim() === "Continue with Google" && (await g.getAttribute("href")) === "/api/platform/session/social/start?provider=google");
  ok("fail: Microsoft not offered → no Microsoft button", (await page.locator("[data-social-button=microsoft]").count()) === 0);
  await page.context().close();
  page = await open({ ...google, providers: ["google", "microsoft"] }, "/sign-in/social?social_error=expired");
  await page.locator("[data-social-button=microsoft]").waitFor();
  await page.locator("[data-sign-in-card]").screenshot({ path: join(SHOTS, "card-google-microsoft.png") });
  ok("pass: both offered → both buttons, then the email and password form", (await page.locator("[data-social-button]").count()) === 2 && (await page.locator("[data-password-sign-in]").count()) === 1);
  await page.context().close();
  for (const providers of [[], "down"]) {
    page = await open({ ...google, providers }, "/sign-in/social?social_error=expired");
    await page.locator("[data-password-sign-in]").waitFor(); await page.waitForTimeout(300);
    ok(`fail: ${providers === "down" ? "the server cannot say" : "none offered"} → no button and no "or"; email and password still there`, (await page.locator("[data-social-sign-in]").count()) === 0);
    await page.context().close();
  }

  // ---------------------------------------------------------------- every refusal in its words
  for (const [code, words] of Object.entries(WORDS)) {
    page = await open(google, `/sign-in/social?social_error=${code}`);
    const alert = page.locator("[data-social-refused]");
    await alert.waitFor();
    ok(`refusal ${code}: its words in an alert, then the sign-in card`, (await alert.textContent()) === words && (await page.locator("[role=alert] [data-social-refused]").count()) === 1 && (await page.locator("[data-sign-in-card]").count()) === 1);
    if (code === "not_invited") { await page.screenshot({ path: join(SHOTS, "refused-not-invited.png") }); await axe(page, "a refusal at 1440"); await page.setViewportSize({ width: 375, height: 800 }); await axe(page, "a refusal at 375"); }
    await page.context().close();
  }
  page = await open(google, "/sign-in/social?social_error=%3Cb%3Eraw%3C%2Fb%3E");
  await page.locator("[data-social-refused]").waitFor();
  ok("fail: an unknown code shows the general words, never the code", (await page.locator("[data-social-refused]").textContent()) === WORDS.refused && !(await page.content()).includes("raw</b>"));
  await page.context().close();

  // ---------------------------------------------------------------- the set-up step, the code, the next round
  page = await open(google, "/sign-in/social?social=set-up");
  await page.locator("[data-social-step=set-up]").waitFor();
  ok("set-up: the key and the steps, the heading focused", (await page.locator("[data-social-key]").textContent())?.replace(/\s/g, "").startsWith(KEY) === true && await page.evaluate(() => document.activeElement?.tagName === "H2"));
  await axe(page, "the set-up step at 1440");
  await page.locator("[data-social-step=set-up]").screenshot({ path: join(SHOTS, "set-up-step.png") });
  await page.setViewportSize({ width: 375, height: 800 }); await axe(page, "the set-up step at 375"); await page.setViewportSize({ width: 1440, height: 900 });
  await page.fill("[data-social-code]", "12345");
  await page.click("button[type=submit]");
  ok("fail: five digits → asked for six on the page, nothing sent", (await page.locator("[data-social-error]").textContent())?.includes("6 digits") === true && !calls.some((c) => c.path.endsWith("/social/code")));
  await page.fill("[data-social-code]", "000000"); await page.click("button[type=submit]");
  await page.locator("[data-social-error]").filter({ hasText: "didn't work" }).waitFor();
  ok("fail: a wrong code → the server's words, the step kept, the field focused and emptied", (await page.locator("[data-social-step=set-up]").count()) === 1 && await page.evaluate(() => (document.activeElement as HTMLInputElement | null)?.value === ""));
  await page.fill("[data-social-code]", "123 456");
  await Promise.all([page.waitForURL(/amazoncognito\.com\/oauth2\/authorize/), page.click("button[type=submit]")]);
  ok("pass: the right code (spaces taken out) → on to the provider's next round", (await page.locator("[data-provider-page]").count()) === 1 && calls.filter((c) => c.path.endsWith("/social/code")).at(-1)?.body === JSON.stringify({ code: "123456" }));
  await page.context().close();
  page = await open({ ...google, code: () => ({ status: 200, body: { next: "javascript:alert(1)" } }) }, "/sign-in/social?social=set-up");
  await page.locator("[data-social-code]").fill("123456"); await page.click("button[type=submit]");
  await page.locator("[data-social-refused]").waitFor();
  ok("fail: a next address that is not https is never followed", page.url().startsWith(BASE) && (await page.locator("[data-social-refused]").textContent())?.includes("does not understand") === true);
  await page.context().close();
  page = await open({ ...google, step: { status: 200, body: { step: "code", provider: "google" } } }, "/sign-in/social?social=code");
  await page.locator("[data-social-step=code]").waitFor();
  ok("the code step: no key, the field focused", (await page.locator("[data-social-key]").count()) === 0 && await page.evaluate(() => document.activeElement?.hasAttribute("data-social-code") === true));
  await page.context().close();
  page = await open({ ...google, step: { status: 401, body: { title: "Start again", detail: WORDS.expired, code: "ATTEMPT_EXPIRED" } } }, "/sign-in/social?social=code");
  await page.locator("[data-social-refused]").waitFor();
  ok("fail: an ended attempt → its words, then the sign-in card", (await page.locator("[data-social-refused]").textContent()) === WORDS.expired && (await page.locator("[data-sign-in-card]").count()) === 1);
  await page.context().close();

  // ---------------------------------------------------------------- signed in: the cookie becomes the session
  calls.length = 0;
  page = await open(google, "/sign-in/social?social=signed-in");
  await page.waitForURL(/\/home$/);
  const rf = calls.find((c) => c.path === "/api/platform/session/refresh");
  ok("pass: signed in → POST session/refresh with X-Requested-With, then Home", !!rf && rf.method === "POST" && rf.headers["x-requested-with"] === "XMLHttpRequest");
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
  ok("the access token is never written to localStorage or sessionStorage", !stored.includes(TOKEN.split(".")[1]), stored.slice(0, 200));
  ok("no address the page went through holds a token or a code", !/eyJ|code=\d/.test(page.url()));
  await page.context().close();

  // ---------------------------------------------------------------- Profile: "Link Google" (the only place a first link starts)
  const ME = { staffId: "11111111-1111-4111-8111-111111111111", firmId: "22222222-2222-4222-8222-222222222222", firmKey: "sample-firm", displayName: "Owner Sample", email: "owner@sample.example", roles: ["OWNER"], keys: ["agent/staff:manage", "agent/security-policy:manage"] };
  const ACCOUNT = { staffId: ME.staffId, displayName: ME.displayName, email: ME.email, roles: ME.roles, twoStep: { method: "authenticator" }, twoStepRequired: true, licence: null };
  let linkAnswer: { status: number; body: unknown } = { status: 200, body: { next: NEXT } };
  let settingHidden: boolean | "absent" = false; const putQueue: { status: number; body: unknown }[] = [];
  let firm = { google: false, microsoft: false, domain: null as string | null, offered: ["google"] }, putAnswer: { status: number; body: unknown } | null = null;
  const signedIn: Mock = { ...google, more: (p, method, body) => {
    if (p === "/api/platform/me") return { status: 200, body: ME };
    if (p === "/api/platform/me/account") return { status: 200, body: ACCOUNT };
    if (p === "/api/platform/me/passkeys") return { status: 200, body: { passkeys: [] } };
    if (p === "/api/platform/settings/two-step") return { status: 200, body: { required: true, changeable: false } };
    if (p === "/api/platform/session/social/link" && method === "POST") return linkAnswer;
    if (p === "/api/platform/session/sign-in" && method === "POST") return { status: 200, body: { step: "code", attempt: "attempt-1" } };
    if (p === "/api/platform/session/sign-in/code" && method === "POST") return (JSON.parse(body ?? "{}") as { code?: string }).code === "123456"
      ? { status: 200, body: { token: TOKEN, tokenType: "Bearer", expiresIn: 3600 } } : { status: 401, body: { title: "Code not accepted", detail: "That code didn't work.", code: "CODE_REFUSED" } };
    if (p === "/api/platform/settings/sign-in-providers" && method === "GET" && settingHidden === "absent") return { status: 404, body: { title: "Not found" } };
    if (p === "/api/platform/settings/sign-in-providers" && method === "GET" && settingHidden) return { status: 403, body: { title: "Not allowed", detail: "You can't change this.", code: "FORBIDDEN" } };
    if (p === "/api/platform/settings/sign-in-providers" && method === "GET") return { status: 200, body: firm };
    if (p === "/api/platform/settings/sign-in-providers" && method === "PUT") { const q = putQueue.shift(); if (q) return q; if (putAnswer) return putAnswer; firm = { ...firm, ...JSON.parse(body ?? "{}") }; return { status: 200, body: firm }; }
    return undefined;
  } };
  /** Signed in through the social page (the refresh cookie → this tab's session), then the app's own link to `to`. */
  const signedInAt = async (m: Mock, to: string) => {
    const pg = await open(m, "/sign-in/social?social=signed-in"); await pg.waitForURL(/\/home$/);
    await pg.evaluate((t) => { history.pushState({}, "", t); dispatchEvent(new PopStateEvent("popstate")); }, to);
    return pg;
  };
  calls.length = 0;
  page = await signedInAt(signedIn, "/account");
  const linkButton = page.locator("[data-social-link=google]");
  await linkButton.waitFor();
  ok("Profile: \"Sign in with Google\" row with Link Google (the providers this server offers)", (await linkButton.textContent())?.trim() === "Link Google" && (await page.locator("[data-social-link=microsoft]").count()) === 0);
  ok("Profile: the row says linking signs the person out on other devices (a link ends with a new sign-in, AG-1-55)", (await page.locator("[data-social-links]").textContent())?.includes("signs you out on your other devices") === true);
  await page.locator("[data-social-links]").screenshot({ path: join(SHOTS, "profile-link-google.png") });
  await axe(page, "Profile with the link row at 1440");
  await Promise.all([page.waitForURL(/amazoncognito\.com\/oauth2\/authorize/), linkButton.click()]);
  const lk = calls.find((c) => c.path === "/api/platform/session/social/link");
  ok("pass: Link Google → POST session/social/link {provider} with the bearer token, then the provider's round", !!lk && lk.method === "POST" && lk.body === JSON.stringify({ provider: "google" }) && /^Bearer /.test(lk.headers.authorization ?? "") && (await page.locator("[data-provider-page]").count()) === 1);
  await page.context().close();
  linkAnswer = { status: 409, body: { title: "Not allowed", detail: WORDS.provider_off, code: "PROVIDER_OFF" } };
  page = await signedInAt(signedIn, "/account");
  await page.locator("[data-social-link=google]").click();
  await page.locator("[data-social-link-said]").waitFor();
  ok("fail: the firm has Google off → the server's words in the live region, the page stays", (await page.locator("[data-social-link-said]").textContent()) === WORDS.provider_off && page.url().startsWith(BASE));
  await page.context().close();
  linkAnswer = { status: 401, body: { title: "Sign in again", detail: "This needs a recent sign-in: sign in again to continue.", code: "STEP_UP_REQUIRED" } };
  page = await signedInAt(signedIn, "/account");
  await page.locator("[data-social-link=google]").click();
  await page.locator("[role=dialog]").waitFor();
  ok("fail: an old sign-in → \"Confirm it's you\" opens (no link sent on)", (await page.locator("[role=dialog]").count()) === 1 && page.url().startsWith(BASE));
  await page.context().close();
  page = await signedInAt({ ...signedIn, providers: [] }, "/account");
  await page.locator("[data-social-links-none]").waitFor();
  ok("fail: none offered → \"Not offered on this server\", no Link button", (await page.locator("[data-social-link]").count()) === 0);
  await page.context().close();

  // ---------------------------------------------------------------- after a refusal, a sign-in from the card opens Home (#7591 review I1)
  /** The card's email, password and code; `code` decides whether the sign-in succeeds. */
  const cardSignIn = async (pg: Page, code: string, within = "[data-sign-in-card]") => {
    if (within === "[role=dialog]") await pg.locator("[data-sign-in-again]").click();   // the dialog's own form, its email fixed
    else await pg.locator(`${within} [data-email-field]`).fill(ME.email);
    await pg.locator(`${within} [data-password-field]`).fill("a-password-for-the-mock");
    await pg.locator(`${within} [data-password-sign-in] button[type=submit]`).click();
    await pg.locator(`${within} [data-code-field]`).fill(code); await pg.locator(`${within} [data-code-field]`).press("Enter");
  };
  page = await open(signedIn, "/sign-in/social?social_error=not_linked");
  await page.locator("[data-social-refused]").waitFor();
  await cardSignIn(page, "000000");
  await page.waitForTimeout(500);
  ok("fail: after the refusal, a wrong code at the card below → still on the refusal, no Home", new URL(page.url()).pathname === "/sign-in/social" && (await page.locator("[data-social-refused]").count()) === 1);
  await page.locator("[data-sign-in-card] [data-code-field]").fill("123456"); await page.locator("[data-sign-in-card] [data-code-field]").press("Enter");
  await page.waitForURL(/\/home$/, { timeout: 5000 }).catch(() => undefined);
  ok("pass: after the refusal, a sign-in from the card below → Home", new URL(page.url()).pathname === "/home");
  await page.context().close();

  // ---------------------------------------------------------------- Profile: back from "Confirm it's you" (#7591 review I2)
  linkAnswer = { status: 401, body: { title: "Sign in again", detail: "This needs a recent sign-in: sign in again to continue.", code: "STEP_UP_REQUIRED" } };
  page = await signedInAt(signedIn, "/account");
  await page.locator("[data-social-link=google]").click();
  await page.locator("[role=dialog]").waitFor();
  await page.keyboard.press("Escape"); await page.locator("[role=dialog]").waitFor({ state: "detached" });
  await page.waitForTimeout(300);
  ok("fail: \"Confirm it's you\" closed without signing in → no \"choose Link again\" words", (await page.locator("[data-social-link-said]").count()) === 0);
  await page.locator("[data-social-link=google]").click();
  await page.locator("[role=dialog]").waitFor();
  await cardSignIn(page, "123456", "[role=dialog]");
  const again = page.locator("[data-social-link-said]").filter({ hasText: LINK_AGAIN });
  await again.waitFor({ timeout: 5000 }).catch(() => undefined);
  ok("pass: signed in again in \"Confirm it's you\" → Profile says to choose Link again, and Link Google has the focus (the passkeys row never takes the change)",
    (await again.count()) === 1 && await page.evaluate(() => document.activeElement?.getAttribute("data-social-link") === "google"));
  await page.context().close();

  // ---------------------------------------------------------------- a refused Link round, back signed in (#7591 review I3)
  const refusalLoad = async (pg: Page, code: string) => { await pg.goto(`${BASE}/sign-in/social?social_error=${code}`); };
  for (const code of ["link_mismatch", "cancelled", "other_account"]) {
    page = await signedInAt(signedIn, "/account");
    await refusalLoad(page, code);
    await page.locator("[data-social-still-in], [data-sign-in-card]").first().waitFor();
    await page.waitForTimeout(500);
    ok(`pass: signed in, a refused Link round (${code}) on a full load → its words, "You are still signed in", a link back to Profile; no "Not signed in", no sign-in card, not Home`,
      (await page.locator("[data-social-still-in] [data-social-refused]").textContent()) === WORDS[code] && (await page.locator("[data-sign-in-card]").count()) === 0 && !(await page.content()).includes("Not signed in") && (await page.locator("[data-social-back]").getAttribute("href")) === "/account" && new URL(page.url()).pathname === "/sign-in/social");
    if (code === "link_mismatch") {
      await axe(page, "signed in, a refused Link round at 1440");
      await page.locator("[data-social-back]").click(); await page.locator("[data-social-links]").waitFor();
      ok("pass: \"Back to your Profile\" opens Profile, still signed in", new URL(page.url()).pathname === "/account");
    }
    await page.context().close();
  }
  const slow: Mock = { ...signedIn };
  page = await signedInAt(slow, "/account");
  slow.refreshDelay = 1500;
  await refusalLoad(page, "link_mismatch");
  await page.waitForTimeout(2500);
  ok("fail-safe: the session restore answers slowly → no jump to Home, the words kept with \"You are still signed in\"", new URL(page.url()).pathname === "/sign-in/social" && (await page.locator("[data-social-still-in] [data-social-refused]").textContent()) === WORDS.link_mismatch);
  await page.context().close();
  page = await open(google, "/sign-in/social?social_error=link_mismatch");
  await page.locator("[data-social-refused]").waitFor();
  ok("fail: signed out, the same refusal → \"Not signed in\" and the sign-in card", (await page.locator("[role=alert] [data-social-refused]").count()) === 1 && (await page.locator("[data-sign-in-card]").count()) === 1 && (await page.locator("[data-social-still-in]").count()) === 0);
  await page.context().close();

  // ---------------------------------------------------------------- Security: the firm's setting (agent/staff:manage)
  calls.length = 0;
  page = await signedInAt(signedIn, "/platform/security");
  await page.locator("[data-sign-in-providers]").waitFor();
  ok("Security: the firm's sign-in setting, off by default, Google offered", (await page.locator("[data-sign-in-provider=google]").isChecked()) === false && (await page.locator("[data-sign-in-provider=microsoft]").count()) === 0);
  await page.locator("[data-sign-in-provider=google]").check();
  await page.locator("[data-sign-in-providers] button[type=submit]").click();
  await page.locator("[data-sign-in-providers-result]").filter({ hasText: "Saved." }).waitFor();
  const put = calls.find((c) => c.path === "/api/platform/settings/sign-in-providers" && c.method === "PUT");
  ok("pass: Google turned on → PUT {google: true, microsoft: false, domain: null}, \"Saved.\"", put?.body === JSON.stringify({ google: true, microsoft: false, domain: null }));
  await page.locator("[data-sign-in-providers]").screenshot({ path: join(SHOTS, "security-sign-in-providers.png") });
  await axe(page, "Security with the setting at 1440"); await page.setViewportSize({ width: 375, height: 800 }); await axe(page, "Security with the setting at 375");
  await page.context().close();
  putAnswer = { status: 400, body: { title: "Not saved", detail: "Microsoft needs the firm's email domain", code: "INVALID_INPUT" } };
  firm = { google: false, microsoft: false, domain: null, offered: ["google", "microsoft"] };
  page = await signedInAt(signedIn, "/platform/security");
  await page.locator("[data-sign-in-provider=microsoft]").check();
  await page.locator("[data-sign-in-providers] button[type=submit]").click();
  await page.locator("[data-sign-in-providers-failed] .text-text-danger").waitFor();
  ok("fail: Microsoft without the domain → the server's words in an alert, nothing shown as saved", (await page.locator("[role=alert][data-sign-in-providers-failed]").textContent())?.includes("Microsoft needs the firm's email domain") === true && !(await page.locator("[data-sign-in-providers-result]").textContent())?.includes("Saved"));
  await page.context().close();
  settingHidden = true;
  page = await signedInAt(signedIn, "/platform/security");
  await page.waitForTimeout(800);
  ok("fail: a person the server refuses the setting (403) → no setting and no error on Security", (await page.locator("[data-sign-in-providers]").count()) === 0 && (await page.locator("[data-sign-in-providers-refused]").count()) === 0);
  await page.context().close();
  settingHidden = "absent";
  page = await signedInAt(signedIn, "/platform/security");
  await page.waitForTimeout(800);
  ok("fail: a server without the setting's door yet (404, part b not merged) → no setting and no error on Security", (await page.locator("[data-sign-in-providers]").count()) === 0 && (await page.locator("[data-sign-in-providers-refused]").count()) === 0);
  await page.context().close();
  settingHidden = false; putAnswer = null;
  firm = { google: false, microsoft: false, domain: null, offered: ["google"] };
  putQueue.push({ status: 401, body: { title: "Sign in again", detail: "This needs a recent sign-in: sign in again to continue.", code: "STEP_UP_REQUIRED" } });
  page = await signedInAt(signedIn, "/platform/security");
  await page.locator("[data-sign-in-provider=google]").check();
  await page.locator("[data-sign-in-providers] button[type=submit]").click();
  await page.locator("[role=dialog]").waitFor();
  const signedAgainAt = calls.length;
  await cardSignIn(page, "123456", "[role=dialog]");
  await page.locator("[data-sign-in-providers-result]").filter({ hasText: "Saved." }).waitFor({ timeout: 5000 }).catch(() => undefined);
  await page.waitForTimeout(500);
  const after = calls.slice(signedAgainAt).filter((c) => c.path === "/api/platform/settings/sign-in-providers");
  ok("pass: Save → \"Confirm it's you\" → signed in again → the waiting change is sent once (PUT), no read races it, the box shows it saved",
    after.length === 1 && after[0].method === "PUT" && after[0].body === JSON.stringify({ google: true, microsoft: false, domain: null }) && await page.locator("[data-sign-in-provider=google]").isChecked() && (await page.locator("[data-sign-in-providers-result]").textContent())?.includes("Saved.") === true, calls.slice(signedAgainAt).map((c) => `${c.method} ${c.path} ${c.body ?? ""}`));
  await page.context().close();
} catch (e) {
  ok("the check ran to the end", false, String((e as Error)?.stack ?? e));
} finally {
  await browser.close();
  server.close();
}
process.exit(summary() ? 1 : 0);
