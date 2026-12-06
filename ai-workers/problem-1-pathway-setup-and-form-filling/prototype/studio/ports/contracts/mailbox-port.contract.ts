// PF-19mc (PF-0c, P-606 (8)): MailboxPort's shared contract, run by its fake (fakeMailbox) and by the Gmail adapter
// (GmailMailbox) against a Gmail stand-in server, in tests/check_pf19mc_connect.ts: the behaviours ports/mailbox.ts
// promises and the connect flow relies on (PKCE S256 and a sealed state in the consent address; the least scopes; the
// firm, person and role come back from the state only; a forged, replayed or swapped state and a used code are refused;
// the probe names the consenting mailbox; a refused access token is refreshed once and the caller told; a refused
// refresh is REVOKED; revoke ends the tokens; list, fetch and send). This folder imports only its own files.
import { defineContract, expect, expectRefused } from "./contract.ts";
import { FORBIDDEN_SCOPE, MAILBOX_SCOPES, MailboxRefused, type MailboxAuthState, type MailboxConn, type MailboxPort, type MailboxTokens } from "../mailbox.ts";

/** What the contract drives: the adapter and its provider (the fake itself, or a stand-in server). */
export type MailboxHarness = {
  port: MailboxPort;
  /** The person consents for `address` on the page `url` names; the code and state the callback gets. */
  consent: (url: string, address: string) => Promise<{ code: string; state: string }>;
  /** A message arrives in `address`'s mailbox; its provider id. */
  deliver: (address: string, subject: string) => Promise<string>;
  /** The provider stops taking this access token (its expiry); the refresh token still works. */
  expire: (accessToken: string) => Promise<void>;
  /** Stops a stand-in server. */
  close?: () => Promise<void>;
};

const FIRM = "0c0c0c0c-0000-4000-8000-00000000a521", STAFF = "0c0c0c0c-0000-4000-8000-00000000a522";
const WHO: MailboxAuthState = { firm_id: FIRM, staff_id: STAFF, kind: "FIRM" };
const code = (c: string) => (e: unknown) => e instanceof MailboxRefused && e.code === c;

export const mailboxPortContract = defineContract("MailboxPort", (make: () => Promise<MailboxHarness>) => {
  /** One connected mailbox, through consent and exchange. */
  const connect = async (h: MailboxHarness, address: string) => {
    const c = await h.consent((await h.port.authUrl(WHO)).url, address);
    return (await h.port.exchange(c.code, c.state)).tokens;
  };
  const run = (name: string, body: (h: MailboxHarness) => Promise<void>) => ({ name, run: async () => { const h = await make(); try { await body(h); } finally { await h.close?.(); } } });
  return [
    run("authUrl: https, code flow, PKCE S256, a state, the least scopes and none that deletes or changes mail", async (h) => {
      const u = new URL((await h.port.authUrl(WHO)).url), q = u.searchParams, scopes = (q.get("scope") ?? "").split(" ");
      expect(u.protocol === "https:" && q.get("response_type") === "code", "https and the code flow", u.href);
      expect(q.get("code_challenge_method") === "S256" && (q.get("code_challenge") ?? "").length >= 43, "PKCE S256", u.href);
      expect((q.get("state") ?? "").length > 0, "a state", u.href);
      expect(MAILBOX_SCOPES[h.port.provider].every((s) => scopes.includes(s)) && !scopes.some((s) => FORBIDDEN_SCOPE.test(s)), "the least scopes, none that deletes", scopes);
    }),
    run("exchange: the firm, person and role come back from the state", async (h) => {
      for (const kind of ["FIRM", "PERSONAL"] as const) {
        const c = await h.consent((await h.port.authUrl({ ...WHO, kind })).url, "one@firm.example");
        const g = await h.port.exchange(c.code, c.state);
        expect(g.firm_id === FIRM && g.staff_id === STAFF && g.kind === kind && g.provider === h.port.provider, `who: ${kind}`, { firm: g.firm_id, staff: g.staff_id, kind: g.kind });
        expect(g.tokens.access_token && g.tokens.refresh_token && Date.parse(g.tokens.expires_at) > 0, "tokens and an expiry", Object.keys(g.tokens));
      }
    }),
    run("exchange: a state used once is STATE_INVALID the second time (replay), and nothing is given", async (h) => {
      const c = await h.consent((await h.port.authUrl(WHO)).url, "one@firm.example");
      await h.port.exchange(c.code, c.state);
      await expectRefused(() => h.port.exchange(c.code, c.state), "a replayed state", code("STATE_INVALID"));
    }),
    run("exchange: a forged or changed state is STATE_INVALID", async (h) => {
      const c = await h.consent((await h.port.authUrl(WHO)).url, "one@firm.example");
      const changed = c.state.slice(0, -2) + (c.state.endsWith("AA") ? "BB" : "AA");
      await expectRefused(() => h.port.exchange(c.code, changed), "a changed state", code("STATE_INVALID"));
      await expectRefused(() => h.port.exchange(c.code, "made-up-state"), "a made-up state", code("STATE_INVALID"));
    }),
    run("exchange: a code the provider refuses is CODE_REFUSED", async (h) => {
      const url = (await h.port.authUrl(WHO)).url, c = await h.consent(url, "one@firm.example");
      await expectRefused(() => h.port.exchange(`${c.code}-not-given`, c.state), "a code the provider never gave", code("CODE_REFUSED"));
    }),
    run("probe: names the mailbox that consented, with a digits-only cursor", async (h) => {
      const p = await h.port.probe({ tokens: await connect(h, "info@firm.example") });
      expect(p.address === "info@firm.example" && /^[0-9]+$/.test(p.cursor), "the address and cursor", p);
    }),
    run("a refused access token is refreshed once and the caller told; the call then works", async (h) => {
      const t = await connect(h, "info@firm.example");
      await h.expire(t.access_token);
      let told: MailboxTokens | null = null;
      const conn: MailboxConn = { tokens: t, onTokens: (n) => { told = n; } };
      const p = await h.port.probe(conn);
      expect(p.address === "info@firm.example", "the call worked after a refresh", p);
      expect(told !== null && (told as MailboxTokens).access_token !== t.access_token, "onTokens got the new access token");
    }),
    run("refresh: new tokens work; a revoked refresh token is REVOKED", async (h) => {
      const t = await connect(h, "info@firm.example");
      const n = await h.port.refresh(t);
      expect((await h.port.probe({ tokens: n })).address === "info@firm.example", "the refreshed token works");
      await h.port.revoke(n);
      await expectRefused(() => h.port.refresh(n), "a revoked refresh token", code("REVOKED"));
    }),
    run("revoke: a live grant answers true (confirmed); the tokens stop working (REVOKED on the next call); revoking again is fine", async (h) => {
      const t = await connect(h, "info@firm.example");
      expect((await h.port.revoke(t)) === true, "revoking a live grant is confirmed");
      await expectRefused(() => h.port.probe({ tokens: t }), "a call after revoke", code("REVOKED"));
      await h.port.revoke(t);
    }),
    run("listChanges and fetchMessage: a new message since the cursor, once; an unknown id is NOT_FOUND", async (h) => {
      const t = await connect(h, "info@firm.example");
      const start = (await h.port.probe({ tokens: t })).cursor;
      const id = await h.deliver("info@firm.example", "Your documents");
      const ch = await h.port.listChanges({ tokens: t }, start);
      expect(ch.message_ids.includes(id), "the new message is listed", ch);
      const again = await h.port.listChanges({ tokens: t }, ch.cursor);
      expect(!again.message_ids.includes(id), "listed once: the next cursor is past it", again);
      const m = await h.port.fetchMessage({ tokens: t }, id);
      expect(m.provider_message_id === id && m.subject === "Your documents" && m.to.includes("info@firm.example"), "its headers", m);
      await expectRefused(() => h.port.fetchMessage({ tokens: t }, "no-such-message-1"), "an unknown id", code("NOT_FOUND"));
    }),
    run("listChanges: more than 100 new messages come back over several calls, each id once, none skipped", async (h) => {
      const t = await connect(h, "info@firm.example");
      let cursor = (await h.port.probe({ tokens: t })).cursor;
      const sent = new Set<string>();
      for (let i = 0; i < 120; i++) sent.add(await h.deliver("info@firm.example", `Sample ${i}`));
      const got: string[] = [];
      for (let i = 0; i < 10; i++) { const ch = await h.port.listChanges({ tokens: t }, cursor); expect(ch.message_ids.length <= 100, "at most 100 a call", ch.message_ids.length); got.push(...ch.message_ids); cursor = ch.cursor; if (!ch.message_ids.length) break; }
      expect(got.length === 120 && new Set(got).size === 120 && [...sent].every((x) => got.includes(x)), "all 120, once each", { got: got.length, unique: new Set(got).size });
    }),
    run("send: as the mailbox, the provider's id back", async (h) => {
      const t = await connect(h, "info@firm.example");
      const r = await h.port.send({ tokens: t }, { to: ["client-a@sample.example"], subject: "Hello", text: "Sample text." });
      expect(typeof r.provider_message_id === "string" && r.provider_message_id.length > 0, "an id", r);
    }),
  ];
});
