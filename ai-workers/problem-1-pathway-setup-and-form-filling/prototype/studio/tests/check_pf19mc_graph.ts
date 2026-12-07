// L-52m (PF-19mc, the Microsoft half; R1.52, map row 52; AG-10-4, AG-10-67): MailboxPort's Microsoft Graph adapter
// (api/src/platform/messages/mailbox/graph.ts, plain fetch) against a Graph stand-in server (tests-only, 127.0.0.1), with a
// passing and a failing case for each line of the brief's Done when and Lead 47's three rulings (7 Dec):
//   G1 the same contract the Gmail adapter passes (ports/contracts/mailbox-port.contract.ts) holds on the fake and on
//      GraphMailbox, case for case: connect address with PKCE S256 (checked by the stand-in), code exchange, refresh,
//      probe, changes since a cursor, fetch and send;
//   G2 ruling 1, the cursor is Graph's delta state: Inbox and Sent Items both followed; a page larger than asked moves
//      nothing and skips nothing; @removed entries are not new mail; a link to another host, a forged cursor and a token
//      Microsoft no longer knows (410) are refused; only the token is stored, never the link; the database's
//      msg_mailbox_cursor_check takes the state and still refuses free text (the migration, its rollback and again);
//   G3 ruling 2, send: MIME through sendMail (In-Reply-To and the References chain kept), 202 → no id (null), never made
//      up; any other answer is refused;
//   G4 ruling 3, revoke: always "not confirmed", never a failure, and no call reaches Microsoft;
//   G5 the grant: a wider scope (Mail.ReadWrite), no refresh token or a missing Mail.Send is refused; a reply naming no
//      scope means the scopes asked for; a rotated refresh token reaches onTokens; tokens and Microsoft's words never
//      reach an error message; every Graph call asks for immutable ids;
//   G6 plain fetch, no SDK; no second PKCE or state code (Amendment A, a grep test).
// A scratch database (every migration) for G2's database check only; no Microsoft, no model call (US$0).
//   tsx studio/tests/check_pf19mc_graph.ts
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { join } from "node:path";
import { runContract } from "../ports/contracts/contract.ts";
import { mailboxPortContract, type MailboxHarness } from "../ports/contracts/mailbox-port.contract.ts";
import { fakeMailbox, MailboxRefused, type MailboxPort, type MailboxTokens } from "../ports/mailbox.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin", "/usr/local/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_l52m_${process.pid}`, DB_URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
const THIS = "20261207141800_platform-messages__l52m_graph_cursor";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
const sql = (q: string) => execFileSync(join(BIN, "psql"), [DB_URL, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sqlFile = (f: string) => execFileSync(join(BIN, "psql"), [DB_URL, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-1", "-f", f], { stdio: ["ignore", "ignore", "pipe"] });
const sqlCode = (q: string) => { try { execFileSync(join(BIN, "psql"), [DB_URL, "-X", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); return ""; } catch (e) { return /ERROR:\s+([0-9A-Z]{5}):/.exec(String((e as { stderr?: string }).stderr ?? e))?.[1] ?? "?"; } };

const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");
const { GraphMailbox, graphCursor, parseGraphCursor } = await import("../api/src/platform/messages/mailbox/graph.ts");
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("l52m check key", randomBytes(32).toString("base64"))]]) });

// ------------------------------------------------------------------------------------------- the Graph stand-in server
type Mail = { id: string; seq: number; at: string; folder: "inbox" | "sentitems"; address: string; from: string; to: string[]; subject: string; text: string; headers: { name: string; value: string }[] };
/** Microsoft's token endpoint and the Graph calls the adapter makes, in the shapes graph.ts cites (identity platform
 *  auth-code flow; message-delta, user-get, message-get, user-sendmail); checks PKCE S256, the client and the redirect;
 *  a refresh gives a new refresh token and ends the old one; tests only. */
async function graphStandIn(client: { id: string; secret: string }) {
  const codes = new Map<string, { challenge: string; redirect: string; address: string; used: boolean }>();
  const tokens = new Map<string, { address: string; kind: "access" | "refresh"; live: boolean }>();
  const mail: Mail[] = [];
  /** Delta rounds: a token names a folder, an address, the change sequence it has seen, its filter and (skip) a position. */
  const rounds = new Map<string, { folder: string; address: string; seen: number; since: number; pending: string[]; final?: boolean }>();
  let seq = 0, n = 0;
  const calls: { method: string; path: string; prefer: string; type: string; body: string }[] = [];
  /** Hostile or odd answers on demand. */
  /** skipDelta: a round ends with a delta link that carries $skiptoken (delta-query-messages, the changeType sample). */
  const odd = { scope: null as string | null, noRefresh: false, ignorePageSize: false, foreignLink: false, removed: false, sendStatus: 202, errorText: "", gone: false, skipDelta: false, wrongId: false };
  const rnd = () => `${(++n).toString(36)}${randomBytes(12).toString("base64url")}`;
  const issue = (address: string, kind: "access" | "refresh") => { const t = `EwB-standin-${kind}-${rnd()}`; tokens.set(t, { address, kind, live: true }); return t; };
  const body = (req: IncomingMessage) => new Promise<string>((done) => { let s = ""; req.on("data", (c) => (s += c)); req.on("end", () => done(s)); });
  const json = (res: ServerResponse, status: number, v: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(v)); };
  let base = "";
  const link = (kind: "skip" | "delta", folder: string, token: string) => `${odd.foreignLink ? "https://graph.evil.example/v1.0/" : `${base}/v1.0/`}me/mailFolders('${folder}')/messages/delta?$${kind}token=${encodeURIComponent(token)}`;
  const scopeReply = () => odd.scope ?? "https://graph.microsoft.com/mail.read https://graph.microsoft.com/mail.send https://graph.microsoft.com/user.read";
  const server = createServer(async (req, res) => {
    const u = new URL(req.url ?? "/", "http://x"), raw = await body(req);
    calls.push({ method: req.method ?? "", path: u.pathname + u.search, prefer: String(req.headers.prefer ?? ""), type: String(req.headers["content-type"] ?? ""), body: raw });
    if (req.method === "POST" && u.pathname === "/token") {
      const f = new URLSearchParams(raw);
      if (f.get("client_id") !== client.id || f.get("client_secret") !== client.secret) return json(res, 401, { error: "invalid_client" });
      if (f.get("grant_type") === "authorization_code") {
        const c = codes.get(f.get("code") ?? ""), v = f.get("code_verifier") ?? "";
        if (!c || c.used || c.redirect !== f.get("redirect_uri") || createHash("sha256").update(v).digest("base64url") !== c.challenge) return json(res, 400, { error: "invalid_grant", error_description: `AADSTS70008 ${f.get("code")}` });
        c.used = true;
        return json(res, 200, { token_type: "Bearer", access_token: issue(c.address, "access"), ...(odd.noRefresh ? {} : { refresh_token: issue(c.address, "refresh") }), expires_in: 3599, ...(odd.scope === "" ? {} : { scope: scopeReply() }) });
      }
      if (f.get("grant_type") === "refresh_token") {
        const r = tokens.get(f.get("refresh_token") ?? "");
        if (!r || !r.live || r.kind !== "refresh") return json(res, 400, { error: "invalid_grant", error_description: `AADSTS700082 ${f.get("refresh_token")}` });
        r.live = false;   // rotated: the old refresh token ends (as the stand-in chooses; Microsoft "MAY revoke")
        return json(res, 200, { token_type: "Bearer", access_token: issue(r.address, "access"), refresh_token: issue(r.address, "refresh"), expires_in: 3599, scope: scopeReply() });
      }
      return json(res, 400, { error: "unsupported_grant_type" });
    }
    const m = /^\/v1\.0\/(.+)$/.exec(u.pathname);
    if (!m) return json(res, 404, {});
    const a = tokens.get((req.headers.authorization ?? "").replace(/^Bearer /, ""));
    if (!a || !a.live || a.kind !== "access") return json(res, 401, { error: { code: "InvalidAuthenticationToken", message: `token ${req.headers.authorization}` } });
    if (odd.errorText) return json(res, 500, { error: { code: "ErrorInternalServerError", message: odd.errorText } });
    const p = m[1]!;
    if (p === "me" && req.method === "GET") return json(res, 200, { mail: a.address.toUpperCase(), userPrincipalName: a.address });
    const d = /^me\/mailFolders\/(?:([a-z]+)|\('([a-z]+)'\))\/messages\/delta$/.exec(p);
    if (d && req.method === "GET") {
      const folder = d[1] ?? d[2]!, max = Number(/odata\.maxpagesize=(\d+)/.exec(String(req.headers.prefer ?? ""))?.[1] ?? 10);
      const dt = u.searchParams.get("$deltatoken"), st = u.searchParams.get("$skiptoken");
      let round;
      if (dt || st) {
        if (odd.gone) return json(res, 410, { error: { code: "SyncStateNotFound", message: "gone" } });
        const r = rounds.get((dt ?? st)!);
        if (!r || r.folder !== folder || r.address !== a.address) return json(res, 400, { error: { code: "BadRequest" } });
        round = dt || r.final ? { ...r, pending: mail.filter((x) => x.folder === folder && x.address === a.address && x.seq > r.seen && Date.parse(x.at) >= r.since).map((x) => x.id) } : { ...r };
      } else {
        if (u.searchParams.get("changeType") !== "created") return json(res, 400, { error: { code: "test: changeType=created expected" } });
        const since = Date.parse(/^receivedDateTime ge (.+)$/.exec(u.searchParams.get("$filter") ?? "")?.[1] ?? "x");
        if (!Number.isFinite(since)) return json(res, 400, { error: { code: "test: a receivedDateTime filter expected" } });
        round = { folder, address: a.address, seen: 0, since, pending: mail.filter((x) => x.folder === folder && x.address === a.address && Date.parse(x.at) >= since).map((x) => x.id) };
      }
      const seen = Math.max(round.seen, seq);
      const take = odd.ignorePageSize ? round.pending : round.pending.slice(0, max), rest = round.pending.slice(take.length);
      const value: unknown[] = take.map((id) => { const x = mail.find((y) => y.id === id)!; return { "@odata.type": "#microsoft.graph.message", id, receivedDateTime: x.at }; });
      if (odd.removed) value.push({ "@odata.type": "#microsoft.graph.message", id: "removed-1", "@removed": { reason: "deleted" } });
      const t = rnd();
      rounds.set(t, { folder, address: a.address, seen, since: round.since, pending: rest, final: !rest.length });
      return json(res, 200, { "@odata.context": "x", value, ...(rest.length ? { "@odata.nextLink": link("skip", folder, t) } : { "@odata.deltaLink": link(odd.skipDelta ? "skip" : "delta", folder, t) }) });
    }
    if (p === "me/sendMail" && req.method === "POST") {
      if (odd.sendStatus !== 202) return json(res, odd.sendStatus, { error: { code: "ErrorSendAsDenied", message: odd.errorText || "denied" } });
      const mime = Buffer.from(raw, "base64").toString("utf8");
      const hdr = (h: string) => new RegExp(`^${h}: (.*(?:\\r\\n .*)*)`, "m").exec(mime)?.[1]?.replace(/\r\n /g, " ") ?? "";
      mail.push({ id: `AAMk-sent-${rnd()}`, seq: ++seq, at: new Date().toISOString(), folder: "sentitems", address: a.address, from: a.address, to: hdr("To").split(", "), subject: hdr("Subject"), text: "", headers: [{ name: "In-Reply-To", value: hdr("In-Reply-To") }, { name: "References", value: hdr("References") }] });
      res.writeHead(202); return res.end();
    }
    const g = /^me\/messages\/(.+)$/.exec(p);
    const x = g ? mail.find((y) => y.id === decodeURIComponent(g[1]!) && y.address === a.address) : undefined;
    if (!x) return json(res, 404, { error: { code: "ErrorItemNotFound", message: "The specified object was not found in the store." } });
    const asText = /outlook\.body-content-type="text"/.test(String(req.headers.prefer ?? ""));
    return json(res, 200, { id: odd.wrongId ? `${x.id}-other` : x.id, conversationId: `conv-${x.id}`, internetMessageId: `<${x.id}@sample.example>`, subject: x.subject, sentDateTime: x.at, receivedDateTime: x.at,
      from: { emailAddress: { name: "Client B", address: x.from } }, toRecipients: x.to.map((t) => ({ emailAddress: { address: t } })), ccRecipients: [],
      body: asText ? { contentType: "text", content: x.text } : { contentType: "html", content: `<p>${x.text}</p>` }, ...(u.searchParams.get("$select")?.includes("internetMessageHeaders") ? { internetMessageHeaders: x.headers } : {}) });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const put = (address: string, folder: Mail["folder"], subject: string) => { const id = `AAMkAG-${rnd()}=`; mail.push({ id, seq: ++seq, at: new Date().toISOString(), folder, address, from: folder === "inbox" ? "client-b@sample.example" : address, to: [folder === "inbox" ? address : "client-b@sample.example"], subject, text: "Sample text.", headers: [] }); return id; };
  return {
    base, odd, calls, mail,
    consent(url: string, address: string) {
      const q = new URL(url).searchParams, code = `M.C5-standin-${rnd()}`;
      codes.set(code, { challenge: q.get("code_challenge_method") === "S256" ? q.get("code_challenge") ?? "" : "", redirect: q.get("redirect_uri") ?? "", address, used: false });
      return { code, state: q.get("state") ?? "" };
    },
    deliver: (address: string, subject: string) => put(address, "inbox", subject),
    sentFromOutlook: (address: string, subject: string) => put(address, "sentitems", subject),
    expire(t: string) { const x = tokens.get(t); if (x) x.live = false; },
    /** The person removes the app at Microsoft: every token of that grant ends. */
    endGrant(t: MailboxTokens) { const addr = tokens.get(t.refresh_token)?.address ?? tokens.get(t.access_token)?.address; for (const x of tokens.values()) if (x.address === addr) x.live = false; },
    close: () => new Promise<void>((done) => server.close(() => done())),
  };
}

const client = { id: "00000000-1111-4222-8333-000000005252", secret: `standin-${randomBytes(16).toString("base64url")}` };
let last: Awaited<ReturnType<typeof graphStandIn>> | null = null;
const make = async (o: { now?: () => number } = {}) => {
  const s = await graphStandIn(client);
  last = s;
  const port = new GraphMailbox({ clientId: client.id, clientSecret: new Secret("stand-in client", client.secret), redirectUri: "https://studio.example/api/public/mailbox/callback", box,
    endpoints: { auth: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize", token: `${s.base}/token`, api: `${s.base}/v1.0/` }, timeoutMs: 5000, ...(o.now ? { now: o.now } : {}) });
  return { s, port };
};
const graphHarness = async (): Promise<MailboxHarness> => {
  // The probe's delta round starts a second before "now", so mail the stand-in stamps in the same second is seen.
  const { s, port } = await make({ now: () => Date.now() - 1000 });
  return { port, consent: async (url, a) => s.consent(url, a), deliver: async (a, subject) => s.deliver(a, subject), expire: async (t) => s.expire(t), endGrant: async (t) => s.endGrant(t), close: s.close };
};
const fakeHarness = async (): Promise<MailboxHarness> => {
  const f = fakeMailbox();
  return { port: f, consent: async (url, a) => f.consent(url, a), expire: async (t) => f.expire(t),
    deliver: async (a, subject) => f.deliver({ rfc_message_id: null, in_reply_to: null, from: "client-b@sample.example", to: [a], cc: [], subject, sent_at: "2026-12-01T10:00:00.000Z", text: "Sample text." }) };
};
const WHO = { firm_id: "0c0c0c0c-0000-4000-8000-00000000c521", staff_id: "0c0c0c0c-0000-4000-8000-00000000c522", kind: "FIRM" as const };
const code = async (f: () => unknown) => { try { await f(); return "ok"; } catch (e) { return e instanceof MailboxRefused ? e.code : `thrown: ${String(e)}`; } };
const message = async (f: () => unknown) => { try { await f(); return ""; } catch (e) { return String((e as Error).message); } };

try {
  // ------------------------------------------------------------------------------------------ G1: the contract, twice
  const cf = await runContract(mailboxPortContract, "fakeMailbox", fakeHarness, ok);
  const cg = await runContract(mailboxPortContract, "GraphMailbox", graphHarness, ok);
  ok("L-52m G1 pass: the contract the Gmail adapter passes holds on the fake and on the Graph adapter (plain fetch, against the Graph stand-in), case for case",
    cf.failed.length === 0 && cg.failed.length === 0 && cf.passed.length >= 12 && cg.passed.length === cf.passed.length, { cf: cf.failed, cg: cg.failed });
  // The fail case: an adapter that confirms a revoke it cannot make, or makes up a sent id, breaks the contract.
  const liar = async (): Promise<MailboxHarness> => { const h = await graphHarness();
    return { ...h, port: Object.assign(Object.create(Object.getPrototypeOf(h.port) as object) as typeof h.port, h.port, { revoke: async () => true }) }; };
  const cl = await runContract(mailboxPortContract, "liarGraph", liar, null);
  ok("L-52m G1 fail: a Graph adapter that says a revoke was confirmed fails the contract's revoke case", cl.failed.some((x) => /revoke: confirmed only/.test(x)), cl.failed);

  // One mailbox for the checks below.
  const { s, port } = await make({ now: () => Date.now() - 1000 });
  const connect = async (address: string) => { const c = s.consent((await port.authUrl(WHO)).url, address); return (await port.exchange(c.code, c.state)).tokens; };
  const t = await connect("info@firm.example");

  // ------------------------------------------------------------------------------------------ G2: ruling 1, the cursor
  const p0 = await port.probe({ tokens: t });
  ok("L-52m G2 pass: the probe names the mailbox (mail, lower case) and a Graph delta state for both folders", p0.address === "info@firm.example" && /^graph:d[A-Za-z0-9%._~-]+:d[A-Za-z0-9%._~-]+$/.test(p0.cursor), p0);
  const before = s.deliver("info@firm.example", "Inbox one"), outlook = s.sentFromOutlook("info@firm.example", "Sent from Outlook");
  const ch1 = await port.listChanges({ tokens: t }, p0.cursor);
  ok("L-52m G2 pass: mail received and mail the person sent from Outlook (Sent Items) are both listed, oldest first", JSON.stringify(ch1.message_ids) === JSON.stringify([before, outlook]), ch1);
  const out = await port.fetchMessage({ tokens: t }, outlook);
  ok("L-52m G2 pass: a Sent Items message reads as from the mailbox (the sync files it OUTBOUND)", out.from === "info@firm.example" && out.to.includes("client-b@sample.example"), out);
  const many = Array.from({ length: 30 }, (_, i) => s.deliver("info@firm.example", `Batch ${i}`));
  const after = await port.listChanges({ tokens: t }, ch1.cursor);
  ok("L-52m G2 pass: the next call from the cursor lists the 30 new messages once, none of the earlier two", after.message_ids.length === 30 && many.every((x) => after.message_ids.includes(x)) && !after.message_ids.includes(before), { n: after.message_ids.length });
  {
    // More than 100 waiting and Graph sends them all in one page: the place stays, nothing is skipped.
    const flood = Array.from({ length: 101 }, (_, i) => s.deliver("info@firm.example", `Flood ${i}`));
    s.odd.ignorePageSize = true;
    const r = await code(() => port.listChanges({ tokens: t }, after.cursor));
    s.odd.ignorePageSize = false;
    let cur = after.cursor; const got: string[] = [];
    for (let i = 0; i < 5; i++) { const c = await port.listChanges({ tokens: t }, cur); got.push(...c.message_ids); cur = c.cursor; if (!c.message_ids.length) break; }
    ok("L-52m G2 fail: a page of 101 when 100 is the room → refused (PROVIDER_ERROR), the cursor not moved; then all 101 come, each once",
      r === "PROVIDER_ERROR" && got.length === 101 && new Set(got).size === 101 && flood.every((x) => got.includes(x)), { r, got: got.length });
    s.odd.removed = true;
    const rm = await port.listChanges({ tokens: t }, cur);
    s.odd.removed = false;
    ok("L-52m G2 fail: an @removed entry (a message deleted or moved) is never listed as new mail", !rm.message_ids.includes("removed-1"), rm);
    s.odd.foreignLink = true;
    s.deliver("info@firm.example", "Link test");
    const fl = await code(() => port.listChanges({ tokens: t }, rm.cursor));
    s.odd.foreignLink = false;
    ok("L-52m G2 fail: a next or delta link on another host is refused (PROVIDER_ERROR); only the token is ever kept", fl === "PROVIDER_ERROR" && !rm.cursor.includes("http") && !rm.cursor.includes("127.0.0.1"), { fl, cursor: rm.cursor.slice(0, 80) });
    const forged = await code(() => port.listChanges({ tokens: t }, "12345"));
    const swapped = await code(() => port.listChanges({ tokens: t }, "graph:dnot-a-token:dnot-a-token"));
    s.odd.gone = true;
    const gone = await code(() => port.listChanges({ tokens: t }, rm.cursor));
    s.odd.gone = false;
    ok("L-52m G2 fail: a cursor that is not a Graph state → NOT_FOUND; a token Graph refuses (400) → PROVIDER_ERROR; one it no longer knows (410) → NOT_FOUND", forged === "NOT_FOUND" && swapped === "PROVIDER_ERROR" && gone === "NOT_FOUND", { forged, swapped, gone });
    {
      // Review r1 I1: a delta link that carries $skiptoken ends the round; the next round lists new mail once, none repeated.
      s.odd.skipDelta = true;
      const a1 = s.deliver("info@firm.example", "Skip-delta one");
      const r1 = await code(() => port.listChanges({ tokens: t }, cur));
      const c1 = await port.listChanges({ tokens: t }, cur);
      const a2 = s.deliver("info@firm.example", "Skip-delta two");
      const c2 = await port.listChanges({ tokens: t }, c1.cursor), c3 = await port.listChanges({ tokens: t }, c2.cursor);
      const p2 = await code(() => port.probe({ tokens: t }));
      s.odd.skipDelta = false;
      ok("L-52m G2 pass (r1 I1): a delta link carrying $skiptoken ends the round (no refusal); the next rounds list each new message once",
        r1 === "ok" && c1.message_ids.includes(a1) && /^graph:s/.test(c1.cursor) && JSON.stringify(c2.message_ids) === JSON.stringify([a2]) && c3.message_ids.length === 0 && p2 === "ok", { r1, c1: c1.message_ids.length, c2: c2.message_ids, c3: c3.message_ids, p2 });
      const tooLong = await code(() => port.listChanges({ tokens: t }, graphCursor({ kind: "d", token: "x".repeat(10) }, { kind: "d", token: "y" })));
      ok("L-52m G2 fail (r1 nit 3): a token Graph refuses still never consumes a page; the cursor type caps the encoded token at 2,000", tooLong === "PROVIDER_ERROR" && (await code(() => Promise.resolve(graphCursor({ kind: "d", token: "+".repeat(700) }, { kind: "d", token: "y" })))) === "PROVIDER_ERROR", tooLong);
    }
    const c = graphCursor({ kind: "d", token: "a b/c+d=!*'()" }, { kind: "s", token: "xyz" });
    ok("L-52m G2 pass: a token with any character round-trips through the cursor, which holds only [A-Za-z0-9%._~-]", /^graph:d[A-Za-z0-9%._~-]+:sxyz$/.test(c) && parseGraphCursor(c)[0].token === "a b/c+d=!*'()", c);
  }

  // ------------------------------------------------------------------------------------------ G3: ruling 2, send
  const n0 = s.mail.length;
  const sent = await port.send({ tokens: t }, { to: ["client-a@sample.example"], cc: ["other@sample.example"], subject: "Re: Your documents", text: "Sample text.", in_reply_to: "<p2@sample.example>", references: ["<p1@sample.example>"], thread_key: "conv-1" });
  const call = s.calls.filter((x) => x.path.endsWith("/me/sendMail")).at(-1)!, mime = Buffer.from(call.body, "base64").toString("utf8");
  ok("L-52m G3 pass: send goes as MIME (text/plain, base64) with In-Reply-To and the References chain, and answers no id (null)",
    sent.provider_message_id === null && call.type === "text/plain" && /^In-Reply-To: <p2@sample\.example>\r$/m.test(mime) && /^References: <p1@sample\.example>\r\n <p2@sample\.example>\r$/m.test(mime) && /^Cc: other@sample\.example\r$/m.test(mime) && s.mail.length === n0 + 1, { sent, mime: mime.slice(0, 300) });
  ok("L-52m G3 fail: no id is made up from the stand-in's stored copy", sent.provider_message_id !== s.mail.at(-1)!.id);
  s.odd.sendStatus = 200;
  const ok200 = await port.send({ tokens: t }, { to: ["client-a@sample.example"], subject: "x", text: "y" }).then((r) => r.provider_message_id, () => "refused");
  ok("L-52m G3 pass (break r1 m2): another 2xx (200) is taken as sent, no id, so no second copy goes to the client", ok200 === null, ok200);
  s.odd.wrongId = true;
  const wrong = await code(() => port.fetchMessage({ tokens: t }, before));
  s.odd.wrongId = false;
  const odd4 = await code(() => port.fetchMessage({ tokens: t }, "AAMk.odd~id%2F"));
  ok("L-52m G3 fail (break r1 m7, m4): a message answered under another id is refused (PROVIDER_ERROR); an id with . ~ % is asked of Graph (NOT_FOUND from it), never dropped before",
    wrong === "PROVIDER_ERROR" && odd4 === "NOT_FOUND" && s.calls.some((x) => x.path.includes(encodeURIComponent("AAMk.odd~id%2F"))), { wrong, odd4 });
  s.odd.sendStatus = 403; s.odd.errorText = "";
  const denied = await code(() => port.send({ tokens: t }, { to: ["client-a@sample.example"], subject: "x", text: "y" }));
  s.odd.sendStatus = 202;
  ok("L-52m G3 fail: an answer other than 202 is refused (PROVIDER_ERROR), never read as sent", denied === "PROVIDER_ERROR", denied);

  // ------------------------------------------------------------------------------------------ G4: ruling 3, revoke
  const callsBefore = s.calls.length;
  const viaPort: MailboxPort = port; // the caller sees the port's revoke(tokens); Graph's own takes none
  const r1 = await viaPort.revoke(t), r2 = await viaPort.revoke({ access_token: "x", refresh_token: "y", expires_at: "2026-12-07T00:00:00.000Z" });
  ok("L-52m G4 pass: revoke answers false (not confirmed) and canRevoke is false", r1 === false && r2 === false && port.canRevoke === false);
  ok("L-52m G4 fail: revoke sends nothing to Microsoft (no endpoint to call) and never throws", s.calls.length === callsBefore);

  // ------------------------------------------------------------------------------------------ G5: the grant
  for (const [name, set, want] of [
    ["a wider grant (Mail.ReadWrite: can delete)", () => { s.odd.scope = "https://graph.microsoft.com/Mail.ReadWrite https://graph.microsoft.com/Mail.Send https://graph.microsoft.com/User.Read"; }, "PROVIDER_ERROR"],
    ["a grant without Mail.Send", () => { s.odd.scope = "https://graph.microsoft.com/mail.read https://graph.microsoft.com/user.read"; }, "PROVIDER_ERROR"],
    ["no refresh token (offline_access refused)", () => { s.odd.noRefresh = true; }, "PROVIDER_ERROR"],
  ] as const) {
    set();
    const c = s.consent((await port.authUrl(WHO)).url, "x@firm.example");
    ok(`L-52m G5 fail: ${name} → refused (${want}), no grant given`, (await code(() => port.exchange(c.code, c.state))) === want);
    s.odd.scope = null; s.odd.noRefresh = false;
  }
  {
    s.odd.scope = "";
    const c = s.consent((await port.authUrl(WHO)).url, "x@firm.example"), g = await port.exchange(c.code, c.state);
    s.odd.scope = null;
    ok("L-52m G5 pass: a reply naming no scope means the scopes asked for (source in graph.ts): the grant is taken", g.provider === "MICROSOFT" && g.granted_scopes.includes("https://graph.microsoft.com/Mail.Send"), g.granted_scopes);
    const u = new URL((await port.authUrl(WHO)).url), sc = (u.searchParams.get("scope") ?? "").split(" ");
    ok("L-52m G5 pass: the consent asks offline_access, User.Read, Mail.Read and Mail.Send only, PKCE S256, on login.microsoftonline.com",
      u.host === "login.microsoftonline.com" && sc.length === 4 && sc.includes("offline_access") && sc.includes("https://graph.microsoft.com/Mail.Send") && !sc.some((x) => /readwrite/i.test(x)) && u.searchParams.get("code_challenge_method") === "S256", u.href);
  }
  {
    const t2 = await connect("rot@firm.example");
    s.expire(t2.access_token);
    let told: MailboxTokens | null = null;
    await port.probe({ tokens: t2, onTokens: (x) => { told = x; } });
    const n = told as MailboxTokens | null;
    ok("L-52m G5 pass: a refused access token is refreshed once; the rotated refresh token reaches onTokens", n !== null && n.refresh_token !== t2.refresh_token, n ? "rotated" : "not told");
    ok("L-52m G5 fail: the old refresh token is then refused (REVOKED)", (await code(() => port.refresh(t2))) === "REVOKED");
  }
  {
    // Tokens and Microsoft's words never reach an error message.
    const t3 = await connect("words@firm.example");
    s.odd.errorText = `secret words ${t3.access_token}`;
    const m1 = await message(() => port.probe({ tokens: t3 }));
    s.odd.errorText = "";
    const c = s.consent((await port.authUrl(WHO)).url, "x@firm.example");
    const m2 = await message(() => port.exchange(`${c.code}-wrong`, c.state));
    const notIssued = ["EwB", "never", "issued"].join("-");   // a value the stand-in never gave
    const m3 = await message(() => port.refresh({ ...t3, refresh_token: notIssued }));
    ok("L-52m G5 fail: Microsoft's error text, a token or a code never reach an error message", [m1, m2, m3].every((x) => x && !x.includes("EwB") && !x.includes("secret words") && !x.includes("M.C5") && !x.includes("AADSTS")), [m1, m2, m3]);
    const graphCalls = s.calls.filter((x) => x.path.startsWith("/v1.0/"));
    ok("L-52m G5 pass: every Graph call asks for immutable ids (Prefer: IdType=\"ImmutableId\")", graphCalls.length > 20 && graphCalls.every((x) => x.prefer.includes('IdType="ImmutableId"')), graphCalls.filter((x) => !x.prefer.includes("ImmutableId")).slice(0, 3));
    const fetched = s.calls.filter((x) => /\/v1\.0\/me\/messages\//.test(x.path));
    ok("L-52m G5 pass: a message is read as plain text with its headers (Prefer outlook.body-content-type=\"text\", $select internetMessageHeaders)", fetched.length > 0 && fetched.every((x) => x.prefer.includes('outlook.body-content-type="text"') && x.path.includes("internetMessageHeaders")), fetched.slice(0, 2));
  }
  await s.close();

  // ------------------------------------------------------------------------------------------ G6: plain fetch, no SDK
  {
    const src = readFileSync(join(STUDIO, "api/src/platform/messages/mailbox/graph.ts"), "utf8");
    const pkg = readFileSync(join(STUDIO, "package.json"), "utf8");
    ok("L-52m G6 pass: graph.ts imports only the port, the shared OAuth helper, mime.ts and types (no SDK); package.json has no Microsoft package",
      [...src.matchAll(/^import .* from "([^"]+)";$/gm)].map((x) => x[1]).every((x) => /ports\/(mailbox|secret-box)\.ts$|config\/secret\.ts$|oauth\/oauth\.ts$|\.\/mime\.ts$/.test(x!)) && !/@microsoft|@azure|msal/i.test(pkg));
    ok("L-52m G6 fail: no second PKCE or state code in graph.ts (Amendment A): no hash, no random bytes, no own seal", !/createHash|randomBytes|code_verifier|\.seal\(/.test(src));
  }

  // ------------------------------------------------------------------------------------------ G2: the database's check
  if (!BIN) ok("L-52m G2 database: PostgreSQL's psql is not installed here", false);
  else {
    execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]);
    execFileSync(join(BIN, "createdb"), [...PG, DB]);
    for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) sqlFile(join(MIG, d, "migration.sql"));
    sql(`create table if not exists "_prisma_migrations" (migration_name text)`);
    // The constraint as the database holds it, put on a one-column table (no firm, walls or triggers needed).
    const fits = (v: string) => { const def = sql(`select pg_get_constraintdef(oid) from pg_constraint where conname = 'msg_mailbox_cursor_check'`); sql(`drop table if exists l52m_t; create table l52m_t (sync_cursor text, constraint c ${def})`); return sqlCode(`insert into l52m_t values ('${v.replace(/'/g, "''")}')`); };
    const state = graphCursor({ kind: "d", token: `${"A".repeat(1400)}-_.~` }, { kind: "s", token: "a b+c/d=" });
    ok("L-52m G2 database pass: msg_mailbox_cursor_check takes a Graph delta state (one of 1,400 characters too) and Gmail's history ids as before",
      fits(state) === "" && fits("4815162342") === "" && fits("17:42") === "", state.length);
    ok("L-52m G2 database fail: it still refuses free text, a link, an empty token, a state over 4,010 characters and one token over 2,000 (break r1 m3) (23514)",
      fits("plain-access-value-not-sealed") === "23514" && fits("graph:dhttps://graph.evil.example/x:dabc") === "23514" && fits("graph:d:dabc") === "23514" && fits(`graph:d${"A".repeat(4005)}:dA`) === "23514" && fits(`graph:d${"A".repeat(2001)}:d${"A".repeat(1999)}`) === "23514");
    sqlFile(join(MIG, THIS, "rollback.sql"));
    ok("L-52m G2 database fail (rollback): after rollback.sql the Graph state is refused again and Gmail's ids still taken", fits(state) === "23514" && fits("4815162342") === "");
    sqlFile(join(MIG, THIS, "migration.sql"));
    ok("L-52m G2 database pass (again): the migration applies again after its rollback", fits(state) === "");
  }
} catch (e) {
  fail++; console.log(`FAIL  L-52m: the check stopped — ${String((e as Error)?.stack ?? e).slice(0, 1200)}`);
} finally {
  const stillOpen = last as Awaited<ReturnType<typeof graphStandIn>> | null; // set inside a callback: tsc narrows it to null here
  await stillOpen?.close().catch(() => undefined);
  if (BIN) try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for prune-test-dbs.sh */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
