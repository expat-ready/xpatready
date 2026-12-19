// PF-19mc (R1.52, map row 52; AG-10-4, AG-10-33, AG-10-35, AG-10-62 rule 2, AG-10-68 rules 1, 4, 5, AG-16 §3.4 "verify
// before trust"): connecting, checking and disconnecting a mailbox. MailboxPort does the provider's side (Gmail now);
// this file keeps the rules:
//  * the role is set by where the person starts (AG-10-68): FIRM from Settings → Connections, only with
//    agent/integration-mail-receive:manage (Owner, Admin; AG-10-62 §8); PERSONAL from My account → Email, anyone, their
//    own. The callback re-reads the person (active, firm active, the key still held for FIRM): a key taken away between
//    the click and the callback stores nothing;
//  * the callback is a public door (the browser comes back from Google with no session header): only the sealed state
//    names the firm, the person and the role (AG-10-33), and the work runs as that firm (withFirm), never another; and
//    only the browser that started the consent may finish it (RFC 6749 §10.12, review r1 I1): the start sets an HttpOnly
//    cookie holding a random key, this process keeps its hash by the state, and a callback without that cookie stores
//    nothing (else an Agent could send their own link to an Owner and get the firm's mailbox as their personal one);
//  * "Connected" only after a real probe: the probe's address is the mailbox's address; a failed probe stores nothing and
//    revokes the tokens; an address already connected (live) in the firm is refused, "one address has one role";
//  * the tokens are stored only as SecretBoxPort's sealed value for (firm, the mailbox's id, "mailbox"), in
//    msg_mailbox.credential; nothing returns them; an address is shown masked (••••@firm.com);
//  * the first live firm mailbox is the main one (AG-10-62 rule 2);
//  * a check (verify) whose refresh the provider refuses → FAILED, one PF-18n notification to the mailbox's person (a
//    personal one) and each of the firm's Owners, health shown on the list;
//  * disconnect revokes the tokens at the provider (whether the provider confirmed it is recorded), marks the mailbox
//    DISCONNECTED (credential gone, never main, final: PF-19m's trigger refuses any new email into it, so its sync stops)
//    and purges its email that was never filed to a record, in one READ COMMITTED transaction (PF-19m break n2); filed
//    email stays (AG-10-4 "disconnect-and-purge-able");
//  * every connect, every connect refused once the provider has answered with a grant, every check and every disconnect
//    writes one audit line (AG-10-35) with ids only in its detail (a cancel, a bad link or a refused code names no firm
//    that could be trusted, so it has no firm's trail to go to: it lands on the page with its reason only).
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import type { Prisma } from "@prisma/client";
import type { AuditPort } from "../../../../../ports/audit.ts";
import { MailboxKind, MailboxRefused, mailboxTokensFromPlain, mailboxTokensToPlain, type MailboxConn, type MailboxGrant, type MailboxPort, type MailboxTokens } from "../../../../../ports/mailbox.ts";
import { NOTIFICATION_KIND, type NotificationPort } from "../../../../../ports/notifications.ts";
import { SecretRefused, type SecretBoxPort, type SecretOwner } from "../../../../../ports/secret-box.ts";
import type { Db } from "../../../core.ts";
import { firmScope, ownFirm, withFirm } from "../../firm-scope.ts";
import { logPort } from "../../observability/log.ts";
import { forbidden, problem, type StaffContext } from "../../identity/keys.ts";
import { ensureMessagesFirm } from "../consent/messages-firm.ts";
import { parseInput } from "../../http/input.ts";
import { z } from "zod";

/** PF-28: the connect body; any other field, a wrong type or none is 422 naming the field. */
export const ConnectBody = z.strictObject({ kind: MailboxKind });

type Tx = Prisma.TransactionClient;
export const FIRM_MAILBOX_KEY = "agent/integration-mail-receive:manage";
const PURPOSE = "mailbox";
/** A firm that is serving: trial or paid (as web-address/service.ts's SERVING_STATUSES; break r1 M2). */
const SERVING = ["TRIAL", "ACTIVE"] as const;
export const FIRM_NOT_STARTED_WORDS = "Your firm's free trial has not started yet. The Owner can finish it in Settings, Billing.";
/** The cookie that ties a consent to the browser that started it; sent only to the callback (its Path). One cookie per
 *  consent, named by its state (break r2 n5: two consents started in one browser both finish). */
export const BROWSER_COOKIE = "xr_mailbox_browser";
export const browserCookieName = (state: string) => `${BROWSER_COOKIE}_${createHash("sha256").update(state, "utf8").digest("base64url").slice(0, 12)}`;
/** At most this many pending consents per person (break r2 n1: one account cannot push the rest out), and in all. */
const BIND_TTL_MS = 10 * 60_000, BIND_MAX = 10_000, BIND_PER_PERSON = 20;
const hashOf = (key: string) => createHash("sha256").update(key, "utf8").digest();

/** The browser key's hash by state, until the state would expire (the helper's 10 minutes). Per process, like the
 *  helper's used nonces (one API process, P-562); each entry is taken once, so a used or unknown state finds none. */
class BrowserBinds {
  private readonly m = new Map<string, { h: Buffer; x: number; who: string; kind: MailboxKind }>();
  put(state: string, key: string, who: string, now: number, kind: MailboxKind) {
    for (const [k, v] of this.m) if (v.x <= now) this.m.delete(k);
    // A person's own oldest consent goes first; the whole map is full only past BIND_MAX people's worth.
    const mine = [...this.m].filter(([, v]) => v.who === who).map(([k]) => k);
    for (const k of mine.slice(0, Math.max(0, mine.length - BIND_PER_PERSON + 1))) this.m.delete(k);
    while (this.m.size >= BIND_MAX) this.m.delete(this.m.keys().next().value!);
    this.m.set(state, { h: hashOf(key), x: now + BIND_TTL_MS, who, kind });
  }
  /** "missing": no live entry for the state; "other": the browser's key is absent or different; else the role the
   *  consent was started for (CONNECT-PARTIAL-GRANT: a cancel or an empty grant lands on that role's page, with Try again). */
  take(state: string, key: string | undefined, now: number): "missing" | "other" | MailboxKind {
    const e = this.m.get(state);
    this.m.delete(state);
    if (!e || e.x <= now) return "missing";
    return typeof key === "string" && key.length > 0 && timingSafeEqual(e.h, hashOf(key)) ? e.kind : "other";
  }
}

/** How the callback ended, for the page the browser goes back to: never a token, an address or a provider's words. */
export type CallbackOutcome = { outcome: "connected" | "not-connected"; kind: MailboxKind | null; reason: null | "cancelled" | "link-not-valid" | "other-browser" | "code-refused" | "not-allowed" | "check-failed" | "address-in-use" | "not-set-up"
  /** CONNECT-PARTIAL-GRANT: nothing ticked on Google's page (access_denied), or some boxes left unticked (`missing` names them). */
  | "no-permission" | "permissions-missing"; missing?: readonly string[] };
export type MailboxView = { id: string; kind: MailboxKind; provider: string; address: string; isMain: boolean; status: string; lastCheckedAt: string | null; lastErrorCode: string | null };

/** "info@firm.example" → "••••@firm.example" (the row's masked form). */
export const maskMailbox = (address: string) => { const at = address.lastIndexOf("@"); return at > 0 ? `••••${address.slice(at)}` : "••••"; };
const ownerOf = (firmId: string, mailboxId: string): SecretOwner => ({ firmId, personId: mailboxId, purpose: PURPOSE });
const notFound = (): never => problem(404, "Not found", "No such mailbox in your firm.", { code: "NOT_FOUND" });

export type MailboxDeps = {
  db: Db;
  /** The provider's adapter; null when the server has no Google client (connections off, said in plain words). */
  port: MailboxPort | null;
  box: () => SecretBoxPort;
  audit: AuditPort<Tx>;
  notifications: NotificationPort<Tx>;
  /** PF-19ms (challenge B1, M1): told once a mailbox is stored, so the firm's sync is queued (MailboxSync.queue). A failure
   *  here is logged and never undoes the connection (the next queue, or the copy's "sync now", picks it up). */
  onConnected?: (firmId: string) => Promise<unknown>;
  now?: () => Date;
};

export class MailboxConnections {
  private readonly binds = new BrowserBinds();
  constructor(private readonly d: MailboxDeps) {}
  private now() { return (this.d.now ?? (() => new Date()))(); }
  private port(): MailboxPort {
    if (!this.d.port) problem(409, "Not set up", "Connecting Gmail is not set up on this server yet.", { code: "NOT_SET_UP" });
    return this.d.port!;
  }

  /** The firm's mailboxes (for Owner and Admin) and the person's own: masked, with their health. */
  async list(ctx: StaffContext): Promise<{ firm: MailboxView[] | null; mine: MailboxView[]; canConnectFirm: boolean; provider: string | null }> {
    const firmToo = ctx.keys.includes(FIRM_MAILBOX_KEY);
    const rows = await this.d.db.msgMailbox.findMany({
      where: firmScope(ctx.firmId, { status: { not: "DISCONNECTED" as const }, OR: [{ ownerStaffId: ctx.staffId }, ...(firmToo ? [{ ownerStaffId: null }] : [])] }),
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { id: true, ownerStaffId: true, provider: true, address: true, isMain: true, status: true, lastCheckedAt: true, lastErrorCode: true },
    });
    const view = (r: (typeof rows)[number]): MailboxView => ({ id: r.id, kind: r.ownerStaffId ? "PERSONAL" : "FIRM", provider: r.provider, address: maskMailbox(r.address), isMain: r.isMain, status: r.status, lastCheckedAt: r.lastCheckedAt?.toISOString() ?? null, lastErrorCode: r.lastErrorCode });
    return { firm: firmToo ? rows.filter((r) => !r.ownerStaffId).map(view) : null, mine: rows.filter((r) => r.ownerStaffId === ctx.staffId).map(view), canConnectFirm: firmToo, provider: this.d.port?.provider ?? null };
  }

  /** Starts a consent: the provider's page for this person and role, and the key the browser keeps (the route puts it in
   *  an HttpOnly cookie; never in an answer body). A firm mailbox needs the firm-mailbox key. */
  async start(ctx: StaffContext, body: unknown): Promise<{ url: string; browserKey: string }> {
    const { kind } = parseInput(ConnectBody, body ?? {});
    if (kind === "FIRM" && !ctx.keys.includes(FIRM_MAILBOX_KEY)) forbidden("Only an Owner or Admin can connect a firm mailbox. You can connect your own email in My account.");
    // TRIAL-START (R1.19, QA-1545): a firm that has not started (a self-serve sign-up still PROVISIONING) is told so here,
    // before anyone is sent to the provider, never "your role can't connect this mailbox". The callback's own check and its
    // audit reason ("the person or the firm is not active") stay as they are.
    // Only PROVISIONING gets these words; a held firm never reaches here (402 at the guard) and any other status keeps the
    // callback's refusal.
    const firm = await this.d.db.platformFirm.findFirst({ where: ownFirm(ctx.firmId), select: { status: true } });
    if (firm?.status === "PROVISIONING") problem(409, "Firm not started", FIRM_NOT_STARTED_WORDS, { code: "FIRM_NOT_STARTED" });
    const { url } = await this.port().authUrl({ firm_id: ctx.firmId, staff_id: ctx.staffId, kind });
    const state = new URL(url).searchParams.get("state");
    if (!state) problem(502, "Not available", "The email provider's page could not be prepared. Try again.", { code: "PROVIDER_ERROR" });
    const browserKey = randomBytes(32).toString("base64url");
    this.binds.put(state!, browserKey, ctx.staffId, this.now().getTime(), kind);
    return { url, browserKey };
  }

  /** The provider's callback (public: the sealed state is the only authority). Stores a mailbox only after its probe. */
  async callback(q: { code?: string; state?: string; error?: string }, browserKey?: string): Promise<CallbackOutcome> {
    const no = (reason: CallbackOutcome["reason"], kind: MailboxKind | null = null): CallbackOutcome => ({ outcome: "not-connected", kind, reason });
    if (!this.d.port) return no("not-set-up");
    if (typeof q.state !== "string" || !q.state) return no("link-not-valid");
    // Only the browser that started it, before anything reaches the provider (the entry is gone either way).
    const bound = this.binds.take(q.state, browserKey, this.now().getTime());
    if (bound === "missing") return no("link-not-valid");
    if (bound === "other") return no("other-browser");
    // A cancel at the provider still uses the state up, so it can never be replayed with a code later.
    let grant: MailboxGrant;
    try { grant = await this.d.port.exchange(typeof q.code === "string" && !q.error ? q.code : "", q.state); }
    catch (e) {
      if (e instanceof MailboxRefused && e.code === "STATE_INVALID") return no("link-not-valid");
      if (q.error === "access_denied") return no("no-permission", bound);
      if (typeof q.error === "string" || !q.code) return no("cancelled", bound);
      if (e instanceof MailboxRefused && e.code === "SCOPES_MISSING") return { ...no("permissions-missing", bound), missing: e.missing.filter((w) => /^[a-z]{1,20}$/.test(w)) };
      return no(e instanceof MailboxRefused && e.code === "CODE_REFUSED" ? "code-refused" : "check-failed");
    }
    try { return await withFirm(grant.firm_id, () => this.connectIn(grant)); }
    catch (e) {
      // Never a raw error to a browser coming back from the provider (review r1 nit 6): the grant is revoked, the reason said.
      logPort.error("mailbox_callback_failed", e);
      await withFirm(grant.firm_id, () => this.release(grant)).catch(() => false);
      return no("check-failed", grant.kind);
    }
  }

  private async connectIn(g: MailboxGrant): Promise<CallbackOutcome> {
    const port = this.port(), actor = `staff:${g.staff_id}`;
    const refuse = async (reason: CallbackOutcome["reason"], why: string, address?: string): Promise<CallbackOutcome> => {
      const revoked = await this.release(g, address);
      await this.d.db.$transaction(async (tx) => {
        await this.d.audit.record(tx, { firmId: g.firm_id, actor, action: "mailbox.connect_refused", entity: "msg_mailbox", entityKey: g.staff_id, summary: `A mailbox connection was not made: ${why}.`, detail: { kind: g.kind, provider: g.provider, reason, revokedAtProvider: revoked }, before: null, after: null });
      });
      return { outcome: "not-connected", kind: g.kind, reason };
    };
    // The person, as they are now (AG-10-33: the state is not enough on its own).
    const staff = await this.d.db.platformStaff.findFirst({ where: firmScope(g.firm_id, { id: g.staff_id }), select: { status: true, firm: { select: { status: true } }, grants: { where: { endedAt: null }, select: { role: true } } } });
    if (!staff || staff.status !== "ACTIVE" || !(SERVING as readonly string[]).includes(staff.firm.status)) return refuse("not-allowed", "the person or the firm is not active");
    if (g.kind === "FIRM") {
      const held = await this.d.db.platformRolePermission.count({ where: { role: { in: staff.grants.map((x) => x.role) }, permissionKey: FIRM_MAILBOX_KEY } });
      if (!held) return refuse("not-allowed", "connecting a firm mailbox needs the Owner or Admin role");
    }
    // Verify before trust: the probe names the mailbox.
    let probe;
    try { probe = await port.probe({ tokens: g.tokens }); }
    catch { return refuse("check-failed", "the mailbox could not be read"); }
    const live = await this.d.db.msgMailbox.findFirst({ where: firmScope(g.firm_id, { address: probe.address, status: { not: "DISCONNECTED" as const } }), select: { id: true } });
    if (live) return refuse("address-in-use", "that address is already connected in this firm (one address has one role)", probe.address);
    const id = randomUUID(), at = this.now();
    try {
      await this.d.db.$transaction(async (tx) => {
        await ensureMessagesFirm(tx, g.firm_id);
        const hasMain = g.kind === "FIRM" && (await tx.msgMailbox.count({ where: firmScope(g.firm_id, { isMain: true }) })) > 0;
        const isMain = g.kind === "FIRM" && !hasMain;
        await tx.msgMailbox.create({ data: {
          id, firmId: g.firm_id, ownerStaffId: g.kind === "PERSONAL" ? g.staff_id : null, provider: g.provider, address: probe.address, isMain,
          status: "CONNECTED", credential: this.d.box().seal(ownerOf(g.firm_id, id), mailboxTokensToPlain(g.tokens)), syncCursor: probe.cursor, lastCheckedAt: at, connectedBy: actor,
        } });
        await this.d.audit.record(tx, { firmId: g.firm_id, actor, action: "mailbox.connected", entity: "msg_mailbox", entityKey: id,
          summary: `A ${g.kind === "FIRM" ? "firm" : "personal"} mailbox was connected and checked${isMain ? "; it is the firm's main address" : ""}.`,
          detail: { kind: g.kind, provider: g.provider, scopes: g.granted_scopes.length }, before: null,
          after: { address: maskMailbox(probe.address), kind: g.kind, provider: g.provider, isMain, status: "CONNECTED" } });
      });
    } catch (e) {
      // Two connects of one address at once, or two first firm mailboxes at once: the unique indexes decide; one stays.
      if ((e as { code?: string }).code === "P2002") return refuse("address-in-use", "that address was connected at the same moment", probe.address);
      throw e;
    }
    if (this.d.onConnected) await this.d.onConnected(g.firm_id).catch((e) => logPort.error("mailbox_sync_queue_failed", e));
    return { outcome: "connected", kind: g.kind, reason: null };
  }

  /** Gives back a grant that will not be stored. Google's revoke ends the app's whole grant for that account (fresh
   *  review I1), so it is revoked only when the account is known and no live mailbox of this firm holds it: a second
   *  click on a connected address, or a refusal for a person whose own mailbox is that account, leaves the connected
   *  one working. An account that cannot be named (its probe fails twice) is not revoked: its tokens are dropped unread.
   *  The same account connected in another firm, or for the calendar, is beyond this firm's walls: a question for the
   *  tech lead in the PR. Answers whether Google confirmed a revoke. */
  private async release(g: MailboxGrant, known?: string): Promise<boolean> {
    const port = this.port();
    const address = known ?? (await port.probe({ tokens: g.tokens }).then((p) => p.address, () => null));
    if (!address) return false;
    const held = await this.d.db.msgMailbox.findFirst({ where: firmScope(g.firm_id, { address, status: { not: "DISCONNECTED" as const } }), select: { id: true } });
    return held ? false : port.revoke(g.tokens).catch(() => false);
  }

  /** One mailbox the caller may act on: a firm one with the key, their own personal one; else 404 (an id leaks nothing). */
  private async mine(ctx: StaffContext, id: string) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return notFound();
    const m = await this.d.db.msgMailbox.findFirst({ where: firmScope(ctx.firmId, { id: id.toLowerCase() }) });
    if (!m) return notFound();
    if (m.ownerStaffId ? m.ownerStaffId !== ctx.staffId : !ctx.keys.includes(FIRM_MAILBOX_KEY)) return notFound();
    return m;
  }

  private async open(firmId: string, m: { id: string; credential: string | null }): Promise<MailboxTokens | null> {
    if (!m.credential) return null;
    try { return mailboxTokensFromPlain(this.d.box().open(ownerOf(firmId, m.id), m.credential)); }
    catch (e) { if (e instanceof SecretRefused || e instanceof MailboxRefused) return null; throw e; }
  }

  /** Checks a mailbox again (Settings → Connections, My account → Email: "Check now"). */
  async verify(ctx: StaffContext, id: string): Promise<MailboxView> {
    const m = await this.mine(ctx, id), port = this.port(), actor = `staff:${ctx.staffId}`;
    if (m.status === "DISCONNECTED") problem(409, "Disconnected", "This mailbox is disconnected. Connect it again to use it.", { code: "DISCONNECTED" });
    const tokens = await this.open(ctx.firmId, m);
    let error: string | null = tokens ? null : "credential_unreadable", refreshRefused = false;
    if (tokens) {
      const conn: MailboxConn = { tokens, onTokens: async (t) => { await this.d.db.msgMailbox.updateMany({ where: firmScope(ctx.firmId, { id: m.id, status: { not: "DISCONNECTED" as const } }), data: { credential: this.d.box().seal(ownerOf(ctx.firmId, m.id), mailboxTokensToPlain(t)) } }); } };
      try {
        const p = await port.probe(conn);
        if (p.address !== m.address) error = "wrong_mailbox";
      } catch (e) {
        refreshRefused = e instanceof MailboxRefused && e.code === "REVOKED";
        error = e instanceof MailboxRefused ? ({ REVOKED: "revoked", TIMEOUT: "timeout", NOT_FOUND: "provider_error", PROVIDER_ERROR: "provider_error", STATE_INVALID: "provider_error", CODE_REFUSED: "provider_error", SCOPES_MISSING: "provider_error" } as const)[e.code] : "provider_error";
      }
    }
    const status = error ? "FAILED" as const : "CONNECTED" as const, at = this.now();
    await this.d.db.$transaction(async (tx) => {
      // One notification per break (review r1 I2, break r1 M4 and m1): only the update that moves the row into "revoked"
      // tells, decided by the row as it is under its lock, not as it was read before the probe. A second check at the
      // same moment waits for the lock, finds it already revoked and tells no one; a mailbox FAILED for a timeout that
      // is then refused does tell.
      const into = refreshRefused ? (await tx.msgMailbox.updateMany({ where: firmScope(ctx.firmId, { id: m.id, status: { not: "DISCONNECTED" as const },
        OR: [{ status: { not: "FAILED" as const } }, { lastErrorCode: null }, { lastErrorCode: { not: "revoked" } }] }), data: { status, lastCheckedAt: at, lastErrorCode: error } })).count : 0;
      const n = into ? { count: into } : await tx.msgMailbox.updateMany({ where: firmScope(ctx.firmId, { id: m.id, status: { not: "DISCONNECTED" as const } }), data: { status, lastCheckedAt: at, lastErrorCode: error } });
      if (!n.count) return;
      await this.d.audit.record(tx, { firmId: ctx.firmId, actor, action: error ? "mailbox.check_failed" : "mailbox.checked", entity: "msg_mailbox", entityKey: m.id,
        summary: error ? `A mailbox check failed (${error.replace(/_/g, " ")}); it is not connected until it is fixed.` : "A mailbox was checked and works.",
        detail: { reason: error }, before: { status: m.status }, after: { status } });
      if (into) await this.tell(tx, ctx.firmId, m.ownerStaffId);
    });
    const now = await this.d.db.msgMailbox.findFirst({ where: firmScope(ctx.firmId, { id: m.id }), select: { id: true, ownerStaffId: true, provider: true, address: true, isMain: true, status: true, lastCheckedAt: true, lastErrorCode: true } });
    if (!now) return notFound();
    return { id: now.id, kind: now.ownerStaffId ? "PERSONAL" : "FIRM", provider: now.provider, address: maskMailbox(now.address), isMain: now.isMain, status: now.status, lastCheckedAt: now.lastCheckedAt?.toISOString() ?? null, lastErrorCode: now.lastErrorCode };
  }

  /** PF-18n: the mailbox's person (a personal one) and each of the firm's Owners, once per break (AG-16-16). */
  private async tell(tx: Tx, firmId: string, ownerStaffId: string | null) {
    const owners = await tx.platformStaff.findMany({ where: firmScope(firmId, { status: "ACTIVE" as const, grants: { some: { firmId, role: "OWNER" as const, endedAt: null } } }), select: { id: true }, orderBy: { id: "asc" } });
    const to = [...new Set([...(ownerStaffId ? [ownerStaffId] : []), ...owners.map((o) => o.id)])];
    for (const s of to) await this.d.notifications.notify(tx, { staffId: s }, NOTIFICATION_KIND.MAILBOX_FAILED, { kind: "firm", id: firmId });
  }

  /** Disconnect: revoke at the provider, DISCONNECTED (final), and purge the mailbox's email never filed to a record. */
  async disconnect(ctx: StaffContext, id: string): Promise<{ disconnected: true; revokedAtProvider: boolean; purged: number }> {
    const m = await this.mine(ctx, id), actor = `staff:${ctx.staffId}`;
    if (m.status === "DISCONNECTED") problem(409, "Disconnected", "This mailbox is already disconnected.", { code: "DISCONNECTED" });
    const tokens = await this.open(ctx.firmId, m);
    // The provider's answer is recorded, never a reason to keep the mailbox: the person asked for it to go.
    const revokedAtProvider = tokens && this.d.port ? await this.d.port.revoke(tokens).catch(() => false) : false;
    const purged = await this.d.db.$transaction(async (tx) => {
      const n = await tx.msgMailbox.updateMany({ where: firmScope(ctx.firmId, { id: m.id, status: { not: "DISCONNECTED" as const } }), data: { status: "DISCONNECTED", credential: null, isMain: false, lastErrorCode: null } });
      if (!n.count) problem(409, "Disconnected", "This mailbox is already disconnected.", { code: "DISCONNECTED" });
      // The firm's main address moves to its oldest live firm mailbox, if any (AG-10-62 rule 2; break r1 m2): unset, then set.
      const next = m.isMain ? await tx.msgMailbox.findFirst({ where: firmScope(ctx.firmId, { ownerStaffId: null, status: { not: "DISCONNECTED" as const } }), orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { id: true } }) : null;
      if (next) await tx.msgMailbox.updateMany({ where: firmScope(ctx.firmId, { id: next.id, status: { not: "DISCONNECTED" as const } }), data: { isMain: true } });
      const gone = await tx.msgEmail.deleteMany({ where: firmScope(ctx.firmId, { mailboxId: m.id, filedId: null, wasFiled: false }) });
      await this.d.audit.record(tx, { firmId: ctx.firmId, actor, action: "mailbox.disconnected", entity: "msg_mailbox", entityKey: m.id,
        summary: `A ${m.ownerStaffId ? "personal" : "firm"} mailbox was disconnected; ${gone.count} email${gone.count === 1 ? "" : "s"} not filed to a record ${gone.count === 1 ? "was" : "were"} removed, filed email kept.`,
        detail: { revokedAtProvider, purged: gone.count }, before: { status: m.status, isMain: m.isMain }, after: { status: "DISCONNECTED", isMain: false } });
      return gone.count;
    }, { isolationLevel: "ReadCommitted" });
    return { disconnected: true, revokedAtProvider, purged };
  }
}
