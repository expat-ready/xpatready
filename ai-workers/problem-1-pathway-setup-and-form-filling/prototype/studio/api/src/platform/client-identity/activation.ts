// PF-4pa part 1 (R1.62, map row 62; AG-15-3, -1, -2, -38): a client opens the invitation link, sets a password and is signed
// in; the account becomes ACTIVE. POST /api/portal/invitations/:firmKey/:token/activate with {password} (the token in the
// path, never a query parameter). The link is PF-4pw's (#4572: /portal/<firm key>/activate/<token>, 32 random bytes in
// base64url, only its SHA-256 stored, 7 days, once).
// * One 404 in one set of words for every dead link: an unknown token, another firm's key, a used, voided or expired link,
//   a merged-away person's link (FO-9b), an account that is not PENDING_ACTIVATION. A new link is the firm's Resend
//   (AG-15-2), never the client's own. A closed firm (DELETED) answers PF-4p's 401 FIRM_CLOSED.
// * Password rules (requirements Doc 1 §3.7: length first, 12 minimum, no composition rules, no forced rotation; the same
//   12 to 256 as the firm sign-up, firms/signup.ts): 12 to 256 characters, not only spaces or invisible characters, no lone
//   surrogate, not the account's email (spaces and invisible characters ignored in that comparison). Each
//   broken rule is a 422 naming `password`, and the link stays live. Breached-password screening (Doc 1 §3.7) is not built
//   here: where the corpus lives is a founder question for all three sign-in groups (BACKLOG PF-4pa, Question 1).
// * The key derivation runs before the transaction (it is slow on purpose); the transaction then takes PF-4pw's per-person
//   lock (portal-access:<firm>:<person>, so a Resend or a revoke at the same moment waits), locks the invitation row
//   (FOR UPDATE), checks it again, shares the person row's lock (a merge waits) and reads the account's status under its
//   row lock, then writes: the password, the account ACTIVE and signed in, the link used, every other
//   live link of the account voided, one audit line `platform.client.activated` as the client (no password, email or
//   token), one SIGN_IN event (FO-14). Two activations of one link: one 200, one 404, one line.
// * The answer is a client session, as PF-4p's sign-in door's. No staff notification (AG-15 §6). Unconfirmed: no counsel.
import { createHash } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { z } from "zod";
import { Db } from "../../core.ts";
import { recordPortalActivity } from "../../front-office/activity/adapter.ts";
import { auditEvent } from "../audit/audit-event.ts";
import { enterFirm, firmScope, withFirm } from "../firm-scope.ts";
import { parseInput, strict, FIELD_ERROR_STATUS } from "../http/input.ts";
import { problem } from "../identity/keys.ts";
import { PlatformClock, type IdentityPort } from "../identity/port.ts";
import { CLIENT_CREDENTIAL_PORT, type ClientCredentialPort, type Prepared } from "./credential.ts";
import { clientActorWord } from "./keys.ts";
import { CLIENT_LOCAL_TTL_SECONDS, ClientLocalIdentity } from "./local.ts";
import { CLIENT_IDENTITY_PORT } from "./service.ts";

/** The words of every dead link (BACKLOG PF-4pa). */
export const LINK_DEAD = "This link no longer works. Ask your firm to send you a new one.";
const FIRM_CLOSED = "This firm's portal is closed. Sign-in is no longer possible.";
/** PF-4pw's token: 32 random bytes, base64url, 43 characters. */
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
/** As PF-4pw's `hashOf` (#4572, staff/service.ts): the SHA-256 of the token's UTF-8 bytes, lower-case hex. */
export const invitationHashOf = (token: string) => createHash("sha256").update(token, "utf8").digest("hex");
export const PASSWORD_MIN = 12, PASSWORD_MAX = 256;
/** A space or an invisible format character (U+200B and the like): ignored when the password is compared with the email.
 *  Both still count toward the 12 to 256 characters (`.min` and `.max` count every one); a password of only these is refused. */
const BLANK = /[\s\p{Cf}]/gu;
/** The password rules (one copy: activation, CP1-PASSWORD's reset and change). */
export const NewPassword = z.string().min(PASSWORD_MIN, `At least ${PASSWORD_MIN} characters.`).max(PASSWORD_MAX, `At most ${PASSWORD_MAX} characters.`)
    .regex(/[^\s\p{Cf}]/u, "Not only spaces or invisible characters.")
    // A lone surrogate is not a character: scrypt would read it as U+FFFD, so two different inputs would be one password (breaker m4).
    .refine((s) => !/\p{Cs}/u.test(s), "Remove characters that are not text.");
export const ActivateBody = strict({ password: NewPassword });
const dead = (): never => problem(404, "Link not working", LINK_DEAD, { code: "INVITATION_NOT_FOUND" });
/** As compared with the email: NFC, lower case, every space and invisible character removed (breaker m3). */
export const loosePassword = (v: string) => v.normalize("NFC").replace(BLANK, "").toLowerCase();

type Link = { invitationId: string; accountId: string; personId: string; email: string };

@Injectable()
export class ClientActivation {
  constructor(@Inject(Db) private readonly db: Db, @Inject(CLIENT_IDENTITY_PORT) private readonly port: IdentityPort,
    @Inject(CLIENT_CREDENTIAL_PORT) private readonly credential: ClientCredentialPort, @Inject(PlatformClock) private readonly clock: PlatformClock) {}

  async activate(firmKey: string, token: string, input: unknown) {
    if (typeof token !== "string" || !TOKEN.test(token) || typeof firmKey !== "string" || !firmKey || firmKey.length > 100) return dead();
    const firmId = (await this.db.$queryRaw<{ f: string | null }[]>`select platform_firm_of_key(${firmKey}) as f`)[0]?.f;
    if (!firmId) return dead();
    return withFirm(firmId, async () => {
      enterFirm(firmId);   // PF-12: the door runs as the link's firm
      const firm = await this.db.platformFirm.findUnique({ where: { id: firmId }, select: { key: true, status: true } });
      if (!firm) return dead();
      if (firm.status === "DELETED") return problem(401, "Portal closed", FIRM_CLOSED, { code: "FIRM_CLOSED" });
      const hash = invitationHashOf(token);
      const link = await this.liveLink(this.db, firmId, hash);
      if (!link) return dead();
      const body = parseInput(ActivateBody, input);
      if (loosePassword(body.password) === loosePassword(link.email)) return problem(FIELD_ERROR_STATUS, "Check the details", "One field needs a change: password: Choose a password that is not your email address. Nothing was saved.", { code: "INVALID", fields: { password: "Choose a password that is not your email address." } });
      // The Cognito adapter refuses here, before anything is written: the link stays live.
      const prepared: Prepared | undefined = this.credential.prepare ? await this.credential.prepare(body.password) : undefined;
      if (!(this.port instanceof ClientLocalIdentity)) return problem(401, "Sign in again", "Client sign-in is not set up on this server yet.", { code: "SIGN_IN_NOT_SET_UP" });
      const issuer = this.port;
      const out = await this.db.$transaction(async (tx) => {
        await tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${`portal-access:${firmId}:${link.personId}`}))`;
        const [row] = await tx.$queryRaw<{ id: string }[]>`select id from platform_client_invitation where id = ${link.invitationId}::uuid and firm_id = ${firmId}::uuid for update`;
        const again = row && (await this.liveLink(tx, firmId, hash));
        if (!again || again.invitationId !== link.invitationId) return null;
        // The person row shared-locked: a merge (FO-9b, which takes no portal-access lock) waits, or has committed and is seen here (breaker m2).
        const [person] = await tx.$queryRaw<{ live: boolean }[]>`select merged_into_id is null as live from fo_person where id = ${link.personId}::uuid and firm_id = ${firmId}::uuid for share`;
        if (!person?.live) return null;
        // The account's status read under its own row lock: a status change that does not void the link still wins (breaker m1).
        const [acct] = await tx.$queryRaw<{ last: Date | null; ended: Date | null; status: string }[]>`select last_sign_in_at as last, sessions_ended_at as ended, status::text as status from platform_client_account where id = ${link.accountId}::uuid and firm_id = ${firmId}::uuid for update`;
        if (acct?.status !== "PENDING_ACTIVATION") return null;
        const now = this.clock.now();
        const at = Math.max(now, (acct.last?.getTime() ?? 0) + 1, (acct.ended?.getTime() ?? 0) + 1);
        await this.credential.setPassword(tx, { firmId, accountId: link.accountId }, prepared ?? body.password, new Date(now));
        await tx.platClientAccount.update({ where: { id: link.accountId }, data: { status: "ACTIVE", lastSignInAt: new Date(at) } });
        await tx.platClientInvitation.update({ where: { id: link.invitationId }, data: { usedAt: new Date(now) } });
        const voided = await tx.platClientInvitation.updateMany({ where: firmScope(firmId, { accountId: link.accountId, id: { not: link.invitationId }, usedAt: null, voidedAt: null }), data: { voidedAt: new Date(now) } });
        await auditEvent.record(tx, { firmId, actor: clientActorWord(link.personId), action: "platform.client.activated", entity: "platform_client_account", entityKey: link.accountId,
          summary: "a client activated their portal account and signed in", detail: { accountId: link.accountId, invitationId: link.invitationId, otherLinksVoided: String(voided.count) },
          before: { status: "PENDING_ACTIVATION", lastSignInAt: acct.last?.toISOString() ?? null }, after: { status: "ACTIVE", lastSignInAt: new Date(at).toISOString() } });
        await recordPortalActivity(tx, { firmId, personId: link.personId, kind: "SIGN_IN", source: "portal", sourceRef: link.invitationId });
        return { at };
      });
      if (!out) return dead();
      return { token: issuer.issue(link.accountId, { authTimeMs: out.at }), tokenType: "Bearer", expiresIn: CLIENT_LOCAL_TTL_SECONDS, firmKey: firm.key };
    });
  }

  /** A link that still works: not used, not voided, not expired, its account PENDING_ACTIVATION, its person not merged away. */
  private async liveLink(db: Pick<Db, "platClientInvitation" | "foPerson">, firmId: string, hash: string): Promise<Link | null> {
    const i = await db.platClientInvitation.findFirst({ where: firmScope(firmId, { tokenHash: hash }), select: { id: true, expiresAt: true, usedAt: true, voidedAt: true, account: { select: { id: true, status: true, personId: true, email: true } } } });
    if (!i || i.usedAt || i.voidedAt || i.expiresAt.getTime() <= this.clock.now() || i.account.status !== "PENDING_ACTIVATION") return null;
    const p = await db.foPerson.findFirst({ where: firmScope(firmId, { id: i.account.personId, mergedIntoId: null }), select: { id: true } });
    return p ? { invitationId: i.id, accountId: i.account.id, personId: i.account.personId, email: i.account.email } : null;
  }
}
