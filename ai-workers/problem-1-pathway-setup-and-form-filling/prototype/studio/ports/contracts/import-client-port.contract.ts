// AG18-PEOPLE point (2) (PF-0c): ImportClientPort's contract (ports/import-client.ts). Run by CaseImportClients
// (api/src/case-clients/import-client.ts) in tests/check_ag18_people.ts; the port has no fake yet. The port file's
// sentences: make gives the person's client the firm's next client number, kept with its old number and file owner and
// the batch, and refuses a person already a client; an old number is the firm's once (compared whole, upper case), a
// second is refused as `old_number_taken`; a file owner is a staff id, or why not; the batch's client is in use when a
// case, a client note or a work location names it, and is then never removed; another firm sees none of it.
import { defineContract, expect, expectRefused } from "./contract.ts";
import type { ImportClientPort } from "../import-client.ts";
import { ImportRowRefused } from "../import-target.ts";

/** What a contract case may do to the adapter's world. `run` is one transaction as that firm (a refusal rolls it back). */
export type ImportClientHarness = {
  port: ImportClientPort;
  firmId: string;
  otherFirmId: string;
  run<T>(firmId: string, fn: (tx: unknown) => Promise<T>): Promise<T>;
  /** A new front-office person of the firm, no client yet. */
  newPerson(firmId: string): Promise<string>;
  /** A new batch id (a uuid). */
  batchId(): string;
  /** Staff emails of the firm: an active staff member who works on cases, a deactivated one, and one nobody has. */
  staff: { active: string; inactive: string; unknown: string };
  /** Something staff do that names the client (a client note). */
  use(clientId: string): Promise<void>;
};
const ctx = (h: ImportClientHarness, batchId: string) => ({ firmId: h.firmId, actor: "system:contract", batchId });

export const importClientPortContract = defineContract("ImportClientPort", (make: () => Promise<ImportClientHarness> | ImportClientHarness) => [
  {
    name: "make gives the person's client the firm's next number, the old number, the file owner and the batch; clientOf finds it",
    async run() {
      const h = await make(), [p1, p2] = [await h.newPerson(h.firmId), await h.newPerson(h.firmId)], b = h.batchId(), old = `C-${b.slice(0, 8)}`;
      const a = await h.run(h.firmId, (tx) => h.port.make(tx, ctx(h, b), { foPersonId: p1, displayName: "Sample One", oldSystemNumber: old, fileOwner: null }));
      const c = await h.run(h.firmId, (tx) => h.port.make(tx, ctx(h, b), { foPersonId: p2, displayName: "Sample Two", oldSystemNumber: null, fileOwner: null }));
      const n = (x: { clientCode: string }) => Number(x.clientCode.replace(/^CL-/, ""));
      expect(/^CL-\d{5,}$/.test(a.clientCode) && n(c) === n(a) + 1, "client codes CL-00001…, one after the other from the counter", { a, c });
      const found = await h.run(h.firmId, (tx) => h.port.clientOf(tx, h.firmId, p1));
      expect(found?.id === a.id && found.oldSystemNumber === old && found.fileOwner === null, "clientOf finds the client with its old number", found);
    },
  },
  {
    name: "a person already a client is refused a second client",
    async run() {
      const h = await make(), p = await h.newPerson(h.firmId), b = h.batchId();
      await h.run(h.firmId, (tx) => h.port.make(tx, ctx(h, b), { foPersonId: p, displayName: "Sample Once", oldSystemNumber: null, fileOwner: null }));
      await expectRefused(() => h.run(h.firmId, (tx) => h.port.make(tx, ctx(h, b), { foPersonId: p, displayName: "Sample Once", oldSystemNumber: null, fileOwner: null })), "a second client for one person");
    },
  },
  {
    name: "an old number is the firm's once, in any case: taken is true, and a second make is refused as old_number_taken; another firm may hold it",
    async run() {
      const h = await make(), b = h.batchId(), old = `T-${b.slice(0, 8)}`, p = await h.newPerson(h.firmId), q = await h.newPerson(h.firmId);
      await h.run(h.firmId, (tx) => h.port.make(tx, ctx(h, b), { foPersonId: p, displayName: "Sample Taken", oldSystemNumber: old, fileOwner: null }));
      expect(await h.run(h.firmId, (tx) => h.port.oldNumberTaken(tx, h.firmId, old.toLowerCase())), "taken, compared in upper case");
      expect(!(await h.run(h.otherFirmId, (tx) => h.port.oldNumberTaken(tx, h.otherFirmId, old))), "not taken in another firm");
      await expectRefused(() => h.run(h.firmId, (tx) => h.port.make(tx, ctx(h, b), { foPersonId: q, displayName: "Sample Second", oldSystemNumber: old.toLowerCase(), fileOwner: null })),
        "a second client with the old number", (e) => e instanceof ImportRowRefused && e.reason.rule === "old_number_taken" && e.reason.field === "oldSystemNumber");
    },
  },
  {
    name: "a file owner is an active case staff member's id; a deactivated one or an unknown email says why",
    async run() {
      const h = await make();
      const [a, i, u] = await Promise.all([h.staff.active, h.staff.inactive, h.staff.unknown].map((e) => h.run(h.firmId, (tx) => h.port.fileOwnerOf(tx, h.firmId, e))));
      expect("staffId" in a && /^[0-9a-f-]{36}$/i.test(a.staffId), "the active staff member's id", a);
      expect("rule" in i && i.rule === "owner_inactive", "a deactivated staff member: owner_inactive", i);
      expect("rule" in u && u.rule === "owner_not_found", "an email nobody of the firm has: owner_not_found", u);
      const other = await h.run(h.otherFirmId, (tx) => h.port.fileOwnerOf(tx, h.otherFirmId, h.staff.active));
      expect("rule" in other && other.rule === "owner_not_found", "another firm never finds this firm's staff", other);
    },
  },
  {
    name: "the batch's client is removed while unused; once something names it, it is in use and never removed",
    async run() {
      const h = await make(), b = h.batchId(), [p, q] = [await h.newPerson(h.firmId), await h.newPerson(h.firmId)];
      await h.run(h.firmId, (tx) => h.port.make(tx, ctx(h, b), { foPersonId: p, displayName: "Sample Free", oldSystemNumber: null, fileOwner: null }));
      const used = await h.run(h.firmId, (tx) => h.port.make(tx, ctx(h, b), { foPersonId: q, displayName: "Sample Used", oldSystemNumber: null, fileOwner: null }));
      await h.use(used.id);
      const free = await h.run(h.firmId, (tx) => h.port.ofBatch(tx, h.firmId, p, b)), busy = await h.run(h.firmId, (tx) => h.port.ofBatch(tx, h.firmId, q, b));
      expect(free?.inUse === false && busy?.inUse === true, "unused, and in use", { free, busy });
      expect((await h.run(h.firmId, (tx) => h.port.ofBatch(tx, h.firmId, p, h.batchId()))) === null, "another batch made none of it");
      await h.run(h.firmId, (tx) => h.port.removeOfBatch(tx, ctx(h, b), p));
      expect((await h.run(h.firmId, (tx) => h.port.clientOf(tx, h.firmId, p))) === null, "the unused client is removed");
      await expectRefused(() => h.run(h.firmId, (tx) => h.port.removeOfBatch(tx, ctx(h, b), q)), "removing a client in use");
      expect((await h.run(h.firmId, (tx) => h.port.clientOf(tx, h.firmId, q)))?.id === used.id, "the client in use stays");
    },
  },
  {
    name: "another firm sees none of this firm's clients",
    async run() {
      const h = await make(), p = await h.newPerson(h.firmId);
      await h.run(h.firmId, (tx) => h.port.make(tx, ctx(h, h.batchId()), { foPersonId: p, displayName: "Sample Walled", oldSystemNumber: null, fileOwner: null }));
      expect((await h.run(h.otherFirmId, (tx) => h.port.clientOf(tx, h.otherFirmId, p))) === null, "not found from the other firm");
    },
  },
]);
