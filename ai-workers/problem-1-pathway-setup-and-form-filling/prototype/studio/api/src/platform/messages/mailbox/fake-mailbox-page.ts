// PF-19ms (R1.52, PR 1; challenge B1): the copy's own stand-in for an email provider, so a lane copy can connect a
// mailbox, receive an email and see it filed, end to end on MailboxPort's fake (no network, no account, no key). Not a
// product screen: in test and production the consent page and the mailbox are Google's (PF-19mc's Gmail adapter).
//   * It exists only when PLATFORM_ENVIRONMENT is `local` and the server has no Gmail client (features/platform-mailbox.ts
//     binds the fake there only). The feature registers these routes on `local` only; the start fails if they are
//     registered anywhere else (`assertFakeMailboxAllowed`); every request checks again (`local` and the fake bound),
//     else the one 404 (as the calendar's and the card rail's stand-ins, fake-calendar-page.ts, fake-pay-page.ts).
//   * Consent (`GET /api/public/fake-mailbox/consent?state=…`): an address field (Sample) and "Allow (test mailbox)", which
//     makes the fake issue a code for that address and the same state and sends the browser to the app's own callback
//     (the fake's exchange checks both, once; the callback still needs the browser's cookie); "Cancel" sends it back with
//     error=access_denied, and nothing is stored.
//   * Deliver and sync now (`POST /api/platform/fake-mailbox/deliver`, a signed-in staff member): puts one Sample email
//     into one of the caller's own firm's connected mailboxes that the caller may see (their own, or a firm one with the
//     firm-mailbox key), queues that firm's sync now as the real job (PF-14's runner: it runs as the firm, its audit lines
//     are the job's, never the person's), waits until the mailbox's cursor has moved (at most WAIT_MS), and answers
//     what became of the email: filed, unmatched, or not brought in (a personal mailbox's unknown sender, AG-10-69).
//     Another firm's or a colleague's mailbox is the one not-found.
import { Body, Controller, Get, HttpCode, Inject, Post, Query, Req, Res } from "@nestjs/common";
import { z } from "zod";
import { MailboxAddress, type FakeMailbox } from "../../../../../ports/mailbox.ts";
import { OpenRead, type Db } from "../../../core.ts";
import { firmScope, withFirm } from "../../firm-scope.ts";
import { parseInput } from "../../http/input.ts";
import { AnyStaff, problem, staffOf, type StaffContext } from "../../identity/keys.ts";
import { CALLBACK_PATH } from "./routes.ts";
import { FIRM_MAILBOX_KEY } from "./connections.ts";
import type { JobPort } from "../../../../../ports/jobs.ts";
import { SYNC_JOB } from "./sync/sync.ts";

export const FAKE_MAILBOX_ROUTE = "api/public/fake-mailbox";
export const FAKE_MAILBOX_SOURCE = Symbol.for("platform.FakeMailboxSource");
export type FakeMailboxSource = () => { environment: string | undefined; fake: FakeMailbox | null; jobs: JobPort | null; db: Db | null };
/** Sample: how long the door waits for the sync job. */
const WAIT_MS = 20_000;

/** Start-up guard (fail closed): these routes connect and fill a mailbox without a provider, so outside `local` they must
 *  never be registered. Throws, which stops the start. */
export function assertFakeMailboxAllowed(controllers: readonly unknown[], env: string | undefined) {
  if ((controllers.includes(FakeMailboxPageController) || controllers.includes(FakeMailboxDeliverController)) && env !== "local")
    throw new Error(`PF-19ms: the copy's test mailbox is registered with PLATFORM_ENVIRONMENT=${env ?? "(unset)"}; it exists only in local`);
}

type Rs = { setHeader(name: string, value: string): unknown; status(code: number): unknown };
type Rq = AsyncIterable<Buffer | string> & { body?: unknown };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const STATE = /^[A-Za-z0-9_.-]{1,200}$/;
/** PF-28: the stand-in consent page reads only `state` (any other field 422, named). */
const StateQuery = z.strictObject({ state: z.string().max(200).optional() });
/** PF-28: the deliver door's body. `mailboxId` names one of the caller's mailboxes; the rest is the Sample email. */
export const DeliverBody = z.strictObject({
  mailboxId: z.string().uuid(),
  from: MailboxAddress,
  subject: z.string().min(1).max(200).regex(/^[^\r\n]*$/, "one line"),
  text: z.string().max(10_000).default(""),
  inReplyTo: z.string().max(998).regex(/^[^\r\n]*$/, "one line").optional(),
});
/** Sample: the address the consent page offers first. */
const SAMPLE_ADDRESS = "info@firm.example";

function headers(res: Rs) {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
}
function page(title: string, body: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>`
    + `<style>body{font:16px/1.5 system-ui,sans-serif;max-width:40rem;margin:2rem auto;padding:0 1rem;color:#1a1a1a;background:#fff}`
    + `.note{background:#fff4d6;border:1px solid #c99a00;padding:.5rem .75rem;border-radius:4px}form{margin:0 0 .75rem 0}label{display:block;margin:0 0 .5rem 0}`
    + `button{font:inherit;padding:.4rem 1.2rem;border-radius:4px;border:1px solid #0b4f8a;background:#0b5fa5;color:#fff;cursor:pointer}button.second{background:#fff;color:#0b4f8a}`
    + `input{font:inherit;padding:.25rem;width:20rem;max-width:100%}</style></head>`
    + `<body><main><h1>${esc(title)}</h1><p class="note">This page stands in for an email provider on a test copy. No real mailbox is used.</p>${body}</main></body></html>`;
}
const gone = (res: Rs) => { headers(res); res.status(404); return page("Test mailbox", `<p role="alert">This test page does not work on this copy.</p>`); };

/** A form body (application/x-www-form-urlencoded), at most 4 KB (as the calendar stand-in's). */
async function formOf(req: Rq): Promise<URLSearchParams> {
  const parsed = req.body;
  if (parsed && typeof parsed === "object" && !Buffer.isBuffer(parsed)) {
    const out = new URLSearchParams();
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) if (typeof v === "string" && v.length <= 4096) out.set(k, v);
    return out;
  }
  let s = "";
  for await (const c of req) { s += typeof c === "string" ? c : c.toString("utf8"); if (s.length > 4096) return new URLSearchParams(); }
  return new URLSearchParams(s);
}

@Controller("api/public/fake-mailbox")   // FAKE_MAILBOX_ROUTE, written out: QA-53 reads the path from the decorator
export class FakeMailboxPageController {
  constructor(@Inject(FAKE_MAILBOX_SOURCE) private readonly source: FakeMailboxSource) { assertFakeMailboxAllowed([FakeMailboxPageController], source().environment); }
  private fake(): FakeMailbox | null { const s = this.source(); return s.environment === "local" && s.fake ? s.fake : null; }

  @OpenRead("the copy's stand-in for an email provider's consent page, local only, the fake's state the key; writes nothing (PF-19ms)") @Get("consent") consent(@Query() q: unknown, @Res({ passthrough: true }) res: Rs) {
    const { state } = parseInput(StateQuery, q ?? {});
    if (!this.fake() || typeof state !== "string" || !STATE.test(state)) return gone(res);
    headers(res);
    const s = encodeURIComponent(state);
    return page("Test mailbox sign-in", `<p>Expat Ready asks to read your email and send email as you. It cannot delete email or change your settings.</p>`
      + `<form method="post" action="/${FAKE_MAILBOX_ROUTE}/consent/allow?state=${s}"><label for="address">Test mailbox address</label><input id="address" name="address" type="email" required value="${esc(SAMPLE_ADDRESS)}" autocomplete="off">`
      + `<p><button type="submit">Allow (test mailbox)</button></p></form>`
      + `<form method="post" action="/${FAKE_MAILBOX_ROUTE}/consent/cancel?state=${s}"><button type="submit" class="second">Cancel</button></form>`);
  }

  @Post("consent/allow") @HttpCode(303)
  async allow(@Query() q: unknown, @Req() req: Rq, @Res({ passthrough: true }) res: Rs) {
    const { state } = parseInput(StateQuery, q ?? {});
    const f = this.fake();
    if (!f || typeof state !== "string" || !STATE.test(state)) return gone(res);
    const address = MailboxAddress.safeParse(((await formOf(req)).get("address") ?? "").trim().toLowerCase());
    if (!address.success) { headers(res); res.status(422); return page("Test mailbox sign-in", `<p role="alert">Give one email address in lower case. <a href="/${FAKE_MAILBOX_ROUTE}/consent?state=${encodeURIComponent(state)}">Back</a></p>`); }
    const { code } = f.consent(`https://fake-provider.invalid/consent?state=${encodeURIComponent(state)}`, address.data);
    res.setHeader("Location", `${CALLBACK_PATH}?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`);
    headers(res);
    return page("Test mailbox sign-in", `<p role="status">Done.</p>`);
  }

  @Post("consent/cancel") @HttpCode(303)
  cancel(@Query() q: unknown, @Res({ passthrough: true }) res: Rs) {
    const { state } = parseInput(StateQuery, q ?? {});
    if (!this.fake() || typeof state !== "string" || !STATE.test(state)) return gone(res);
    res.setHeader("Location", `${CALLBACK_PATH}?error=access_denied&state=${encodeURIComponent(state)}`);
    headers(res);
    return page("Test mailbox sign-in", `<p role="status">Cancelled.</p>`);
  }
}

@Controller("api/platform/fake-mailbox")
export class FakeMailboxDeliverController {
  constructor(@Inject(FAKE_MAILBOX_SOURCE) private readonly source: FakeMailboxSource) { assertFakeMailboxAllowed([FakeMailboxDeliverController], source().environment); }

  @Post("deliver") @HttpCode(200) @AnyStaff("local test copies only: one of the caller's own mailboxes (their own, or a firm one with agent/integration-mail-receive:manage), checked here")
  async deliver(@Req() r: { platform?: StaffContext }, @Body() b: unknown) {
    const ctx = staffOf(r), s = this.source();
    if (s.environment !== "local" || !s.fake || !s.jobs || !s.db) return problem(404, "Not found", "This test door does not work on this copy.", { code: "NOT_FOUND" });
    const body = parseInput(DeliverBody, b ?? {});
    const firmToo = ctx.keys.includes(FIRM_MAILBOX_KEY), db = s.db, fake = s.fake, jobs = s.jobs;
    const mine = () => withFirm(ctx.firmId, () => db.msgMailbox.findFirst({ where: firmScope(ctx.firmId, { id: body.mailboxId.toLowerCase(), status: "CONNECTED" as const, OR: [{ ownerStaffId: ctx.staffId }, ...(firmToo ? [{ ownerStaffId: null }] : [])] }), select: { id: true, address: true, syncCursor: true } }));
    const box = await mine();
    if (!box) return problem(404, "Not found", "No such connected mailbox of yours.", { code: "NOT_FOUND" });
    const id = fake.deliver({ rfc_message_id: `<fake-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}@test.invalid>`, in_reply_to: body.inReplyTo ?? null, from: body.from, to: [box.address], cc: [], subject: body.subject, sent_at: new Date().toISOString(), text: body.text });
    await jobs.schedule(SYNC_JOB, new Date(), {}, { firmId: ctx.firmId, key: `${SYNC_JOB}:${ctx.firmId.toLowerCase()}:now:${id}` });
    const until = Date.now() + WAIT_MS;
    while (Date.now() < until) {
      await new Promise((res) => setTimeout(res, 250));
      const row = await withFirm(ctx.firmId, () => db.msgEmail.findFirst({ where: firmScope(ctx.firmId, { mailboxId: box.id, providerMessageId: id }), select: { filedKind: true, unmatched: { select: { id: true } } } }));
      if (row) return { delivered: true, outcome: row.filedKind ? "filed" : row.unmatched ? "unmatched" : "stored" };
      if ((await mine())?.syncCursor !== box.syncCursor) return { delivered: true, outcome: "not-brought-in" };
    }
    return problem(504, "Not yet", "The test mailbox's sync did not run in time. Try again.", { code: "SYNC_LATE" });
  }
}
