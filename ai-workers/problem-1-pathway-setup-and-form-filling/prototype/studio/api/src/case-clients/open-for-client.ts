// RQ-03 (BACKLOG RQ-03; design/rq-rows-shape-2026-11-24.md §3 "RQ-03"; AG-7-78 r3 "New case opens the case wizard with
// this client already chosen. It needs agent/case:create"; AG-7-1 r1(b) a case for an existing client, r10 the
// create-request key): POST /api/runtime/clients/:id/cases, a signed-in staff member's "New case" for a client the firm
// already has. Before this door a client's second case could not be opened in production: the persona route is closed
// there (QA-621) and the won prospect's offer is single use (prospect-won.ts OFFER_REFUSED.USED).
//   * The opening is Runtime.createCase with the client given and `by = staff:<id>` (the production guard's one way
//     through), so the plan limit, the case number, the release pin and the create-request key are createCase's own.
//   * Firm checks as openCaseFromOffer: the session's firm must be the key's; another firm's client is 404.
//   * While the client's "Open a case?" offer is OPEN, the case opens from the offer (409 OFFER_OPEN), as createCase says.
//   * The conflict check is kept (FO-13c gate.ts): the client's party (its person, or its company) must have a clearing,
//     unchanged check; the latest one suffices and a changed name, email or phone asks for a new one (Lead 6 on #6546,
//     Question 2; Unconfirmed: no counsel). Checked before the opening, and again inside its transaction under the
//     party's lock, so a check changed meanwhile opens nothing.
//   * The principal: a person client's own name (typed only when the name is outside a principal's limits); a company
//     client's one of its live contacts, never the company, and its program never a Corporate pathway's (FO-98c BR-1, BR-3).
//   * `case.opened` with `prospect_id: null` and one front-office audit line naming the check relied on, in the
//     opening's transaction.
//   * RQ-07 part 2 ("New case from this case", AG-7-1 r9(b), P-492 (2)): `linkFrom` opens the case already linked to an
//     earlier case of the firm, the link written last in the same transaction (door.linkOpening), so a refused link leaves
//     no case. Its checks run first too (door.mayLinkFrom: agent/case:edit, else 403; the earlier case in the person's
//     scope, else 404), before anything is written. A replay of the same key answers its case and links nothing again.
import type { Prisma } from "@prisma/client";
import type { AuditPort } from "../../../ports/audit.ts";
import { CaseOpenedPayload, EVENT } from "../../../ports/events.ts";
import { NewCase, type NewCaseForClient, type NewCaseLinkFrom } from "../../../contracts/runtime.ts";
import { clearanceOfParty, lockParty, type Party } from "../front-office/compliance/conflict/gate.ts";
import { companyContactsOf } from "./company-contacts.ts";
import { OFFER_REFUSED, offerOf, principalNameOf } from "./prospect-won.ts";

type Tx = Prisma.TransactionClient;
type Reader = Pick<Tx, "caseClient" | "moduleEvent" | "case" | "foRetainerVersion" | "platformStaff" | "configRelease" | "foCompanyContact" | "foProspect" | "foPerson" | "foCompany" | "foConflictCheck">;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CONTACT = "Choose the principal applicant from the company's contacts.";
const NOT_A_CONTACT = `${CONTACT} Nothing was opened.`;

/** What the opening needs from the API (runtime.ts gives its own), as prospect-won.ts's OpenDoor. */
export type ClientDoor<A> = {
  db: Reader & Pick<Tx, "platformFirm">; workspaceId: string;
  actorOf(actorId: string | null): A | null;
  createCase(actor: A, body: unknown, inTx: (tx: Tx, opened: { id: string; caseNumber: string; combinationId: string }) => Promise<void>): Promise<unknown>;
  clientTypeOf(tx: Tx, combinationId: string): Promise<"INDIVIDUAL" | "CORPORATE">;
  audit: AuditPort<Tx>;
  problem(status: number, title: string, detail: string, extra?: Record<string, unknown>): never;
  /** RQ-07 part 2: may this person open a case linked from that one (403 or 404 otherwise; nothing written). */
  mayLinkFrom(caseId: string): Promise<void>;
  /** RQ-07 part 2: writes the link from the opened case, in the opening's transaction (case-links.ts linkOpening). */
  linkOpening(tx: Tx, opened: { id: string; caseNumber: string }, linkFrom: NewCaseLinkFrom): Promise<void>;
  /** RQ-07 part 2 (review r1 I-1): the link a case was opened with, or null (case-links.ts openingLinkOf). */
  openingLinkOf(caseId: string): Promise<{ caseId: string; kind: string } | null>;
};

/** The front-office party a client stands for: its person, or its company (null while its link is pending). */
export const partyOfClient = (c: { displayKind: string; foPersonId: string | null; foCompanyId: string | null }): Party | null =>
  c.displayKind === "COMPANY" ? (c.foCompanyId ? { kind: "COMPANY", id: c.foCompanyId } : null) : c.foPersonId ? { kind: "PERSON", id: c.foPersonId } : null;

/** POST /api/runtime/clients/:id/cases (body already read through NewCaseForClient). */
export async function openCaseForClient<A>(door: ClientDoor<A>, ctx: { staffId: string; firmId: string; firmKey: string }, id: string, b: NewCaseForClient) {
  const notFound = (): never => door.problem(404, "Not found", "No such client.", { code: "NOT_FOUND" });
  if (typeof id !== "string" || !UUID.test(id)) return notFound();
  const firm = await door.db.platformFirm.findUnique({ where: { key: ctx.firmKey }, select: { id: true } }).catch(() => null);
  if (!firm || firm.id !== ctx.firmId) return notFound();
  const find = (q: Reader) => q.caseClient.findFirst({ where: { id, workspaceId: door.workspaceId, firmKey: ctx.firmKey } });
  // RQ-07 part 2: the link's key first (403 whatever the client), so a person without it learns nothing more.
  if (b.linkFrom) await door.mayLinkFrom(b.linkFrom.caseId);
  const client = (await find(door.db)) ?? notFound();
  // The client's won prospect decides first (review r1 I1): while its offer is OPEN the case opens from the offer; while
  // its Convert stands undone (WITHDRAWN) or it was won again as the other type and the client has not followed yet
  // (CHANGED), no case opens for it at all, from either door (prospect-won.ts OFFER_REFUSED, the offer door's own words).
  const offerOpen = async (q: Reader, exceptCase?: string) => {
    const state = (await offerOf(q, client, exceptCase))?.state;
    if (state === "OPEN")
      door.problem(409, "Open it from the offer", `This client came from a won prospect and its "Open a case?" offer is still open, so open the case from the offer (POST /api/runtime/clients/${client.id}/open-case). Nothing was opened.`, { code: "OFFER_OPEN", openCase: `/api/runtime/clients/${client.id}/open-case` });
    if (state === "WITHDRAWN" || state === "CHANGED") door.problem(409, "Not possible now", OFFER_REFUSED[state], { code: `OFFER_${state}` });
  };
  // Break m1: a retry whose key already opened this client's case answers that case (createCase's replay), whatever has
  // changed since; the checks below are for a new opening.
  const replay = b.idempotencyKey ? await door.db.case.findFirst({ where: { workspaceId: door.workspaceId, firmKey: ctx.firmKey, clientId: client.id, idempotencyKey: b.idempotencyKey }, select: { id: true } }) : null;
  // Review r1 I-1: a key is one request: its retry asks for the same link (or none) as the opening did, else 409 in
  // createCase's own words, and nothing is written (the link is not part of createCase's fingerprint).
  if (replay) {
    const was = await door.openingLinkOf(replay.id);
    const same = was && b.linkFrom ? was.caseId.toLowerCase() === b.linkFrom.caseId.toLowerCase() && was.kind === b.linkFrom.kind : !was && !b.linkFrom;
    if (!same) door.problem(409, "Not possible now", "This idempotency key was already used for a different case request; nothing was created. Use a new key.", { code: "IDEMPOTENCY_KEY_REUSED" });
  }
  if (!replay) await offerOpen(door.db);
  const staff = await door.db.platformStaff.findFirst({ where: { firmId: ctx.firmId, id: ctx.staffId }, select: { actorId: true } });
  const actor = door.actorOf(staff?.actorId ?? null) ?? door.problem(409, "Not possible now", "Your sign-in is not linked to a case user yet, so a case cannot be opened from here.", { code: "NO_CASE_USER" });
  const { principalContactId, idempotencyKey, linkFrom, ...given } = b;
  const company = client.displayKind === "COMPANY";
  if (!company && principalContactId !== undefined)
    door.problem(422, "Not a company's case", "This client is a person, so the principal applicant is the client. Leave out the contact. Nothing was opened.", { code: "PRINCIPAL_CONTACT_NOT_HERE", fields: { principalContactId: "Only a company's case takes a contact as principal applicant." } });
  if (company && given.principal !== undefined)
    door.problem(422, "Choose a contact", "A company's case takes its principal applicant from the company's contacts, never a typed name. Nothing was opened.", { code: "PRINCIPAL_FROM_CONTACTS", fields: { principalContactId: CONTACT } });
  if (company && principalContactId === undefined)
    door.problem(422, "Choose the principal applicant", NOT_A_CONTACT, { code: "PRINCIPAL_NOT_A_CONTACT", fields: { principalContactId: CONTACT } });
  const corporate = !replay && (await door.clientTypeOf(door.db as unknown as Tx, given.combinationId)) === "CORPORATE";
  // Break M2: RQ-04's rule held by this door itself (createCase and the database hold it once RQ-04 is merged too).
  if (!company && corporate)
    door.problem(409, "Not this client's kind of case", "This client is a person; this application is for an employer. Open it for the employer's client. Nothing was opened.", { code: "CLIENT_KIND_MISMATCH", fields: { combinationId: "Choose a program for a person." } });
  if (company && corporate)
    door.problem(422, "Not a program for this case", "This program is the employer's own application, whose principal applicant is the company; it opens from the LMIA file, not from here. Choose the worker's program. Nothing was opened.", { code: "PROGRAM_NOT_OFFERED", fields: { combinationId: "Choose the worker's program." } });
  const contactOf = async (q: Reader) => (await companyContactsOf(q, client.firmId, client.foCompanyId)).find((x) => x.personId === String(principalContactId).toLowerCase());
  const contact = company ? (await contactOf(door.db)) ?? door.problem(422, "Not one of the company's contacts", NOT_A_CONTACT, { code: "PRINCIPAL_NOT_A_CONTACT", fields: { principalContactId: CONTACT } }) : null;
  // The principal: the contact's name, else the client's own; a typed one only when the client's name cannot be one.
  const own = contact ? principalNameOf(contact.name) : principalNameOf(client.displayName);
  if (contact && (!own || !NewCase.shape.principal.safeParse({ displayName: own }).success))
    door.problem(422, "Name not usable", "The contact's name cannot be a principal applicant's as it is on file (it is too short, or holds control or invisible characters). Correct the contact's name on the prospect page first. Nothing was opened.", { code: "PRINCIPAL_NAME_TOO_SHORT", fields: { principalContactId: "This contact's name cannot be a principal applicant's as it is." } });
  if (!company && own && given.principal !== undefined && given.principal.displayName !== own)
    door.problem(422, "Not the client", `A case for this client is for ${own}, the client. Leave the principal out and it is filled in for you. Nothing was opened.`, { code: "PRINCIPAL_NOT_CLIENT" });
  if (!company && !own && given.principal === undefined)
    door.problem(422, "Type the principal applicant's name", `The client's name, "${client.displayName.trim()}", is outside the 2 to 120 characters a principal applicant's name needs, so type the principal applicant's name. Nothing was opened.`, { code: "PRINCIPAL_REQUIRED", fields: { principal: "Type the principal applicant's name." } });
  // Break M3 (a question for the tech lead, Unconfirmed: no counsel): a party whose latest check found a POTENTIAL_CONFLICT
  // opened its first engagement only with the signed retainer as written consent (gate.ts clearForWin, s. 15(1)); a new
  // engagement has no new consent here, so it is refused until the tech lead rules, with the words to record a new check.
  const cleared = <C extends { result: string | null }>(c: C): C => {
    if (c.result === "POTENTIAL_CONFLICT") door.problem(409, "Not possible now", "The client's latest conflict check found a potential conflict, which needs the client's written consent for each engagement (Code SOR/2022-128 s. 15(1); Unconfirmed: no counsel). Open this case from a new prospect for the client, whose signed retainer carries the disclosure. Nothing was opened.", { code: "CONFLICT_CONSENT_NEEDED" });
    return c;
  };
  // FO-13c, kept (Question 2): the party's latest check clears it, unchanged; refused in its own words before anything is written.
  const party = partyOfClient(client);
  if (!replay) cleared(await clearanceOfParty(door.db as unknown as Tx, ctx.firmId, party));
  const request = { ...given, clientId: client.id, principal: own ? { displayName: own } : given.principal, ...(idempotencyKey ? { idempotencyKey } : {}) };
  return door.createCase(actor, request, async (tx, opened) => {
    const now = (await find(tx)) ?? notFound();
    if (now.displayKind !== client.displayKind || (!company && own && now.displayName !== client.displayName))
      door.problem(409, "Not possible now", "The client changed while the case was being opened. Read the client page again and try once more. Nothing was opened.", { code: "CLIENT_CHANGED" });
    await offerOpen(tx, opened.id);
    if (company && !(await contactOf(tx))) door.problem(422, "Not one of the company's contacts", NOT_A_CONTACT, { code: "PRINCIPAL_NOT_A_CONTACT", fields: { principalContactId: CONTACT } });
    // Again under the party's lock (gate.ts lockParty: one check or opening at a time per party), so a check recorded or
    // changed meanwhile is the one read.
    if (party) await lockParty(tx, ctx.firmId, party);
    const check = cleared(await clearanceOfParty(tx, ctx.firmId, party));
    const clientType = await door.clientTypeOf(tx, opened.combinationId);
    // The line is on the party the conflict check is for: its company, or its person (literal entities: check_case_feed).
    const detail = { clientId: client.id, caseId: opened.id, caseNumber: opened.caseNumber, conflictCheckId: check.id, ...(contact ? { principalContactId: contact.personId } : {}) };
    const after = { caseId: opened.id, caseNumber: opened.caseNumber, clientId: client.id, combinationId: opened.combinationId };
    if (party!.kind === "COMPANY") await door.audit.record(tx, { firmId: ctx.firmId, actor: `staff:${ctx.staffId}`, action: EVENT.CASE_OPENED, entity: "fo_company", entityKey: party!.id, caseId: opened.id, summary: "A case was opened for an existing client.", detail, before: null, after });
    else await door.audit.record(tx, { firmId: ctx.firmId, actor: `staff:${ctx.staffId}`, action: EVENT.CASE_OPENED, entity: "fo_person", entityKey: party!.id, caseId: opened.id, summary: "A case was opened for an existing client.", detail, before: null, after });
    await tx.moduleEvent.create({ data: { firmId: ctx.firmId, type: EVENT.CASE_OPENED, subjectId: opened.id,
      payload: CaseOpenedPayload.parse({ firm_id: ctx.firmId, prospect_id: null, client_id: client.id, case_id: opened.id, case_number: opened.caseNumber, client_type: clientType }) } });
    // RQ-07 part 2: the link last, in this transaction: a refusal or failure here rolls the whole opening back.
    if (linkFrom) await door.linkOpening(tx, opened, linkFrom);
  });
}
