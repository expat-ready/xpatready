// CP1-PORTAL-SIGN (R1.62, R1.55; CP-1-53, CP1-D4, AG05-D1; Lead 18 on #6716): the signed-in client's door to sign from
// their portal, inside front-office signing. Nothing new is sent: the same request and version the firm sent by email.
//   GET  /api/portal/cases/:id/agreements                 the client's open signature requests on one case (`openOn`):
//        the requests of the case's won prospect (case_client.prospect_id: a retainer agreement or an uploaded
//        document; a consultation agreement keeps its own page and emailed link) where the client's own fo_person is a CLIENT signer who has neither signed nor declined, the
//        request still SENT or VIEWED and not past its expiry, and a retainer's request still its current version.
//        api/src/portal-todos.ts lists them as agreement to-dos ("To sign", `todosOf`); the portal's Home opens one
//        through the link below and the sign page returns to Home, where the to-do is gone.
//   POST /api/portal/cases/:id/agreements/:requestId/link  a fresh link for that signer (`issue`): a new random token in
//        the door's shape (firm first), only its sha256 kept on the signer (fo_signer.portal_link_sha256, replacing the
//        portal's earlier one), one audit line `signing.portal_link_issued` as the client. The emailed link is untouched
//        and keeps working. Answers the sign page's path with the return to the portal's Home (`back`, a portal path).
// Before either: the case is the client's own (ClientIdentity.case), its portal switch is on and it is open. Anything
// else (another client's or firm's case or request, a request the client does not sign, signed, declined, withdrawn,
// replaced by a newer version, expired, a portal-off or closed case, a malformed id) is the portal's one 404.
// A portal link opens the same door (./door.ts) with every rule unchanged (email code, consent, session, decline); it
// offers no pay step after signing (the portal's payment door is CP1-PORTAL-PAY), so it never binds an invoice.
// Words are Sample. Legal points (e-signature identity through a portal sign-in): Unconfirmed: no counsel.
import { createHash, randomBytes } from "node:crypto";
import { Controller, Get, Header, HttpCode, Inject, Injectable, Param, Post, Req } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import type { AuditPort } from "../../../../ports/audit.ts";
import { Db } from "../../core.ts";
import { auditEvent } from "../../platform/audit/audit-event.ts";
import { PortalClient, clientActorWord, clientOf, type ClientContext } from "../../platform/client-identity/keys.ts";
import { ClientIdentity } from "../../platform/client-identity/service.ts";
import { notInFirm } from "../../platform/firm-scope.ts";
import { problem } from "../../platform/identity/keys.ts";
import { PlatformClock } from "../../platform/identity/port.ts";

type Tx = Prisma.TransactionClient;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const OPEN = ["SENT", "VIEWED"] as const;
/** Review 1 (#6838): a consultation agreement is not signed here. Its own page and door (booking/consultation-agreement)
 *  refuse it once its booking is cancelled or ended, a rule the general door does not know; it stays on its emailed link. */
const KINDS = ["RETAINER", "OTHER"] as const;
export const RETAINER_TITLE = "Retainer agreement";   // QA-1431: the sign page names it the same way (door.ts)

/** Each issue mints a token and writes an audit line (as CP1-PORTAL-PAY's break m2 on #7188), so a client account gets
 *  ISSUES_PER_MINUTE issues of one agreement a minute (Sample), then 429 with nothing written. In this process. */
const ISSUE_WINDOW_MS = 60_000, ISSUES_PER_MINUTE = 10, ISSUE_MAX_KEYS = 50_000, issueHits = new Map<string, number[]>();
function issueAllowedNow(key: string, now = Date.now()): boolean {
  if (issueHits.size > ISSUE_MAX_KEYS) for (const [k, v] of issueHits) if (!v.some((t) => now - t < ISSUE_WINDOW_MS)) issueHits.delete(k);
  const list = (issueHits.get(key) ?? []).filter((t) => now - t < ISSUE_WINDOW_MS), ok = list.length < ISSUES_PER_MINUTE;
  if (ok) list.push(now);
  issueHits.set(key, list);
  return ok;
}

/** One open agreement of the client's on a case (an agreement to-do). */
export type PortalAgreement = { requestId: string; caseId: string; title: string; kind: (typeof KINDS)[number]; version: number; sentAt: string; expiresAt: string };

/** The portal's own return address for a firm: its Home. Only a portal path, never an outside address. */
export const portalHome = (firmKey: string) => `/portal/${encodeURIComponent(firmKey)}`;

@Injectable()
export class PortalSigning {
  constructor(@Inject(Db) private readonly db: Db, @Inject(ClientIdentity) private readonly id: ClientIdentity,
    @Inject(PlatformClock) private readonly clock: PlatformClock) {}
  private audit: AuditPort<Tx> = auditEvent;
  private now() { return new Date(this.clock.now()); }

  /** The case's won prospect, once the case is the client's own, its portal on and the case open; else the one 404. */
  private async prospectOf(c: ClientContext, caseId: string): Promise<{ caseId: string; prospectId: string | null }> {
    const own = await this.id.case(c, caseId);
    if (!own.portalOn || !own.open) return notInFirm("case");
    const prospectId = await this.wonProspect(c, own.caseId);
    if (prospectId === undefined) return notInFirm("case");
    return { caseId: own.caseId, prospectId };
  }

  /** The won prospect of a case whose client is this person: null when it has none, undefined when the client is another's. */
  private async wonProspect(c: ClientContext, caseId: string): Promise<string | null | undefined> {
    const k = await this.db.case.findFirst({ where: { firmId: c.firmId, id: caseId }, select: { clientId: true } });
    const cl = k ? await this.db.caseClient.findFirst({ where: { firmId: c.firmId, id: k.clientId, foPersonId: c.personId }, select: { prospectId: true } }) : null;
    return cl ? cl.prospectId : undefined;
  }

  /** For api/src/portal-todos.ts: the client's open agreements on a case its caller has already read as the client's own,
   *  open and with its portal on (PortalTodos.ofCase); none when the case's client is someone else. */
  async todosOf(c: ClientContext, caseId: string): Promise<PortalAgreement[]> {
    return (await this.open(c, (await this.wonProspect(c, caseId)) ?? null)).map((x) => this.shape(caseId, x));
  }
  private shape(caseId: string, x: { request: { id: string; documentKind: string; documentVersion: number; sentAt: Date; expiresAt: Date }; title: string }): PortalAgreement {
    return { requestId: x.request.id, caseId, title: x.title, kind: x.request.documentKind as PortalAgreement["kind"], version: x.request.documentVersion, sentAt: x.request.sentAt.toISOString(), expiresAt: x.request.expiresAt.toISOString() };
  }

  /** The client's open signature requests on the prospect, as (signer, request, title). */
  private async open(c: ClientContext, prospectId: string | null, requestId?: string) {
    if (!prospectId) return [];
    const now = this.now();
    const signers = await this.db.foSigner.findMany({
      where: { firmId: c.firmId, personId: c.personId, role: "CLIENT", signedAt: null, declinedAt: null,
        request: { status: { in: [...OPEN] }, documentKind: { in: [...KINDS] }, expiresAt: { gt: now }, ...(requestId ? { id: requestId } : {}) } },
      include: { request: true }, orderBy: [{ request: { sentAt: "asc" } }, { id: "asc" }],
    });
    const out: { signerId: string; request: (typeof signers)[number]["request"]; title: string }[] = [];
    for (const s of signers) {
      const r = s.request;
      if (r.documentKind === "OTHER") {
        const d = await this.db.foSigningDocument.findFirst({ where: { firmId: c.firmId, id: r.documentId, prospectId }, select: { title: true } });
        if (d) out.push({ signerId: s.id, request: r, title: d.title });
      } else if (r.documentKind === "RETAINER") {
        // A retainer's request is open only while it is the retainer's current version (an Edit's newer one replaces it).
        const ret = await this.db.foRetainer.findFirst({ where: { firmId: c.firmId, id: r.documentId, prospectId }, select: { currentVersion: true } });
        if (ret && ret.currentVersion === r.documentVersion) out.push({ signerId: s.id, request: r, title: RETAINER_TITLE });
      }
    }
    return out;
  }

  /** GET …/agreements: the client's open agreements on one of their own cases. */
  async openOn(c: ClientContext, caseId: string): Promise<{ agreements: PortalAgreement[] }> {
    const p = await this.prospectOf(c, caseId);
    return { agreements: (await this.open(c, p.prospectId)).map((x) => this.shape(p.caseId, x)) };
  }

  /** POST …/agreements/:requestId/link: a fresh link for the client's own signer of that request (one audit line). */
  async issue(c: ClientContext, caseId: string, requestId: string): Promise<{ path: string; back: string; expiresAt: string }> {
    if (!UUID.test(requestId)) return notInFirm("agreement");
    const p = await this.prospectOf(c, caseId);
    const [found] = await this.open(c, p.prospectId, requestId.toLowerCase());
    if (!found) return notInFirm("agreement");
    if (!issueAllowedNow(`${c.accountId}|${found.request.id}`)) return problem(429, "Too many tries", "Too many tries just now. Wait a minute and try again.", { code: "TOO_MANY_REQUESTS" });
    const token = `${c.firmId.replace(/-/g, "").toLowerCase()}.${randomBytes(32).toString("base64url")}`;
    await this.db.$transaction(async (tx) => {
      // The request's row lock first (the door's and the webhook's order), then the signer as it is now: one that signed,
      // declined or ended meanwhile is the one 404, never the database's trigger (a 500).
      await tx.$queryRaw`select 1 from fo_signature_request where firm_id = ${c.firmId}::uuid and id = ${found.request.id}::uuid for update`;
      const r = await tx.foSignatureRequest.findFirst({ where: { firmId: c.firmId, id: found.request.id }, select: { status: true, expiresAt: true } });
      const s = await tx.foSigner.findFirst({ where: { firmId: c.firmId, id: found.signerId }, select: { signedAt: true, declinedAt: true, portalLinkIssuedAt: true } });
      const now = this.now();
      if (!r || !s || !(OPEN as readonly string[]).includes(r.status) || r.expiresAt.getTime() <= now.getTime() || s.signedAt || s.declinedAt) return notInFirm("agreement");
      await tx.foSigner.update({ where: { id: found.signerId }, data: { portalLinkSha256: sha(token), portalLinkIssuedAt: now } });
      await this.audit.record(tx, { firmId: c.firmId, actor: clientActorWord(c.personId), action: "signing.portal_link_issued", entity: "fo_signature_request", entityKey: found.request.id,
        summary: `The client opened ${found.title.length > 80 ? "a document" : `"${found.title}"`} (version ${found.request.documentVersion}) to sign from their portal`,
        detail: { requestId: found.request.id, signerId: found.signerId, caseId: p.caseId, documentKind: found.request.documentKind, version: found.request.documentVersion },
        before: { portalLink: s.portalLinkIssuedAt ? "issued" : null }, after: { portalLink: "issued" } });
    });
    const back = portalHome(c.firmKey);
    return { path: `/sign/${token}?back=${encodeURIComponent(back)}`, back, expiresAt: found.request.expiresAt.toISOString() };
  }
}

type R = { portalClient?: ClientContext };
@Controller("api/portal/cases")
export class PortalSigningController {
  constructor(@Inject(PortalSigning) private readonly signing: PortalSigning) {}
  @Get(":id/agreements") @Header("Cache-Control", "no-store") @PortalClient("the client's own open agreements to sign on one of their own open cases whose portal is on; any other id is the one 404")
  list(@Req() req: R, @Param("id") id: string) { return this.signing.openOn(clientOf(req), id); }
  @Post(":id/agreements/:requestId/link") @HttpCode(200) @Header("Cache-Control", "no-store") @PortalClient("a fresh link to sign one of the client's own open agreements on their own open case whose portal is on; the emailed link keeps working")
  link(@Req() req: R, @Param("id") id: string, @Param("requestId") requestId: string) { return this.signing.issue(clientOf(req), id, requestId); }
}
