// PF-11c part 2: FirmPurgePort's contract (ports/firm-purge.ts). Run by fakeFirmPurge and by the real registry
// FirmPurgeRegistry (api/src/platform/firm-closure/purge-registry.ts): rules 1 and 2 of the port file. purgerCases: rules
// 4 and 5 on one purger (its firm only; a second call NOTHING with 0 rows), run by each module's own test with a harness
// that seeds the module's rows in two firms. Which rows a floor keeps (rule 3) is the module's own test's to prove.
import { defineContract, expect, expectRefused, type ContractCase } from "./contract.ts";
import { FirmPurgeRefused, KeptRows, PurgeOutcome, type FirmPurgePort, type FirmPurger, type PurgeOrder } from "../firm-purge.ts";

const noop = (module: string): FirmPurger => ({ module, tables: ["noop_table"], kept: async () => [], purge: async () => ({ outcome: "NOTHING", rows: 0, note: "no rows" }) });

export const firmPurgePortContract = defineContract("FirmPurgePort", (make: () => FirmPurgePort) => [
  {
    name: "purgers are listed in the order they registered",
    async run() {
      const p = make(); p.register(noop("platform")); p.register(noop("front-office.leads"));
      expect(p.purgers().map((e) => e.module).join() === "platform,front-office.leads", "registration order", p.purgers().map((e) => e.module));
    },
  },
  {
    name: "a module registers once; a second register is refused and the first kept",
    async run() {
      const p = make(), first = noop("platform"); p.register(first);
      await expectRefused(() => p.register(noop("platform")), "second register", (e) => e instanceof FirmPurgeRefused);
      Object.assign(first, { module: "renamed" });
      expect(p.purgers().length === 1 && p.purgers()[0].module === "platform", "the first kept, its name fixed at registration", p.purgers().map((e) => e.module));
    },
  },
  {
    name: "a name that is not a module name, or a purger without kept, purge or its tables, is refused",
    async run() {
      const p = make();
      for (const bad of ["", "Front Office", "../x", "a".repeat(61)]) await expectRefused(() => p.register(noop(bad)), `"${bad}"`, (e) => e instanceof FirmPurgeRefused);
      await expectRefused(() => p.register({ module: "no-purge", kept: async () => [] } as unknown as FirmPurger), "no purge function", (e) => e instanceof FirmPurgeRefused);
      await expectRefused(() => p.register({ ...noop("no-tables"), tables: [] }), "no tables named (rule 7)", (e) => e instanceof FirmPurgeRefused);
      await expectRefused(() => p.register({ ...noop("bad-table"), tables: ["Bad Table"] }), "a table that is not a table name", (e) => e instanceof FirmPurgeRefused);
      await expectRefused(() => p.register({ module: "no-kept", purge: async () => ({ outcome: "NOTHING", rows: 0, note: "x" }) } as unknown as FirmPurger), "no kept function", (e) => e instanceof FirmPurgeRefused);
      expect(p.purgers().length === 0, "nothing registered");
    },
  },
]);

/** What a module's test hands purgerCases: its purger, a transaction runner in a firm's scope, and two firms each holding
 *  the module's rows (seeded fresh per call) with a counter of the module's live rows of a firm. */
export type PurgerHarness<Tx> = {
  purger: FirmPurger<Tx>;
  run<T>(firmId: string, fn: (tx: Tx) => Promise<T>): Promise<T>;
  seed(): Promise<{ order: PurgeOrder; otherFirmId: string }>;
  rowsOf(firmId: string): Promise<number>;
};

export function purgerCases<Tx>(make: () => Promise<PurgerHarness<Tx>>): ContractCase[] {
  return [
    {
      name: "purges the module's rows of that firm only: another firm's rows stay",
      async run() {
        const h = await make(), s = await h.seed();
        const before = await h.rowsOf(s.otherFirmId);
        const out = PurgeOutcome.parse(await h.run(s.order.firmId, (tx) => h.purger.purge(tx, s.order)));
        expect(out.outcome === "PURGED" && out.rows > 0, "rows purged", out);
        expect(await h.rowsOf(s.order.firmId) === 0, "the firm's rows gone");
        expect(before > 0 && await h.rowsOf(s.otherFirmId) === before, "the other firm's rows stay", { before });
      },
    },
    {
      name: "a second call for the same firm deletes nothing (NOTHING, 0 rows)",
      async run() {
        const h = await make(), s = await h.seed();
        await h.run(s.order.firmId, (tx) => h.purger.purge(tx, s.order));
        const again = PurgeOutcome.parse(await h.run(s.order.firmId, (tx) => h.purger.purge(tx, s.order)));
        expect(again.outcome === "NOTHING" && again.rows === 0, "nothing the second time", again);
      },
    },
    {
      name: "kept answers only rows of that firm, each set a known keep class",
      async run() {
        const h = await make(), s = await h.seed();
        const kept = (await h.run(s.order.firmId, (tx) => h.purger.kept(tx, s.order))).map((k) => KeptRows.parse(k));
        const foreign = kept.flatMap((k) => k.rows).filter((r) => { const f = r.firm_id ?? r.firmId; return typeof f !== "string" || f.toLowerCase() !== s.order.firmId.toLowerCase(); });   // every kept row names its firm (review I3)
        expect(foreign.length === 0, "no row of another firm, and none without its firm", foreign.length);
      },
    },
  ];
}
