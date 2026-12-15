// CP1-ACTIVITY (BACKLOG row CP1-ACTIVITY; R1.62; CR-647, CP-1-89; Lead 7's reduced scope, 13 Dec): a client's act at one of
// our client doors leaves one activity event (FO-14's stream, recordPortalActivity) and one line in the case's history
// (AuditPort, the case named), written together in one transaction of their own.
//   * Fire-and-forget: a door calls `logClientAct` only after its act has succeeded (its own transaction committed); the
//     write is never awaited by the door and never fails it: a refused or failed write is one warning in the log (kind
//     and door only, never an id or a name) and the act stands. A refused act calls nothing, so it leaves neither.
//   * The event names the firm's own fo_person. A person with no client record (on a link: anyone but the principal
//     applicant; on a pay link: an invoice to a company) gets the history line only (personId null).
//   * The doors (Lead 7): the portal's case view (VIEW), the link's questionnaire saves (QUESTIONNAIRE_PROGRESS), the
//     link's finished upload (UPLOAD), the link's documents list (VIEW_DOCUMENT) and the pay link's confirmed card
//     payment (PAID). Left out until ADOPT-02C allows a client door for them: MESSAGE, a link SUBMIT, the portal's
//     document open.
//   * "The principal's link" is the family link: the case's client cannot have a person link (person-link.ts refuses
//     it: they answer on their own family link, the client login on /api/runtime), so the family link's client saves,
//     documents list and uploads are the principal's link acts (with their client record), and a person link (the other
//     adults on the case) writes the history line only.
// The line: action `client.<act>` on `fo_portal_activity_event`, keyed by the case (or, with no case, the door's row),
// as the client (`person:<id>`: the fo_person on the portal and the pay link, the link's own person on a link, as the
// link's other lines name them). Its words name the case and the act, never the person.
import { AsyncLocalStorage } from "node:async_hooks";
import type { PrismaClient } from "@prisma/client";
import type { PortalActivityKind } from "../../../../ports/portal-activity.ts";
import { auditEvent } from "../../platform/audit/audit-event.ts";
import { currentFirm, withFirm } from "../../platform/firm-scope.ts";
import { logPort } from "../../platform/observability/log.ts";
import { recordPortalActivity } from "./adapter.ts";

/** What each kind's line says the client did, and its action word. */
export const CLIENT_ACT_WORDS: Readonly<Record<PortalActivityKind, { action: string; words: string }>> = Object.freeze({
  SIGN_IN: { action: "client.signed_in", words: "signed in" },
  VIEW: { action: "client.case_viewed", words: "viewed the case" },
  UPLOAD: { action: "client.document_uploaded", words: "uploaded a document" },
  QUESTIONNAIRE_PROGRESS: { action: "client.questionnaire_saved", words: "saved questionnaire answers" },
  SUBMIT: { action: "client.submitted", words: "submitted" },
  SIGNED: { action: "client.signed", words: "signed" },
  PAID: { action: "client.paid", words: "paid by card" },
  VIEW_DOCUMENT: { action: "client.documents_viewed", words: "opened their documents" },
});

/** Reads a page repeats by itself (Review I1, break M1): logged at most once per READ_WINDOW_MS for the same person, case
 *  and door. The window is Sample (no requirement names one). */
export const READ_KINDS: ReadonlySet<PortalActivityKind> = new Set(["VIEW", "VIEW_DOCUMENT"]);
export const READ_WINDOW_MS = 10 * 60_000;

export type ClientAct = {
  firmId: string;
  /** The firm's own fo_person, or null: no event, the history line only. */
  personId: string | null;
  kind: PortalActivityKind;
  /** The case the act was on (null: an invoice with no case; the line is then keyed by `sourceRef`). */
  caseId: string | null;
  caseNumber?: string | null;
  /** The door, one lower-case word ("portal", "link", "pay-link"). */
  source: string;
  /** The door's own row id (a link, a payment), when it has one. */
  sourceRef?: string;
  /** The audit actor: `person:<id>`. */
  actor: string;
};

/** Writes the event and the line in one transaction of their own, in the act's firm. Awaited only by tests. */
export async function writeClientAct(db: PrismaClient, a: ClientAct): Promise<void> {
  const w = CLIENT_ACT_WORDS[a.kind];
  const key = a.caseId ?? a.sourceRef;
  if (!key) throw new Error("a client act names its case or its door's row");
  await withFirm(a.firmId, () => db.$transaction(async (tx) => {
    if (READ_KINDS.has(a.kind)) {
      // Review I1, break M1: a page re-reads (on focus, after a save, while a file is checked); one read a window per
      // person, case and door is the client's act, the rest are the page's own refetches. One lock per key, so two
      // reads at once still write one.
      await tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${`cp1-activity|${a.actor}|${key}|${w.action}|${a.source}`}))`;
      const since = new Date(Date.now() - READ_WINDOW_MS);
      if (await tx.auditEvent.findFirst({ where: { firmId: a.firmId, action: w.action, entityKey: key, actor: a.actor, at: { gte: since }, detail: { path: ["source"], equals: a.source } }, select: { id: true } })) return;
    }
    // Break n1: a door that did not name the case's number (the card hook) gets it here, so every line reads "case C-…".
    const number = a.caseNumber ?? (a.caseId ? (await tx.case.findFirst({ where: { id: a.caseId, firmId: a.firmId }, select: { caseNumber: true } }))?.caseNumber : null);
    const on = a.caseId ? `case ${number ?? a.caseId.slice(0, 8)}` : "no case";
    if (a.personId) await recordPortalActivity(tx, { firmId: a.firmId, personId: a.personId, kind: a.kind, ...(a.caseId ? { caseId: a.caseId } : {}), source: a.source, ...(a.sourceRef ? { sourceRef: a.sourceRef } : {}) });
    await auditEvent.record(tx, { firmId: a.firmId, actor: a.actor, action: w.action, entity: "fo_portal_activity_event", entityKey: key,
      summary: `The client ${w.words} through the ${a.source.replace(/-/g, " ")} (${on})`, detail: { kind: a.kind, source: a.source, event: a.personId ? "recorded" : "no client record" },
      ...(a.caseId ? { caseId: a.caseId } : {}), before: null, after: null });
  }));
}

/** A link's act (C6.16's person link): the link's case and firm; the case's client record only when the link is the
 *  principal applicant's (the other people on a case have no client record: the history line only). The actor is the
 *  link's own person, as the link's other lines name them (`person:<subject>`). Read in the act's firm. */
export function linkAct(db: PrismaClient, link: { id: string; firmId: string | null; caseId: string; subjectId: string }, role: string, kind: PortalActivityKind): () => Promise<ClientAct | null> {
  return async () => {
    if (!link.firmId) return null;   // a link with no platform firm yet (before CS-W1 part 2): nothing to name
    const firmId = link.firmId;
    const c = await withFirm(firmId, () => db.case.findFirst({ where: { id: link.caseId, firmId }, select: { id: true, caseNumber: true, client: { select: { foPersonId: true } } } }));
    if (!c) return null;
    return { firmId, personId: role === "principal" ? c.client.foPersonId ?? null : null, kind, caseId: c.id, caseNumber: c.caseNumber, source: "link", sourceRef: link.id, actor: `person:${link.subjectId}` };
  };
}

/** A family-link act (the client login on /api/runtime, `user-P`): only a client's (an actor whose duty is to answer),
 *  only on a case whose client login it is; the event names the case's client record, the line `person:<that record>`.
 *  The firm is the request's (the case door's tag), read now; the case (or the checklist line's case) in the deferred write. */
export function familyAct(db: PrismaClient, actor: { id: string; duties: readonly string[] }, at: { caseId: string } | { lineId: string }, kind: PortalActivityKind): (() => Promise<ClientAct | null>) | null {
  const firmId = currentFirm();
  if (!firmId || !actor.duties.includes("answer")) return null;   // staff on the same routes: no client act
  return async () => withFirm(firmId, async () => {
    const caseId = "caseId" in at ? at.caseId : (await db.checklistLine.findFirst({ where: { id: at.lineId }, select: { caseId: true } }))?.caseId;
    if (!caseId) return null;
    const c = await db.case.findFirst({ where: { id: caseId, firmId }, select: { id: true, caseNumber: true, clientActorId: true, client: { select: { foPersonId: true } } } });
    const personId = c?.client.foPersonId;
    if (!c || c.clientActorId !== actor.id || !personId) return null;   // another client's case was refused by the route anyway
    return { firmId, personId, kind, caseId: c.id, caseNumber: c.caseNumber, source: "family-link", actor: `person:${personId}` };
  });
}

/** The link uploads the CLIENT_LINK door finished in the running request (its onComplete, inside the rail's transaction):
 *  counted in the route's own request store (Review I2), so another request on the same link never takes them, and the
 *  route logs them only once the rail has answered without an error (the transaction committed). */
const finishedUploads = new AsyncLocalStorage<{ n: number }>();
export function noteFinishedUpload(): void { const st = finishedUploads.getStore(); if (st) st.n++; }
/** Runs the rail in a store of its own and answers how many uploads it finished. */
export async function countingFinishedUploads(run: () => Promise<void>): Promise<number> {
  const store = { n: 0 };
  await finishedUploads.run(store, run);
  return store.n;
}

/** Pending writes, so a test (or a graceful stop) can wait for them; never awaited by a door. */
const pending = new Set<Promise<void>>();

/** The door's call, after its act succeeded: starts the write and returns at once; a failure is one warning, never thrown.
 *  `a` may be a lookup the door would otherwise await (who the client is on a link): it runs inside the deferred write,
 *  so the door's answer never waits for it; null writes nothing. */
export function logClientAct(db: PrismaClient, a: ClientAct | (() => Promise<ClientAct | null>), kind?: PortalActivityKind, source?: string): void {
  const p = (async () => { const act = typeof a === "function" ? await a() : a; if (act) await writeClientAct(db, act); })().catch((e: unknown) => {
    const k = typeof a === "function" ? kind : a.kind, src = typeof a === "function" ? source : a.source;
    // Break m2: the logger takes event names without dots.
    logPort.warn("client_act_not_logged", { kind: k ?? "unknown", source: src ?? "unknown", error: (e as Error)?.name ?? "Error" });
  });
  pending.add(p);
  void p.finally(() => pending.delete(p));
}

/** Waits for every write started so far (tests). */
export async function clientActsSettled(): Promise<void> {
  while (pending.size) await Promise.all([...pending]);
}
