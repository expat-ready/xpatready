// PF-19mc (R1.52, map row 52; BACKLOG row PF-19mc; AG-10-4, AG-10-33, AG-10-35, AG-10-62, AG-10-68, AG-16 §3.4): connecting a
// mailbox, every line of the row's Done when with a passing and a failing case, on the fake provider:
//   C1 MailboxPort's contract on its fake and on the Gmail adapter (plain fetch) against a Gmail stand-in server
//      (tests-only, 127.0.0.1): PKCE S256 checked by the stand-in, sealed single-use state, least scopes, probe, refresh,
//      revoke, list, fetch, send;
//   C2 connect → probe → Connected (the first firm mailbox is main; masked in the list), over HTTP through PF-4's guard;
//   C3 a forged, changed or replayed state → refused, nothing stored; a callback for firm A's person cannot attach to firm B;
//   C4 a failed probe → not Connected, nothing stored, the tokens revoked at the provider;
//   C5 an Agent (Case officer: no firm-mailbox key) cannot connect a firm mailbox, can connect their own; a key taken away
//      between the click and the callback stores nothing; one address has one role;
//   C6 a refresh failure → FAILED and one notification to the mailbox's person and each Owner (not again while it stays FAILED);
//   C7 disconnect → tokens revoked at the fake, sync stopped (no new email enters), unfiled mail purged, filed mail kept;
//   C8 the tokens never appear in a response, a log line, an audit line or the database outside SecretBoxPort's sealed value;
//   C9 every connect, refused connect, check and disconnect is audited (AG-10-35).
// A scratch database (every migration), one small Nest app from the feature's controllers beside PF-4's guard with the local
// sign-in stand-in and PF-12's walls; the real AES-GCM secret box with a random key. No Google, no model call (US$0). Dropped
// at the end; each run makes its own database, so two runs are two fresh copies.
//   tsx studio/tests/check_pf19mc_connect.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { join } from "node:path";
import { fakeAudit } from "../ports/audit.ts";
import { runContract } from "../ports/contracts/contract.ts";
import { mailboxPortContract, type MailboxHarness } from "../ports/contracts/mailbox-port.contract.ts";
import { fakeMailbox, MAILBOX_SCOPES, type MailboxPort } from "../ports/mailbox.ts";
import { fakeNotifications, NOTIFICATION_KIND } from "../ports/notifications.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin", "/usr/local/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf19mc_${process.pid}`, DB_URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
const APP_URL = "http://app.pf19mc.example";
type View = { address: string; status: string; isMain: boolean };
/** The JSON answers this check reads. */
type Answer = { url?: string; status?: string; firm?: View[] | null; canConnectFirm?: boolean; lastCheckedAt?: string | null; lastErrorCode?: string | null; revokedAtProvider?: boolean; purged?: number };

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
const sql = (q: string) => execFileSync(join(BIN, "psql"), [DB_URL, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sqlCode = (q: string) => { try { execFileSync(join(BIN, "psql"), [DB_URL, "-X", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); return ""; } catch (e) { return /ERROR:\s+([0-9A-Z]{5}):/.exec(String((e as { stderr?: string }).stderr ?? e))?.[1] ?? "?"; } };

// ------------------------------------------------------------------------------------------- the Gmail stand-in server
/** Google's token, revoke and Gmail endpoints as the adapter calls them (shapes from Gmail's Discovery document and the
 *  OpenID configuration, as gmail.ts cites); checks PKCE S256, the client and the redirect; tests only. */
async function gmailStandIn(client: { id: string; secret: string }) {
  const codes = new Map<string, { challenge: string; redirect: string; address: string; used: boolean }>();
  const tokens = new Map<string, { address: string; kind: "access" | "refresh"; live: boolean }>();
  const mail: { id: string; hid: number; address: string; from: string; subject: string; text: string }[] = [];
  let hid = 5000, n = 0;
  const rnd = () => `${(++n).toString(36)}${randomBytes(12).toString("base64url")}`;
  const issue = (address: string, kind: "access" | "refresh") => { const t = `ya29.standin-${kind}-${rnd()}`; tokens.set(t, { address, kind, live: true }); return t; };
  const body = (req: IncomingMessage) => new Promise<string>((done) => { let s = ""; req.on("data", (c) => (s += c)); req.on("end", () => done(s)); });
  const json = (res: ServerResponse, status: number, v: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(v)); };
  const server = createServer(async (req, res) => {
    const u = new URL(req.url ?? "/", "http://x"), raw = await body(req);
    if (req.method === "POST" && u.pathname === "/token") {
      const f = new URLSearchParams(raw);
      if (f.get("client_id") !== client.id || f.get("client_secret") !== client.secret) return json(res, 401, { error: "invalid_client" });
      if (f.get("grant_type") === "authorization_code") {
        const c = codes.get(f.get("code") ?? ""), v = f.get("code_verifier") ?? "";
        if (!c || c.used || c.redirect !== f.get("redirect_uri") || createHash("sha256").update(v).digest("base64url") !== c.challenge) return json(res, 400, { error: "invalid_grant" });
        c.used = true;
        return json(res, 200, { access_token: issue(c.address, "access"), refresh_token: issue(c.address, "refresh"), expires_in: 3599, scope: MAILBOX_SCOPES.GOOGLE.join(" "), token_type: "Bearer" });
      }
      if (f.get("grant_type") === "refresh_token") {
        const r = tokens.get(f.get("refresh_token") ?? "");
        if (!r || !r.live || r.kind !== "refresh") return json(res, 400, { error: "invalid_grant" });
        return json(res, 200, { access_token: issue(r.address, "access"), expires_in: 3599, scope: MAILBOX_SCOPES.GOOGLE.join(" "), token_type: "Bearer" });
      }
      return json(res, 400, { error: "unsupported_grant_type" });
    }
    if (req.method === "POST" && u.pathname === "/revoke") {
      const t = tokens.get(new URLSearchParams(raw).get("token") ?? "");
      if (!t || !t.live) return json(res, 400, { error: "invalid_token" });
      t.live = false;
      if (t.kind === "refresh") for (const x of tokens.values()) if (x.address === t.address) x.live = false;
      return json(res, 200, {});
    }
    const m = /^\/gmail\/v1\/users\/me\/(.+)$/.exec(u.pathname);
    if (m) {
      const a = tokens.get((req.headers.authorization ?? "").replace(/^Bearer /, ""));
      if (!a || !a.live || a.kind !== "access") return json(res, 401, { error: { code: 401 } });
      const p = m[1]!;
      if (p === "profile") return json(res, 200, { emailAddress: a.address, historyId: String(hid), messagesTotal: 0, threadsTotal: 0 });
      if (p === "history") {
        const from = Number(u.searchParams.get("startHistoryId")), mine = mail.filter((x) => x.address === a.address && x.hid > from);
        return json(res, 200, { history: mine.map((x) => ({ id: String(x.hid), messagesAdded: [{ message: { id: x.id, threadId: x.id } }] })), historyId: String(hid) });
      }
      if (p === "messages/send" && req.method === "POST") {
        const raw822 = Buffer.from((JSON.parse(raw) as { raw: string }).raw, "base64url").toString("utf8");
        const id = `sent${++hid}`;
        mail.push({ id, hid, address: a.address, from: a.address, subject: /^Subject: (.*)$/m.exec(raw822)?.[1] ?? "", text: "" });
        return json(res, 200, { id, threadId: id, labelIds: ["SENT"] });
      }
      const g = /^messages\/([A-Za-z0-9_-]+)$/.exec(p);
      const x = g ? mail.find((y) => y.id === g[1] && y.address === a.address) : undefined;
      if (!x) return json(res, 404, { error: { code: 404 } });
      return json(res, 200, { id: x.id, threadId: x.id, internalDate: String(Date.parse("2026-12-01T10:00:00Z")), payload: { mimeType: "multipart/alternative",
        headers: [{ name: "From", value: `Client B <${x.from}>` }, { name: "To", value: `Firm <${x.address}>` }, { name: "Subject", value: x.subject }, { name: "Message-ID", value: `<${x.id}@sample.example>` }],
        parts: [{ mimeType: "text/plain", body: { data: Buffer.from(x.text).toString("base64url") } }, { mimeType: "text/html", body: { data: Buffer.from("<p>x</p>").toString("base64url") } }] } });
    }
    json(res, 404, {});
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  return {
    base,
    consent(url: string, address: string) {
      const q = new URL(url).searchParams, code = `4/standin-${rnd()}`;
      codes.set(code, { challenge: q.get("code_challenge") ?? "", redirect: q.get("redirect_uri") ?? "", address, used: false });
      return { code, state: q.get("state") ?? "" };
    },
    deliver(address: string, subject: string) { const id = `m${++hid}`; mail.push({ id, hid, address, from: "client-b@sample.example", subject, text: "Sample text." }); return id; },
    expire(t: string) { const x = tokens.get(t); if (x) x.live = false; },
    close: () => new Promise<void>((done) => server.close(() => done())),
  };
}

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]);
execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [DB_URL, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = DB_URL;
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_POOL_MFA_REQUIRED", "PLATFORM_LOCAL_SECRET", "PLATFORM_GOOGLE_CLIENT_ID", "PLATFORM_GOOGLE_CLIENT_SECRET"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";

const { Db } = await import("../api/src/core.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");
const { pkcePair } = await import("../api/src/platform/oauth/oauth.ts");
const { GmailMailbox } = await import("../api/src/platform/messages/mailbox/gmail.ts");
const { MailboxConnections } = await import("../api/src/platform/messages/mailbox/connections.ts");
const { MailboxController, MailboxCallbackController } = await import("../api/src/platform/messages/mailbox/routes.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
const feature = (await import("../api/src/features/platform-mailbox.ts")).default;

const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("pf19mc check key", randomBytes(32).toString("base64"))]]) });
const issued: string[] = [], said: string[] = [];
let app: Awaited<ReturnType<typeof NestFactory.create>> | null = null;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: DB_URL, options: "-c TimeZone=UTC" }) });
try {
  // ------------------------------------------------------------------------------------------ C1: the contract, twice
  const fakeHarness = async (): Promise<MailboxHarness> => {
    const f = fakeMailbox();
    return { port: f, consent: async (url, a) => f.consent(url, a), expire: async (t) => f.expire(t),
      deliver: async (a, subject) => f.deliver({ rfc_message_id: null, in_reply_to: null, from: "client-b@sample.example", to: [a], cc: [], subject, sent_at: "2026-12-01T10:00:00.000Z", text: "Sample text." }) };
  };
  const gmailHarness = async (): Promise<MailboxHarness> => {
    const client = { id: "123456789012-pf19mcstandin.apps.googleusercontent.com", secret: `standin-${randomBytes(16).toString("base64url")}` };
    const s = await gmailStandIn(client);
    const port = new GmailMailbox({ clientId: client.id, clientSecret: new Secret("stand-in client", client.secret), redirectUri: "https://studio.example/api/public/mailbox/callback", box,
      endpoints: { auth: "https://accounts.google.com/o/oauth2/v2/auth", token: `${s.base}/token`, revoke: `${s.base}/revoke`, api: `${s.base}/` }, timeoutMs: 5000 });
    return { port, consent: async (url, a) => s.consent(url, a), deliver: async (a, subject) => s.deliver(a, subject), expire: async (t) => s.expire(t), close: s.close };
  };
  const cf = await runContract(mailboxPortContract, "fakeMailbox", fakeHarness, ok);
  const cg = await runContract(mailboxPortContract, "GmailMailbox", gmailHarness, ok);
  ok("PF-19mc C1 pass: MailboxPort's contract holds on the fake and on the Gmail adapter (plain fetch, against the stand-in)", cf.failed.length === 0 && cg.failed.length === 0 && cf.passed.length >= 11 && cg.passed.length === cf.passed.length, { cf: cf.failed, cg: cg.failed });
  // C1 fail: an adapter that hands back tokens for a replayed state, or that asks to delete mail, breaks the contract.
  const leaky = async (): Promise<MailboxHarness> => { const h = await fakeHarness(), f = h.port; const seen = new Map<string, Awaited<ReturnType<MailboxPort["exchange"]>>>();
    return { ...h, port: { ...f, provider: f.provider, async exchange(c, s) { const g = seen.get(s) ?? await f.exchange(c, s); seen.set(s, g); return g; },
      async authUrl(w) { const u = new URL((await f.authUrl(w)).url); u.searchParams.set("scope", `${u.searchParams.get("scope")} https://mail.google.com/`); return { url: u.toString() }; } } }; };
  const cl = await runContract(mailboxPortContract, "leakyMailbox", leaky, null);
  ok("PF-19mc C1 fail: an adapter that answers a replayed state, and asks for full mail access, fails those two cases", cl.failed.some((x) => /replay/.test(x)) && cl.failed.some((x) => /least scopes/.test(x)), cl.failed);
  {
    // C3 on the real sealed state (the Gmail adapter through the shared helper): firm A's state with firm B's id put in its
    // clear part, or opened as the other role, is refused; the untouched state still works once.
    const h = await gmailHarness();
    try {
      const FA = "0c0c0c0c-0000-4000-8000-00000000a5a1", FB = "0c0c0c0c-0000-4000-8000-00000000a5b1", S1 = "0c0c0c0c-0000-4000-8000-00000000a5a2";
      const c = await h.consent((await h.port.authUrl({ firm_id: FA, staff_id: S1, kind: "FIRM" })).url, "info@firm-a.example");
      const refused = async (state: string) => { try { await h.port.exchange(c.code, state); return false; } catch (e) { return (e as { code?: string }).code === "STATE_INVALID"; } };
      const swappedFirm = c.state.replace(FA, FB);
      ok("PF-19mc C3 fail (sealed state): firm A's state with firm B's id in its clear part → STATE_INVALID, nothing given", swappedFirm !== c.state && await refused(swappedFirm));
      const g = await h.port.exchange(c.code, c.state);
      ok("PF-19mc C3 pass (sealed state): the untouched state gives firm A, its person and FIRM back", g.firm_id === FA && g.staff_id === S1 && g.kind === "FIRM");
    } finally { await h.close?.(); }
  }
  ok("PF-19mc C1: the PKCE pair is S256 of its verifier (the stand-in checks the same)", (() => { const p = pkcePair(); return p.challenge === createHash("sha256").update(p.verifier).digest("base64url") && p.verifier.length >= 43; })());

  // ------------------------------------------------------------------------------------------------------- set-up
  const firm = (key: string) => db.platformFirm.create({ data: { key, operatingName: `Sample ${key}`, countryCode: "CA", status: "ACTIVE", contactEmail: `${key}@firm.example` } });
  const [A, B] = [await firm("pf19mc-a"), await firm("pf19mc-b")];
  const identity = new LocalIdentity("pf19mc-check-signing-key-0123456789abcdef", () => Date.now());
  const person = async (firmId: string, n: string, role: string) => {
    const s = await db.platformStaff.create({ data: { firmId, email: `${n}@staff.example`, displayName: `Sample ${n}` } });
    const g = await db.platformRoleGrant.create({ data: { firmId, staffId: s.id, role: role as never, grantedBy: "seed:pf19mc" } });
    return { id: s.id, grant: g.id, token: identity.issue(s.id, { authTimeMs: Date.now() - 1000, secondStep: true }) };
  };
  const OWNER = await person(A.id, "a-owner", "OWNER"), ADMIN = await person(A.id, "a-admin", "ADMIN"), ADMIN2 = await person(A.id, "a-admin2", "ADMIN");
  const AGENT = await person(A.id, "a-officer", "CASE_OFFICER"), B_OWNER = await person(B.id, "b-owner", "OWNER");

  const f = fakeMailbox(), audit = fakeAudit(), notes = fakeNotifications();
  let notifyCalls: { staffId: string; kind: string }[] = [];
  const port: MailboxPort = { ...f, provider: f.provider, async exchange(c, s) { const g = await f.exchange(c, s); issued.push(g.tokens.access_token, g.tokens.refresh_token); return g; },
    async refresh(t) { const n = await f.refresh(t); issued.push(n.access_token); return n; } };
  const conns = new MailboxConnections({ db: new Db(), port, box: () => box, audit: audit as never,
    notifications: { async notify(tx: unknown, r: { staffId: string }, kind: never, item: never) { notifyCalls.push({ staffId: r.staffId, kind }); await notes.notify(tx, r, kind, item); } } as never });
  const pclock = new (class extends PlatformClock { override now() { return Date.now(); } })();
  @Module({ controllers: feature.controllers as never[], providers: [Db, { provide: PlatformClock, useValue: pclock }, { provide: IDENTITY_PORT, useValue: identity }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, { provide: MailboxConnections, useValue: conns }, { provide: "MAILBOX_APP_URL", useValue: APP_URL }] as never[] })
  class TestApp {}
  ok("PF-19mc: the feature registers both controllers", (feature.controllers as unknown[]).includes(MailboxController) && (feature.controllers as unknown[]).includes(MailboxCallbackController));

  // Every line the app or the check writes is kept, to look for a token in it (C8).
  for (const k of ["log", "warn", "error", "info", "debug"] as const) { const was = console[k].bind(console); console[k] = (...a: unknown[]) => { said.push(a.map(String).join(" ")); was(...a); }; }
  app = await NestFactory.create(TestApp, { logger: ["error", "warn", "log"] });
  await app.listen(0, "127.0.0.1");
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  const answers: string[] = [];
  const call = async (method: string, path: string, who?: { token: string }, body?: unknown) => {
    const r = await fetch(`${base}${path}`, { method, redirect: "manual", headers: { "content-type": "application/json", ...(who ? { authorization: `Bearer ${who.token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await r.text(); answers.push(`${r.status} ${r.headers.get("location") ?? ""} ${text}`);
    let b: Answer = {}; try { const v: unknown = JSON.parse(text); if (v && typeof v === "object") b = v as Answer; } catch { /* text */ }
    return { status: r.status, body: b, location: r.headers.get("location") ?? "" };
  };
  const startUrl = async (who: { token: string }, kind: string) => { const r = await call("POST", "/api/platform/mailboxes/connect", who, { kind }); if (r.status !== 201) throw new Error(`connect ${kind}: ${JSON.stringify(r)}`); return r.body.url!; };
  const back = (c: { code: string; state: string }) => call("GET", `/api/public/mailbox/callback?${new URLSearchParams({ code: c.code, state: c.state })}`);
  const outcome = (loc: string) => Object.fromEntries(new URL(loc).searchParams);
  const rows = (firmId: string) => Number(sql(`select count(*) from msg_mailbox where firm_id = '${firmId}'`));

  // --------------------------------------------------------------------------- C2: connect → probe → Connected
  const c1 = f.consent(await startUrl(OWNER, "FIRM"), "info@firm-a.example");
  const r1 = await back(c1);
  const row1 = sql(`select id, status, is_main, owner_staff_id is null, address, left(credential, 4), sync_cursor is not null from msg_mailbox where firm_id = '${A.id}'`).split("|");
  ok("PF-19mc C2 pass: the Owner connects a firm mailbox: the callback answers 303 to the landing page, connected; one row CONNECTED, main, the firm's, the probe's address, a sealed credential (sb1.), a sync cursor",
    r1.status === 303 && r1.location.startsWith(`${APP_URL}/account?`) && outcome(r1.location).mailbox === "connected" && outcome(r1.location).kind === "firm"
      && row1[1] === "CONNECTED" && row1[2] === "t" && row1[3] === "t" && row1[4] === "info@firm-a.example" && row1[5] === "sb1." && row1[6] === "t", { r1, row1 });
  const MB1 = row1[0]!;
  const l1 = await call("GET", "/api/platform/mailboxes", OWNER), la = await call("GET", "/api/platform/mailboxes", AGENT);
  ok("PF-19mc C2 pass: the list shows it masked (••••@firm-a.example), Connected and main, to the Owner; the Agent sees no firm list",
    l1.status === 200 && l1.body.firm?.length === 1 && l1.body.firm[0].address === "••••@firm-a.example" && l1.body.firm[0].status === "CONNECTED" && l1.body.firm[0].isMain === true && la.body.firm === null && la.body.canConnectFirm === false, { l1: l1.body, la: la.body });
  ok("PF-19mc C2 fail: nothing in the list carries the address in clear or a credential", !JSON.stringify(l1.body).includes("info@firm-a.example") && !/credential|sb1\./.test(JSON.stringify(l1.body)), l1.body);

  // ------------------------------------------------- C3: forged, changed, replayed state; firm A's person and firm B
  const before = rows(A.id) + rows(B.id);
  const replay = await back(c1);
  ok("PF-19mc C3 fail: the same state again (replay) → not connected, link-not-valid; nothing stored", replay.status === 303 && outcome(replay.location).mailbox === "not-connected" && outcome(replay.location).reason === "link-not-valid" && rows(A.id) + rows(B.id) === before, { replay, before });
  const forged = await back({ code: "4/anything", state: "forged-state-123" });
  const c2 = f.consent(await startUrl(OWNER, "FIRM"), "docs@firm-a.example");
  const changed = await back({ code: c2.code, state: `${c2.state}x` });
  ok("PF-19mc C3 fail: a made-up state, and a changed one → not connected, link-not-valid; nothing stored in either firm",
    outcome(forged.location).reason === "link-not-valid" && outcome(changed.location).reason === "link-not-valid" && rows(A.id) + rows(B.id) === before, { forged: forged.location, changed: changed.location });
  const bList = await call("GET", "/api/platform/mailboxes", B_OWNER), bCheck = await call("POST", `/api/platform/mailboxes/${MB1}/check`, B_OWNER), bOff = await call("POST", `/api/platform/mailboxes/${MB1}/disconnect`, B_OWNER);
  ok("PF-19mc C3 pass: firm A's callback attached the mailbox to firm A only: firm B's Owner lists none, and checking or disconnecting A's id answers 404",
    rows(B.id) === 0 && bList.body.firm?.length === 0 && bCheck.status === 404 && bOff.status === 404, { b: bList.body, bCheck: bCheck.status, bOff: bOff.status });

  // ---------------------------------------------------------------------- C4: a failed probe → not Connected
  const c4 = f.consent(await startUrl(OWNER, "PERSONAL"), "owner@firm-a.example");
  f.failNextProbe();
  const n4 = issued.length, r4 = await back(c4);
  ok("PF-19mc C4 fail: the probe fails → not connected (check-failed), no row stored, the tokens revoked at the provider",
    outcome(r4.location).mailbox === "not-connected" && outcome(r4.location).reason === "check-failed" && rows(A.id) === before && issued.slice(n4).every((t) => !f.live(t)) && issued.length > n4, { r4: r4.location, rows: rows(A.id) });

  // ------------------------------------------------------- C5: who may connect what; one address, one role
  const agentFirm = await call("POST", "/api/platform/mailboxes/connect", AGENT, { kind: "FIRM" });
  ok("PF-19mc C5 fail: an Agent (Case officer) cannot start a firm mailbox: 403, nothing given", agentFirm.status === 403 && !agentFirm.body?.url, agentFirm);
  const r5 = await back(f.consent(await startUrl(AGENT, "PERSONAL"), "officer@firm-a.example"));
  const row5 = sql(`select id, status, is_main, owner_staff_id from msg_mailbox where firm_id = '${A.id}' and address = 'officer@firm-a.example'`).split("|");
  ok("PF-19mc C5 pass: the Agent connects their own: connected, personal, theirs, not main", outcome(r5.location).mailbox === "connected" && outcome(r5.location).kind === "personal" && row5[1] === "CONNECTED" && row5[2] === "f" && row5[3] === AGENT.id, { r5: r5.location, row5 });
  const MB5 = row5[0]!;
  const adminSeesPersonal = await call("POST", `/api/platform/mailboxes/${MB5}/check`, ADMIN), badKind = await call("POST", "/api/platform/mailboxes/connect", AGENT, { kind: "SHARED" });
  ok("PF-19mc C5 fail: an Admin cannot check another person's personal mailbox (404); a kind that is neither FIRM nor PERSONAL is 400", adminSeesPersonal.status === 404 && badKind.status === 400, { a: adminSeesPersonal.status, k: badKind.status });
  const urlTaken = await startUrl(ADMIN2, "FIRM");
  await db.platformRoleGrant.update({ where: { id: ADMIN2.grant }, data: { endedAt: new Date(), endedBy: "seed:pf19mc" } });
  const nTaken = issued.length, rTaken = await back(f.consent(urlTaken, "billing@firm-a.example"));
  ok("PF-19mc C5 fail: the Admin role taken away between the click and the callback → not connected (not-allowed), nothing stored, tokens revoked",
    outcome(rTaken.location).reason === "not-allowed" && Number(sql(`select count(*) from msg_mailbox where address = 'billing@firm-a.example'`)) === 0 && issued.slice(nTaken).every((t) => !f.live(t)), rTaken.location);
  const rDup = await back(f.consent(await startUrl(ADMIN, "FIRM"), "officer@firm-a.example"));
  ok("PF-19mc C5 fail: an address already connected (as personal) cannot be connected as a firm mailbox: address-in-use, still one row", outcome(rDup.location).reason === "address-in-use" && Number(sql(`select count(*) from msg_mailbox where address = 'officer@firm-a.example'`)) === 1, rDup.location);
  const rSecond = await back(f.consent(await startUrl(ADMIN, "FIRM"), "docs@firm-a.example"));
  ok("PF-19mc C5 pass: an Admin connects a second firm mailbox: connected, not main (the first stays main)", outcome(rSecond.location).mailbox === "connected" && sql(`select is_main from msg_mailbox where address = 'docs@firm-a.example'`) === "f" && sql(`select is_main from msg_mailbox where id = '${MB1}'`) === "t");

  // -------------------------------------------- C6: a refresh failure → FAILED, one notification (person and Owners)
  const ok6 = await call("POST", `/api/platform/mailboxes/${MB5}/check`, AGENT);
  ok("PF-19mc C6 pass: a check of a working mailbox → 201, Connected, checked just now", ok6.status === 201 && ok6.body.status === "CONNECTED" && !!ok6.body.lastCheckedAt, ok6);
  const tok5 = JSON.parse(box.open({ firmId: A.id, personId: MB5, purpose: "mailbox" }, sql(`select credential from msg_mailbox where id = '${MB5}'`))) as { access_token: string };
  f.expire(tok5.access_token); f.failNextRefresh(); notifyCalls = [];
  const bad6 = await call("POST", `/api/platform/mailboxes/${MB5}/check`, AGENT);
  const told = notifyCalls.filter((x) => x.kind === NOTIFICATION_KIND.MAILBOX_FAILED).map((x) => x.staffId).sort();
  ok("PF-19mc C6 fail: the provider refuses the refresh → FAILED (revoked), shown on the list; one notification each to the mailbox's person and the firm's Owner",
    bad6.status === 201 && bad6.body.status === "FAILED" && bad6.body.lastErrorCode === "revoked" && sql(`select status from msg_mailbox where id = '${MB5}'`) === "FAILED"
      && JSON.stringify(told) === JSON.stringify([AGENT.id, OWNER.id].sort()), { bad6: bad6.body, told });
  f.failNextRefresh(); notifyCalls = [];
  const again6 = await call("POST", `/api/platform/mailboxes/${MB5}/check`, AGENT);
  ok("PF-19mc C6 fail: checked again while it stays FAILED → no second notification", again6.body.status === "FAILED" && notifyCalls.length === 0, { again6: again6.body, notifyCalls });

  // ------------------------------------- C7: disconnect → revoked, sync stopped, unfiled purged, filed kept
  const tok1 = JSON.parse(box.open({ firmId: A.id, personId: MB1, purpose: "mailbox" }, sql(`select credential from msg_mailbox where id = '${MB1}'`))) as { access_token: string; refresh_token: string };
  const email = (id: string, filed: boolean) => `insert into msg_email (id, firm_id, mailbox_id, direction, provider_message_id, thread_key, from_address, sent_at${filed ? ", filed_kind, filed_id, filed_by, filed_at" : ""})
    values ('${id}', '${A.id}', '${MB1}', 'INBOUND', 'p-${id}', 't-${id}', 'client-b@sample.example', now()${filed ? `, 'lead', gen_random_uuid(), 'STAFF', now()` : ""})`;
  const [E_FILED, E_LOOSE] = ["0c0c0c0c-0000-4000-8000-0000000019a1", "0c0c0c0c-0000-4000-8000-0000000019a2"];
  sql(email(E_FILED, true)); sql(email(E_LOOSE, false));
  sql(`insert into msg_unmatched (id, firm_id, email_id) values (gen_random_uuid(), '${A.id}', '${E_LOOSE}')`);
  const agentOff = await call("POST", `/api/platform/mailboxes/${MB1}/disconnect`, AGENT);
  ok("PF-19mc C7 fail: the Agent cannot disconnect the firm mailbox (404), and it stays connected", agentOff.status === 404 && sql(`select status from msg_mailbox where id = '${MB1}'`) === "CONNECTED", agentOff.status);
  const off = await call("POST", `/api/platform/mailboxes/${MB1}/disconnect`, OWNER);
  const after7 = sql(`select status, credential is null, is_main from msg_mailbox where id = '${MB1}'`).split("|");
  ok("PF-19mc C7 pass: the Owner disconnects: 201, revoked at the provider (both tokens dead at the fake), DISCONNECTED, credential gone, not main",
    off.status === 201 && off.body.revokedAtProvider === true && !f.live(tok1.access_token) && !f.live(tok1.refresh_token) && after7[0] === "DISCONNECTED" && after7[1] === "t" && after7[2] === "f", { off, after7 });
  ok("PF-19mc C7 pass: the unfiled email (and its Unmatched entry) is purged; the filed email is kept", off.body.purged === 1 && sql(`select string_agg(id::text, ',') from msg_email where mailbox_id = '${MB1}'`) === E_FILED && Number(sql(`select count(*) from msg_unmatched where email_id = '${E_LOOSE}'`)) === 0, off.body);
  ok("PF-19mc C7 fail: sync stopped: a new email into the disconnected mailbox is refused (23514), and a second disconnect is 409",
    sqlCode(email("0c0c0c0c-0000-4000-8000-0000000019a3", false)) === "23514" && (await call("POST", `/api/platform/mailboxes/${MB1}/disconnect`, OWNER)).status === 409);
  const relink = await back(f.consent(await startUrl(OWNER, "FIRM"), "info@firm-a.example"));
  ok("PF-19mc C7 pass: the same address can be connected again after the disconnect (a new row; the old one stays DISCONNECTED)", outcome(relink.location).mailbox === "connected" && Number(sql(`select count(*) from msg_mailbox where address = 'info@firm-a.example'`)) === 2, relink.location);

  // ---------------------------------------------------------------- C8: no token anywhere outside the sealed value
  // Every row of every table in the scratch database, as text (one query; pg_dump's version need not match the server's).
  const tables = sql(`select string_agg(format('select t::text as x from %I.%I t', schemaname, tablename), ' union all ') from pg_tables where schemaname = 'public'`);
  const dump = execFileSync(join(BIN, "psql"), [DB_URL, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-At", "-c", `select coalesce(string_agg(x, E'\\n'), '') from (${tables}) all_rows`], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  const tokensSeen = [...new Set(issued)];
  const inDb = tokensSeen.filter((t) => dump.includes(t)), inAnswers = tokensSeen.filter((t) => answers.some((a) => a.includes(t))), inLogs = tokensSeen.filter((t) => said.some((l) => l.includes(t)));
  const inAudit = tokensSeen.filter((t) => JSON.stringify(audit.entries).includes(t));
  ok(`PF-19mc C8 pass: none of the ${tokensSeen.length} tokens issued appears in the database dump, a response, a log line or an audit line`, tokensSeen.length >= 10 && !inDb.length && !inAnswers.length && !inLogs.length && !inAudit.length, { inDb: inDb.length, inAnswers: inAnswers.length, inLogs: inLogs.length, inAudit: inAudit.length });
  const creds = sql(`select coalesce(string_agg(left(credential, 4), ','), '') from msg_mailbox where credential is not null`).split(",");
  ok("PF-19mc C8 fail (the scan works): the live credentials are SecretBoxPort's sealed values, and opening one for another firm is refused", creds.length >= 2 && creds.every((c) => c === "sb1.")
    && (() => { try { box.open({ firmId: B.id, personId: MB5, purpose: "mailbox" }, sql(`select credential from msg_mailbox where id = '${MB5}'`)); return false; } catch { return true; } })(), creds);
  ok("PF-19mc C8 fail (the scan works): the dump holds the rows (the mailbox addresses are in it), so a token stored in clear would be found", dump.includes("officer@firm-a.example") && dump.length > 1000, dump.length);

  // ---------------------------------------------------------------------------------------- C9: the audit lines
  const acts = audit.entries.filter((e) => e.entity === "msg_mailbox").map((e) => e.action);
  ok("PF-19mc C9 pass: connect, refused connect, check, failed check and disconnect each wrote an audit line, all msg_mailbox, firm A's, ids only in detail",
    ["mailbox.connected", "mailbox.connect_refused", "mailbox.checked", "mailbox.check_failed", "mailbox.disconnected"].every((a) => acts.includes(a))
      && audit.entries.every((e) => e.firmId === A.id) && !JSON.stringify(audit.entries.map((e) => e.detail)).includes("@"), acts);
  ok("PF-19mc C9 fail: no audit line for firm B (nothing happened there)", !audit.entries.some((e) => e.firmId === B.id));
} catch (e) {
  fail++; console.log(`FAIL  PF-19mc: the check stopped — ${String((e as Error)?.stack ?? e).slice(0, 1200)}`);
} finally {
  await app?.close();
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for prune-test-dbs.sh */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
