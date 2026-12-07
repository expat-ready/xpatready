// PF-0c: MailMatchPort's contract (ports/mail-match.ts; PF-19mi part 1, Lead 43 on #5432). Run by MailMatchRegistry (the
// real adapter) and by fakeMailMatcher (the port file's fake matcher). The behaviours are the port file's own comments:
// one matcher per module, a record kind belongs to one module; every matcher answers records of its own kinds only,
// compares whole addresses (never a domain), and `open` answers a subset of the records it is given; and `decide`,
// the one pure rule: one record (by any number of rules) → filed, several → Unmatched with each suggested.
import { defineContract, expect, expectRefused } from "./contract.ts";
import { decide, type MailMatcher, type MailMatchPort, type MailRecord } from "../mail-match.ts";

/** What the contract needs: a fresh port, and a matcher of the given kinds answering from an address book. */
export type MailMatchHarness = {
  port: () => MailMatchPort;
  matcher: (kinds: readonly string[], book: Record<string, MailRecord[]>) => MailMatcher;
};

const FIRM = "00000000-0000-4000-8000-0000000000f1";
const LEAD: MailRecord = { kind: "fo-lead", id: "00000000-0000-4000-8000-000000000001" };
const PROS: MailRecord = { kind: "fo-prospect", id: "00000000-0000-4000-8000-000000000002" };
const CASE: MailRecord = { kind: "case", id: "00000000-0000-4000-8000-000000000003" };

export const mailMatchPortContract = defineContract("MailMatchPort", (make: MailMatchHarness) => [
  {
    name: "a module registers one matcher",
    async run() {
      make.port().register("front-office", make.matcher(["fo-lead", "fo-prospect"], {}));
    },
  },
  {
    name: "a second matcher for the same module is refused",
    async run() {
      const p = make.port();
      p.register("front-office", make.matcher(["fo-lead"], {}));
      await expectRefused(() => p.register("front-office", make.matcher(["fo-prospect"], {})), "a second front-office matcher");
    },
  },
  {
    name: "a record kind another module owns is refused",
    async run() {
      const p = make.port();
      p.register("front-office", make.matcher(["fo-lead"], {}));
      await expectRefused(() => p.register("cases", make.matcher(["case", "fo-lead"], {})), "cases claiming fo-lead");
      p.register("cases", make.matcher(["case"], {}));
    },
  },
  {
    name: "a module name that is not a name, or a kind that is not a kind, is refused",
    async run() {
      await expectRefused(() => make.port().register("Front Office", make.matcher(["fo-lead"], {})), "a module name with a space");
      await expectRefused(() => make.port().register("front-office", make.matcher(["Fo Lead"], {})), "a kind with a space");
    },
  },
  {
    name: "a matcher answers records of its own kinds, by whole address only (never the domain)",
    async run() {
      const m = make.matcher(["fo-lead", "fo-prospect"], { "a@sample.example": [LEAD], "b@sample.example": [PROS] });
      const got = await m.match({ firmId: FIRM, addresses: ["a@sample.example"], subject: null });
      expect(got.length === 1 && got[0].record.id === LEAD.id && m.kinds.includes(got[0].record.kind), "a@ finds the lead only", got);
      const domain = await m.match({ firmId: FIRM, addresses: ["someone-else@sample.example"], subject: null });
      expect(domain.length === 0, "an address sharing only the domain finds nothing", domain);
    },
  },
  {
    name: "exists names only its records; open answers a subset of the records given",
    async run() {
      const m = make.matcher(["fo-lead"], { "a@sample.example": [LEAD] });
      expect(await m.exists(FIRM, LEAD), "the lead exists");
      expect(!(await m.exists(FIRM, { kind: "fo-lead", id: "00000000-0000-4000-8000-0000000000ff" })), "an unknown lead does not");
      const open = await m.open(FIRM, [LEAD, CASE]);
      expect(open.every((r) => [LEAD, CASE].some((x) => x.kind === r.kind && x.id === r.id)), "open answers only records it was given", open);
      expect(open.every((r) => m.kinds.includes(r.kind)), "open answers records of its own kinds only (never the case)", open);
    },
  },
  {
    name: "visible answers a subset of the records given, of its own kinds, each with a label (PF-19ms, challenge M3)",
    async run() {
      const m = make.matcher(["fo-lead"], { "a@sample.example": [LEAD] });
      const viewer = { firmId: FIRM, staffId: "00000000-0000-4000-8000-0000000000aa", keys: [] };
      const seen = await m.visible(viewer, [LEAD, CASE, { kind: "fo-lead", id: "00000000-0000-4000-8000-0000000000ff" }]);
      expect(seen.every((v) => v.record.kind === "fo-lead" && v.record.id === LEAD.id && v.label.length > 0), "only its own, known records, each labelled", seen);
      expect((await m.visible(viewer, [])).length === 0, "nothing asked, nothing answered");
    },
  },
  {
    name: "decide: one record found by two rules files; two records never file",
    async run() {
      const one = decide([{ record: LEAD, rule: "fo-lead" }, { record: { ...LEAD, id: LEAD.id.toUpperCase() }, rule: "thread" }]);
      expect(one.outcome === "filed" && one.record.id === LEAD.id, "one record → filed", one);
      const two = decide([{ record: LEAD, rule: "fo-lead" }, { record: PROS, rule: "fo-prospect" }]);
      expect(two.outcome === "unmatched" && two.suggestions.length === 2, "two records → Unmatched with both", two);
      const none = decide([]);
      expect(none.outcome === "unmatched" && none.suggestions.length === 0, "none → Unmatched, no suggestion", none);
    },
  },
]);
