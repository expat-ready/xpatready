// FO-6jb (R1.54, QA-879; Lead 32's relay ruling of 6 Dec, qa report 2026-12-06-capability-r154-boldsign.md): the webhook
// leg for a copy BoldSign cannot reach (a GitHub runner has no public URL). On Lead 32's three conditions:
//   1. the signed PDF and the audit file are fetched by the app's own adapter from BoldSign's real sandbox API; the relay
//      never makes or carries a file;
//   2. the relay carries only the events BoldSign reports for that envelope: it reads the envelope's real state
//      (GET /v1/document/properties, one call) and sends "Signed" once for each signer BoldSign reports Completed and
//      "Completed" once when the envelope is, signed with the copy's own per-run webhook secret in BoldSign's format
//      (x-boldsign-signature: t=<unix s>,s0=<HMAC-SHA256 of "<t>.<body>">, as adapters/boldsign.ts verifies);
//   3. the webhook leg is a stand-in (the live webhook proof is a staging item, not a part of R1.54).
// Budget (review I1 on FO-6jb): BoldSign's sandbox allows about 50 calls an hour and the app itself makes about 22 a walk
// (qa's count), so the relay's own envelope reads are counted and capped (`budget`, default 20); past it a read throws
// RelayBudgetSpent, in words, and nothing more is called. The clean-up's reads and revokes (`revokeIfOpen`) are not
// capped: withdrawing an open envelope matters more than the hour's count, and there are at most two.
// Every call has a time limit (`timeoutMs`, default 30 s, the adapter's CALL_MS; Copilot on #5316): a call that does
// not answer in time fails in words (a read answers null, a delivery counts as refused), so the walk's own deadline holds.
// Each event is delivered once: a 2xx marks it; any other answer leaves it for the next `poll()`. Neither secret is ever
// printed or returned; `log` gets statuses only. The Canada-region base only (P-561 (1)), the adapter's.
// Test: tests/check_boldsign_relay.ts (a recorded vendor, no network).
import { createHmac, randomUUID } from "node:crypto";

export const BOLDSIGN_API = "https://api-ca.boldsign.com";
type Fetch = (url: string, init: RequestInit) => Promise<Response>;
type Signer = { id?: string | null; signerEmail?: string; status?: string };
export type RelayOptions = { apiKey: string; hookSecret: string; hookUrl: string; fetchFn?: Fetch; log?: (line: string) => void; now?: () => Date; budget?: number; timeoutMs?: number };
export class RelayBudgetSpent extends Error {
  constructor(budget: number) { super(`relay: the vendor-call budget (${budget} envelope reads this walk) is spent; nothing more is called (BoldSign's sandbox allows about 50 calls an hour)`); }
}

/** BoldSign's webhook signature header for `body` at unix second `t` (WebhookUtility's format). */
export const hookSignature = (secret: string, t: number, body: string) => `t=${t},s0=${createHmac("sha256", secret).update(`${t}.`).update(body).digest("hex")}`;

/** Re-review N1: JSON may write "/" as "\/" and "&" as "\u0026"; read them as the characters before looking for links (still valid JSON). */
const unescapeLinks = (text: string) => text.replace(/\\\//g, "/").replace(/\\u0026/gi, "&");
/** Lead 36 on #5316: a signing link is a bearer link (whoever holds it can sign, for its 10 minutes), and a walk's log is
 *  public. Every URL in a log line becomes its origin and "/…": no path, no query. j_54 passes every step's detail through it. */
export const hideLinks = (text: string) => unescapeLinks(text).replace(/\bhttps?:\/\/[^\s"'<>\\]+/gi, (u) => { try { return `${new URL(u).origin}/…`; } catch { return "[a link]"; } });
/** True when a line still holds a signing link: a URL with "sign" in it and a token-like part (16 or more letters, digits,
 *  - or _) after a /, ?, = or &. */
export const holdsSigningLink = (line: string) => /https?:\/\/[^\s"'<>\\]*sign[^\s"'<>\\]*[/?=&][A-Za-z0-9_-]{16,}/i.test(unescapeLinks(line)) || /https?:\/\/[^\s"'<>\\]*sign[^\s"'<>\\]*[/?=&][A-Za-z0-9_-]{16,}/i.test(line);

const ok2xx = (status: number) => status >= 200 && status < 300;   // 0: no answer in time

export class BoldSignRelay {
  /** Delivered events, by "<documentId>|Signed|<signerEmail>" or "<documentId>|Completed". */
  readonly delivered = new Set<string>();
  /** BoldSign calls the relay made (envelope reads, revokes). */
  calls = 0;
  private readonly f: Fetch;
  constructor(private readonly o: RelayOptions) { this.f = o.fetchFn ?? ((u, i) => fetch(u, i)); }
  /** One call with its time limit; null (said in the log) when it fails or does not answer in time. */
  private async call(what: string, url: string, init: RequestInit): Promise<Response | null> {
    const ms = this.o.timeoutMs ?? 30_000;
    try { return await this.f(url, { ...init, redirect: "error", signal: AbortSignal.timeout(ms) }); }
    catch (e) { this.o.log?.(`relay: ${what} ${(e as Error).name === "TimeoutError" ? `did not answer within ${ms / 1000} s` : "failed"}`); return null; }
  }

  /** The envelope's real state from the sandbox (status and signers), or null when BoldSign does not answer 200. */
  async state(documentId: string, o: { cleanup?: boolean } = {}): Promise<{ status: string; signers: Signer[] } | null> {
    const budget = this.o.budget ?? 20;
    if (!o.cleanup && this.calls >= budget) throw new RelayBudgetSpent(budget);
    this.calls++;
    const r = await this.call("properties", `${BOLDSIGN_API}/v1/document/properties?documentId=${encodeURIComponent(documentId)}`, { method: "GET", headers: { "X-API-KEY": this.o.apiKey, accept: "application/json" } });
    if (!r) return null;
    if (r.status !== 200) { this.o.log?.(`relay: properties answered ${r.status}`); return null; }
    const p = (await r.json().catch(() => ({}))) as { status?: unknown; signerDetails?: unknown };
    const signers = Array.isArray(p.signerDetails) ? (p.signerDetails as Signer[]).map((s) => ({ id: s.id ?? null, signerEmail: s.signerEmail, status: s.status })) : [];
    return { status: typeof p.status === "string" ? p.status : "", signers };
  }

  private async post(documentId: string, eventType: "Signed" | "Completed", signers: Signer[], actor: string | null): Promise<number> {
    const body = JSON.stringify({ event: { id: `j54-${randomUUID()}`, created: Math.floor((this.o.now?.() ?? new Date()).getTime() / 1000), eventType },
      context: { actor: actor ? { userType: "Signer", id: actor } : null }, data: { object: "document", documentId, signerDetails: signers } });
    const t = Math.floor((this.o.now?.() ?? new Date()).getTime() / 1000);
    const a = await this.call(`${eventType} delivery`, this.o.hookUrl, { method: "POST", headers: { "content-type": "application/json", "x-boldsign-signature": hookSignature(this.o.hookSecret, t, body), "x-boldsign-event": eventType }, body });
    if (!a) return 0;
    this.o.log?.(`relay: ${eventType}${actor ? " (a signer)" : ""} → ${a.status}`);
    return a.status;
  }

  /** One pass: read the envelope, send what BoldSign reports and was not delivered yet. Returns the envelope's status. */
  async poll(documentId: string): Promise<string> {
    const s = await this.state(documentId);
    if (!s) return "";
    for (const x of s.signers) {
      const key = `${documentId}|Signed|${x.signerEmail ?? ""}`;
      if (x.status === "Completed" && x.signerEmail && !this.delivered.has(key) && ok2xx(await this.post(documentId, "Signed", s.signers, x.signerEmail))) this.delivered.add(key);
    }
    const done = `${documentId}|Completed`;
    if (s.status === "Completed" && !this.delivered.has(done) && ok2xx(await this.post(documentId, "Completed", s.signers, null))) this.delivered.add(done);
    return s.status;
  }

  /** Clean-up: withdraws an envelope still in progress (a walk that stopped half way); never one that ended. */
  async revokeIfOpen(documentId: string): Promise<"revoked" | "ended" | "unknown"> {
    const s = await this.state(documentId, { cleanup: true });
    if (!s) return "unknown";
    if (s.status !== "InProgress") return "ended";
    this.calls++;
    const r = await this.call("revoke", `${BOLDSIGN_API}/v1/document/revoke?documentId=${encodeURIComponent(documentId)}`, { method: "POST", headers: { "X-API-KEY": this.o.apiKey, "content-type": "application/json" }, body: JSON.stringify({ message: "Withdrawn by the j_54 walk's clean-up (Sample)." }) });
    if (!r) return "unknown";
    this.o.log?.(`relay: revoke answered ${r.status}`);
    return r.ok ? "revoked" : "unknown";
  }
}
