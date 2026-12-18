// FO-6 part 4c (BACKLOG row FO-6; note product/screens/FO-6-4/note.md rule 11; plan plan-4c.md; Lead 29 on #3490): the
// lane copy's stand-in for the signing vendor's frame, so a copy can be signed end to end on the fake adapter (P-561: no
// vendor call). Not a product screen: the client's page is FO-5s, the vendor's frame FO-6v.
//   * It exists only when PLATFORM_ENVIRONMENT is `local` or `test` (staging: STAGING-STAND-IN-SIGNING, Lead 15, 18 Dec,
//     so the walk can sign a retainer there; choose.ts STAND_IN_ENVIRONMENTS): the feature registers it there only, the
//     start fails if it is registered anywhere else, production above all (`assertStandInPageAllowed`, Lead 29), and every
//     call checks again (the environment and the fake port).
//   * It says on screen that it is a stand-in signing page with no real signature; no vendor is named and it makes no legal
//     claim (Unconfirmed: no counsel). Recording mode may hide the label in a film (P-1047): the film's one line that the
//     firm and people are fictional covers it (P-1019).
//   * The fake's embedded link names it: `/api/public/sign-fake/<document>/<signer>/<nonce>`. The nonce (in the fake's
//     memory, 10 minutes, used once) is the only key, as a vendor's embedded link is (Lead 29, answer 3): the page opens in
//     a browser that holds no door cookie. An unknown, used, expired or malformed one is one 404.
//   * Sign plays the fake's `signed` step and POSTs each webhook call it returns, with its exact bytes and signature, over
//     loopback to this copy's own webhook door `POST /api/hooks/signing/fake` (part 3's door and its bypass use, which is
//     bound to that route only: plan challenge B1). So part 3's order, consent, expiry and evidence rules apply unchanged.
//   * The page shows the document title (escaped) and the signer's side, never a name or an address; no script.
// Every value is Sample. Legal points (what a click on a test page proves): Unconfirmed: no counsel.
import { Controller, Get, HttpCode, Inject, Param, Post, Res } from "@nestjs/common";
import { OpenRead } from "../../core.ts";
import { ConfigRefused, platformConfig } from "../../platform/config/settings.ts";
import { problem } from "../../platform/identity/keys.ts";
import { STAND_IN_ENVIRONMENTS } from "./choose.ts";
import { signingPort } from "./handlers.ts";
import type { FakePageTicket, SigningHookCall } from "./port.ts";

export const STAND_IN_ROUTE = "api/public/sign-fake";
const NOT_WORK = "This test link does not work.";
const RETRIES = 2, RETRY_MS = 200;   // a 409 NOT_YET or CHANGED from the door: the fake never sends again (plan challenge m2)

type Rs = { setHeader(name: string, value: string): unknown; status(code: number): unknown };
type Fake = { pageTicket(d: string, s: string, n: string): FakePageTicket | null; claimTicket(d: string, s: string, n: string): FakePageTicket | null;
  act(firmId: string, d: string, s: string, step: "signed"): Promise<SigningHookCall[]> };

const allowedIn = (env: string | undefined) => env !== undefined && STAND_IN_ENVIRONMENTS.includes(env);
/** PF-24w: PLATFORM_ENVIRONMENT comes from the one loader (config/settings.ts), read once per process, never from
 *  process.env here (STAGING-STAND-IN-SIGNING: on staging this controller is now made, and PF-24w J-15 counts the reads).
 *  Unset (an app of this feature alone, as the tests build) is not allowed. */
let environmentNow = (): string | undefined => {
  try { return platformConfig().environment; }
  catch (e) { if (e instanceof ConfigRefused && e.environment === "unset") return undefined; throw e; }
};
/** Tests only: the environment the page's checks see (the loader keeps its first read for the process). Returns the
 *  previous source so a test can put it back. */
export function useStandInEnvironment(source: () => string | undefined): () => string | undefined { const was = environmentNow; environmentNow = source; return was; }
const isAllowedHere = () => allowedIn(environmentNow());
/** Start-up guard (Lead 29 on #3490: fail closed): the stand-in page signs without a signer, so outside a lane copy (`local`)
 *  and staging (`test`) it must never be registered: never in production, never unset. Throws, which stops the start. */
export function assertStandInPageAllowed(controllers: readonly unknown[], env: string | undefined) {
  if (controllers.includes(FakeSigningPageController) && !allowedIn(env)) throw new Error(`FO-6 part 4c: the stand-in signing page is registered with PLATFORM_ENVIRONMENT=${env ?? "(unset)"}; it exists only in ${STAND_IN_ENVIRONMENTS.join(" and ")}`);
}
/** The fake port with its page tickets, only on a local copy or staging; else the one 404 (a request-time check, plan m6). */
function fake(): Fake {
  const p = signingPort() as unknown as Partial<Fake> & { provider: string };
  if (!isAllowedHere() || p.provider !== "FAKE" || typeof p.claimTicket !== "function" || typeof p.pageTicket !== "function") return notWork();
  return p as Fake;
}
const notWork = (): never => problem(404, "Not found", NOT_WORK, { code: "LINK_NOT_WORKING" });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const side = (t: FakePageTicket) => (t.role === "CLIENT" ? "the client" : "the firm");

/** An unknown, used, expired or malformed nonce: the one 404, as a page a person can read (the walk showed raw JSON). */
function gone(res: Rs): string {
  res.status(404);
  return page("This test link does not work", `<p role="alert">${NOT_WORK} It may have been used already or be more than 10 minutes old. Open the signing link again to get a new one.</p>`);
}
function headers(res: Rs) {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'");
}
function page(title: string, body: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Test signing page: a stand-in</title>`
    + `<style>body{font:16px/1.5 system-ui,sans-serif;max-width:40rem;margin:2rem auto;padding:0 1rem;color:#1a1a1a;background:#fff}`
    + `.note{background:#fff4d6;border:1px solid #c99a00;padding:.5rem .75rem;border-radius:4px}button{font:inherit;padding:.5rem 1.5rem;border-radius:4px;border:1px solid #0b4f8a;background:#0b5fa5;color:#fff;cursor:pointer}</style></head>`
    + `<body><main><h1>Test signing page (no real signature)</h1><p class="note" role="note">This is a stand-in signing page for a test copy or staging. It is not a real signature service.</p><h2>${esc(title)}</h2>${body}</main></body></html>`;
}

type Delivered = { ok: true } | { ok: false; final: boolean };
/** POSTs one call to this copy's own webhook door. A "not yet" or "changed at the same time" answer is retried here; a
 *  refusal (applied: false, or a 4xx other than 429) is final; a 429, a 5xx or no answer is not, and the page offers
 *  Try again (4c break m1: one failed delivery must not lock the signer out). A call stored already counts as delivered. */
async function deliver(call: SigningHookCall): Promise<Delivered> {
  const url = `http://127.0.0.1:${process.env.STUDIO_PORT ?? 4400}/api/hooks/signing/fake`;
  let last: Delivered = { ok: false, final: false };
  for (let i = 0; i <= RETRIES; i++) {
    if (i) await new Promise((r) => setTimeout(r, RETRY_MS));
    try {
      const r = await fetch(url, { method: "POST", headers: Object.fromEntries(Object.entries(call.headers).filter((e): e is [string, string] => typeof e[1] === "string")), body: Buffer.from(call.body) });
      const j = await r.json().catch(() => null) as { applied?: boolean; duplicate?: boolean; code?: string } | null;
      if (r.ok) return j?.applied === false && !j.duplicate ? { ok: false, final: true } : { ok: true };
      if (r.status === 409 && /NOT_YET|CHANGED|NOT_READY/.test(String(j?.code))) { last = { ok: false, final: false }; continue; }
      return { ok: false, final: r.status < 500 && r.status !== 429 };
    } catch { last = { ok: false, final: false }; }
  }
  return last;
}

/** Calls the fake made but the door did not take yet, by nonce (10 minutes): Try again sends them, never a second signature. */
const pending = new Map<string, { ticket: FakePageTicket; calls: SigningHookCall[]; expiresAt: number }>();
const PENDING_MS = 10 * 60_000;
function takePending(doc: string, signer: string, nonce: string) {
  const now = Date.now();
  for (const [k, v] of pending) if (v.expiresAt <= now) pending.delete(k);
  const p = typeof nonce === "string" ? pending.get(nonce) : undefined;
  if (!p || p.ticket.providerDocumentId !== String(doc) || p.ticket.signerId !== String(signer)) return null;
  return p;
}
const tryAgain = (title: string) => page(title, `<p role="alert">The signature was not recorded yet. Wait a moment and try again.</p><form method="post"><button type="submit">Try again</button></form>`);
const refused = (title: string) => page(title, `<p role="alert">This agreement can no longer be signed here. Ask the firm for the latest agreement.</p>`);

@Controller("api/public/sign-fake")   // STAND_IN_ROUTE, written out: QA-53 reads the path from the decorator
export class FakeSigningPageController {
  /** 4c break m3: the start fails however the page is registered outside local and staging (Nest makes controllers at start). */
  constructor() { assertStandInPageAllowed([FakeSigningPageController], environmentNow()); }

  @OpenRead("the copy's stand-in for the signing vendor's frame on the fake adapter, local copies and staging only (never production), its nonce the key, FO-6 part 4c") @Get(":doc/:signer/:nonce")   // QA-53 REVIEWED
  show(@Param("doc") doc: string, @Param("signer") signer: string, @Param("nonce") nonce: string, @Res({ passthrough: true }) res: Rs) {
    headers(res);
    const f = fake(), p = takePending(doc, signer, nonce);
    if (p) return tryAgain(p.ticket.title);
    const t = f.pageTicket(doc, signer, nonce);
    if (!t) return gone(res);
    return page(t.title, `<p>You are signing as ${side(t)}.</p><form method="post"><button type="submit">Sign</button></form>`);
  }

  @Post(":doc/:signer/:nonce") @HttpCode(200)
  async sign(@Param("doc") doc: string, @Param("signer") signer: string, @Param("nonce") nonce: string, @Res({ passthrough: true }) res: Rs) {
    headers(res);
    const f = fake();
    // The nonce is taken before anything is sent, so two Signs at once give one signature (a deliberate change from the
    // plan's "used up after a 2xx": review m1); calls not yet delivered stay under it for Try again (break m1).
    let ticket: FakePageTicket, calls: SigningHookCall[];
    const p = takePending(doc, signer, nonce);
    if (p) { pending.delete(nonce); ticket = p.ticket; calls = p.calls; } else {
      const t = f.claimTicket(doc, signer, nonce);
      if (!t) return gone(res);
      ticket = t;
      try { calls = await f.act(t.firmId, t.providerDocumentId, t.signerId, "signed"); } catch { res.status(409); return refused(t.title); }
    }
    for (let i = 0; i < calls.length; i++) {
      const d = await deliver(calls[i]);
      if (d.ok) continue;
      res.status(409);
      if (d.final) return refused(ticket.title);
      pending.set(nonce, { ticket, calls: calls.slice(i), expiresAt: Date.now() + PENDING_MS });
      return tryAgain(ticket.title);
    }
    return page(ticket.title, `<p role="status">Signed. You can close this page.</p>`);
  }
}
