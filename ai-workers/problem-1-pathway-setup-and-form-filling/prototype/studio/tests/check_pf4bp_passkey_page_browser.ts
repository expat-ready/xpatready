// PF-4bp part 3 (R1.5 passkeys, QA-643; concept product/screens/PF-4bp/concept.md r2.1 §7; P-934): the row's Done when, on an
// isolated copy with the local stand-in (its own WebAuthn check, part 2) and Chrome's virtual authenticator (CDP WebAuthn,
// user verification on):
//   pass: password + code → My account › Profile › Add a passkey → sign out → email → Sign in with a passkey → signed in;
//   fail: a passkey from another relying party is refused in our words, in the browser (an authenticator holding only an
//   evil.example passkey: the no-passkey words, nothing signed in) and at the door (an assertion signed by a registered key
//   over evil.example's rpIdHash: 401 PASSKEY_REFUSED, one refusal line, no session).
// Around them, each with a pass and a fail: the doors' answers for an unknown email (decoy, same shape, refused at the
// finish), a tampered attempt, one try per attempt, BR-3's step-up (in process), the audit lines (no credential id, no email), the refresh cookie, BR-1
// (the button hidden without WebAuthn), the empty email's words, axe at 1440 and 375. Fresh invitees per run; the seats this
// run lends the Sample firm's plan are given back in a finally. US$0, no model call.
//   zsh studio/tools/isolated.sh screens_pk 4441 start PLATFORM_IDENTITY=local && tsx studio/tests/check_pf4bp_passkey_page_browser.ts 4441 xr_studio_screens_pk
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createHash, createHmac, generateKeyPairSync, randomBytes, randomInt } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { CEREMONY_MS, LocalPasskeys } from "../api/src/platform/identity/session/passkey.ts";
import { PasskeyDoor } from "../api/src/platform/identity/session/passkey-door.ts";
import { softAuthenticator } from "./fixtures/pf4bp-passkey/authenticator.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { signOutViaUserMenu, openAccountSection } = shell;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4441), DBNAME = process.argv[3] ?? "xr_studio_screens_pk";
// WebAuthn takes no IP address as a relying party: the page and the stand-in both use localhost (the server's default origin).
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "PF-4bp", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const FROM = `198.18.${randomInt(0, 256)}.${randomInt(1, 255)}`;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
const R = sql(`select email from platform_staff where actor_id = 'user-R'`);

// Pinned from the server and the page (passkey-door.ts PASSKEY_WORDS, web passkey.ts PASSKEY_PAGE_WORDS): a change there fails here.
const WORDS = {
  refused: "That passkey isn't one you added to ExpatReady. Use a passkey you added in My account › Profile, or sign in with your password.",
  none: "No passkey for that email on this device, or the sign-in was cancelled. Try again, or sign in with your password.",
  noEmail: "Type your email first, then choose Sign in with a passkey.",
  added: "Passkey added.",
  again: "You signed in again. Choose Add a passkey to add it now.",
  afterSignIn: "After you sign in, choose Add a passkey again.",
  already: "This device already has a passkey for your account.",
};
const LOCAL_SAMPLE_PASSWORD = "Sample-pass-01";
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
/** What the doors answer, as far as this test reads it. */
type Ans = { token?: string; detail?: string; code?: string; id?: string; handOff?: unknown; added?: boolean; attempt: string;
  options: Record<string, unknown> & { rp?: { id?: string }; authenticatorSelection?: { userVerification?: string }; allowCredentials: unknown[] } };
const post = async (path: string, body: unknown, headers: Record<string, string> = {}) => {
  const r = await fetch(`${BASE}/api${path}`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": FROM, ...headers }, body: JSON.stringify(body) });   // a header given overrides FROM
  const t = await r.text(); let j: Ans | null; try { j = JSON.parse(t) as Ans; } catch { j = null; }
  return { status: r.status, body: j, cookie: r.headers.get("set-cookie") ?? "" };
};
async function apiSignIn(email: string): Promise<string> {
  const r = await post("/platform/session/local", { firmKey: "sample-firm", email, secondStep: true });
  if (r.body?.token) return r.body.token;
  throw new Error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${r.body?.detail}`);
}
async function newStaff(ownerToken: string, email: string) {
  const inv = await post("/platform/staff/invitations", { email, roles: ["CASE_OFFICER"] }, { authorization: `Bearer ${ownerToken}` });
  if (!inv.body?.id) throw new Error(`invitation refused: ${inv.body?.detail}`);
  const known = randomBytes(32).toString("base64url");
  sql(`update platform_invitation set token_hash = '${createHash("sha256").update(known).digest("hex")}' where id = '${inv.body.id}'`);
  const acc = await post(`/public/invitations/${known}/accept`, {});
  if (!acc.body?.handOff) throw new Error(`accept refused: ${acc.body?.detail}`);
}
const lines = (action: string, staffId: string) => Number(sql(`select count(*) from audit_event where action = '${action}' and entity_key = '${staffId}'`));
const staffIdOf = (email: string) => sql(`select id from platform_staff where email = '${email}'`);

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
async function newPage(width = 1440): Promise<{ p: Page; ctx: BrowserContext }> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce", extraHTTPHeaders: { "x-forwarded-for": FROM } }), p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  return { p, ctx };
}
/** Chrome's virtual authenticator on this page (CDP WebAuthn): a platform authenticator that verifies the person. */
async function authenticator(p: Page) {
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("WebAuthn.enable", { enableUI: false });
  const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  return { cdp, authenticatorId, credentials: async () => (await cdp.send("WebAuthn.getCredentials", { authenticatorId })).credentials };
}
const axe = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(TAGS).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id);
const errorText = async (p: Page) => ((await p.locator("[data-sign-in-error]").count()) ? (await p.locator("[data-sign-in-error]").innerText()).trim() : "");
const kept = (p: Page) => p.evaluate(() => JSON.stringify({ s: { ...sessionStorage }, l: { ...localStorage } }));
const signedInAs = (p: Page, email: string) => p.locator("[data-account]", { hasText: email }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
async function passwordAndCode(p: Page, email: string) {
  await p.getByLabel("Email", { exact: true }).fill(email); await p.getByLabel("Password", { exact: true }).fill(LOCAL_SAMPLE_PASSWORD);
  await p.getByRole("button", { name: "Next", exact: true }).click();
  await p.locator('[data-step="set-up"]').waitFor({ timeout: 15_000 });
  const key = unbase32((await p.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, ""));
  await p.locator("[data-code-field]").fill(totp(key, step())); await p.getByRole("button", { name: "Finish set-up" }).click();
}

const plan = sql(`select p.id || '|' || p.seats_limit from platform_subscription s join platform_plan p on p.id = s.plan_id join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.status <> 'ENDED' limit 1`).split("|");
sql(`update platform_plan set seats_limit = ${Number(plan[1]) + 100} where id = '${plan[0]}'`);
try {
  const owner = await apiSignIn(R);
  const who = `pf4bp3-${run}@example.com`, api = `pf4bp3-api-${run}@example.com`, none = `pf4bp3-nobody-${run}@example.com`;
  await newStaff(owner, who); await newStaff(owner, api);

  // =================================================================== the doors (API), with a software authenticator
  const token = await apiSignIn(api), auth = { authorization: `Bearer ${token}` }, apiId = staffIdOf(api), soft = softAuthenticator(BASE);
  const s0 = await post("/platform/me/passkeys/start", {}, auth);
  ok("R1.5 BR-3 pass: a person signed in just now gets the creation options for localhost (user verification required)",
    s0.status === 200 && s0.body?.options?.rp?.id === "localhost" && s0.body!.options.authenticatorSelection?.userVerification === "required", s0);
  const evilNew = await post("/platform/me/passkeys", { credential: soft.create(s0.body!.options, { rpId: "evil.example" }) }, auth);
  ok("R1.5 BR-5 fail: a passkey made for another relying party is not added (422, our words), one refused line", evilNew.status === 422 && evilNew.body?.code === "PASSKEY_ADD_REFUSED" && lines("platform.staff.passkey_refused", apiId) === 1, evilNew.body);
  soft.held.length = 0;
  const s1 = await post("/platform/me/passkeys/start", {}, auth), added = await post("/platform/me/passkeys", { credential: soft.create(s1.body!.options) }, auth);
  ok("R1.5 pass: the passkey is added (201), one added line", added.status === 201 && added.body?.added === true && lines("platform.staff.passkey_added", apiId) === 1, added);
  const noAuth = await post("/platform/me/passkeys/start", {});
  ok("R1.5 fail: adding a passkey with no session is refused (401)", noAuth.status === 401, noAuth.body);

  const known = await post("/platform/session/passkey/start", { email: api }), unknown = await post("/platform/session/passkey/start", { email: none });
  const keys = (o: object | null | undefined) => Object.keys(o ?? {}).join(",");   // in order (break r1 M1)
  const idLen = (b: Ans | null) => String((b?.options.allowCredentials[0] as { id?: string } | undefined)?.id ?? "").length;
  ok("R1.5 BR-5: start answers a known and an unknown email with the same status and the same fields (decoy options)",
    known.status === 200 && unknown.status === 200 && keys(known.body) === keys(unknown.body) && keys(known.body!.options) === keys(unknown.body!.options)
      && unknown.body!.options.allowCredentials.length >= 1, { known: known.body?.options, unknown: unknown.body?.options });
  ok("R1.5 BR-5 (break r1 M1): the decoy is not told apart by its attempt's length or its fields' order",
    known.body!.attempt.length === unknown.body!.attempt.length && keys(known.body!.options) === keys(unknown.body!.options) && idLen(known.body) > 0 && idLen(unknown.body) > 0,
    { attempt: [known.body?.attempt.length, unknown.body?.attempt.length], order: [keys(known.body?.options), keys(unknown.body?.options)] });
  // Break r2 M1: the decoy's ids (how many, how long) are fixed per email, not copied from the last real start: asked again
  // after a real start, the same ids; each 16, 20, 32 or 64 bytes (no 32-byte cut).
  const idsOf = (b: Ans | null) => (b?.options.allowCredentials as { id: string }[] ?? []).map((c) => c.id).join(",");
  await post("/platform/session/passkey/start", { email: api });
  const unknown2 = await post("/platform/session/passkey/start", { email: none });
  const sizes = (unknown2.body?.options.allowCredentials as { id: string }[] ?? []).map((c) => Buffer.from(c.id, "base64url").length);
  ok("R1.5 BR-5 (break r2 M1): an unknown email's decoy ids are the same on every start, whatever real start came between, 1-3 ids of a fixed length set",
    idsOf(unknown.body) === idsOf(unknown2.body) && sizes.length >= 1 && sizes.length <= 3 && sizes.every((n) => [16, 20, 32, 64].includes(n)), { first: idsOf(unknown.body), again: idsOf(unknown2.body), sizes });
  const tf = async (b: Ans | null) => { const t = performance.now(); const r = await post("/platform/session/passkey", { attempt: b!.attempt, credential: soft.get(b!.options, { tamper: true }) }); return { st: r.status, ms: performance.now() - t }; };
  const fReal = await tf((await post("/platform/session/passkey/start", { email: api })).body), fDecoy = await tf((await post("/platform/session/passkey/start", { email: none })).body);
  ok("R1.5 BR-5 (break r1 M1): a refused finish takes at least 250 ms, real attempt or decoy", fReal.st === 401 && fDecoy.st === 401 && fReal.ms >= 245 && fDecoy.ms >= 245, { real: fReal, decoy: fDecoy });
  const decoy = await post("/platform/session/passkey", { attempt: unknown.body!.attempt, credential: soft.get(unknown.body!.options) });
  ok("R1.5 BR-5 fail: the decoy is refused at the finish in our words (401 PASSKEY_REFUSED)", decoy.status === 401 && decoy.body?.code === "PASSKEY_REFUSED" && decoy.body?.detail === WORDS.refused, decoy.body);

  const refusedBefore = lines("platform.staff.sign_in_refused", apiId), signInsBefore = lines("platform.staff.sign_in", apiId);
  const evil = await post("/platform/session/passkey", { attempt: known.body!.attempt, credential: soft.get(known.body!.options, { rpId: "evil.example" }) });
  ok("R1.5 row's fail (BR-5, M4): an assertion signed by the person's own key over evil.example is refused in our words, no session, one refusal line",
    evil.status === 401 && evil.body?.code === "PASSKEY_REFUSED" && evil.body?.detail === WORDS.refused && !evil.body?.token && !evil.cookie
      && lines("platform.staff.sign_in_refused", apiId) === refusedBefore + 1 && lines("platform.staff.sign_in", apiId) === signInsBefore, evil);
  const again = await post("/platform/session/passkey", { attempt: known.body!.attempt, credential: soft.get(known.body!.options) });
  ok("R1.5 fail: an attempt is one try (a second answer on it: 401 ATTEMPT_EXPIRED)", again.status === 401 && again.body?.code === "ATTEMPT_EXPIRED", again.body);
  const k2 = await post("/platform/session/passkey/start", { email: api });
  const tampered = k2.body!.attempt.slice(0, -4) + (k2.body!.attempt.endsWith("AAAA") ? "BBBB" : "AAAA");
  const t = await post("/platform/session/passkey", { attempt: tampered, credential: soft.get(k2.body!.options) });
  ok("R1.5 fail: a tampered attempt is refused (401 PASSKEY_REFUSED)", t.status === 401 && t.body?.code === "PASSKEY_REFUSED", t.body);
  const good = await post("/platform/session/passkey", { attempt: k2.body!.attempt, credential: soft.get(k2.body!.options) });
  ok("R1.5 pass (BR-2): the right passkey signs in: a token, the refresh cookie, one sign-in line saying passkey",
    good.status === 200 && typeof good.body?.token === "string" && good.cookie.includes("xr_staff_refresh=") && lines("platform.staff.sign_in", apiId) === signInsBefore + 1
      && sql(`select summary from audit_event where action = 'platform.staff.sign_in' and entity_key = '${apiId}' order by "at" desc limit 1`).includes("passkey"), { status: good.status, body: good.body });
  const me = await fetch(`${BASE}/api/platform/me`, { headers: { authorization: `Bearer ${good.body?.token}` } });
  ok("R1.5 pass (AG-1-55): the passkey session works and the older session ended", me.status === 200 && (await fetch(`${BASE}/api/platform/me`, { headers: auth })).status === 401);
  const leak = sql(`select count(*) from audit_event where entity_key = '${apiId}' and (detail::text ilike '%${api}%' or detail::text like '%${soft.held[0]?.id.toString("base64url")}%')`);
  ok("R1.5 BR-6: no audit line holds the email or the credential id", leak === "0", leak);

  // =================================================================== BR-2 limit (review I2) and BR-5's time floor (review N4)
  const LIMIT_FROM = `198.19.${randomInt(0, 256)}.${randomInt(1, 255)}`, own = { "x-forwarded-for": LIMIT_FROM };
  const timed = async (email: string) => { const t = performance.now(); const r = await post("/platform/session/passkey/start", { email }, own); return { r, ms: performance.now() - t }; };
  const tk = await timed(api), tu = await timed(`pf4bp3-other-${run}@example.com`);
  ok("R1.5 BR-5: a known and an unknown email each take at least 250 ms at start (MIN_START_MS, Sample)", tk.ms >= 245 && tu.ms >= 245 && tk.r.status === 200 && tu.r.status === 200, { known: Math.round(tk.ms), unknown: Math.round(tu.ms) });
  for (let i = 2; i < 25; i++) await post("/platform/session/passkey/start", { email: none }, own);
  const s26 = await post("/platform/session/passkey/start", { email: api }, own), f26 = await post("/platform/session/passkey", { attempt: tk.r.body?.attempt, credential: soft.get(tk.r.body!.options) }, own);
  const otherAddress = await post("/platform/session/passkey/start", { email: api });
  ok("R1.5 BR-2 fail (m1): the 26th passkey try from one address in 15 minutes → 429 in words, at start and at the finish; another address is not held",
    s26.status === 429 && s26.body?.code === "TOO_MANY_TRIES" && s26.body?.detail === "Too many sign-in tries from here. Wait 15 minutes and try again." && f26.status === 429 && otherAddress.status === 200, { s26: s26.body, f26: f26.body, other: otherAddress.status });

  // =================================================================== BR-3 fail, in process (the copy's clock cannot be moved): the door
  // itself with a sign-in 6 minutes old refuses both steps before the provider is asked (the guard's own 5 minutes, step-up.ts).
  const t0 = Date.now(), asked: string[] = [], stub = new LocalPasskeys(BASE, () => t0);
  for (const m of ["registerStart", "registerFinish"] as const) { const f = stub[m].bind(stub) as (...a: unknown[]) => Promise<unknown>; (stub as unknown as Record<string, unknown>)[m] = (...a: unknown[]) => { asked.push(m); return f(...a); }; }
  const door = new PasskeyDoor(stub, { seal: () => "", open: () => "" } as never, null as never, { now: () => t0 } as never, null as never, null as never);
  const stale = { staffId: apiId, firmId: "", firmKey: "", roles: [], keys: [], duties: [], authTime: (t0 - 6 * 60_000) / 1000, via: "local" } as never;
  const codeOf = async (f: () => Promise<unknown>) => { try { await f(); return "none"; } catch (e) { return String((e as { getResponse?: () => { code?: unknown } }).getResponse?.()?.code); } };
  const s3 = await codeOf(() => door.addStart(stale, "t")), f3 = await codeOf(() => door.add(stale, "t", { credential: {} }));
  ok("R1.5 BR-3 fail: a sign-in older than 5 minutes cannot start or finish adding a passkey (401 STEP_UP_REQUIRED), the provider never asked", s3 === "STEP_UP_REQUIRED" && f3 === "STEP_UP_REQUIRED" && asked.length === 0, { s3, f3, asked });
  // Break r2 M1 (3): an attempt older than the ceremony (CEREMONY_MS) answers ATTEMPT_EXPIRED no sooner than 250 ms, real or
  // decoy, before the provider is asked; so an old decoy answers as an old real start does.
  let now = t0; const finished: string[] = [];
  const port = { ready: true, start: async () => ({ ok: true, session: "s", username: "u", options: { challenge: "c", allowCredentials: [] } }), decoyOptions: () => ({ challenge: "", allowCredentials: [] }), finish: async () => { finished.push("finish"); return { ok: false, why: "refused" }; } };
  const known4 = { person: async () => ({ staffId: apiId }) }, unknown4 = { person: async () => null };
  const plain = { seal: (_o: string, t: string) => t, open: (_o: string, t: string) => t };
  const ageOut = async (signIn: object) => {
    now = t0; const d = new PasskeyDoor(port as never, plain as never, null as never, { now: () => now } as never, null as never, signIn as never);
    const st = await d.start({ email: "x@example.com" }, "198.18.0.1") as { attempt: string };
    now = t0 + CEREMONY_MS; const t = performance.now(), code = await codeOf(() => d.finish({ attempt: st.attempt, credential: shaped }, "198.18.0.1"));
    return { code, ms: Math.round(performance.now() - t) };
  };
  const shaped = soft.get(known.body!.options);
  const oldReal = await ageOut(known4), oldDecoy = await ageOut(unknown4);
  // Break r3 M1: two server tasks given the same decoy key (the provider derives it from the shared key ring) answer one
  // unknown email with the same decoy ids, so asking again through the load balancer shows nothing.
  const sharedKey = randomBytes(32), task = (k?: Buffer) => new PasskeyDoor({ ...port, start: async () => ({ ok: false }) } as never, plain as never, null as never, { now: () => t0 } as never, null as never, unknown4 as never, k);
  const decoyIds = async (d: PasskeyDoor, email = "nobody-r3@example.com", from = "198.18.0.2") => ((await d.start({ email }, from)) as unknown as { options: { allowCredentials: { id: string }[] } }).options.allowCredentials.map((c) => c.id).join(",");
  const [ta, tb] = [await decoyIds(task(sharedKey)), await decoyIds(task(sharedKey))];
  ok("R1.5 BR-5 (break r3 M1): two server tasks with the shared decoy key give one unknown email the same decoy ids", ta === tb && ta.length > 0, { ta, tb });
  // Fresh review on 522d74c5e (I1): the count covers 1, 2 and 3 ids, never more, whatever the email (the row's unknown email
  // changes every run, so the live check above sees one count only).
  const countDoor = task(sharedKey), seen = new Set<number>();
  for (let i = 0; i < 40 && seen.size < 3; i++) seen.add((await decoyIds(countDoor, `count-${i}@example.com`, `198.18.1.${i + 1}`)).split(",").length);
  ok("R1.5 BR-5 (break r3 m1): decoys list 1, 2 and 3 ids across emails, never more", [...seen].sort().join(",") === "1,2,3", [...seen]);
  // Lead 53's read: a stand-in finish that answers for another person than the attempt named is refused, no session made.
  const madeFor: string[] = [], refusedFor: string[] = [];
  const otherPort = { ...port, finish: async () => ({ ok: true, username: "someone-else" }) };
  const otherDoor = new PasskeyDoor(otherPort as never, plain as never, null as never, { now: () => t0 } as never,
    { localSessionAfterCode: async (who: string) => { madeFor.push(who); return { token: "t" }; } } as never,
    { person: async () => ({ staffId: apiId }), personOf: async () => ({ staffId: apiId }), refusedLine: async (_w: unknown, why: string) => { refusedFor.push(why); } } as never, sharedKey);
  const ost = await otherDoor.start({ email: "x@example.com" }, "198.18.0.3") as { attempt: string };
  const other = await codeOf(() => otherDoor.finish({ attempt: ost.attempt, credential: shaped }, "198.18.0.3"));
  ok("R1.5 fail (Lead 53's read): the stand-in answering for another person than the attempt named → PASSKEY_REFUSED, one refusal line, no session",
    other === "PASSKEY_REFUSED" && madeFor.length === 0 && refusedFor.length === 1, { other, madeFor, refusedFor });
  ok("R1.5 BR-5 (break r2 M1): after the ceremony's 5 minutes a real attempt and a decoy both answer ATTEMPT_EXPIRED, each ≥250 ms, the provider not asked",
    oldReal.code === "ATTEMPT_EXPIRED" && oldDecoy.code === "ATTEMPT_EXPIRED" && oldReal.ms >= 245 && oldDecoy.ms >= 245 && finished.length === 0, { oldReal, oldDecoy, finished });

  // =================================================================== the page: the row's pass, with Chrome's virtual authenticator
  const { p, ctx } = await newPage(); const va = await authenticator(p);
  await p.goto(`${BASE}/account`);
  await p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  ok("R1.5 BR-1 pass: the sign-in card offers Sign in with a passkey beside email and password", (await p.getByRole("button", { name: "Sign in with a passkey" }).count()) === 1 && (await p.getByLabel("Password", { exact: true }).count()) === 1);
  await p.getByRole("button", { name: "Sign in with a passkey" }).click();
  ok("R1.5 fail: no email → the words, focus on Email, nothing sent", (await errorText(p)) === WORDS.noEmail && await p.evaluate(() => (document.activeElement as HTMLElement | null)?.hasAttribute("data-email-field") ?? false), await errorText(p));
  const a0 = await axe(p); ok("R1.5: axe clean at 1440 on the sign-in card with the passkey button", a0.length === 0, a0.join(" | ") || undefined);
  await p.screenshot({ path: join(SHOTS, "3-sign-in-1440.png"), fullPage: true });

  await passwordAndCode(p, who);
  ok("R1.5: the person signs in with password and code", await signedInAs(p, who));
  const row = p.locator("[data-passkeys]");
  ok("R1.5 (P-934): Profile shows the Passkeys row beside Two-step sign-in, with Add a passkey and the plain words",
    (await row.count()) === 1 && (await row.getByRole("button", { name: "Add a passkey" }).count()) === 1 && (await p.getByText("Two-step sign-in", { exact: true }).count()) === 1);
  // BR-3 (review I1): an old sign-in's refusal opens "Confirm it's you"; after signing in again the page asks for the click
  // again, focused, and nothing was added. The copy's clock cannot move, so the server's 401 is stubbed for one answer.
  let stubbed = 0;
  await p.route("**/api/platform/me/passkeys/start", async (r) => { if (stubbed++ >= 2) return r.continue(); await r.fulfill({ status: 401, contentType: "application/problem+json",
    body: JSON.stringify({ title: "Confirm it's you", status: 401, code: "STEP_UP_REQUIRED", detail: "Confirm it's you: sign in again, then try once more. Adding a passkey needs a sign-in in the last 5 minutes." }) }); });
  await row.getByRole("button", { name: "Add a passkey" }).click();
  const dialog = p.getByRole("dialog", { name: "Confirm it's you" });
  ok("R1.5 BR-3 fail (page): an old sign-in opens Confirm it's you with the server's words, the session kept, nothing added",
    await dialog.waitFor({ timeout: 15_000 }).then(() => true, () => false) && (await p.locator("[data-step-up-words]").innerText()).includes("Adding a passkey needs a sign-in in the last 5 minutes") && (await va.credentials()).length === 0);
  // Break r2 m1, m2: the dialog says what happens here (no resend: choose Add a passkey again), and Escape gives focus back.
  const dialogWords = await dialog.innerText();
  await p.keyboard.press("Escape"); await dialog.waitFor({ state: "hidden", timeout: 5_000 });
  await p.waitForTimeout(100);
  ok("R1.5 BR-3 (break r2 m1, m2): the dialog says to choose Add a passkey again after signing in, and Escape returns focus to Add a passkey",
    dialogWords.includes(WORDS.afterSignIn) && !dialogWords.includes("sent once more") && await p.evaluate(() => (document.activeElement as HTMLElement | null)?.hasAttribute("data-add-passkey") ?? false),
    { dialogWords, focus: await p.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)) });
  await row.getByRole("button", { name: "Add a passkey" }).click();
  await dialog.waitFor({ timeout: 15_000 });
  await dialog.getByRole("button", { name: "Sign in again" }).click();
  await p.locator('[data-passkey-said]').waitFor({ timeout: 20_000 });
  ok("R1.5 BR-3 pass (page): after signing in again the page asks to choose Add a passkey again, focused on it, nothing added yet",
    (await p.locator("[data-passkey-result]").innerText()).trim() === WORDS.again && await p.evaluate(() => (document.activeElement as HTMLElement | null)?.hasAttribute("data-add-passkey") ?? false) && (await va.credentials()).length === 0, await p.locator("[data-passkey-result]").innerText());
  await p.unroute("**/api/platform/me/passkeys/start");
  await row.getByRole("button", { name: "Add a passkey" }).click();
  await p.locator('[data-passkey-said="added"]').waitFor({ timeout: 20_000 });
  const creds = await va.credentials();
  ok("R1.5 row's pass, 1/3: Add a passkey registers one on the device (Passkey added., one on the authenticator, for localhost)",
    (await p.locator('[data-passkey-said="added"]').innerText()).trim() === WORDS.added && creds.length === 1 && creds[0].rpId === "localhost" && creds[0].isResidentCredential, { said: await p.locator("[data-passkey-result]").innerText(), creds: creds.length });
  ok("R1.5 (review N3): after Passkey added., focus is back on Add a passkey", await p.evaluate(() => (document.activeElement as HTMLElement | null)?.hasAttribute("data-add-passkey") ?? false));
  const a1 = await axe(p); ok("R1.5: axe clean at 1440 on Profile after adding", a1.length === 0, a1.join(" | ") || undefined);
  await p.screenshot({ path: join(SHOTS, "3-profile-added-1440.png"), fullPage: true });
  await row.getByRole("button", { name: "Add a passkey" }).click();
  await p.locator('[data-passkey-said="refused"]').waitFor({ timeout: 20_000 });
  ok("R1.5 fail: adding a second passkey on the same device is refused by the browser, said in our words, nothing added",
    (await p.locator('[data-passkey-said="refused"]').innerText()).trim() === WORDS.already && (await va.credentials()).length === 1, await p.locator("[data-passkey-result]").innerText());

  await signOutViaUserMenu(p);
  await p.locator("[data-door-sign-in], [data-sign-in-card]").first().waitFor({ timeout: 30_000 }); if (await p.locator("[data-door-sign-in]").count()) await p.locator("[data-door-sign-in]").first().click();   // SIGNIN-LANDING (R1.80): Sign out opens the front door (its Sign in opens the card on /home), or /home's card when the browser still holds a sign-in mark (IR-12 BR-1)
  await p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  ok("R1.5 row's pass, 2/3: signed out (the sign-in card, My account gone, no session kept)", (await p.locator("[data-account]").count()) === 0 && !(await kept(p)).includes("xr-staff-session"), await kept(p));
  await p.getByLabel("Email", { exact: true }).fill(who);
  await p.getByRole("button", { name: "Sign in with a passkey" }).click();
  // SIGNIN-LANDING (R1.80): the sign-in lands on /home; Profile by the menu
  if (await p.locator("[data-staff-name]").first().waitFor({ timeout: 20_000 }).then(() => true, () => false)) await openAccountSection(p, "/account");
  ok("R1.5 row's pass, 3/3: email, then Sign in with a passkey, signs the person in with the passkey alone (no password, no code)", await signedInAs(p, who), await errorText(p));
  const whoId = staffIdOf(who);
  ok("R1.5: the passkey sign-in wrote its sign-in line, and Profile's add wrote its added line", lines("platform.staff.passkey_added", whoId) === 1
    && sql(`select summary from audit_event where action = 'platform.staff.sign_in' and entity_key = '${whoId}' order by "at" desc limit 1`).includes("passkey"));
  await ctx.close();

  // =================================================================== the row's fail in the browser: another site's passkey only
  const e = await newPage(); const ev = await authenticator(e.p);
  const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  await ev.cdp.send("WebAuthn.addCredential", { authenticatorId: ev.authenticatorId, credential: { credentialId: randomBytes(16).toString("base64"), isResidentCredential: true, rpId: "evil.example",
    privateKey: (privateKey.export({ format: "der", type: "pkcs8" }) as Buffer).toString("base64"), userHandle: randomBytes(16).toString("base64"), signCount: 0 } });
  await e.p.goto(`${BASE}/account`);
  await e.p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  await e.p.getByLabel("Email", { exact: true }).fill(who);
  await e.p.getByRole("button", { name: "Sign in with a passkey" }).click();
  await e.p.waitForFunction((w) => document.querySelector("[data-sign-in-error]")?.textContent?.trim() === w, WORDS.none, { timeout: 30_000 }).catch(() => undefined);
  ok("R1.5 row's fail (browser): an authenticator holding only an evil.example passkey → our words, nothing signed in",
    (await errorText(e.p)) === WORDS.none && !(await e.p.locator("[data-account]").count()) && !(await kept(e.p)).includes("xr-staff-session"), await errorText(e.p));
  await e.ctx.close();

  // =================================================================== BR-1 fail and 375 px
  const n = await newPage(375);
  await n.p.addInitScript(() => { delete (window as { PublicKeyCredential?: unknown }).PublicKeyCredential; });
  await n.p.goto(`${BASE}/account`);
  await n.p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  ok("R1.5 BR-1 fail: without WebAuthn the passkey button is not offered (email and password stay)", (await n.p.getByRole("button", { name: "Sign in with a passkey" }).count()) === 0 && (await n.p.getByLabel("Password", { exact: true }).count()) === 1);
  await n.ctx.close();
  const m = await newPage(375); await authenticator(m.p); await m.p.goto(`${BASE}/account`);
  await m.p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  const a2 = await axe(m.p); ok("R1.5: axe clean at 375 on the sign-in card", a2.length === 0, a2.join(" | ") || undefined);
  const wide = await m.p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  ok("R1.5: no sideways scroll at 375", wide);
  await m.p.screenshot({ path: join(SHOTS, "3-sign-in-375.png"), fullPage: true });
  await m.ctx.close();
  ok("R1.5: no page error in any browser", errors.length === 0, errors);
} finally {
  sql(`update platform_plan set seats_limit = ${plan[1]} where id = '${plan[0]}'`);
  await browser.close(); await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
