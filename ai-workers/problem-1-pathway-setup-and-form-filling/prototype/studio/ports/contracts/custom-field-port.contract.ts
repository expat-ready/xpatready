// PF-0c: CustomFieldPort's contract (ports/custom-fields.ts; PF-22a part 2). Run by fakeCustomFields, by the port's own
// EntityRegistry and by the app's adapter (api/src/platform/custom-fields/registry.ts, CustomFieldRegistry). What callers
// rely on (the port's comments; tests/check_pf22a_custom_fields.ts C1): a module registers a record kind once, with both
// canView and canEdit; a second registration, a kind that is not a name, or a missing check is refused; the registered
// kinds come back in order with the very checks given; a kind nobody registered has no checks (the routes answer 400).
import { defineContract, expect, expectRefused } from "./contract.ts";
import type { CustomFieldPort, EntityAccess } from "../custom-fields.ts";

const access = (): EntityAccess => ({ canView: async () => true, canEdit: async () => false });

export const customFieldPortContract = defineContract("CustomFieldPort", (make: () => CustomFieldPort) => [
  {
    name: "a kind registers once and its checks are read back as given",
    async run() {
      const port = make(), a = access();
      port.registerEntity("fo_thing", a);
      expect(port.accessOf("fo_thing") === a, "accessOf gives the registered checks");
      expect(port.kinds().join() === "fo_thing", "kinds() lists it", port.kinds());
    },
  },
  {
    name: "the registered kinds come back in registration order",
    async run() {
      const port = make();
      for (const k of ["fo_b", "fo_a", "fo_c"]) port.registerEntity(k, access());
      expect(port.kinds().join() === "fo_b,fo_a,fo_c", "in order", port.kinds());
    },
  },
  {
    name: "a second registration of a kind is refused and keeps the first",
    async run() {
      const port = make(), first = access();
      port.registerEntity("fo_thing", first);
      await expectRefused(() => port.registerEntity("fo_thing", access()), "a second registration");
      expect(port.accessOf("fo_thing") === first, "the first checks stay");
    },
  },
  {
    name: "a kind that is not a lower-case name is refused",
    async run() {
      const port = make();
      await expectRefused(() => port.registerEntity("Not A Kind", access()), "a bad kind name");
      expect(port.kinds().length === 0, "nothing registered", port.kinds());
    },
  },
  {
    name: "a missing canView or canEdit is refused",
    async run() {
      const port = make();
      await expectRefused(() => port.registerEntity("fo_half", { canView: async () => true } as never), "no canEdit");
      await expectRefused(() => port.registerEntity("fo_other_half", { canEdit: async () => true } as never), "no canView");
      expect(port.accessOf("fo_half") === undefined && port.accessOf("fo_other_half") === undefined, "neither registered");
    },
  },
  {
    name: "a kind nobody registered has no checks",
    async run() {
      const port = make();
      expect(port.accessOf("fo_other") === undefined, "accessOf is undefined");
    },
  },
]);
