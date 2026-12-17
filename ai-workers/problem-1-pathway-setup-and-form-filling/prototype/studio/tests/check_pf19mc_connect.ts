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
//   C9 every connect, refused connect, check and disconnect is audited (AG-10-35);
//   C10 review and break round 1: only the browser that started a consent can finish it (login CSRF); a trial firm can
//      connect, a locked one cannot; a grant wider than asked, or with no refresh token, is refused and revoked; Gmail's
//      revoke is confirmed; disconnecting the main mailbox moves main; a purge at READ COMMITTED takes an email inserted
//      while it waited; one notification even for two checks at once or after a timeout; no second PKCE or state code
//      outside api/src/platform/oauth/ (Amendment A, a grep test).
// A scratch database (every migration), one small Nest app from the feature's controllers beside PF-4's guard with the local
// sign-in stand-in and PF-12's walls; the real AES-GCM secret box with a random key. No Google, no model call (US$0). Dropped
// at the end; each run makes its own database, so two runs are two fresh copies.
//   tsx studio/tests/check_pf19mc_connect.ts
import "reflect-metadata";
import { Logger, Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { execFile } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { join } from "node:path";
import { fakeAudit } from "../ports/audit.ts";
import { runContract } from "../ports/contracts/contract.ts";
import { mailboxPortContract, type MailboxHarness } from "../ports/contracts/mailbox-port.contract.ts";
import { fakeMailbox, MAILBOX_SCOPES, MailboxRefused, type MailboxPort } from "../ports/mailbox.ts";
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
  const mail: { id: string; hid: number; rec: number; address: string; from: string; subject: string; text: string }[] = [];
  let hid = 5000, n = 0;
  /** Hostile answers on demand: a wider grant, or no refresh token. */
  const grant = { extra: null as string | null, noRefresh: false, omit: null as string | null };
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
        return json(res, 200, { access_token: issue(c.address, "access"), ...(grant.noRefresh ? {} : { refresh_token: issue(c.address, "refresh") }), expires_in: 3599,
          scope: [...MAILBOX_SCOPES.GOOGLE.filter((s) => s !== grant.omit), ...(grant.extra ? [grant.extra] : [])].join(" "), token_type: "Bearer" });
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
        // As Gmail: records after startHistoryId, at most maxResults records a page (a record can add several messages),
        // and a nextPageToken while more remain.
        const from = Number(u.searchParams.get("startHistoryId")), max = Number(u.searchParams.get("maxResults") ?? 100);
        const recs = [...new Set(mail.filter((x) => x.address === a.address && x.rec > from).map((x) => x.rec))].sort((x, y) => x - y);
        const page = recs.slice(0, max);
        return json(res, 200, { history: page.map((r) => ({ id: String(r), messagesAdded: mail.filter((x) => x.address === a.address && x.rec === r).map((x) => ({ message: { id: x.id, threadId: x.id } })) })),
          historyId: String(hid), ...(recs.length > max ? { nextPageToken: `page-${page.at(-1)}` } : {}) });
      }
      if (p === "messages/send" && req.method === "POST") {
        const raw822 = Buffer.from((JSON.parse(raw) as { raw: string }).raw, "base64url").toString("utf8");
        const id = `sent${++hid}`;
        mail.push({ id, hid, rec: hid, address: a.address, from: a.address, subject: /^Subject: (.*)$/m.exec(raw822)?.[1] ?? "", text: "" });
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
    base, grant,
    /** Every token the stand-in issued that is still live. */
    liveTokens: () => [...tokens].filter(([, v]) => v.live).map(([k]) => k),
    consent(url: string, address: string) {
      const q = new URL(url).searchParams, code = `4/standin-${rnd()}`;
      codes.set(code, { challenge: q.get("code_challenge") ?? "", redirect: q.get("redirect_uri") ?? "", address, used: false });
      return { code, state: q.get("state") ?? "" };
    },
    deliver(address: string, subject: string) { const id = `m${++hid}`; mail.push({ id, hid, rec: hid, address, from: "client-b@sample.example", subject, text: "Sample text." }); return id; },
    /** n messages, `per` of them in each history record (one sync of a busy mailbox). */
    deliverBatch(address: string, n: number, per: number) {
      const ids: string[] = [];
      for (let i = 0; i < n; i += per) { const group = Array.from({ length: Math.min(per, n - i) }, () => `m${++hid}`); for (const id of group) mail.push({ id, hid: Number(id.slice(1)), rec: hid, address, from: "client-b@sample.example", subject: "Batch", text: "Sample text." }); ids.push(...group); }
      return ids;
    },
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
    lastStandIn = s;
    return { port, consent: async (url, a) => s.consent(url, a), deliver: async (a, subject) => s.deliver(a, subject), expire: async (t) => s.expire(t), close: s.close };
  };
  let lastStandIn: Awaited<ReturnType<typeof gmailStandIn>> | null = null;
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
    // L-52m review r1 nit 2: the contract's probe case takes any MailboxCursor (a Graph state too), so Gmail's own is pinned
    // here: its probe gives a history id (digits), and a Graph state is refused as a Gmail start (Gmail would answer 404).
    const h = await gmailHarness();
    try {
      const c = await h.consent((await h.port.authUrl({ firm_id: "0c0c0c0c-0000-4000-8000-00000000a521", staff_id: "0c0c0c0c-0000-4000-8000-00000000a522", kind: "FIRM" })).url, "pin@firm.example");
      const tk = (await h.port.exchange(c.code, c.state)).tokens, p = await h.port.probe({ tokens: tk });
      const graphStart = await h.port.listChanges({ tokens: tk }, "graph:dabc:dabc").then(() => "ok", (e: unknown) => (e as { code?: string }).code ?? "thrown");
      ok("PF-19mc C1 pass (L-52m r1 nit 2): Gmail's probe gives a digits-only cursor (a history id)", /^[0-9]+$/.test(p.cursor), p.cursor);
      ok("PF-19mc C1 fail (L-52m r1 nit 2): a Graph state given to Gmail is refused, never read as a history id", graphStart !== "ok", graphStart);
    } finally { await h.close?.(); }
  }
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
      // C10 (break r1 M3): Gmail's revoke of a live grant is confirmed, although Google then refuses the access token.
      ok("PF-19mc C10 pass: Gmail's revoke of a live grant answers true (the refresh token's answer), and leaves no token of it live",
        (await h.port.revoke(g.tokens)) === true && !lastStandIn!.liveTokens().includes(g.tokens.refresh_token) && !lastStandIn!.liveTokens().includes(g.tokens.access_token));
      ok("PF-19mc C10 fail: revoking the same grant again answers false (nothing confirmed) and does not throw", (await h.port.revoke(g.tokens)) === false);
      // C10 (break r1 m3, m4): a grant wider than asked, or with no refresh token, is refused and every token revoked.
      const st = lastStandIn!, who = { firm_id: FA, staff_id: S1, kind: "FIRM" as const };
      const refusedAll = async () => { const k = await h.consent((await h.port.authUrl(who)).url, "info@firm-a.example"), live0 = st.liveTokens().length;
        try { await h.port.exchange(k.code, k.state); return "connected"; } catch (e) { return `${(e as { code?: string }).code}:${st.liveTokens().length - live0}`; } };
      st.grant.extra = "https://www.googleapis.com/auth/drive.readonly";
      const wide = await refusedAll();
      st.grant.extra = null; st.grant.noRefresh = true;
      const noRefresh = await refusedAll();
      st.grant.noRefresh = false;
      // CONNECT-PARTIAL-GRANT: the send box left unticked on Google's page → its own refusal naming "send", every token revoked.
      st.grant.omit = "https://www.googleapis.com/auth/gmail.send";
      const k0 = await h.consent((await h.port.authUrl(who)).url, "info@firm-a.example"), live0 = st.liveTokens().length;
      const unticked = await h.port.exchange(k0.code, k0.state).then(() => "connected", (e: unknown) => e instanceof MailboxRefused ? `${e.code}:${e.missing.join(",")}:${st.liveTokens().length - live0}` : String(e));
      st.grant.omit = null;
      ok("CONNECT-PARTIAL-GRANT fail: Google's grant without gmail.send → SCOPES_MISSING naming send (never PROVIDER_ERROR), no token left live", unticked === "SCOPES_MISSING:send:0", unticked);
      const plain = await refusedAll();
      ok("PF-19mc C10 fail: Google granting Drive too, or no refresh token → PROVIDER_ERROR, and no token from it left live", wide === "PROVIDER_ERROR:0" && noRefresh === "PROVIDER_ERROR:0", { wide, noRefresh });
      ok("PF-19mc C10 pass: the same exchange with the asked scopes and a refresh token connects", plain === "connected", plain);
      // Fresh review I2: Gmail's maxResults counts records, and one record can add several messages. 120 messages in
      // records of 3 come back over several calls, each once, and the cursor never passes an id not returned.
      const k2 = await h.consent((await h.port.authUrl(who)).url, "busy@firm-a.example"), g2 = await h.port.exchange(k2.code, k2.state);
      let cur = (await h.port.probe({ tokens: g2.tokens })).cursor;
      const batch = st.deliverBatch("busy@firm-a.example", 120, 3), seen: string[] = [], sizes: number[] = [];
      for (let i = 0; i < 10; i++) { const ch = await h.port.listChanges({ tokens: g2.tokens }, cur); if (!ch.message_ids.length) break; seen.push(...ch.message_ids); sizes.push(ch.message_ids.length); cur = ch.cursor; }
      ok("PF-19mc C10 fail: 120 new messages in records of 3 → every id once over several calls (none lost at the 100 edge), at most 100 a call",
        seen.length === 120 && new Set(seen).size === 120 && batch.every((x) => seen.includes(x)) && sizes.every((n) => n <= 100) && sizes.length >= 2, { seen: seen.length, sizes });
    } finally { await h.close?.(); }
  }
  {
    // C10 (Amendment A): one OAuth helper. No file under api/src outside platform/oauth/ holds PKCE or state code. The scan
    // reads code, not comments; the fail case proves it finds a planted copy.
    const SRC = join(STUDIO, "api", "src");
    const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith(".ts") ? [join(d, e.name)] : []);
    const SECOND = /code_challenge|code_verifier|\bchallenge\b[^\n]*createHash|createHash[^\n]*\bchallenge\b|implements\s+UsedNonces|function\s+\w*(pkce|oauthState)\w*|\bstate\s*=(?![=>])[^\n]*(randomBytes|randomUUID|createHmac)/i;
    const offenders = (files: { path: string; text: string }[]) => files.filter((x) => !x.path.includes(`${join("platform", "oauth")}/`))
      .filter((x) => x.text.split("\n").some((l) => !/^\s*(\/\/|\*|\/\*)/.test(l) && SECOND.test(l.replace(/\/\/.*$/, "")))).map((x) => x.path.slice(SRC.length + 1));
    const all = walk(SRC).map((x) => ({ path: x, text: readFileSync(x, "utf8") }));
    const found = offenders(all);
    ok("PF-19mc C10 pass: no second PKCE or state implementation outside api/src/platform/oauth/ (Amendment A grep test)", all.length > 100 && found.length === 0 && all.some((x) => x.path.endsWith(join("platform", "oauth", "oauth.ts"))), found);
    const planted = offenders([{ path: join(SRC, "front-office", "x.ts"), text: "const challenge = createHash(\"sha256\").update(v).digest(\"base64url\");" }, { path: join(SRC, "platform", "y.ts"), text: "  // code_challenge in a comment only" },
      { path: join(SRC, "front-office", "z.ts"), text: "const state = createHmac(\"sha256\", key).update(nonce).digest(\"hex\");" }, { path: join(SRC, "platform", "w.ts"), text: "const state = randomBytes(16).toString(\"hex\");" },
      { path: join(SRC, "front-office", "v.ts"), text: "export const mark = (key: Buffer, state: string) => createHmac(\"sha256\", key).update(state).digest(\"base64url\");" }]);
    // A keyed hash OF a state (a browser-binding mark, as FO-3s5's calendar callback has) is not a second state: not flagged.
    ok("PF-19mc C10 fail: the grep finds a planted S256 copy and hand-rolled HMAC and random states outside oauth/, and not a comment or a mark of a state",
      JSON.stringify(planted) === JSON.stringify([join("front-office", "x.ts"), join("front-office", "z.ts"), join("platform", "w.ts")]), planted);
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
  let untickNext: string[] | null = null;   // CONNECT-PARTIAL-GRANT: the next exchange answers as Gmail's adapter does for unticked boxes
  const port: MailboxPort = { ...f, provider: f.provider, async exchange(c, s) {
      if (untickNext) { const m = untickNext; untickNext = null; await f.exchange(c, s); throw new MailboxRefused("SCOPES_MISSING", "Email access was not fully allowed.", m); }
      const g = await f.exchange(c, s); issued.push(g.tokens.access_token, g.tokens.refresh_token); return g; },
    async refresh(t) { const n = await f.refresh(t); issued.push(n.access_token); return n; } };
  const conns = new MailboxConnections({ db: new Db(), port, box: () => box, audit: audit as never,
    notifications: { async notify(tx: unknown, r: { staffId: string }, kind: never, item: never) { notifyCalls.push({ staffId: r.staffId, kind }); await notes.notify(tx, r, kind, item); } } as never });
  const pclock = new (class extends PlatformClock { override now() { return Date.now(); } })();
  // PF-19ms: the feature also registers the Unmatched and email routes (their own suite, check_pf19ms_browser.ts); this
  // check builds the two connection controllers only.
  @Module({ controllers: [MailboxController, MailboxCallbackController] as never[], providers: [Db, { provide: PlatformClock, useValue: pclock }, { provide: IDENTITY_PORT, useValue: identity }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, { provide: MailboxConnections, useValue: conns }, { provide: "MAILBOX_APP_URL", useValue: APP_URL }] as never[] })
  class TestApp {}
  ok("PF-19mc: the feature registers both controllers", (feature.controllers as unknown[]).includes(MailboxController) && (feature.controllers as unknown[]).includes(MailboxCallbackController));

  // Every byte the process writes to stdout and stderr is kept, to look for a token in it (C8): console, Nest's logger and
  // the platform's logPort all end there (review r1 I3: wrapping console alone missed Nest's logger).
  for (const stream of [process.stdout, process.stderr]) {
    const was = stream.write.bind(stream) as (...a: unknown[]) => boolean;
    stream.write = ((chunk: unknown, ...rest: unknown[]) => { said.push(typeof chunk === "string" ? chunk : Buffer.from(chunk as Uint8Array).toString("utf8")); return was(chunk, ...rest); }) as typeof stream.write;
  }
  app = await NestFactory.create(TestApp, { logger: ["error", "warn", "log"] });
  await app.listen(0, "127.0.0.1");
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  const answers: string[] = [];
  const call = async (method: string, path: string, who?: { token: string }, body?: unknown, cookie?: string) => {
    const r = await fetch(`${base}${path}`, { method, redirect: "manual", headers: { "content-type": "application/json", ...(who ? { authorization: `Bearer ${who.token}` } : {}), ...(cookie ? { cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await r.text(); answers.push(`${r.status} ${r.headers.get("location") ?? ""} ${text}`);
    let b: Answer = {}; try { const v: unknown = JSON.parse(text); if (v && typeof v === "object") b = v as Answer; } catch { /* text */ }
    return { status: r.status, body: b, location: r.headers.get("location") ?? "", setCookie: r.headers.get("set-cookie") ?? "", text };
  };
  /** The browser cookie each start set, by its state: the browser that started a consent sends it back. */
  const browserOf = new Map<string, string>();
  let lastStart: Awaited<ReturnType<typeof call>> | null = null;
  const startUrl = async (who: { token: string }, kind: string) => {
    const r = await call("POST", "/api/platform/mailboxes/connect", who, { kind }); if (r.status !== 201) throw new Error(`connect ${kind}: ${JSON.stringify(r)}`);
    lastStart = r; browserOf.set(new URL(r.body.url!).searchParams.get("state") ?? "", r.setCookie.split(";")[0] ?? ""); return r.body.url!;
  };
  const back = (c: { code: string; state: string }, cookie = browserOf.get(c.state)) => call("GET", `/api/public/mailbox/callback?${new URLSearchParams({ code: c.code, state: c.state })}`, undefined, undefined, cookie);
  const outcome = (loc: string) => Object.fromEntries(new URL(loc).searchParams);
  const rows = (firmId: string) => Number(sql(`select count(*) from msg_mailbox where firm_id = '${firmId}'`));

  // --------------------------------------------------------------------------- C2: connect → probe → Connected
  const c1 = f.consent(await startUrl(OWNER, "FIRM"), "info@firm-a.example");
  const r1 = await back(c1);
  const row1 = sql(`select id, status, is_main, owner_staff_id is null, address, left(credential, 4), sync_cursor is not null from msg_mailbox where firm_id = '${A.id}'`).split("|");
  ok("PF-19mc C2 pass: the Owner connects a firm mailbox: the callback answers 303 to the landing page, connected; one row CONNECTED, main, the firm's, the probe's address, a sealed credential (sb1.), a sync cursor",
    r1.status === 303 && r1.location.startsWith(`${APP_URL}/platform/connections?`) && outcome(r1.location).mailbox === "connected" && outcome(r1.location).kind === "firm"
      && row1[1] === "CONNECTED" && row1[2] === "t" && row1[3] === "t" && row1[4] === "info@firm-a.example" && row1[5] === "sb1." && row1[6] === "t", { r1, row1 });
  const MB1 = row1[0]!;
  const l1 = await call("GET", "/api/platform/mailboxes", OWNER), la = await call("GET", "/api/platform/mailboxes", AGENT);
  ok("PF-19mc C2 pass: the list shows it masked (••••@firm-a.example), Connected and main, to the Owner; the Agent sees no firm list",
    l1.status === 200 && l1.body.firm?.length === 1 && l1.body.firm[0].address === "••••@firm-a.example" && l1.body.firm[0].status === "CONNECTED" && l1.body.firm[0].isMain === true && la.body.firm === null && la.body.canConnectFirm === false, { l1: l1.body, la: la.body });
  ok("PF-19mc C2 fail: nothing in the list carries the address in clear or a credential", !JSON.stringify(l1.body).includes("info@firm-a.example") && !/credential|sb1\./.test(JSON.stringify(l1.body)), l1.body);

  // ------------------------------------------------- C3: forged, changed, replayed state; firm A's person and firm B
  const before = rows(A.id) + rows(B.id);
  const replay = await back(c1);
  ok("PF-19mc C3 fail: the same state again (replay) → not connected, link-not-valid; nothing stored; no trusted kind lands on My account → Email (PF-19ms BR-5)", replay.status === 303 && replay.location.startsWith(`${APP_URL}/account/email?`) && outcome(replay.location).mailbox === "not-connected" && outcome(replay.location).reason === "link-not-valid" && rows(A.id) + rows(B.id) === before, { replay, before });
  const forged = await back({ code: "4/anything", state: "forged-state-123" });
  const c2 = f.consent(await startUrl(OWNER, "FIRM"), "docs@firm-a.example");
  const changed = await back({ code: c2.code, state: `${c2.state}x` });
  ok("PF-19mc C3 fail: a made-up state, and a changed one → not connected, link-not-valid; nothing stored in either firm",
    outcome(forged.location).reason === "link-not-valid" && outcome(changed.location).reason === "link-not-valid" && rows(A.id) + rows(B.id) === before, { forged: forged.location, changed: changed.location });
  const bList = await call("GET", "/api/platform/mailboxes", B_OWNER), bCheck = await call("POST", `/api/platform/mailboxes/${MB1}/check`, B_OWNER), bOff = await call("POST", `/api/platform/mailboxes/${MB1}/disconnect`, B_OWNER);
  ok("PF-19mc C3 pass: firm A's callback attached the mailbox to firm A only: firm B's Owner lists none, and checking or disconnecting A's id answers 404",
    rows(B.id) === 0 && bList.body.firm?.length === 0 && bCheck.status === 404 && bOff.status === 404, { b: bList.body, bCheck: bCheck.status, bOff: bOff.status });

  // ------------------------------------- CONNECT-PARTIAL-GRANT: nothing ticked on Google's page, or some boxes left unticked
  {
    const beforeG = rows(A.id);
    const url0 = await startUrl(OWNER, "FIRM"), st0 = new URL(url0).searchParams.get("state")!;
    const none = await call("GET", `/api/public/mailbox/callback?${new URLSearchParams({ error: "access_denied", state: st0 })}`, undefined, undefined, browserOf.get(st0));
    ok("CONNECT-PARTIAL-GRANT fail: nothing ticked (Google answers access_denied) on a firm mailbox → not connected, no-permission, back on Settings → Connections (where Try again connects a firm mailbox); nothing stored",
      none.status === 303 && none.location.startsWith(`${APP_URL}/platform/connections?`) && outcome(none.location).mailbox === "not-connected" && outcome(none.location).reason === "no-permission" && outcome(none.location).kind === "firm" && rows(A.id) === beforeG, none.location);
    const cU = f.consent(await startUrl(OWNER, "FIRM"), "unticked@firm-a.example");
    untickNext = ["send"];
    const some = await back(cU);
    ok("CONNECT-PARTIAL-GRANT fail: the send box left unticked → not connected, permissions-missing, missing=send, on Settings → Connections; nothing stored",
      outcome(some.location).mailbox === "not-connected" && outcome(some.location).reason === "permissions-missing" && outcome(some.location).missing === "send" && some.location.startsWith(`${APP_URL}/platform/connections?`) && rows(A.id) === beforeG, some.location);
    const url1 = await startUrl(OWNER, "FIRM"), st1 = new URL(url1).searchParams.get("state")!;
    const other = await call("GET", `/api/public/mailbox/callback?${new URLSearchParams({ error: "server_error", state: st1 })}`, undefined, undefined, browserOf.get(st1));
    ok("CONNECT-PARTIAL-GRANT (review r1 nit 9): another provider error on a firm consent → cancelled, back on Settings → Connections (kind firm), nothing stored",
      outcome(other.location).reason === "cancelled" && outcome(other.location).kind === "firm" && other.location.startsWith(`${APP_URL}/platform/connections?`) && rows(A.id) === beforeG, other.location);
    const forgedMissing = await call("GET", `/api/public/mailbox/callback?${new URLSearchParams({ error: "access_denied", state: "forged-state-xyz" })}`);
    ok("CONNECT-PARTIAL-GRANT: a made-up state with access_denied stays link-not-valid on My account → Email (the role comes only from this browser's own consent)",
      outcome(forgedMissing.location).reason === "link-not-valid" && forgedMissing.location.startsWith(`${APP_URL}/account/email?`), forgedMissing.location);
  }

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
  ok("PF-19mc C5 pass: the Agent connects their own: connected, personal, theirs, not main; lands on My account → Email (PF-19ms BR-5)", r5.location.startsWith(`${APP_URL}/account/email?`) && outcome(r5.location).mailbox === "connected" && outcome(r5.location).kind === "personal" && row5[1] === "CONNECTED" && row5[2] === "f" && row5[3] === AGENT.id, { r5: r5.location, row5 });
  const MB5 = row5[0]!;
  const adminSeesPersonal = await call("POST", `/api/platform/mailboxes/${MB5}/check`, ADMIN), badKind = await call("POST", "/api/platform/mailboxes/connect", AGENT, { kind: "SHARED" });
  ok("PF-19mc C5 fail: an Admin cannot check another person's personal mailbox (404); a kind that is neither FIRM nor PERSONAL is 422 naming kind (PF-28)", adminSeesPersonal.status === 404 && badKind.status === 422 && !!(badKind.body as { fields?: Record<string, string> }).fields?.kind, { a: adminSeesPersonal.status, k: badKind.status });
  // PF-28 (CI parts 5 on 177f38cb5): the connect body and the callback query are zod-parsed; another field is 422 by name.
  const extraField = await call("POST", "/api/platform/mailboxes/connect", AGENT, { kind: "PERSONAL", firmId: A.id });
  ok("PF-19mc PF-28 fail: a connect body with a field outside {kind} is 422 naming it, no consent started", extraField.status === 422 && !!(extraField.body as { fields?: Record<string, string> }).fields?.firmId && !extraField.setCookie, { s: extraField.status, b: extraField.body });
  const before28 = rows(A.id), c28 = f.consent(await startUrl(AGENT, "PERSONAL"), "agent28@firm-a.example");
  const odd = await call("GET", `/api/public/mailbox/callback?${new URLSearchParams({ code: c28.code, state: c28.state, redirect: "https://evil.example" })}`, undefined, undefined, browserOf.get(c28.state));
  ok("PF-19mc PF-28 fail: a callback with a query field outside the provider's words is 422 naming it, nothing stored, no redirect", odd.status === 422 && !!(odd.body as { fields?: Record<string, string> }).fields?.redirect && !odd.location && rows(A.id) === before28, { s: odd.status, b: odd.body, rows: rows(A.id) - before28 });
  const ok28 = await back(c28);
  ok("PF-19mc PF-28 pass: the same consent with only the provider's words then lands as before (the refusal consumed nothing)", ok28.status === 303 && outcome(ok28.location).mailbox === "connected" && rows(A.id) === before28 + 1, { s: ok28.status, loc: ok28.location });
  const mb28 = sql(`select id from msg_mailbox where firm_id = '${A.id}' and address = 'agent28@firm-a.example'`);
  const gone28 = await call("POST", `/api/platform/mailboxes/${mb28}/disconnect`, AGENT);
  if (gone28.status >= 300) throw new Error(`PF-28 clean-up disconnect: ${JSON.stringify(gone28)}`);
  const urlTaken = await startUrl(ADMIN2, "FIRM");
  await db.platformRoleGrant.update({ where: { id: ADMIN2.grant }, data: { endedAt: new Date(), endedBy: "seed:pf19mc" } });
  const nTaken = issued.length, rTaken = await back(f.consent(urlTaken, "billing@firm-a.example"));
  ok("PF-19mc C5 fail: the Admin role taken away between the click and the callback → not connected (not-allowed), nothing stored, tokens revoked",
    outcome(rTaken.location).reason === "not-allowed" && Number(sql(`select count(*) from msg_mailbox where address = 'billing@firm-a.example'`)) === 0 && issued.slice(nTaken).every((t) => !f.live(t)), rTaken.location);
  const rDup = await back(f.consent(await startUrl(ADMIN, "FIRM"), "officer@firm-a.example"));
  ok("PF-19mc C5 fail: an address already connected (as personal) cannot be connected as a firm mailbox: address-in-use, still one row", outcome(rDup.location).reason === "address-in-use" && Number(sql(`select count(*) from msg_mailbox where address = 'officer@firm-a.example'`)) === 1, rDup.location);
  // Fresh review I1: Google's revoke (and the fake's, since) ends the whole grant for that account; the refused second
  // connect must not revoke it, or the connected officer@ mailbox would die with it.
  const stillWorks = await call("POST", `/api/platform/mailboxes/${MB5}/check`, AGENT);
  ok("PF-19mc C5 pass: after that refused second connect, the connected officer@ mailbox still works (its check → Connected)", stillWorks.body.status === "CONNECTED", stillWorks.body);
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
  // An unfiled email inserted by a sync in another session while the disconnect waits for its lock (review r1 I4; the
  // PF-19m migration leaves this to the writer): it holds the mailbox row until it commits; the purge, at READ COMMITTED,
  // must still take it. (A REPEATABLE READ purge leaves it behind: tried by hand, in the PR body.)
  const E_RACE = "0c0c0c0c-0000-4000-8000-0000000019a4";
  // The holder commits once it sees the disconnect waiting on its lock (not on a timer: review r2 R2-1), at most ~15 s.
  const waitForWaiter = `do $w$ declare i int := 0; begin loop exit when i >= 300 or exists (select 1 from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock' and pid <> pg_backend_pid()); perform pg_sleep(0.05); i := i + 1; end loop; end $w$`;
  const held = new Promise<void>((done) => execFile(join(BIN, "psql"), [DB_URL, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-c", `begin; ${email(E_RACE, false)}; ${waitForWaiter}; commit;`], { env: { ...process.env, PGAPPNAME: "pf19mc_race" } }, () => done()));
  const holding = () => sql(`select count(*) from pg_stat_activity where application_name = 'pf19mc_race' and backend_xid is not null`) === "1";
  for (let i = 0; i < 200 && !holding(); i++) await new Promise((r) => setTimeout(r, 25));
  const raceHeld = holding();
  const off = await call("POST", `/api/platform/mailboxes/${MB1}/disconnect`, OWNER);
  await held;
  const after7 = sql(`select status, credential is null, is_main from msg_mailbox where id = '${MB1}'`).split("|");
  ok("PF-19mc C7 pass: the Owner disconnects: 201, revoked at the provider (both tokens dead at the fake), DISCONNECTED, credential gone, not main",
    off.status === 201 && off.body.revokedAtProvider === true && !f.live(tok1.access_token) && !f.live(tok1.refresh_token) && after7[0] === "DISCONNECTED" && after7[1] === "t" && after7[2] === "f", { off, after7 });
  ok("PF-19mc C7 pass: the unfiled email (and its Unmatched entry) and the one a sync inserted while the disconnect waited are purged; the filed email is kept", raceHeld && off.body.purged === 2 && sql(`select string_agg(id::text, ',') from msg_email where mailbox_id = '${MB1}'`) === E_FILED && Number(sql(`select count(*) from msg_unmatched where email_id = '${E_LOOSE}'`)) === 0, off.body);
  ok("PF-19mc C7 fail: sync stopped: a new email into the disconnected mailbox is refused (23514), and a second disconnect is 409",
    sqlCode(email("0c0c0c0c-0000-4000-8000-0000000019a3", false)) === "23514" && (await call("POST", `/api/platform/mailboxes/${MB1}/disconnect`, OWNER)).status === 409);
  const relink = await back(f.consent(await startUrl(OWNER, "FIRM"), "info@firm-a.example"));
  ok("PF-19mc C7 pass: the same address can be connected again after the disconnect (a new row; the old one stays DISCONNECTED)", outcome(relink.location).mailbox === "connected" && Number(sql(`select count(*) from msg_mailbox where address = 'info@firm-a.example'`)) === 2, relink.location);

  // ---------------------------------------------------------------- C8: no token anywhere outside the sealed value
  // Every row of every table in the scratch database, as text (one query; pg_dump's version need not match the server's).
  const tables = sql(`select string_agg(format('select t::text as x from %I.%I t', schemaname, tablename), ' union all ') from pg_tables where schemaname = 'public'`);
  const dump = execFileSync(join(BIN, "psql"), [DB_URL, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-At", "-c", `select coalesce(string_agg(x, E'\\n'), '') from (${tables}) all_rows`], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  // The scan sees the app's logger (review r1 I3): a canary token written through Nest's Logger is found.
  const canary = `ya29.canary-${randomBytes(12).toString("base64url")}`;
  new Logger("pf19mc-canary").warn(`canary ${canary}`);
  ok("PF-19mc C8 fail (the log scan works): a token written through Nest's Logger is found in the kept output", said.some((l) => l.includes(canary)));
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

  // ------------------------------------------------------------------- C10: review and break round 1's findings
  // Login CSRF (review I1, break M1): the Agent starts a PERSONAL consent and sends the link to the Owner, who allows it
  // for the firm's address in their own browser (which holds no cookie for that state, or one from their own start).
  const sc = lastStart!.setCookie, startText = lastStart!.text;
  ok("PF-19mc C10 pass: the start sets the browser cookie HttpOnly, SameSite=Lax, only for the callback's path, 10 minutes; the answer body holds no key",
    /^xr_mailbox_browser_[A-Za-z0-9_-]{12}=[A-Za-z0-9_-]{43};/.test(sc) && /; HttpOnly/.test(sc) && /; SameSite=Lax/.test(sc) && /; Path=\/api\/public\/mailbox\/callback/.test(sc) && /; Max-Age=600/.test(sc) && !startText.includes(sc.split(";")[0]!.split("=")[1]!), sc);
  const csrfUrl = await startUrl(AGENT, "PERSONAL"), csrf = f.consent(csrfUrl, "partners@firm-a.example");
  const ownerOwnUrl = await startUrl(OWNER, "PERSONAL"), ownerCookie = browserOf.get(new URL(ownerOwnUrl).searchParams.get("state") ?? "")!;
  const nCsrf = issued.length, viaOwner = await back(csrf, ownerCookie);
  const stored = () => Number(sql(`select count(*) from msg_mailbox where address = 'partners@firm-a.example'`));
  ok("PF-19mc C10 fail: the Agent's link finished in the Owner's browser (another browser's cookie) → not connected, other-browser; nothing stored, nothing asked of the provider",
    outcome(viaOwner.location).reason === "other-browser" && stored() === 0 && issued.length === nCsrf, viaOwner.location);
  const thenAgent = await back(csrf);
  ok("PF-19mc C10 fail: that state is then used up, even from the browser that started it (link-not-valid); a callback with no cookie at all is other-browser",
    outcome(thenAgent.location).reason === "link-not-valid" && stored() === 0
      && outcome((await back(f.consent(await startUrl(AGENT, "PERSONAL"), "partners@firm-a.example"), "")).location).reason === "other-browser", thenAgent.location);
  const sameBrowser = await back(f.consent(await startUrl(AGENT, "PERSONAL"), "agent2@firm-a.example"));
  ok("PF-19mc C10 pass: the same browser that started it finishes it: connected, and the callback clears the cookie", outcome(sameBrowser.location).mailbox === "connected" && /xr_mailbox_browser_[A-Za-z0-9_-]{12}=;.*Max-Age=0/.test(sameBrowser.setCookie), sameBrowser);
  // Two consents started in one browser both finish (break r2 n5): each has its own cookie; the browser sends both.
  const twoA = await startUrl(AGENT, "PERSONAL"), twoB = await startUrl(AGENT, "PERSONAL");
  const jar = [browserOf.get(new URL(twoA).searchParams.get("state")!)!, browserOf.get(new URL(twoB).searchParams.get("state")!)!].join("; ");
  const rB = await back(f.consent(twoB, "two-b@firm-a.example"), jar), rA = await back(f.consent(twoA, "two-a@firm-a.example"), jar);
  ok("PF-19mc C10 pass: two consents started in one browser, finished in reverse order, both connect", outcome(rA.location).mailbox === "connected" && outcome(rB.location).mailbox === "connected", { rA: rA.location, rB: rB.location });
  // One person cannot push everyone's pending consents out (break r2 n1): 25 starts by the Agent keep the Owner's.
  const ownerPending = await startUrl(OWNER, "PERSONAL"), agentFirst = await startUrl(AGENT, "PERSONAL");
  for (let i = 0; i < 24; i++) await startUrl(AGENT, "PERSONAL");
  const kept = await back(f.consent(ownerPending, "owner-kept@firm-a.example")), dropped = await back(f.consent(agentFirst, "agent-old@firm-a.example"));
  ok("PF-19mc C10 fail: 25 starts by one person push out only that person's oldest (link-not-valid), never another person's pending consent (it still connects)",
    outcome(kept.location).mailbox === "connected" && outcome(dropped.location).reason === "link-not-valid", { kept: kept.location, dropped: dropped.location });

  // A trial firm can connect (break M2); a locked one cannot.
  sql(`update platform_firm set status = 'TRIAL' where id = '${B.id}'`);
  const trial = await back(f.consent(await startUrl(B_OWNER, "PERSONAL"), "owner@firm-b.example"));
  ok("PF-19mc C10 pass: a firm in TRIAL connects (connected, firm B's row)", outcome(trial.location).mailbox === "connected" && rows(B.id) === 1, trial.location);
  const lockUrl = await startUrl(B_OWNER, "PERSONAL");
  sql(`update platform_firm set status = 'SECURITY_LOCK' where id = '${B.id}'`);
  const locked = await back(f.consent(lockUrl, "other@firm-b.example"));
  ok("PF-19mc C10 fail: a firm locked between the click and the callback → not-allowed, nothing stored", outcome(locked.location).reason === "not-allowed" && rows(B.id) === 1, locked.location);
  sql(`update platform_firm set status = 'ACTIVE' where id = '${B.id}'`);

  // Main moves on disconnect (break m2): MB1 (main) was disconnected in C7; the oldest live firm mailbox is main now.
  const mains = sql(`select coalesce(string_agg(address, ','), '') from msg_mailbox where firm_id = '${A.id}' and is_main`);
  ok("PF-19mc C10 pass: after the main mailbox was disconnected, the oldest live firm mailbox (docs@) is main, and only it", mains === "docs@firm-a.example", mains);
  ok("PF-19mc C10 fail: the reconnected info@ (newer) did not take main", sql(`select is_main from msg_mailbox where address = 'info@firm-a.example' and status <> 'DISCONNECTED'`) === "f");

  // One notification (review I2, break M4, m1): a mailbox FAILED for a timeout, then refused, tells once.
  const MB2 = sql(`select id from msg_mailbox where address = 'docs@firm-a.example'`);
  const tokOf = (id: string) => JSON.parse(box.open({ firmId: A.id, personId: id, purpose: "mailbox" }, sql(`select credential from msg_mailbox where id = '${id}'`))) as { access_token: string; refresh_token: string; expires_at: string };
  f.failNextProbe("TIMEOUT"); notifyCalls = [];
  const t1 = await call("POST", `/api/platform/mailboxes/${MB2}/check`, OWNER);
  ok("PF-19mc C10 pass: a timeout → FAILED (timeout), no notification yet", t1.body.status === "FAILED" && t1.body.lastErrorCode === "timeout" && notifyCalls.length === 0, { t1: t1.body, notifyCalls });
  await f.revoke(tokOf(MB2)); notifyCalls = [];
  const t2 = await call("POST", `/api/platform/mailboxes/${MB2}/check`, OWNER);
  ok("PF-19mc C10 fail: then the refresh is refused → FAILED (revoked) and one notification, to the Owner (a firm mailbox)", t2.body.lastErrorCode === "revoked" && JSON.stringify(notifyCalls.map((x) => x.staffId)) === JSON.stringify([OWNER.id]), { t2: t2.body, notifyCalls });
  // Two checks at the same moment of a newly refused mailbox tell once.
  await back(f.consent(await startUrl(ADMIN, "PERSONAL"), "admin@firm-a.example"));
  const MB6 = sql(`select id from msg_mailbox where address = 'admin@firm-a.example'`);
  await f.revoke(tokOf(MB6)); notifyCalls = [];
  const both = await Promise.all([call("POST", `/api/platform/mailboxes/${MB6}/check`, ADMIN), call("POST", `/api/platform/mailboxes/${MB6}/check`, ADMIN)]);
  ok("PF-19mc C10 fail: two checks at once of a refused mailbox → both FAILED (revoked), one notification each to its person and the Owner, not two",
    both.every((x) => x.body.status === "FAILED") && JSON.stringify(notifyCalls.map((x) => x.staffId).sort()) === JSON.stringify([ADMIN.id, OWNER.id].sort()), { both: both.map((x) => x.body), notifyCalls });
} catch (e) {
  fail++; console.log(`FAIL  PF-19mc: the check stopped — ${String((e as Error)?.stack ?? e).slice(0, 1200)}`);
} finally {
  await app?.close();
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for prune-test-dbs.sh */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
