// FO-7c2b part 2 (R1.57, R1.61 j_61 W5; row FO-7c2b in product/design/backlog-drafts-S1-2026-12-02.md; the signing
// stand-in's rule, Lead 29 on #3490): the copy's own stand-in for the processor's hosted payment page, so a lane copy can
// pay an invoice end to end on the fake card rail (no network, no key). Not a product screen: the client's page is the
// processor's own in test and production.
//   * It exists only when PLATFORM_ENVIRONMENT is `local` and the fake rail is bound (cardRail(): no Stripe key or no
//     connected-accounts webhook secret). The feature registers it on `local` only; the start fails if it is registered
//     anywhere else (`assertFakePayPageAllowed`); every request checks again (`local` and the fake bound), else the one 404.
//   * The fake's hosted address names it: `/api/public/fake-rail/pay/<session id>`. The session id (in the fake's memory,
//     a counter plus 96 random bits) is the only key, as the processor's page address is. Unknown, paid, expired or no
//     longer open: the one 404. A hook that does not take the event takes the test card back (undo), so it can be paid again.
//   * "Pay (test card)" and "Decline (test card)" make the fake emit the signed event the processor would send
//     (checkout.session.completed or payment_intent.payment_failed) and POST its exact bytes over loopback to this copy's
//     own `POST /api/hooks/stripe-connect`, the real processor's route; then 303 to the success or cancel address. The
//     page records nothing itself: the hook does, through part 1's recorder. A hook that does not take the event: 502.
//   * The page shows the amount and the invoice's description (escaped); no script, no card field, no name or address.
// Every value is Sample. Legal points (what a click on a test page proves): Unconfirmed: no counsel.
import { Controller, Get, HttpCode, Inject, Param, Post, Req, Res } from "@nestjs/common";
import { OpenRead } from "../../core.ts";
import type { FakeCardRail, FakeHostedPage } from "./rail.ts";
import { CONNECT_HOOK_PATH } from "./routes.ts";

export const FAKE_PAY_ROUTE = "api/public/fake-rail/pay";
/** What the page reads at each request: the environment and the fake rail when it is the server's bound rail (else null). */
export const FAKE_PAY_SOURCE = Symbol.for("client-money.FakePaySource");
export type FakePaySource = () => { environment: string | undefined; fake: FakeCardRail | null };
const NOT_WORK = "This test payment page does not work.";

/** Start-up guard (fail closed, as `assertStandInPageAllowed`): the page pays without a card, so outside `local` it must
 *  never be registered. Throws, which stops the start. */
export function assertFakePayPageAllowed(controllers: readonly unknown[], env: string | undefined) {
  if (controllers.includes(FakePayPageController) && env !== "local") throw new Error(`FO-7c2b part 2: the copy's fake pay page is registered with PLATFORM_ENVIRONMENT=${env ?? "(unset)"}; it exists only in local`);
}

type Rs = { setHeader(name: string, value: string): unknown; status(code: number): unknown; redirect?(status: number, url: string): unknown };
type Rq = { socket?: { localPort?: number } };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const SESSION = /^cs_fake_[0-9]{1,12}r[0-9a-f]{24}$/;   // the copy's ids carry a random part (break M1, m2)
const HOOK_MS = 10_000;   // Sample: how long the page waits for the hook (break n2)
const money = (minor: number, currency: string) => `${currency} ${(minor / 100).toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function headers(res: Rs) {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
}
function page(body: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Test payment page</title>`
    + `<style>body{font:16px/1.5 system-ui,sans-serif;max-width:40rem;margin:2rem auto;padding:0 1rem;color:#1a1a1a;background:#fff}`
    + `.note{background:#fff4d6;border:1px solid #c99a00;padding:.5rem .75rem;border-radius:4px}form{display:inline-block;margin:0 .75rem .75rem 0}`
    + `button{font:inherit;padding:.5rem 1.5rem;border-radius:4px;border:1px solid #0b4f8a;background:#0b5fa5;color:#fff;cursor:pointer}button.second{background:#fff;color:#0b4f8a}</style></head>`
    + `<body><main><h1>Test payment page (no real card)</h1><p class="note">This page stands in for the card processor's payment page on a test copy. No card is charged.</p>${body}</main></body></html>`;
}
/** The one 404, as a short page (review N2: Back or a reload after a payment is a person, not a client; as the signing
 *  stand-in's `gone()`). */
const gone = (res: Rs) => { headers(res); res.status(404); return page(`<p role="alert">${NOT_WORK} It may already be paid, declined or expired. Go back to the invoice's pay link.</p>`); };
const show = (p: FakeHostedPage) => page(`<h2>${esc(p.description)}</h2><p>Amount: <strong>${esc(money(p.amountMinor, p.currency))}</strong></p>`
  + `<form method="post" action="/${FAKE_PAY_ROUTE}/${esc(p.id)}/pay"><button type="submit">Pay (test card)</button></form>`   // absolute: a trailing slash cannot move it (break n1)
  + `<form method="post" action="/${FAKE_PAY_ROUTE}/${esc(p.id)}/decline"><button type="submit" class="second">Decline (test card)</button></form>`);

@Controller("api/public/fake-rail/pay")   // FAKE_PAY_ROUTE, written out: QA-53 reads the path from the decorator
export class FakePayPageController {
  /** As the signing stand-in (4c break m3): the start fails however the page is registered outside local. */
  constructor(@Inject(FAKE_PAY_SOURCE) private readonly source: FakePaySource) { assertFakePayPageAllowed([FakePayPageController], source().environment); }

  /** The fake, only on `local` with the fake rail bound; else the one 404 (checked again at every request). */
  private fake(): FakeCardRail | null {
    const s = this.source();
    return s.environment !== "local" || !s.fake || typeof s.fake.pageEvent !== "function" ? null : s.fake;
  }

  @OpenRead("the copy's stand-in for the card processor's hosted payment page on the fake rail, local only, its session id the key; writes nothing, FO-7c2b part 2") @Get(":id")   // QA-53 REVIEWED
  view(@Param("id") id: string, @Res({ passthrough: true }) res: Rs) {
    const f = this.fake(), p = f && typeof id === "string" && SESSION.test(id) ? f.hostedPage(id) : null;
    if (!p) return gone(res);
    headers(res);
    return show(p);
  }

  @Post(":id/pay") @HttpCode(303)
  pay(@Param("id") id: string, @Req() r: Rq, @Res({ passthrough: true }) res: Rs) { return this.act(id, "pay", r, res); }

  @Post(":id/decline") @HttpCode(303)
  decline(@Param("id") id: string, @Req() r: Rq, @Res({ passthrough: true }) res: Rs) { return this.act(id, "decline", r, res); }

  private async act(id: string, outcome: "pay" | "decline", r: Rq, res: Rs) {
    const f = this.fake(), ev = f && typeof id === "string" && SESSION.test(id) ? f.pageEvent(id, outcome) : null;
    if (!ev) return gone(res);
    // The hook is this server's own route: the port the request came in on, over loopback (never a configured host).
    const port = r.socket?.localPort;
    let delivered = false;
    try {
      const h = await fetch(`http://127.0.0.1:${port}${CONNECT_HOOK_PATH}`, { method: "POST", headers: { "content-type": "application/json", "stripe-signature": ev.signature }, body: ev.body, redirect: "manual", signal: AbortSignal.timeout(HOOK_MS) });
      delivered = h.ok;
    } catch { delivered = false; }
    headers(res);
    if (!delivered) { ev.undo(); res.status(502); return page(`<p role="alert">This copy did not confirm the test payment. Open the invoice's pay link to see whether it was paid, and try again if it was not.</p>`); }
    res.setHeader("Location", ev.back);
    return page(`<p role="status">Done. <a href="${esc(ev.back)}">Continue</a>.</p>`);
  }
}
