// QA-1302 (qa explore film-path, 15 Dec; Major): one frame for the firm's pages and the case area, and the acting person is
// the signed-in one. In a real browser on the finished story, signed in to the Sample firm as its Owner (Elena Marchetti,
// Sample) through the local stand-in, recording on as the film is shot. Each rule has a pass and a fail:
//   FF1  Home › Cases and the family case keep the firm's frame at 1440 and 390 px: the firm's name, the signed-in person,
//        Sign out and the staff menu with Work and Settings; no simulated picker; the browser's simulated person is never
//        set (xr-actor stays unset). Fail: the same judge on the local copy's simulated case area (no one signed in).
//   FF2  the film's case → settings step: from the case page the menu's Settings opens the settings hub in one click.
//   FF3  the case is worked AS the signed-in person: a case write ("Generate a new copy") goes with x-actor user-R (Elena's
//        case-side id from GET /api/platform/me actorId) and the staff session, and the firm's audit lines for it name
//        Elena Marchetti; fail: no audit line since the walk names the Case officer (Jordan Reyes) or user-O.
//   FF4  a simulated client chosen in this browser before signing in (xr-actor user-P) does not take over: the signed-in
//        person still gets the firm's frame and the staff case list; the stored simulated person is left as it was.
//   FF5  the simulated picker still works for local development: with no one signed in the case area keeps its picker and
//        acts as the case officer, as before (BK-4a); after Sign out on a case page the signed-in person's name is gone.
//   FF6  (breaker B1) a staff member the firm invited has no simulated id (their case-side id is their staff id): stood in by
//        a seeded person (Daniel Osei, Sample) whose actor_id is cleared on this copy's database, as an invitation leaves it.
//        They get the firm's frame on Cases, the case page's staff view, its review and case-check pages (never the
//        simulated sign-in or "This page is for the case officer"), and a case write goes as their own id. Fail: the stand-in
//        holds (GET /platform/me actorId is not a simulated id).
//   FF7  (review I2) signed in, the case page's hand-off lines keep their words (what was done, what is next) and show no
//        "Hand to …" button (it changes the simulated person). Fail: with no one signed in the button is there (FF5's tab).
//   FF8  (tech lead, option 1) the case area stays in the firm's frame through a session that ends by itself (its sections
//        say so in place: check_csdl3_milestones_browser.ts DW11), and only an explicit Sign out leaves it: after Sign out
//        on a case page the local copy's simulated case area is drawn (data-frame="cases"). Fail (stand-in): every other
//        firm page keeps the frame's own sign-in card in place of the page: Home, after the session ended elsewhere.
//   FF9  (fresh review r1 Nit 1) after a real token refresh (a remembered password-and-code sign-in, the browser's clock
//        fast-forwarded as check_pf4br_web_refresh does) the case page's calls still go as the person's own id with the
//        session, and Sign out still leaves for the simulated case area: the page compares the session's handle, which a
//        refresh keeps, never the token it replaces. Fail (stand-in): the refresh did happen (a new token was sent).
//   FF10 (tech lead, comment 7748720940) the server never lets B act as A: a case write that carries person B's staff session
//        and person A's case-side id (x-actor user-R, the Owner's) is written as B (the case door puts its own marker in
//        place of x-actor whenever a valid session is sent: case-firm-door.ts sessionPerson, core.ts actorOf), never as A.
//        Fail (stand-in): the same write with A's own session is written as A, so the audit column does record the person.
// No model call (US$0). Never the demo. The story is loaded here (reset first) unless the copy already holds a done one.
//   zsh studio/tools/isolated.sh scr_qa1302 4443 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SECRET_BOX_KEYS=1:cGY0YnItd2ViLXJlZnJlc2gtc2FtcGxlLWtleS0zMmI= PLATFORM_SECRET_BOX_KEY_VERSION=1 && tsx studio/tests/check_qa1302_firm_frame_browser.ts 4443 xr_studio_scr_qa1302
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { chromium, type Browser, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { signOutControl, signOutViaUserMenu, staffMenu, staffMenuLink, staffMenuGroups, openPhoneMenu } = shell;

const PORT = Number(process.argv[2] ?? 4443), BASE = `http://localhost:${PORT}`, DB = process.argv[3] ?? "xr_studio_scr_qa1302";
const BREW = "/opt/homebrew/opt/postgresql@18/bin/psql", PSQL = process.env.PSQL || (existsSync(BREW) ? BREW : "psql");
const sql = (q: string) => execFileSync(PSQL, [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8" }).trim();
if (PORT === 4400) { console.log("refused: this check resets the demo and loads the finished story; run it on an isolated copy, never the demo (:4400)"); process.exit(2); }
const OWNER = "representative@sample-firm.example.com", FIRM = "Sample immigration firm", NAME = "Elena Marchetti";
let pass = 0, fail = 0;
const ok = (name: string, c: boolean, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`); };
const call = async (method: string, path: string, body?: unknown, auth?: string) => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(auth ? { authorization: `Bearer ${auth}` } : { "x-actor": "user-A" }) }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) as Record<string, any> | null }; // eslint-disable-line @typescript-eslint/no-explicit-any -- route answers read loosely, as the other API checks do
};

// 0. The finished story (as check_pl1_case_page_speed_browser.ts).
let story = (await call("GET", "/demo/status")).body?.story ?? null;
if (story?.state !== "done" || !story?.cases?.family) {
  const reset = await call("POST", "/demo/reset", { confirm: "RESET" });
  const started = await call("POST", "/demo/checkpoints/finished-story", { confirm: "RESET" });
  ok("QA-1302 setup: the demo resets and the finished story starts", reset.status < 300 && started.status === 202, [reset.status, started.status]);
  for (const until = Date.now() + 900_000; Date.now() < until;) {
    await new Promise((res) => setTimeout(res, 3000));
    story = (await call("GET", "/demo/status")).body?.story ?? null;
    if (story?.state !== "running") break;
  }
}
const family: string | null = story?.cases?.family ?? null;
ok("QA-1302 setup: the finished story is done and names its family case", story?.state === "done" && !!family, story?.error ?? story?.state);
if (!family) { console.log(`\n${pass} passed, ${fail} failed`); process.exit(1); }

/** A browser tab at this width; `actor` is the simulated person stored before the first page (null: none). */
async function tab(b: Browser, width: number, actor: string | null = null, recording = true): Promise<Page> {
  const c = await b.newContext({ viewport: { width, height: width > 500 ? 900 : 844 }, deviceScaleFactor: 1 });
  await c.addInitScript(([a, r]) => { if (!sessionStorage.getItem("ff-init")) { if (a) localStorage.setItem("xr-actor", a); if (r) localStorage.setItem("xr-demo-recording", "on"); sessionStorage.setItem("ff-init", "1"); } }, [actor, recording] as const);
  return c.newPage();
}
/** Signs in through the local stand-in (shown with recording off, IR-1), then turns recording on as the film does. */
async function signIn(p: Page, email = OWNER) {
  await p.goto(`${BASE}/account?recording=off`, { waitUntil: "networkidle" });
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(email);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 30_000 });
  await p.goto(`${BASE}/home?recording=on`, { waitUntil: "networkidle" });
}
/** The firm's frame, as a person sees it: the header's words, its picker, and the staff menu's groups at this width. */
async function frameOf(p: Page) {
  const header = (await p.locator("header").first().innerText()).replace(/\s+/g, " ");
  const groups = await staffMenuGroups(p);
  return { header, signOut: await signOutControl(p).count(), picker: await p.locator("header select").count(), groups, actor: await p.evaluate(() => localStorage.getItem("xr-actor")) };
}
const firmFrame = (f: Awaited<ReturnType<typeof frameOf>>, name = NAME) => f.header.includes(FIRM) && f.header.includes(name) && f.signOut >= 1 && f.picker === 0 && f.groups.includes("work") && f.groups.includes("firm");

const b = await chromium.launch(launchLib.launchOptions());
try {
  // FF1, FF2, FF3: the Owner's walk, Home › Cases › the family case › Settings, at both widths.
  for (const w of [1440, 390]) {
    const p = await tab(b, w);
    await signIn(p);
    await openPhoneMenu(p);   // UI-4b: at 390 Cases is in the menu drawer (a no-op at 1440)
    await p.getByRole("link", { name: "Cases", exact: true }).first().click();
    await p.waitForURL(/\/cases\/?$/, { timeout: 30_000 }); await p.locator("[data-case-number]").first().waitFor({ timeout: 60_000 });
    const list = await frameOf(p);
    ok(`QA-1302 FF1 pass @${w}: Home › Cases keeps the firm's frame (${FIRM}, ${NAME}, Sign out, Work and Settings), no simulated picker, no simulated person set`, firmFrame(list) && list.actor === null, list);
    await p.locator(`[data-case-number]`).first().click(); await p.waitForURL(/\/cases\/[0-9a-f-]{36}$/, { timeout: 30_000 });
    await p.goto(`${BASE}/cases/${family}`, { waitUntil: "networkidle" }); await p.locator("[data-overview-next]").first().waitFor({ timeout: 60_000 });
    const one = await frameOf(p);
    ok(`QA-1302 FF1 pass @${w}: the family case keeps the firm's frame and sets no simulated person`, firmFrame(one) && one.actor === null, one);
    if (w === 1440) {
      const lines = await p.locator("[data-handoff]").evaluateAll((ns) => ns.map((n) => (n as HTMLElement).innerText.trim()));
      ok("QA-1302 FF7 pass (review I2): signed in, the case page's hand-off lines keep their words and show no hand-off button", lines.length > 0 && lines.every((t) => t.length > 0) && (await p.locator("[data-handoff-button]").count()) === 0, lines);
    }
    if (w === 1440) {
      // FF3: one case write, as the person: the request's own headers, then the firm's audit lines.
      const since = new Date(Date.now() - 1000).toISOString();
      const sent: { actor?: string; session: boolean }[] = [];
      p.on("request", (r) => { if (r.method() === "POST" && /\/api\/runtime\/cases\/[^/]+\/forms\/.+\/generate$/.test(r.url())) sent.push({ actor: r.headers()["x-actor"], session: !!r.headers()["x-staff-session"] }); });
      p.on("dialog", (d) => void d.accept());
      await p.locator('[data-case-tabs] [data-case-tab="forms"]').first().click(); // UI-9: the form copies are on the Forms tab
      await p.getByRole("button", { name: "Generate a new copy" }).first().click();
      for (const until = Date.now() + 30_000; Date.now() < until && !sent.length;) await p.waitForTimeout(250);
      await p.waitForTimeout(2500);
      ok("QA-1302 FF3 pass: the case write goes as the signed-in person (x-actor user-R, Elena's case-side id) with the staff session, never the Case officer", sent.length > 0 && sent.every((s) => s.actor === "user-R" && s.session), sent);
      const token = await p.evaluate(() => JSON.parse(sessionStorage.getItem("xr-staff-session") ?? localStorage.getItem("xr-staff-session") ?? "{}").token as string | undefined);
      const me = token ? await call("GET", "/platform/me", undefined, token) : null;
      ok("QA-1302 FF3 pass: GET /api/platform/me names the person's case-side id (actorId user-R)", me?.status === 200 && me.body?.actorId === "user-R", me?.body?.actorId);
      const audit = token ? await call("GET", `/platform/audit?from=${since.slice(0, 10)}&to=${new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)}`, undefined, token) : null;
      const lines = ((audit?.body?.lines ?? []) as { at: string; who: string; area: string; summary: string }[]).filter((l) => l.at >= since && l.area === "cases");
      ok("QA-1302 FF3 pass: the firm's audit lines for that write name the signed-in person (Elena Marchetti)", lines.length > 0 && lines.every((l) => l.who === NAME), lines.map((l) => `${l.who}: ${l.summary.slice(0, 60)}`));
      ok("QA-1302 FF3 fail: no audit line of the walk names the Case officer (Jordan Reyes)", !lines.some((l) => /Jordan Reyes|Case officer/.test(l.who)), lines.map((l) => l.who));
      // FF2: the film's case → settings step: one click on the menu's Settings.
      const settings = staffMenuLink(p, "/platform/settings").first();
      if (await settings.count()) { await settings.click(); await p.waitForURL(/\/platform\/settings/, { timeout: 30_000 }); }
      ok("QA-1302 FF2 pass: from the case page the menu's Settings opens the settings hub in one click", /\/platform\/settings/.test(p.url()), p.url());
    }
    await p.context().close();
  }

  // FF4: a simulated client chosen before signing in does not take over the signed-in person's case area.
  { const p = await tab(b, 1440, "user-P");
    await signIn(p);
    await p.goto(`${BASE}/cases`, { waitUntil: "networkidle" }); await p.locator("[data-case-number]").first().waitFor({ timeout: 60_000 });
    const f = await frameOf(p);
    ok("QA-1302 FF4 pass: with a simulated client stored, the signed-in Owner still gets the firm's frame and the staff case list; the stored person is left as it was", firmFrame(f) && f.actor === "user-P" && !/Your application/.test(f.header), f);
    await p.context().close(); }

  // FF5 and FF1's fail: the local copy's simulated case area, with no one signed in (the picker, the case officer; recording
  // off, as the picker is demo chrome, IR-1).
  { const p = await tab(b, 1440, null, false);
    await p.goto(`${BASE}/cases/${family}`, { waitUntil: "networkidle" }); await p.locator("[data-overview-next]").first().waitFor({ timeout: 60_000 });
    const f = await frameOf(p);
    ok("QA-1302 FF1 fail (stand-in): the same judge on the simulated case area (no one signed in) finds no firm frame", !firmFrame(f), f.header);
    ok("QA-1302 FF5 pass: with no one signed in the local copy's case area keeps the simulated picker and acts as the case officer (BK-4a)", f.picker === 1 && f.actor === "user-O", f);
    ok("QA-1302 FF7 fail (review I2): with no one signed in the hand-off button is there", (await p.locator("[data-handoff-button]").count()) > 0);
    await p.context().close(); }
  { const p = await tab(b, 1440);
    await signIn(p);
    await p.goto(`${BASE}/cases/${family}`, { waitUntil: "networkidle" }); await p.locator("[data-overview-next]").first().waitFor({ timeout: 60_000 });
    const out = signOutControl(p);
    ok("QA-1302 FF5 pass: the case page's header has Sign out for the signed-in person", (await out.count()) === 1);
    if (await out.count()) await out.click();
    for (const until = Date.now() + 30_000; Date.now() < until && (await p.locator("header").first().innerText()).includes(NAME);) await p.waitForTimeout(250);
    const f = await frameOf(p);
    ok("QA-1302 FF5 pass: Sign out on a case page ends the person there: their name leaves the header", !f.header.includes(NAME), f.header);
    // SIGNIN-LANDING (R1.80, P-1073): an explicit Sign out opens the front door `/` (which, on this local copy, may hand a
    // chosen simulated person on to the simulated case area, IR-12 BR-1); never the firm's frame.
    await p.locator('[data-frame="cases"], [data-door-sign-in]').first().waitFor({ timeout: 30_000 }).catch(() => undefined);
    ok("QA-1302 FF8 pass: an explicit Sign out on a case page leaves the firm's frame (the front door, or the simulated case area it hands on to)", ((await p.locator('[data-frame="cases"]').count()) === 1 || new URL(p.url()).pathname === "/") && (await p.locator("[data-staff-name]").count()) === 0 && (await p.locator("header").getByRole("button", { name: "Sign out" }).count()) === 0, await p.locator("[data-frame]").evaluateAll((ns) => ns.map((n) => n.getAttribute("data-frame"))));
    await p.context().close(); }
  // FF8's fail (stand-in): another firm page (Home) whose session ended elsewhere shows the frame's sign-in card in its place.
  { const p = await tab(b, 1440);
    await signIn(p);
    const token = await p.evaluate(() => JSON.parse(sessionStorage.getItem("xr-staff-session") ?? "{}").token as string | undefined);
    const ended = token ? await call("POST", "/platform/session/sign-out", undefined, token) : null;
    await p.goto(`${BASE}/home`, { waitUntil: "networkidle" });
    await p.locator("[data-sign-in-card]").first().waitFor({ timeout: 30_000 }).catch(() => undefined);
    ok("QA-1302 FF8 fail (stand-in): Home, after the session ended elsewhere, shows the frame's own sign-in card in place of the page", (ended?.status ?? 500) < 300 && (await p.locator('[data-frame="outside"] [data-sign-in-card]').count()) === 1 && (await staffMenu(p).count()) === 0, ended?.status);
    await p.context().close(); }

  // FF6 (breaker B1): an invited staff member (no simulated id), stood in by Daniel Osei (Sample) with actor_id cleared.
  { const INVITED = "second.representative@sample-firm.example.com", WHO = "Daniel Osei";
    sql(`update platform_staff set actor_id = null where email = '${INVITED}'`);
    const p = await tab(b, 1440);
    await signIn(p, INVITED);
    const token = await p.evaluate(() => JSON.parse(sessionStorage.getItem("xr-staff-session") ?? "{}").token as string | undefined);
    const me = token ? await call("GET", "/platform/me", undefined, token) : null;
    const id = String(me?.body?.actorId ?? "");
    ok("QA-1302 FF6 fail (stand-in): the invited person has no simulated id (GET /platform/me actorId is their staff id)", !!id && !/^user-/.test(id) && id === String(me?.body?.staffId ?? "").toLowerCase(), id);
    await p.getByRole("link", { name: "Cases", exact: true }).first().click();
    await p.locator("[data-case-number]").first().waitFor({ timeout: 60_000 }).catch(() => undefined);
    const list = await frameOf(p);
    ok("QA-1302 FF6 pass: the invited person opens Cases in the firm's frame (never the simulated sign-in)", firmFrame(list, WHO) && /\/cases\/?$/.test(new URL(p.url()).pathname) && (await p.locator("[data-case-number]").count()) > 0, { url: p.url(), header: list.header });
    const sent: (string | undefined)[] = [];
    p.on("request", (r) => { if (r.url().includes("/api/runtime/")) sent.push(r.headers()["x-actor"]); });
    await p.goto(`${BASE}/cases/${family}`, { waitUntil: "networkidle" }); await p.locator("[data-overview-next]").first().waitFor({ timeout: 60_000 }).catch(() => undefined);
    const caseText = await p.locator("main").innerText();
    ok("QA-1302 FF6 pass: the invited person gets the case page's staff view (not \"This page is for the case officer\")", (await p.locator("[data-overview-next]").count()) > 0 && !/This page is for the case officer/.test(caseText) && new URL(p.url()).pathname === `/cases/${family}`, caseText.slice(0, 120));
    // A staff-session call (staffApi: bearer, no x-actor) names no simulated person at all; every call that does names them.
    ok("QA-1302 FF6 pass: every case call that names a person goes as the invited person's own id, never a simulated default", sent.some((a) => a === id) && sent.every((a) => a == null || a === id), [...new Set(sent)]);
    for (const [sub, refused] of [["review", /This page is for the case officer/], ["eligibility", /This page is for the firm's staff/]] as const) {
      await p.goto(`${BASE}/cases/${family}/${sub}`, { waitUntil: "networkidle" }); await p.waitForTimeout(1500);
      const t = await p.locator("main").innerText();
      // ELIG-OFF-CASE (P-1095 (3)): the case check page is switched off on the case; its old address lands on the case itself.
      const lands = sub === "eligibility" ? `/cases/${family}` : `/cases/${family}/${sub}`;
      ok(`QA-1302 FF6 pass: the invited person opens the case's ${sub} address as staff${sub === "eligibility" ? " and lands on the case (ELIG-OFF-CASE)" : ""}`, new URL(p.url()).pathname === lands && !refused.test(t) && (await frameOf(p)).header.includes(WHO), t.slice(0, 120));
    }
    await p.context().close(); }

  // FF9 (fresh review r1 Nit 1): a remembered session whose token is refreshed. A person the firm invites (no simulated id)
  // signs in with password and code (the Sample key ring in the usage line), as check_pf4br_web_refresh.ts does.
  { const totp = (secret: Buffer, at: number) => { const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(at)); const h = createHmac("sha1", secret).update(c).digest(), o = h[h.length - 1] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0"); };
    const unbase32 = (s: string) => { const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, v = 0; const out: number[] = []; for (const ch of s.replace(/[\s=]/g, "").toUpperCase()) { v = (v << 5) | A.indexOf(ch); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } } return Buffer.from(out); };
    const owner = (await call("POST", "/platform/session/local", { firmKey: "sample-firm", email: OWNER, secondStep: true })).body?.token as string;
    const [planId, seats] = sql(`select p.id || '|' || p.seats_limit from platform_subscription s join platform_plan p on p.id = s.plan_id join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.status <> 'ENDED' limit 1`).split("|");
    sql(`update platform_plan set seats_limit = ${Number(seats) + 100} where id = '${planId}'`);   // room for one more seat on this copy
    const email = `ff9-${Date.now().toString(36)}@example.com`;
    const inv = await call("POST", "/platform/staff/invitations", { email, roles: ["CASE_OFFICER"] }, owner);
    const known = randomBytes(32).toString("base64url");
    sql(`update platform_invitation set token_hash = '${createHash("sha256").update(known).digest("hex")}' where id = '${inv.body?.id}'`);
    await call("POST", `/public/invitations/${known}/accept`);
    const c = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    await c.clock.install();
    const p = await c.newPage();
    const sent: { path: string; actor?: string; session?: string }[] = [];
    p.on("request", (r) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/runtime/")) sent.push({ path: u.pathname, actor: r.headers()["x-actor"], session: r.headers()["x-staff-session"] }); });
    await p.goto(`${BASE}/account`);
    await p.getByLabel("Email", { exact: true }).fill(email); await p.getByLabel("Password", { exact: true }).fill("Sample-pass-01");
    await p.getByRole("button", { name: "Next", exact: true }).click();
    await p.locator('[data-step="set-up"], [data-step="code"]').first().waitFor({ timeout: 15_000 });
    const key = unbase32((await p.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, ""));
    await p.locator("[data-code-field]").fill(totp(key, Math.floor(Date.now() / 30_000)));
    await p.locator("[data-password-sign-in] form button[type=submit]").click();
    await p.locator("[data-account]", { hasText: email }).waitFor({ timeout: 20_000 });
    await p.goto(`${BASE}/cases/${family}`); await p.locator("[data-overview-next]").first().waitFor({ timeout: 60_000 });
    const before = sent.map((x) => x.session).filter(Boolean)[0];
    const meId = String(sql(`select lower(id::text) from platform_staff where email = '${email}'`));
    // The access token runs out (59 min); the person's next use refreshes it, then a case read goes with the new token.
    let refreshed = 0; p.on("response", (r) => { if (r.url().endsWith("/session/refresh") && r.status() === 200) refreshed++; });
    await p.clock.fastForward(59 * 60_000 + 10_000); await p.waitForTimeout(500); await p.keyboard.press("Shift"); await p.waitForTimeout(2500);
    sent.length = 0;
    await staffMenu(p).locator('[data-work-link="/cases"]').first().click();   // a move inside the app: the case list reads again
    await p.locator("[data-case-number]").first().waitFor({ timeout: 30_000 }).catch(() => undefined); await p.waitForTimeout(1500);
    const after = sent.filter((x) => x.session && x.session !== before);
    ok("QA-1302 FF9 fail (stand-in): the token was refreshed and a case read went with the new one", refreshed > 0 && after.length > 0, { refreshed, after: after.length });
    ok("QA-1302 FF9 pass: after the refresh every case call that names a person names the signed-in person's own id", after.every((x) => x.actor == null || x.actor === meId) && sent.some((x) => x.actor === meId), [...new Set(sent.map((x) => x.actor))]);
    await signOutViaUserMenu(p);
    await p.locator('[data-frame="cases"], [data-door-sign-in]').first().waitFor({ timeout: 30_000 }).catch(() => undefined);   // SIGNIN-LANDING: as FF8
    ok("QA-1302 FF9 pass: after the refresh, Sign out on a case page still leaves the firm's frame (the front door, or the simulated case area)", ((await p.locator('[data-frame="cases"]').count()) === 1 || new URL(p.url()).pathname === "/") && (await p.locator("header").getByRole("button", { name: "Sign out" }).count()) === 0);
    await c.close(); }

  // FF10 (tech lead, comment 7748720940): a keeping holder may still send person A's id (user-R) next to a new sign-in's
  // token (person B); the server takes the person from the token, never from x-actor. API only, no page.
  { const sessionOf = async (email: string) => (await call("POST", "/platform/session/local", { firmKey: "sample-firm", email, secondStep: true })).body?.token as string | undefined;
    const tA = await sessionOf(OWNER), tB = await sessionOf("second.representative@sample-firm.example.com");   // B: FF6's person, no simulated id
    const bId = String(sql(`select lower(id::text) from platform_staff where email = 'second.representative@sample-firm.example.com'`));
    const runtime = async (method: string, path: string, h: Record<string, string>, body?: unknown) => { const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...h }, body: body === undefined ? undefined : JSON.stringify(body) }); return { status: r.status, body: await r.json().catch(() => null) as Record<string, any> | null }; }; // eslint-disable-line @typescript-eslint/no-explicit-any -- as call
    const open = ((await runtime("GET", "/runtime/openable", { "x-actor": "user-O" })).body as unknown as { combination_id: string; startable: boolean }[] | null ?? []).find((r) => r.startable);
    const opened = async (token: string | undefined, tag: string) => {
      const r = await runtime("POST", "/runtime/cases", { "x-actor": "user-R", ...(token ? { "x-staff-session": token } : {}) }, { combinationId: open?.combination_id, reference: `FF10-${tag}-${Date.now().toString(36)}`, clientActor: "user-P", principal: { displayName: "Sample Client FF10" } });
      const id = r.body?.id as string | undefined;
      return { status: r.status, by: id ? sql(`select coalesce(string_agg(distinct actor, ','), '') from audit_event where case_id = '${id}'`).split(",").filter(Boolean) : [] };
    };
    const asA = await opened(tA, "a"), asB = await opened(tB, "b");
    ok("QA-1302 FF10 fail (stand-in): a case opened with A's own session and x-actor user-R is written as A (user-R)", asA.status === 201 && asA.by.length > 0 && asA.by.every((x) => x === "user-R"), asA);
    ok("QA-1302 FF10 pass: a case opened with B's session and A's id in x-actor (user-R) is written as B (their own staff id), never as A", !!bId && asB.status === 201 && asB.by.length > 0 && asB.by.every((x) => x === bId || x === `staff:${bId}`), { ...asB, bId });
    const readB = tB && open ? await runtime("GET", `/runtime/cases/${family}`, { "x-actor": "user-R", "x-staff-session": tB }) : null;
    ok("QA-1302 FF10 pass: B's session with A's id still reads the family case (200): the session decides, the header is never refused or used", readB?.status === 200, readB?.status); }
} finally { await b.close(); }
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
