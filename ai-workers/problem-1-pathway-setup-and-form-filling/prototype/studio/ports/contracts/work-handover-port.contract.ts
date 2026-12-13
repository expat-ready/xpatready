// AG1-LEAVER (R1.75; PF-0c, P-606 (8)): WorkHandoverPort's contract (ports/work-handover.ts). Run by fakeWorkHandover,
// by each module's handler (salesWorkHandover, taskWorkHandover, caseTeamWorkHandover, bookingWorkHandover) and by every
// handler the registry holds (workHandovers) in tests/check_ag1_leaver_handover.ts. The port file's sentences: one
// handler per kind, with the permission keys its work needs; `open` reads the leaver's open work of its kind (count 0:
// none); `apply` moves it as the choice says inside the caller's transaction (so the caller's rollback moves nothing);
// to a person nothing goes to Unassigned, on skip nothing goes to anyone; `prepare`, when there is one, never throws.
import { defineContract, expect } from "./contract.ts";
import type { HandoverContext, OpenWork, WorkHandoverPort } from "../work-handover.ts";

/** One leaver with open work of the port's kind that `to` may take, and a colleague to take it. */
export type HandoverSeed = { firmId: string; firmKey: string; actor: string; leaverId: string; leaverName: string; to: string; toName: string };
/** What a contract case may do to the adapter's world: seed a fresh leaver (each call a new one), give a person with no
 *  open work, and run a function in a transaction (rolled back when it throws). `db` reads outside any transaction. */
export type HandoverHarness = {
  port: WorkHandoverPort;
  db: unknown;
  seed(): Promise<HandoverSeed>;
  nobody(): Promise<string>;
  inTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T>;
};

const whole = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 0;
const strings = (x: unknown) => Array.isArray(x) && x.every((s) => typeof s === "string");
const shapeOk = (w: OpenWork, kind: string) => w.kind === kind && typeof w.label === "string" && w.label.length > 0 && whole(w.count) && strings(w.first) && strings(w.notes);
const ctxOf = (s: HandoverSeed, to: string | null, prepared?: ReadonlyMap<string, unknown>): HandoverContext =>
  ({ firmId: s.firmId, firmKey: s.firmKey, actor: s.actor, leaverId: s.leaverId, leaverName: s.leaverName, to, toName: to ? s.toName : null, prepared });
const openOf = (h: HandoverHarness, s: HandoverSeed) => h.port.open(h.db, { firmId: s.firmId, firmKey: s.firmKey, leaverId: s.leaverId });
/** The module's outside reads for a hand-over to `s.to`, as the caller does them before its transaction. */
const preparedFor = async (h: HandoverHarness, s: HandoverSeed) => h.port.prepare
  ? new Map([[h.port.kind, await h.port.prepare(h.db, { firmId: s.firmId, firmKey: s.firmKey, leaverId: s.leaverId, to: s.to })]]) : undefined;

/** `make` gives a harness each call (leavers from earlier cases remain: every case seeds its own). */
export const workHandoverPortContract = defineContract("WorkHandoverPort", (make: () => Promise<HandoverHarness> | HandoverHarness) => [
  {
    name: "a handler names its kind and the permission keys its work needs",
    async run() {
      const h = await make();
      expect(typeof h.port.kind === "string" && h.port.kind.length > 0, "kind is a word", h.port.kind);
      expect(strings(h.port.keys), "keys are permission keys (strings)", h.port.keys);
    },
  },
  {
    name: "open reads the leaver's open work of its kind: whole counts, its own kind; a person with none reads 0",
    async run() {
      const h = await make(), s = await h.seed(), w = await openOf(h, s);
      expect(shapeOk(w, h.port.kind) && w.count >= 1, "the seeded leaver's work, counted", w);
      const none = await h.port.open(h.db, { firmId: s.firmId, firmKey: s.firmKey, leaverId: await h.nobody() });
      expect(shapeOk(none, h.port.kind) && none.count === 0, "nothing for a person with no open work", none);
    },
  },
  {
    name: "apply to a person: nothing goes to Unassigned, and what it says it moved is no longer the leaver's",
    async run() {
      const h = await make(), s = await h.seed(), before = await openOf(h, s), prepared = await preparedFor(h, s);
      const r = await h.inTransaction((tx) => h.port.apply(tx, ctxOf(s, s.to, prepared)));
      const after = await openOf(h, s);
      expect(r.kind === h.port.kind && whole(r.moved) && r.unassigned === 0 && Array.isArray(r.needs), "a result of its kind, none unassigned", r);
      expect(r.moved >= 1 && after.count === before.count - r.moved, "the moved work left the leaver", { before: before.count, moved: r.moved, after: after.count });
      expect(r.after === undefined || (Array.isArray(r.after) && r.after.every((f) => typeof f === "function")), "after-commit work is a list of functions", r.after);
    },
  },
  {
    name: "apply on skip: nothing goes to anyone; what it put in Unassigned is no longer the leaver's",
    async run() {
      const h = await make(), s = await h.seed(), before = await openOf(h, s);
      const r = await h.inTransaction((tx) => h.port.apply(tx, ctxOf(s, null)));
      const after = await openOf(h, s);
      expect(r.kind === h.port.kind && r.moved === 0 && whole(r.unassigned), "nothing moved to a person", r);
      expect(after.count === before.count - r.unassigned, "the unassigned work left the leaver; the rest stays (named in needs)", { before: before.count, unassigned: r.unassigned, after: after.count, needs: r.needs.length });
    },
  },
  {
    name: "apply writes only through the caller's transaction: the caller's rollback moves nothing",
    async run() {
      const h = await make(), s = await h.seed(), before = await openOf(h, s), prepared = await preparedFor(h, s);
      let moved = -1;
      try { await h.inTransaction(async (tx) => { moved = (await h.port.apply(tx, ctxOf(s, s.to, prepared))).moved; throw new Error("rolled back (contract)"); }); } catch { /* the caller's rollback */ }
      const after = await openOf(h, s);
      expect(moved >= 1 && after.count === before.count, "the leaver keeps all of it after the rollback", { moved, before: before.count, after: after.count });
    },
  },
  {
    name: "prepare, when there is one, never throws (an unknown person reads as unread)",
    async run() {
      const h = await make(), s = await h.seed();
      if (!h.port.prepare) return;
      let threw: unknown = null;
      try { await h.port.prepare(h.db, { firmId: s.firmId, firmKey: s.firmKey, leaverId: s.leaverId, to: "00000000-0000-4000-8000-000000000000" }); } catch (e) { threw = e; }
      expect(threw === null, "no throw", threw instanceof Error ? threw.message : threw);
    },
  },
]);
