// CP1-PORTAL-TODO (R1.62, CR-653; CP-1-20, CP-1-30, CP-1-35): the signed-in client's open to-dos across their own cases,
// for the portal's Home. Nothing stored: one case's to-dos are CP1-STILLNEEDED's family list (StillNeededRead.forReader,
// the same read as GET /api/portal/cases/:id/still-needed), each document item with its line's due date (AG9-REQUEST,
// CaseChecklists.peopleLines). Both are called through their public methods only.
//   GET /api/portal/todos      every open own case whose portal switch is on (CP1-PORTAL-SWITCH: the case's own value, else
//                              the firm default); earliest due first, undated last; then case number, then the list's order.
//   GET /api/portal/todos/:id  one to-do; the id is `<caseId>~<item id>`. Another client's, another firm's, a case whose
//                              portal is off, an item no longer open or a malformed id are the portal's one 404.
// A to-do opens its case's page in the portal, where the same item is listed (no new flow). CP1-PORTAL-Q: a "To answer"
// to-do carries `door: "questions"`, its part of the case's family-link questionnaire through the portal's own door
// (portal-questionnaire.ts; no link minted, emailed or superseded). The signing and pay doors, and agreement and payment
// to-dos, were rows of their own (Lead 12 on #6627 Q1 (b); Lead 18 on #6716): CP1-PORTAL-PAY and CP1-PORTAL-SIGN, below.
// CP1-PORTAL-PAY (R1.62, R1.57; CP-1-20, CP-1-60, MS-D6(3), MS-D22(1), AG10-D4): a "To pay" to-do per invoice the client
// can pay now on the case (client money's CardPay.clientDue, its public interface: billed to the client's own person, on
// this case, issued, not a deposit, something due), with the amount due and the invoice's due date; `door: "pay"`.
//   POST /api/portal/todos/:id/pay  the portal's pay link for that to-do's invoice (CardPay.clientLink: a fresh token, its
//                                   hash stored beside the emailed link's, so that link keeps working; one audit line as the
//                                   client); answers the same no-login pay page's path. Any other id is the one 404.
// CP1-PORTAL-SIGN (R1.62, R1.55; CP-1-53, CP1-D4, AG05-D1): a "To sign" to-do per open agreement the client signs on the
// case (front-office signing's PortalSigning.todosOf, its public interface); `door: "sign"`, id `<caseId>~sign:<request>`.
// Home opens it through signing's own POST /api/portal/cases/:id/agreements/:requestId/link (no door of its own here).
// With no signing feature bound there are no agreement to-dos. No due date: a request's expiry is not a day the firm set.
// No staff key is asked and no saved card is charged; the pay page is CP1-MONEY-DOOR's. With no card feature bound (an app
// of this feature alone) there are no payment to-dos.
import { Controller, Get, Header, HttpCode, Inject, Injectable, Optional, Param, Post, Req } from "@nestjs/common";
import { PAY_ITEM, SIGN_ITEM, TODO_SEP, TODO_STATUS, todoOrder, type PortalTodo, type TodoStatus } from "../../contracts/portal-todos.ts";
import { CardPay } from "./client-money/card/pay.ts";
import { CaseChecklists } from "./case-checklist.ts";
import { PortalSigning } from "./front-office/signing/portal.ts";
import { notInFirm } from "./platform/firm-scope.ts";
import { problem } from "./platform/identity/keys.ts";
import { PortalClient, clientActorWord, clientOf, type ClientContext } from "./platform/client-identity/keys.ts";
import { ClientIdentity } from "./platform/client-identity/service.ts";
import { Db } from "./core.ts";
import { portalOn } from "./platform/client-identity/portal-switch.ts";
import { Runtime } from "./runtime.ts";
import { StillNeededRead } from "./still-needed.ts";

const SEP = TODO_SEP;
/** Break m2 (#7188): each Pay issues a token and writes an audit line, so a client account gets PAY_PER_MINUTE issues of
 *  one to-do a minute (Sample, as the pay door's own per-token limit), then 429 with nothing written. In this process. */
const PAY_WINDOW_MS = 60_000, PAY_PER_MINUTE = 10, PAY_MAX_KEYS = 50_000, payHits = new Map<string, number[]>();
function payAllowedNow(key: string, now = Date.now()): boolean {
  if (payHits.size > PAY_MAX_KEYS) for (const [k, v] of payHits) if (!v.some((t) => now - t < PAY_WINDOW_MS)) payHits.delete(k);
  const list = (payHits.get(key) ?? []).filter((t) => now - t < PAY_WINDOW_MS), ok = list.length < PAY_PER_MINUTE;
  if (ok) list.push(now);
  payHits.set(key, list);
  return ok;
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class PortalTodos {
  constructor(@Inject(Db) private readonly db: Db, @Inject(ClientIdentity) private readonly id: ClientIdentity, @Inject(Runtime) private readonly r: Runtime,
    @Inject(StillNeededRead) private readonly read: StillNeededRead, @Inject(CaseChecklists) private readonly checklists: CaseChecklists,
    @Optional() @Inject(CardPay) private readonly pay?: CardPay, @Optional() @Inject(PortalSigning) private readonly signing?: PortalSigning) {}

  /** Every open to-do on the client's open cases whose portal is on, in due order. */
  async list(c: ClientContext): Promise<{ todos: PortalTodo[] }> {
    // The cases list is already the client's own (review N2: no second read of each case); each one's switch is read once.
    const open = (await this.id.cases(c)).filter((k) => k.open);
    const all = (await Promise.all(open.map(async (k) => this.ofCase(c, { ...k, portalOn: await portalOn(this.db, c.firmId, k.caseId) })))).flat();
    const order = new Map(all.map((t, n) => [t.id, n]));
    return { todos: [...all].sort((a, b) => todoOrder(a, b, order)) };
  }

  /** One to-do of the client's own; anything else is the one 404. */
  async one(c: ClientContext, todoId: string): Promise<PortalTodo> {
    const at = todoId.indexOf(SEP), caseId = at > 0 ? todoId.slice(0, at) : "";
    if (!UUID.test(caseId)) return notInFirm("to-do");
    const found = (await this.ofCase(c, await this.id.case(c, caseId))).find((t) => t.id === `${caseId.toLowerCase()}${todoId.slice(at)}`);
    return found ?? notInFirm("to-do");
  }

  /** One own case's to-dos (the case already read as the client's own: another client's case is the one 404 there); none
   *  while its portal is off or once it is closed. */
  private async ofCase(c: ClientContext, k: { caseId: string; caseNumber: string; title: string; open: boolean; portalOn: boolean }): Promise<PortalTodo[]> {
    if (!k.portalOn || !k.open) return [];
    const reached = await this.r.reachByLink(k.caseId);
    const [needed, people, due, toSign] = await Promise.all([this.read.forReader(reached, null), this.checklists.peopleLines(reached), this.pay ? this.pay.clientDue(c.firmId, c.personId, [k.caseId]) : [],
      this.signing ? this.signing.todosOf(c, k.caseId) : []]);
    const signs = toSign.map((a): PortalTodo => ({
      id: `${k.caseId}${SEP}${SIGN_ITEM}${a.requestId}`, caseId: k.caseId, caseNumber: k.caseNumber, caseTitle: k.title, kind: "agreement", title: a.title, person: "",
      dueOn: null, status: "to_sign", statusWords: TODO_STATUS.to_sign, reason: null, door: "sign",
    }));
    const pays = due.map((d): PortalTodo => ({
      id: `${k.caseId}${SEP}${PAY_ITEM}${d.invoiceId}`, caseId: k.caseId, caseNumber: k.caseNumber, caseTitle: k.title, kind: "payment", title: `Invoice ${d.number}`, person: "",
      dueOn: d.dueDate, status: "to_pay", statusWords: TODO_STATUS.to_pay, reason: null, door: "pay", amountDueMinor: d.amountDueMinor, currency: d.currency,
    }));
    const dueOn = new Map(people.flatMap((p) => p.lines.map((l) => [l.id, l.due_on ?? null] as const)));
    return [...pays, ...signs, ...needed.items.map((i): PortalTodo => {
      const status: TodoStatus = i.kind === "answer" ? "to_answer" : i.note !== null ? "sent_back" : "to_send";
      return {
        id: `${k.caseId}${SEP}${i.id}`, caseId: k.caseId, caseNumber: k.caseNumber, caseTitle: k.title, kind: i.kind, title: i.label, person: i.person.label,
        dueOn: i.opens.kind === "document" ? dueOn.get(i.opens.line_id) ?? null : null, status, statusWords: TODO_STATUS[status], reason: status === "sent_back" ? i.note : null,
        ...(status === "to_answer" ? { door: "questions" as const } : {}),
      };
    })];
  }

  /** CP1-PORTAL-PAY: the pay page for one of the client's own payment to-dos (read again now, so a paid, credited or
   *  switched-off one is the one 404), through client money's client-scoped issue. */
  async payLink(c: ClientContext, todoId: string): Promise<{ path: string; number: string; amountDueMinor: number; currency: "CAD" | "USD" }> {
    const t = await this.one(c, todoId);
    if (t.door !== "pay" || !this.pay) return notInFirm("to-do");
    if (!payAllowedNow(`${c.accountId}|${t.id}`)) return problem(429, "Too many tries", "Too many tries just now. Wait a minute and try again.", { code: "TOO_MANY_REQUESTS" });
    const invoiceId = t.id.slice(t.id.indexOf(SEP) + SEP.length + PAY_ITEM.length);
    try {
      const l = await this.pay.clientLink(c.firmId, c.personId, t.caseId, invoiceId, clientActorWord(c.personId));
      return { path: l.path, number: l.number, amountDueMinor: l.amountDueMinor, currency: l.currency };
    } catch (e) {
      if ((e as { getStatus?: () => number })?.getStatus?.() === 404) return notInFirm("to-do");   // paid or changed since the read: the one 404
      throw e;
    }
  }
}

@Controller("api/portal/todos")
export class PortalTodosController {
  constructor(@Inject(PortalTodos) private readonly todos: PortalTodos) {}
  @Get() @Header("Cache-Control", "no-store") @PortalClient("the client's open to-dos on their own cases whose portal is on")
  list(@Req() req: { portalClient?: ClientContext }) { return this.todos.list(clientOf(req)); }
  @Get(":id") @Header("Cache-Control", "no-store") @PortalClient("one of the client's own open to-dos; any other id is the one 404")
  one(@Req() req: { portalClient?: ClientContext }, @Param("id") id: string) { return this.todos.one(clientOf(req), id); }
  @Post(":id/pay") @HttpCode(200) @Header("Cache-Control", "no-store") @PortalClient("the no-login pay page for one of the client's own payment to-dos; any other id is the one 404")
  payLink(@Req() req: { portalClient?: ClientContext }, @Param("id") id: string) { return this.todos.payLink(clientOf(req), id); }
}
