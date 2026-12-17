// PF-19mc (R1.52, map row 52; AG-10-4, AG-10-33, AG-10-35, AG-10-62, AG-10-68, AG-16 §3.4): MailboxPort, the one door to a
// connected mailbox. Two real adapters by plain `fetch`, no SDK: Gmail (api/src/platform/messages/mailbox/gmail.ts) and
// Microsoft 365 through Microsoft Graph (…/mailbox/graph.ts, L-52m, Lead 47's three rulings of 7 Dec: Graph's delta
// state is the cursor; send may give no id; Graph revoke is never confirmed). The fake is `fakeMailbox` below. zod
// and types only (case-side contract v0.1 §1 rule 3): no Prisma, Nest or app import.
//
// What every adapter promises (ports/contracts/mailbox-port.contract.ts):
//  * `authUrl` starts the provider's consent for one person with PKCE (S256), naming firm, person and the mailbox's role
//    (FIRM or PERSONAL) in a state the adapter seals (the shared helper api/src/platform/oauth/oauth.ts, FO-3s2's
//    Amendment A: no second PKCE or state implementation), asking the least scopes (read and send; never delete);
//  * `exchange` refuses a state it did not give, a changed, expired or already used one ("STATE_INVALID"), and a code
//    the provider refuses ("CODE_REFUSED"), and stores nothing; the firm, person and role come from the state only,
//    never from the browser;
//  * the caller holds tokens only sealed (SecretBoxPort, purpose "mailbox", msg_mailbox.credential) and opens them just
//    for the call: a token is never logged, put in a response or in an error message;
//  * `probe` reads the mailbox's own address and a sync cursor: a connection counts as Connected only after it answers
//    (AG-16 "verify before trust");
//  * an access token the provider refuses is refreshed once and the caller told (onTokens); a refused refresh is
//    MailboxRefused "REVOKED" (the connection goes FAILED); no answer within the adapter's time limit is "TIMEOUT";
//  * `revoke` makes the tokens unusable at the provider where it can (`canRevoke`) and says whether the provider confirmed
//    it; tokens already revoked are not an error; a provider that cannot revoke answers false, never throws, and the
//    caller deletes the tokens (Lead 47 ruling 3: confirmed only where the provider can revoke);
//  * `send` answers the provider's id of the sent message, or null where the provider gives none (Graph's sendMail
//    answers 202 with no body): never a made-up id (Lead 47 ruling 2).
import { z } from "zod";

/** msg_mailbox.provider also holds MICROSOFT and IMAP (PF-19m); this port speaks for the providers with an adapter. */
export const MailboxProvider = z.enum(["GOOGLE", "MICROSOFT"]);
export type MailboxProvider = z.infer<typeof MailboxProvider>;

const Instant = z.iso.datetime({ offset: true });
/** An id or cursor a provider gives: printable ASCII, no white space, 1-1,024. */
export const ProviderId = z.string().regex(/^[!-~]{1,1024}$/, "a provider id: printable characters, no spaces");
/** A sync cursor as msg_mailbox.sync_cursor holds it (msg_mailbox_cursor_check says the same): Gmail's history id (digits),
 *  or Graph's delta state for Inbox and Sent Items, `graph:<inbox>:<sent>`, each a `d` (a $deltatoken) or `s` (a
 *  $skiptoken) and the token percent-encoded (Lead 47 ruling 1). */
export const MailboxCursor = z.string().regex(/^(?:[0-9]{1,30}|graph:[ds][A-Za-z0-9%._~-]{1,2000}:[ds][A-Za-z0-9%._~-]{1,2000})$/, "a cursor: a history id, or a Graph delta state");
/** An address as msg_mailbox.address holds it: plain ASCII, lower case. */
export const MailboxAddress = z.string().max(320).regex(/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/, "an email address in lower case");

/** The provider's tokens, held only sealed at rest. */
export const MailboxTokens = z.strictObject({
  access_token: z.string().min(1).max(4000),
  refresh_token: z.string().min(1).max(4000),
  /** When the access token stops working. */
  expires_at: Instant,
});
export type MailboxTokens = z.infer<typeof MailboxTokens>;

/** Who a consent is for, and the mailbox's role, set by where it starts: Settings → Connections (FIRM, Owner or Admin) or
 *  My account → Email (PERSONAL, anyone; AG-10-62, AG-10-68). */
export const MailboxKind = z.enum(["FIRM", "PERSONAL"]);
export type MailboxKind = z.infer<typeof MailboxKind>;
const Uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "a uuid").transform((v) => v.toLowerCase());
export const MailboxAuthState = z.strictObject({ firm_id: Uuid, staff_id: Uuid, kind: MailboxKind });
export type MailboxAuthState = z.infer<typeof MailboxAuthState>;

/** What a consent gives back: who it was for (from the sealed state), the tokens and the scopes the person granted. */
export const MailboxGrant = z.strictObject({
  provider: MailboxProvider,
  firm_id: Uuid, staff_id: Uuid, kind: MailboxKind,
  tokens: MailboxTokens,
  granted_scopes: z.array(ProviderId).max(50).refine((s) => new Set(s).size === s.length, "each scope once"),
});
export type MailboxGrant = z.infer<typeof MailboxGrant>;

/** The probe's answer: whose mailbox it is and where its sync starts. */
export const MailboxProbe = z.strictObject({ address: MailboxAddress, cursor: MailboxCursor });
export type MailboxProbe = z.infer<typeof MailboxProbe>;

/** Changes since a cursor: the new messages' ids (oldest first, at most 100) and the cursor to ask from next. */
export const MailboxChanges = z.strictObject({ message_ids: z.array(ProviderId).max(100), cursor: MailboxCursor });
export type MailboxChanges = z.infer<typeof MailboxChanges>;

const Addr = z.string().max(320);
/** One message as fetched: headers and the plain-text body, nothing the sync does not file. */
export const MailboxMessage = z.strictObject({
  provider_message_id: ProviderId,
  thread_key: ProviderId,
  rfc_message_id: z.string().max(998).nullable(),
  in_reply_to: z.string().max(998).nullable(),
  from: Addr,
  to: z.array(Addr).max(500),
  cc: z.array(Addr).max(500),
  subject: z.string().max(998).nullable(),
  sent_at: Instant,
  text: z.string().max(1_000_000),
});
export type MailboxMessage = z.infer<typeof MailboxMessage>;

/** A Message-ID as a header carries it: `<id@host>`, printable ASCII with no space (no line break can slip into a header). */
/** At most 985 characters: "In-Reply-To: " (13) and the id stay within RFC 5322 §2.1.1's 998 on one line (PF-19mi-2b,
 *  review nit A). */
export const MessageIdHeader = z.string().max(985).regex(/^<[!-;=?-~]+>$/, "a Message-ID: <id@host>, no spaces");
/** A message to send as the mailbox (plain text). A reply (PF-19mi part 2, AG-10-9) names the message it answers
 *  (`in_reply_to`), the whole chain before it and that message (`references`, oldest first), the provider's thread it
 *  belongs to (`thread_key`), and keeps the parent's outside Cc (`cc`). */
export const MailboxOutgoing = z.strictObject({
  to: z.array(MailboxAddress).min(1).max(50),
  cc: z.array(MailboxAddress).max(50).optional(),
  subject: z.string().min(1).max(998).regex(/^[^\r\n]*$/, "one line"),
  text: z.string().max(200_000),
  in_reply_to: MessageIdHeader.optional(),
  references: z.array(MessageIdHeader).max(50).optional(),
  thread_key: ProviderId.optional(),
});
export type MailboxOutgoing = z.infer<typeof MailboxOutgoing>;

/** A connection as the port sees it: the opened tokens. `onTokens` is called when the adapter refreshes them, so the
 *  caller re-seals and stores the new ones. */
export type MailboxConn = { tokens: MailboxTokens; onTokens?: (tokens: MailboxTokens) => void | Promise<void> };

export type MailboxRefusedCode = "STATE_INVALID" | "CODE_REFUSED" | "REVOKED" | "TIMEOUT" | "NOT_FOUND" | "PROVIDER_ERROR"
  /** CONNECT-PARTIAL-GRANT (appended): a permission left unticked on the provider's consent page; nothing is stored. */
  | "SCOPES_MISSING";
/** A call the provider refused. The message never holds a token, a code or the provider's own words. */
export class MailboxRefused extends Error {
  /** With SCOPES_MISSING, the short words of the permissions left unticked (the adapter's own list). */
  constructor(readonly code: MailboxRefusedCode, message: string, readonly missing: readonly string[] = []) { super(message); this.name = "MailboxRefused"; }
}

/** The least scopes each provider is asked for (AG-10-4 "scope-limited"): read and send, no delete, no settings change.
 *  Gmail's Discovery document (rev 20261201, read 5 Dec): users.getProfile takes gmail.readonly (not
 *  gmail.messages.readonly), history.list and messages.get take it, messages.send takes gmail.send. */
/** Microsoft Graph's permission pages (microsoft-graph-docs-contrib, read 7 Dec): message delta and get take Mail.Read
 *  (delta's least is Mail.ReadBasic, which has no body), user sendMail takes Mail.Send, user get (/me) takes User.Read;
 *  offline_access gives the refresh token (identity platform, v2-oauth2-auth-code-flow: "Only provided if offline_access
 *  scope was requested"). */
export const MAILBOX_SCOPES: Readonly<Record<MailboxProvider, readonly string[]>> = Object.freeze({
  GOOGLE: Object.freeze(["https://www.googleapis.com/auth/gmail.readonly", "https://www.googleapis.com/auth/gmail.send"]),
  MICROSOFT: Object.freeze(["offline_access", "https://graph.microsoft.com/User.Read", "https://graph.microsoft.com/Mail.Read", "https://graph.microsoft.com/Mail.Send"]),
});
/** Scopes that would let us delete or change mail: never asked, and a grant that carries one is not used. */
export const FORBIDDEN_SCOPE = /mail\.google\.com\/?$|gmail\.modify|gmail\.compose|gmail\.insert|gmail\.settings\.(basic|sharing)$|gmail\.messages$|(^|\/)mail\.readwrite|(^|\/)mailboxsettings\.readwrite|(^|\/)mail\.send\.shared/i;

export interface MailboxPort {
  readonly provider: MailboxProvider;
  /** Whether the provider can end a grant on request (Google: yes; Microsoft: no revocation endpoint). */
  readonly canRevoke: boolean;
  /** The consent page's address for one person and role (PKCE S256; the state sealed by the adapter). */
  authUrl(who: MailboxAuthState): Promise<{ url: string }>;
  /** The callback's code and state → who and tokens, once (STATE_INVALID, CODE_REFUSED). */
  exchange(code: string, state: string): Promise<MailboxGrant>;
  /** New tokens from the refresh token (REVOKED when the provider refuses it). */
  refresh(tokens: MailboxTokens): Promise<MailboxTokens>;
  /** The mailbox's own address and a cursor to sync from: the check before "Connected". */
  probe(conn: MailboxConn): Promise<MailboxProbe>;
  /** New message ids since `cursor`. */
  listChanges(conn: MailboxConn, cursor: string): Promise<MailboxChanges>;
  /** One message's headers and plain text (NOT_FOUND when it is gone). */
  fetchMessage(conn: MailboxConn, id: string): Promise<MailboxMessage>;
  /** Sends as the mailbox; the provider's id of the sent message, or null where the provider gives none (never made up). */
  send(conn: MailboxConn, message: MailboxOutgoing): Promise<{ provider_message_id: string | null }>;
  /** Makes the tokens unusable at the provider, both sent each on its own: true when the provider confirmed the lasting
   *  (refresh) token ended; false when it did not (already revoked, unreachable, a timeout). Never throws. At Google this
   *  ends the app's whole grant for that account, so every other connection of the same account with this app ends too:
   *  a caller revokes only a grant nothing else of ours holds. A provider with canRevoke false answers false. */
  revoke(tokens: MailboxTokens): Promise<boolean>;
}

/** Tokens as the sealed plain text (validated both ways, so a field can never slip in or out). */
export const mailboxTokensToPlain = (t: MailboxTokens): string => JSON.stringify(MailboxTokens.parse(t));
export function mailboxTokensFromPlain(s: string): MailboxTokens {
  let v: unknown;
  try { v = JSON.parse(s); } catch { throw new MailboxRefused("PROVIDER_ERROR", "The stored mailbox tokens are not readable: reconnect."); }
  const r = MailboxTokens.safeParse(v);
  if (!r.success) throw new MailboxRefused("PROVIDER_ERROR", "The stored mailbox tokens are not readable: reconnect.");
  return r.data;
}

/** The fake's controls, for tests: what the provider holds and how it answers. */
export type FakeMailbox = MailboxPort & {
  /** The consent screen: the person says yes for `address` on the page `url` names; the code and state it sends back. */
  consent(url: string, address: string): { code: string; state: string };
  /** The next probe fails (the provider answers but the mailbox cannot be read). */
  failNextProbe(code?: MailboxRefusedCode): void;
  /** The next refresh is refused (REVOKED). */
  failNextRefresh(): void;
  /** Adds a message to the mailbox; its id. */
  deliver(m: Omit<MailboxMessage, "provider_message_id" | "thread_key"> & { thread_key?: string }): string;
  /** Whether a token (access or refresh) still works at the provider. */
  live(token: string): boolean;
  /** The access token stops working (as at its expiry); the refresh token still works. */
  expire(accessToken: string): void;
  revoked(): string[];
  sent(): MailboxOutgoing[];
};

/**
 * The provider stand-in for other rows' tests and the contract: a state is given by authUrl and taken once; a code is
 * single-use and bound to its state; tokens are random and work until revoked or replaced by a refresh; a revoked token
 * is REVOKED everywhere. Never used by the running app.
 */
export function fakeMailbox(opts: { now?: () => Date } = {}): FakeMailbox {
  const provider = "GOOGLE" as const;
  const now = opts.now ?? (() => new Date());
  let n = 0;
  const random = () => `${(++n).toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  const states = new Map<string, MailboxAuthState & { used: boolean }>();
  const codes = new Map<string, { state: string; address: string; used: boolean }>();
  const tokens = new Map<string, { address: string; kind: "access" | "refresh"; live: boolean }>();
  const boxes = new Map<string, { id: string; at: number; m: MailboxMessage }[]>();
  const revokedList: string[] = [], sentList: MailboxOutgoing[] = [];
  let probeFails: MailboxRefusedCode | null = null, refreshFails = false, seq = 1000;
  const issue = (address: string): MailboxTokens => {
    const a = `fake-at-${random()}`, r = `fake-rt-${random()}`;
    tokens.set(a, { address, kind: "access", live: true }); tokens.set(r, { address, kind: "refresh", live: true });
    return { access_token: a, refresh_token: r, expires_at: new Date(now().getTime() + 3600_000).toISOString() };
  };
  /** As the real adapter does: a refused access token is refreshed once (onTokens told), else REVOKED. */
  const who = async (conn: MailboxConn): Promise<string> => {
    const t = tokens.get(conn.tokens.access_token);
    if (t && t.live && t.kind === "access") return t.address;
    const fresh = await fake.refresh(conn.tokens);
    conn.tokens = fresh;
    await conn.onTokens?.(fresh);
    return tokens.get(fresh.access_token)!.address;
  };
  const box = (address: string) => { let b = boxes.get(address); if (!b) boxes.set(address, (b = [])); return b; };
  const fake: FakeMailbox = {
    provider,
    canRevoke: true,
    async authUrl(who0) {
      const w = MailboxAuthState.parse(who0), state = `fake-state-${random()}`;
      states.set(state, { ...w, used: false });
      const q = new URLSearchParams({ response_type: "code", client_id: "fake-client", scope: MAILBOX_SCOPES[provider].join(" "), state, code_challenge: `fake-challenge-${random()}`.padEnd(43, "0"), code_challenge_method: "S256" });
      return { url: `https://fake-provider.invalid/consent?${q}` };
    },
    consent(url, address) {
      const state = new URL(url).searchParams.get("state") ?? "", code = `fake-code-${random()}`;
      codes.set(code, { state, address, used: false });
      return { code, state };
    },
    async exchange(code, state) {
      const s = states.get(state);
      if (!s || s.used) throw new MailboxRefused("STATE_INVALID", "The sign-in link is not valid or has expired: start again.");
      s.used = true;
      const c = codes.get(code);
      if (!c || c.used || c.state !== state) throw new MailboxRefused("CODE_REFUSED", "The sign-in code was refused: start again.");
      c.used = true;
      return MailboxGrant.parse({ provider, firm_id: s.firm_id, staff_id: s.staff_id, kind: s.kind, tokens: issue(c.address), granted_scopes: [...MAILBOX_SCOPES[provider]] });
    },
    async refresh(t) {
      const r = tokens.get(t.refresh_token);
      if (refreshFails || !r || !r.live || r.kind !== "refresh") { refreshFails = false; throw new MailboxRefused("REVOKED", "The mailbox refused the connection: reconnect."); }
      const a = tokens.get(t.access_token); if (a) a.live = false;
      const nt = `fake-at-${random()}`;
      tokens.set(nt, { address: r.address, kind: "access", live: true });
      return { access_token: nt, refresh_token: t.refresh_token, expires_at: new Date(now().getTime() + 3600_000).toISOString() };
    },
    async probe(conn) {
      if (probeFails) { const c = probeFails; probeFails = null; throw new MailboxRefused(c, "The mailbox could not be read."); }
      const address = await who(conn);
      return MailboxProbe.parse({ address, cursor: String(seq) });
    },
    async listChanges(conn, cursor) {
      const address = await who(conn), from = Number(MailboxCursor.parse(cursor));
      const fresh = box(address).filter((x) => x.at > from).slice(0, 100);
      return MailboxChanges.parse({ message_ids: fresh.map((x) => x.id), cursor: String(fresh.at(-1)?.at ?? from) });
    },
    async fetchMessage(conn, id) {
      const m = box(await who(conn)).find((x) => x.id === id);
      if (!m) throw new MailboxRefused("NOT_FOUND", "That message is no longer in the mailbox.");
      return m.m;
    },
    async send(conn, message) {
      const address = await who(conn), m = MailboxOutgoing.parse(message);
      sentList.push(m);
      const id = fake.deliver({ rfc_message_id: `<${random()}@fake-provider.invalid>`, in_reply_to: m.in_reply_to ?? null, from: address, to: m.to, cc: m.cc ?? [], subject: m.subject, sent_at: now().toISOString(), text: m.text, ...(m.thread_key ? { thread_key: m.thread_key } : {}) });
      return { provider_message_id: id };
    },
    async revoke(t) {
      // As Google: revoking ends the app's whole grant for that account (every token issued for its address), not one pair.
      const r = tokens.get(t.refresh_token), lasting = r?.live === true && r.kind === "refresh";
      const address = r?.address ?? tokens.get(t.access_token)?.address;
      for (const [k, x] of tokens) if (x.live && (k === t.refresh_token || k === t.access_token || (lasting && x.address === address))) { x.live = false; revokedList.push(k); }
      return lasting;
    },
    failNextProbe(code = "PROVIDER_ERROR") { probeFails = code; },
    failNextRefresh() { refreshFails = true; },
    deliver(m) {
      const id = `fake-msg-${++seq}`;
      const full = MailboxMessage.parse({ ...m, provider_message_id: id, thread_key: m.thread_key ?? id });
      for (const a of new Set([full.from, ...full.to])) box(a).push({ id, at: seq, m: full });
      return id;
    },
    live: (t) => tokens.get(t)?.live === true,
    expire(t) { const x = tokens.get(t); if (x && x.kind === "access") x.live = false; },
    revoked: () => [...revokedList],
    sent: () => [...sentList],
  };
  return fake;
}
