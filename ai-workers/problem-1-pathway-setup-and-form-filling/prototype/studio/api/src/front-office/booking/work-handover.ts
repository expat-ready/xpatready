// AG1-LEAVER (R1.75; AG-4-53, AG-4-54, AG-4-55; AG01-21, AG01-29(5); P-967): the booking module's part of a leaver's
// hand-over (ports/work-handover.ts). Open work: their future active bookings (SCHEDULED or RESCHEDULED, not started)
// and the booking types they host.
//   * A booking moves to the chosen person only if that person hosts its type and is free then by FO-3's own check
//     (BookingService.handOverHost); else, and on skip, it stays with the leaver and reads "Needs a new host" (never
//     cancelled, AG-4-54), named on the hand-over's answer.
//   * A type with other hosts loses the leaver (they are never offered again, AG-4-53). A type they hosted alone keeps
//     them, reads "Only host: choose new host" and offers no slots until a new host is chosen (AG-4-55): the slots read
//     only active hosts, so it has none.
import type { Prisma } from "@prisma/client";
import { registerWorkHandover, type HandoverContext, type HandoverResult, type WorkHandoverPort } from "../../../../ports/work-handover.ts";
import { auditEvent } from "../../platform/audit/audit-event.ts";
import { firmScope } from "../../platform/firm-scope.ts";
import type { BookingService } from "./service.ts";

type Tx = Prisma.TransactionClient;
export const NEEDS_NEW_HOST = "Needs a new host";
export const ONLY_HOST = "Only host: choose new host";
const FIRST = 5;

const futureOf = (tx: Tx, firmId: string, leaverId: string, now: Date) => tx.foBooking.findMany({ where: firmScope(firmId, { staffId: leaverId, status: { in: ["SCHEDULED", "RESCHEDULED"] as ("SCHEDULED" | "RESCHEDULED")[] }, startsAt: { gt: now } }),
  orderBy: [{ startsAt: "asc" }, { id: "asc" }], select: { id: true, startsAt: true, type: { select: { name: true } } } });
const typesOf = (tx: Tx, firmId: string, leaverId: string) => tx.foConsultationType.findMany({ where: firmScope(firmId, { hostStaffIds: { has: leaverId }, deletedAt: null }),
  orderBy: [{ name: "asc" }, { id: "asc" }], select: { id: true, name: true, hostStaffIds: true } });
const when = (d: Date) => d.toISOString().slice(0, 16).replace("T", " ") + " UTC";

/** The handler, over the app's one booking service (FO-3's availability check is its own). */
export function bookingWorkHandover(svc: Pick<BookingService, "handOverHost" | "handOverBusy">, now: () => Date): WorkHandoverPort {
  return {
    kind: "bookings",
    keys: ["agent/booking:edit"],
    async open(db, c) {
      const tx = db as Tx;
      const [bookings, types] = await Promise.all([futureOf(tx, c.firmId, c.leaverId, now()), typesOf(tx, c.firmId, c.leaverId)]);
      const alone = types.filter((t) => t.hostStaffIds.length === 1);
      return { kind: "bookings", label: "Future bookings", count: bookings.length, first: bookings.slice(0, FIRST).map((b) => `${b.type.name}, ${when(b.startsAt)}`),
        notes: [...alone.map((t) => `${t.name} (${ONLY_HOST})`), ...(types.length > alone.length ? [`Taken off ${types.length - alone.length === 1 ? "1 shared booking type" : `${types.length - alone.length} shared booking types`}`] : [])] };
    },
    async prepare(_db, c) { return svc.handOverBusy(c.firmId, c.leaverId, c.to); },
    async apply(t, c: HandoverContext): Promise<HandoverResult> {
      const tx = t as Tx;
      const needs: HandoverResult["needs"] = [], after: (() => Promise<void>)[] = [];
      let moved = 0;
      // Off every shared type first (so a type the chosen person shares is theirs alone to host now); a type they
      // hosted alone keeps them (no slots until a new host is chosen).
      for (const ty of await typesOf(tx, c.firmId, c.leaverId)) {
        if (ty.hostStaffIds.length === 1) { needs.push({ id: ty.id, label: ty.name, why: ONLY_HOST }); continue; }
        const hosts = ty.hostStaffIds.filter((h) => h !== c.leaverId);
        await tx.foConsultationType.update({ where: { id: ty.id }, data: { hostStaffIds: hosts, version: { increment: 1 } } });
        await auditEvent.record(tx, { firmId: c.firmId, actor: c.actor, action: "booking_type.host_removed", entity: "fo_consultation_type", entityKey: ty.id,
          summary: `${c.leaverName} taken off a shared booking type (deactivated)`, detail: { typeId: ty.id, staffId: c.leaverId }, before: { hosts: ty.hostStaffIds.length }, after: { hosts: hosts.length } });
      }
      for (const b of await futureOf(tx, c.firmId, c.leaverId, now())) {
        const label = `${b.type.name}, ${when(b.startsAt)}`;
        if (!c.to) { needs.push({ id: b.id, label, why: NEEDS_NEW_HOST }); continue; }
        const r = await svc.handOverHost(tx, c.firmId, b.id, c.to, c.actor, c.prepared?.get("bookings") as Parameters<typeof svc.handOverHost>[5]);
        if (r.moved) { moved++; after.push(r.after); } else needs.push({ id: b.id, label, why: `${NEEDS_NEW_HOST}: ${r.why}` });
      }
      return { kind: "bookings", moved, unassigned: 0, needs, after };
    },
  };
}

/** Joins the registry (the booking feature's service, at start-up). */
export function registerBookingWorkHandover(svc: Pick<BookingService, "handOverHost" | "handOverBusy">, now: () => Date): void { registerWorkHandover(bookingWorkHandover(svc, now)); }
