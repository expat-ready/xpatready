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
// to-dos, are not here: rows CP1-PORTAL-SIGN and CP1-PORTAL-PAY (Lead 12 on #6627 Q1 (b); Lead 18 on #6716).
import { Controller, Get, Header, Inject, Injectable, Param, Req } from "@nestjs/common";
import { TODO_SEP, TODO_STATUS, todoOrder, type PortalTodo, type TodoStatus } from "../../contracts/portal-todos.ts";
import { CaseChecklists } from "./case-checklist.ts";
import { notInFirm } from "./platform/firm-scope.ts";
import { PortalClient, clientOf, type ClientContext } from "./platform/client-identity/keys.ts";
import { ClientIdentity } from "./platform/client-identity/service.ts";
import { Db } from "./core.ts";
import { portalOn } from "./platform/client-identity/portal-switch.ts";
import { Runtime } from "./runtime.ts";
import { StillNeededRead } from "./still-needed.ts";

const SEP = TODO_SEP;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class PortalTodos {
  constructor(@Inject(Db) private readonly db: Db, @Inject(ClientIdentity) private readonly id: ClientIdentity, @Inject(Runtime) private readonly r: Runtime,
    @Inject(StillNeededRead) private readonly read: StillNeededRead, @Inject(CaseChecklists) private readonly checklists: CaseChecklists) {}

  /** Every open to-do on the client's open cases whose portal is on, in due order. */
  async list(c: ClientContext): Promise<{ todos: PortalTodo[] }> {
    // The cases list is already the client's own (review N2: no second read of each case); each one's switch is read once.
    const open = (await this.id.cases(c)).filter((k) => k.open);
    const all = (await Promise.all(open.map(async (k) => this.ofCase({ ...k, portalOn: await portalOn(this.db, c.firmId, k.caseId) })))).flat();
    const order = new Map(all.map((t, n) => [t.id, n]));
    return { todos: [...all].sort((a, b) => todoOrder(a, b, order)) };
  }

  /** One to-do of the client's own; anything else is the one 404. */
  async one(c: ClientContext, todoId: string): Promise<PortalTodo> {
    const at = todoId.indexOf(SEP), caseId = at > 0 ? todoId.slice(0, at) : "";
    if (!UUID.test(caseId)) return notInFirm("to-do");
    const found = (await this.ofCase(await this.id.case(c, caseId))).find((t) => t.id === `${caseId.toLowerCase()}${todoId.slice(at)}`);
    return found ?? notInFirm("to-do");
  }

  /** One own case's to-dos (the case already read as the client's own: another client's case is the one 404 there); none
   *  while its portal is off or once it is closed. */
  private async ofCase(k: { caseId: string; caseNumber: string; title: string; open: boolean; portalOn: boolean }): Promise<PortalTodo[]> {
    if (!k.portalOn || !k.open) return [];
    const reached = await this.r.reachByLink(k.caseId);
    const [needed, people] = await Promise.all([this.read.forReader(reached, null), this.checklists.peopleLines(reached)]);
    const due = new Map(people.flatMap((p) => p.lines.map((l) => [l.id, l.due_on ?? null] as const)));
    return needed.items.map((i) => {
      const status: TodoStatus = i.kind === "answer" ? "to_answer" : i.note !== null ? "sent_back" : "to_send";
      return {
        id: `${k.caseId}${SEP}${i.id}`, caseId: k.caseId, caseNumber: k.caseNumber, caseTitle: k.title, kind: i.kind, title: i.label, person: i.person.label,
        dueOn: i.opens.kind === "document" ? due.get(i.opens.line_id) ?? null : null, status, statusWords: TODO_STATUS[status], reason: status === "sent_back" ? i.note : null,
        ...(status === "to_answer" ? { door: "questions" as const } : {}),
      };
    });
  }
}

@Controller("api/portal/todos")
export class PortalTodosController {
  constructor(@Inject(PortalTodos) private readonly todos: PortalTodos) {}
  @Get() @Header("Cache-Control", "no-store") @PortalClient("the client's open to-dos on their own cases whose portal is on")
  list(@Req() req: { portalClient?: ClientContext }) { return this.todos.list(clientOf(req)); }
  @Get(":id") @Header("Cache-Control", "no-store") @PortalClient("one of the client's own open to-dos; any other id is the one 404")
  one(@Req() req: { portalClient?: ClientContext }, @Param("id") id: string) { return this.todos.one(clientOf(req), id); }
}
