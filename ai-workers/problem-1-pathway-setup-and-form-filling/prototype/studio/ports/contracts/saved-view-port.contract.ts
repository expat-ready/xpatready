// PF-0c: SavedViewPort's contract (ports/saved-views.ts; PF-22v). Run by fakeSavedViews, by the port's own ListRegistry
// and by the app's adapter (api/src/platform/saved-views/registry.ts, SavedViewRegistry). What callers rely on (the
// port's comments; tests/check_pf22v_saved_views.ts V1): a module registers a list once, with a filter schema, a check
// and a share key of the agent/<area>:<action> form; a second registration, a list name that is not lower-case words
// joined by dots, or a missing part is refused; the registered lists come back in order with the very registration
// given; a list nobody registered has no registration (the routes answer 400).
import { z } from "zod";
import { defineContract, expect, expectRefused } from "./contract.ts";
import type { ListRegistration, SavedViewPort } from "../saved-views.ts";

const registration = (): ListRegistration => ({
  filterSchema: z.record(z.string(), z.string()),
  shareKey: "agent/thing:share",
  check: async (_ctx, filter) => ({ filter, dropped: [] }),
});

export const savedViewPortContract = defineContract("SavedViewPort", (make: () => SavedViewPort) => [
  {
    name: "a list registers once and its registration is read back as given",
    async run() {
      const port = make(), reg = registration();
      port.registerList("fo.things", reg);
      expect(port.listOf("fo.things") === reg, "listOf gives the registration");
      expect(port.lists().join() === "fo.things", "lists() names it", port.lists());
    },
  },
  {
    name: "the registered lists come back in registration order",
    async run() {
      const port = make();
      for (const k of ["fo.b", "fo.a", "fo.c"]) port.registerList(k, registration());
      expect(port.lists().join() === "fo.b,fo.a,fo.c", "in order", port.lists());
    },
  },
  {
    name: "a second registration of a list is refused and keeps the first",
    async run() {
      const port = make(), first = registration();
      port.registerList("fo.things", first);
      await expectRefused(() => port.registerList("fo.things", registration()), "a second registration");
      expect(port.listOf("fo.things") === first, "the first registration stays");
    },
  },
  {
    name: "a list name that is not lower-case words joined by dots is refused",
    async run() {
      const port = make();
      await expectRefused(() => port.registerList("Bad List", registration()), "a bad list name");
      expect(port.lists().length === 0, "nothing registered", port.lists());
    },
  },
  {
    name: "a missing check, filter schema or a share key not of the agent/<area>:<action> form is refused",
    async run() {
      const port = make();
      await expectRefused(() => port.registerList("fo.no_check", { ...registration(), check: undefined } as never), "no check");
      await expectRefused(() => port.registerList("fo.no_schema", { ...registration(), filterSchema: undefined } as never), "no filter schema");
      await expectRefused(() => port.registerList("fo.bad_key", { ...registration(), shareKey: "share" }), "a bad share key");
      expect(port.lists().length === 0, "none registered", port.lists());
    },
  },
  {
    name: "a list nobody registered has no registration",
    async run() {
      const port = make();
      expect(port.listOf("fo.none") === undefined, "listOf is undefined");
    },
  },
]);
