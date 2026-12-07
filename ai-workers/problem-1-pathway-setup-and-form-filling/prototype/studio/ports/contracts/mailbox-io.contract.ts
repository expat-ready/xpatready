// PF-19mx (PF-0c, P-606 (8)): MailboxIo's shared contract, what the sync and the mailbox channel rely on whatever a
// mailbox's sign-in: run in tests/check_pf19mx_imap.ts by the fake (fakeMailbox, with OAuth tokens) and by the IMAP
// adapter (ImapMailbox, against the local IMAP and SMTP stand-in). The probe names the mailbox and gives a cursor; a
// message delivered after it is listed once, then not again from the next cursor; it fetches with its headers and text;
// an unknown id is NOT_FOUND; more than 100 new messages come over several calls, each once; a send answers an id.
// This folder imports only its own files.
import { defineContract, expect, expectRefused } from "./contract.ts";
import { MailboxRefused, type MailboxIo } from "../mailbox.ts";

/** What the contract drives: the adapter, one connected mailbox's credential, and the provider's side. */
export type MailboxIoHarness<C> = {
  io: MailboxIo<C>;
  /** A connected mailbox for `address`: the credential each call takes. */
  connect: (address: string) => Promise<C>;
  /** A message from Client A arrives in `address`'s mailbox. */
  deliver: (address: string, subject: string, text: string) => Promise<void>;
  close?: () => Promise<void>;
};

const isCode = (c: string) => (e: unknown) => e instanceof MailboxRefused && e.code === c;

/** A harness of any credential type (MailboxIo's methods are compared bivariantly, so each adapter's harness fits). */
type AnyHarness = MailboxIoHarness<unknown>;

export const mailboxIoContract = defineContract("MailboxIo", (make: () => Promise<AnyHarness>) => {
  const run = (name: string, body: (h: AnyHarness) => Promise<void>) => ({ name, run: async () => { const h = await make(); try { await body(h); } finally { await h.close?.(); } } });
  return [
    run("probe: names the connected mailbox, with a cursor", async (h) => {
      const p = await h.io.probe(await h.connect("info@firm.example"));
      expect(p.address === "info@firm.example" && p.cursor.length > 0, "the address and a cursor", p);
    }),
    run("listChanges and fetchMessage: a message after the probe is listed once and fetched with its headers and text; an unknown id is NOT_FOUND", async (h) => {
      const c = await h.connect("info@firm.example"), start = (await h.io.probe(c)).cursor;
      await h.deliver("info@firm.example", "Your documents", "Sample text: the passport scan is attached.");
      const ch = await h.io.listChanges(c, start);
      expect(ch.message_ids.length === 1, "one new message", ch);
      const again = await h.io.listChanges(c, ch.cursor);
      expect(again.message_ids.length === 0, "listed once: nothing past the next cursor", again);
      const m = await h.io.fetchMessage(c, ch.message_ids[0]!);
      expect(m.provider_message_id === ch.message_ids[0] && m.subject === "Your documents" && m.from === "client-a@sample.example" && m.to.includes("info@firm.example"), "its headers", m);
      expect(m.text.includes("passport scan"), "its text", m.text.slice(0, 80));
      expect(m.thread_key.length > 0 && Date.parse(m.sent_at) > 0, "a thread key and a time", m);
      await expectRefused(() => h.io.fetchMessage(c, "u.1.999999"), "an unknown id", isCode("NOT_FOUND"));
    }),
    run("listChanges: more than 100 new messages come over several calls, each once, none skipped", async (h) => {
      const c = await h.connect("info@firm.example");
      let cursor = (await h.io.probe(c)).cursor;
      for (let i = 0; i < 120; i++) await h.deliver("info@firm.example", `Sample ${i}`, `Sample body ${i}`);
      const got: string[] = [];
      for (let i = 0; i < 10; i++) { const ch = await h.io.listChanges(c, cursor); expect(ch.message_ids.length <= 100, "at most 100 a call", ch.message_ids.length); got.push(...ch.message_ids); cursor = ch.cursor; if (!ch.message_ids.length) break; }
      expect(got.length === 120 && new Set(got).size === 120, "all 120, once each", { got: got.length, unique: new Set(got).size });
    }),
    run("send: as the mailbox, an id back", async (h) => {
      const c = await h.connect("info@firm.example");
      const r = await h.io.send(c, { to: ["client-a@sample.example"], subject: "Hello", text: "Sample text." });
      expect(typeof r.provider_message_id === "string" && r.provider_message_id.length > 0, "an id", r);
    }),
  ];
});
