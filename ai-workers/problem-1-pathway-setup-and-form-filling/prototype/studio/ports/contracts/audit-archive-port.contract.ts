// AUD-2 part 2: AuditArchivePort's contract (ports/audit-archive.ts). Run by fakeAuditArchive
// (api/src/platform/audit/write-once/fake.ts) and by S3AuditArchive (api/src/platform/audit/write-once/s3.ts) in
// tests/check_aud2_s3_archive.ts. The cases are the port file's four rules (list with startAfter since QA-844): a key is written once
// (ArchiveKeyExists, never replaced); a keep-until date not after now is refused (RangeError); deleting inside the keep
// period is refused (ArchiveRetained) and allowed after it; get gives the bytes as written with their sha256 and keep-until
// date, or null; list(prefix) gives the keys under a prefix, sorted; a key is lower-case path segments with no "..".
import { defineContract, expect, expectRefused } from "./contract.ts";
import { ArchiveKeyExists, ArchiveRetained, type AuditArchivePort } from "../audit-archive.ts";

/** An empty archive and its clock: `now()` is the archive's own time, `set(d)` moves it (the S3 adapter's and the fake
 *  bucket's together). */
export type ArchiveHarness = { archive: AuditArchivePort; now: () => Date; set: (d: Date) => void | Promise<void> };
const DAY = 86_400_000, YEAR = 365 * DAY;
const after = (h: ArchiveHarness, ms: number) => new Date(h.now().getTime() + ms);

/** `make` gives an empty archive each call. */
export const auditArchivePortContract = defineContract("AuditArchivePort", (make: () => Promise<ArchiveHarness> | ArchiveHarness) => [
  {
    name: "put then get returns the bytes as written, their sha256 (lower-case hex) and the keep-until date",
    async run() {
      const h = await make(), bytes = Buffer.from("line one\n"), until = after(h, 7 * YEAR);
      const put = await h.archive.put("audit/c/one.jsonl", bytes, until);
      const got = await h.archive.get("audit/c/one.jsonl");
      expect(/^[0-9a-f]{64}$/.test(put.sha256), "put answers a sha256", put);
      expect(got && got.key === "audit/c/one.jsonl" && got.bytes.equals(bytes) && got.sha256 === put.sha256 && got.retainUntil.getTime() === until.getTime(), "get gives the same bytes, sha256 and date", got && { ...got, bytes: got.bytes.length });
      expect(await h.archive.get("audit/c/never.jsonl") === null, "a key never written reads null");
    },
  },
  {
    name: "a key already written is refused (ArchiveKeyExists), never replaced, even with the same bytes",
    async run() {
      const h = await make(), until = after(h, YEAR);
      await h.archive.put("firms/a/closure-1.jsonl", Buffer.from("first\n"), until);
      await expectRefused(() => h.archive.put("firms/a/closure-1.jsonl", Buffer.from("replaced\n"), until), "other bytes", (e) => e instanceof ArchiveKeyExists);
      await expectRefused(() => h.archive.put("firms/a/closure-1.jsonl", Buffer.from("first\n"), until), "the same bytes", (e) => e instanceof ArchiveKeyExists);
      expect((await h.archive.get("firms/a/closure-1.jsonl"))?.bytes.toString() === "first\n", "the first bytes stay");
    },
  },
  {
    name: "deleting inside the keep period is refused (ArchiveRetained) on day one and one second before it ends; after it, removal works",
    async run() {
      const h = await make(), until = after(h, 2 * DAY);
      await h.archive.put("audit/c/kept.jsonl", Buffer.from("kept\n"), until);
      await expectRefused(() => h.archive.remove("audit/c/kept.jsonl"), "day one", (e) => e instanceof ArchiveRetained);
      await h.set(new Date(until.getTime() - 1000));
      await expectRefused(() => h.archive.remove("audit/c/kept.jsonl"), "one second before", (e) => e instanceof ArchiveRetained);
      expect(await h.archive.get("audit/c/kept.jsonl") !== null, "the object stays");
      await h.set(new Date(until.getTime() + 1000));
      await h.archive.remove("audit/c/kept.jsonl");
      expect(await h.archive.get("audit/c/kept.jsonl") === null, "removed after its keep period");
      await h.archive.remove("audit/c/absent.jsonl");   // nothing there: nothing to refuse
    },
  },
  {
    name: "a keep-until date in the past, or now, is refused (RangeError) and nothing is written",
    async run() {
      const h = await make();
      await expectRefused(() => h.archive.put("audit/c/past.jsonl", Buffer.from("x"), new Date(h.now().getTime() - 1000)), "past", (e) => e instanceof RangeError);
      await expectRefused(() => h.archive.put("audit/c/now.jsonl", Buffer.from("x"), h.now()), "now", (e) => e instanceof RangeError);
      expect((await h.archive.list("audit/c/")).length === 0, "nothing written");
    },
  },
  {
    name: "a key with '..', a leading '/', upper case or an empty segment is refused",
    async run() {
      const h = await make();
      for (const k of ["../x", "/abs", "Firms/UPPER", "a//b", "a/../b"]) await expectRefused(() => h.archive.put(k, Buffer.from("x"), after(h, DAY)), `key ${k}`);
      expect((await h.archive.list("")).length === 0, "nothing written");
    },
  },
  {
    name: "list(prefix) returns every key under a prefix, sorted, and none outside it",
    async run() {
      const h = await make(), until = after(h, DAY);
      for (const k of ["audit/x/b.jsonl", "audit/x/a.jsonl", "audit/y/c.jsonl"]) await h.archive.put(k, Buffer.from(k), until);
      const keys = await h.archive.list("audit/x/");
      expect(keys.join() === "audit/x/a.jsonl,audit/x/b.jsonl", "the keys under audit/x/, sorted", keys);
    },
  },
  {
    name: "list(prefix, startAfter) returns only the keys under the prefix after startAfter, sorted (QA-844)",
    async run() {
      const h = await make(), until = after(h, DAY);
      for (const k of ["audit/x/c.jsonl", "audit/x/a.jsonl", "audit/x/b.jsonl", "audit/x/d.jsonl", "audit/y/e.jsonl"]) await h.archive.put(k, Buffer.from(k), until);
      const keys = await h.archive.list("audit/x/", "audit/x/a.jsonl"), none = await h.archive.list("audit/x/", "audit/x/d.jsonl"), from = await h.archive.list("audit/x/", "audit/x/b");
      expect(keys.join() === "audit/x/b.jsonl,audit/x/c.jsonl,audit/x/d.jsonl", "the keys after a, across pages", keys);
      expect(none.length === 0 && from.join() === "audit/x/b.jsonl,audit/x/c.jsonl,audit/x/d.jsonl", "none after the last; a startAfter that is no key starts at the next", { none, from });
    },
  },
]);
