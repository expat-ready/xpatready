// CP1-STILLNEEDED (R1.101, CR-651; CP1-D9): one read of what a client still has to give, from the case's existing statuses
// (engine/runtime/still-needed.ts), nothing stored. Three doors read the same record the same way:
//   GET /api/link/still-needed             a person's own link (LinkOnlyGuard, its own session, after "Read this first"):
//                                          the case's client (the principal) reads the family's list; any other adult
//                                          reads only their own items.
//   GET /api/portal/cases/:id/still-needed the signed-in client, on one of their own cases (any other id is the portal's
//                                          one 404): the family's list.
//   GET /api/runtime/cases/:id/still-needed the family link (the case's client, the simulated client login) and the case's
//                                          staff: the family's list.
// The family's list: every person's missing answers (the client's questionnaire: a private adult's parts are already left
// out, C6.16 BR-7) and open document lines, except a private adult, who is a count only; a minor's items are the
// family's. An own link: that adult's own parts (their relatives' too, B128) and lines, never the application's shared
// part (read-only there). Completing an item is the existing door's work (an answer, an upload): the item leaves on the
// next read, on both doors, because both read the same statuses.
import { Controller, Get, Header, Headers, HttpException, Inject, Injectable, Param, Req, UseGuards } from "@nestjs/common";
import { isClientUpload, stillNeeded, type NeedPerson, type NeedSection } from "../../engine/runtime/still-needed.ts";
import { caseView } from "../../engine/runtime/case.ts";
import { ownerOf } from "../../engine/runtime/privacy.ts";
import type { StillNeeded } from "../../contracts/still-needed.ts";
import { CaseChecklists } from "./case-checklist.ts";
import { actorOf, CaseRead, Db, OpenRead, RUNTIME_ACTORS } from "./core.ts";
import { familyAct, logClientAct } from "./front-office/activity/client-acts.ts";
import { LinkOnlyGuard, PersonLinks } from "./person-link.ts";
import { READ_FIRST } from "./documents/client-link-door.ts";
import { Runtime, type Reached } from "./runtime.ts";
import { PortalClient, clientOf, type ClientContext } from "./platform/client-identity/keys.ts";
import { ClientIdentity } from "./platform/client-identity/service.ts";

/** The simulated client logins (duty "answer"): their uploads are the client's own. */
const CLIENT_PERSONAS = new Set<string>(RUNTIME_ACTORS.filter((a) => (a.duties as readonly string[]).includes("answer")).map((a) => a.id));
const byClient = (by: string) => isClientUpload(by, CLIENT_PERSONAS);

@Injectable()
export class StillNeededRead {
  constructor(@Inject(Runtime) private readonly r: Runtime, @Inject(CaseChecklists) private readonly checklists: CaseChecklists) {}

  /** The list for `reader`: the case's client person reads the family's; anyone else their own. */
  async forReader(c: Reached, reader: string | null): Promise<StillNeeded> {
    const client = this.r.clientSubjectOf(c);
    const family = reader === null || reader === client;
    const caseSubject = c.participants.find((p) => p.role === "case")?.subjectId;
    const labels = new Map(c.participants.map((p) => [p.subjectId, p.subject.label]));
    const labelOf = (s: string) => (s === caseSubject ? "Your application" : labels.get(s) ?? "");
    const people = await this.checklists.peopleLines(c);
    const need = (subjects: (s: string) => boolean): NeedPerson[] => people.filter((p) => subjects(p.subject)).map((p) => ({ subject: p.subject, label: p.label,
      lines: p.lines.map((l) => ({ id: l.id, label: l.label, state: l.state, state_reason: l.state_reason, documents: l.documents.map((d) => ({ current: d.current, uploaded_by: d.uploaded_by, uploaded_at: d.uploaded_at })) })) }));
    const cut = (sections: NeedSection[], keep: (owner: string) => boolean) => sections.filter((s) => keep(ownerOf(s.subjectId)) && s.missing.length);
    if (!family) {
      const own = reader!;
      const v = await this.r.linkView(c, own);
      return stillNeeded({ scope: "own", labelOf, byClient, shownSections: cut(v.sections as NeedSection[], (o) => o === own), shownPeople: need((s) => s === own), hidden: [] });
    }
    const hidden = c.participants.filter((p) => this.r.hiddenFromClient(c, p.subjectId)).map((p) => p.subjectId);
    const shown = (s: string) => !hidden.includes(s);
    const v = await this.r.clientView(c);
    let full: NeedSection[] = [];
    if (hidden.length) {
      const st = await this.r.state(c);
      full = caseView(this.r.snapshotOf(c), this.r.peopleOf(c), st.answers, st.rows, "sqr", new Date(), st.groups, { background: this.r.backgroundOf(c) }).sections as NeedSection[];
    }
    return stillNeeded({ scope: "family", labelOf, byClient, shownSections: cut(v.view.sections as NeedSection[], shown), shownPeople: need(shown),
      hidden: hidden.map((h) => ({ label: labels.get(h) ?? "", sections: cut(full, (o) => o === h), people: need((s) => s === h) })) });
  }
}

@OpenRead("CP1-STILLNEEDED: a person's own Still needed list through their own link: its own guard and session (LinkOnlyGuard, PersonLinks.signed)")
@UseGuards(LinkOnlyGuard)
@Controller("api/link/still-needed")
export class LinkStillNeededController {
  constructor(@Inject(PersonLinks) private readonly links: PersonLinks, @Inject(Runtime) private readonly r: Runtime, @Inject(StillNeededRead) private readonly read: StillNeededRead) {}
  @Get()
  async mine(@Headers("authorization") auth?: string) {
    const { link } = await this.links.signed(auth);
    if (!link.consentedAt) throw new HttpException({ title: "Read this first", status: 403, detail: READ_FIRST.replace(" Nothing was stored.", "") }, 403);
    return this.read.forReader(await this.r.reachByLink(link.caseId), link.subjectId);
  }
}

@Controller("api/portal/cases")
export class PortalStillNeededController {
  constructor(@Inject(ClientIdentity) private readonly id: ClientIdentity, @Inject(Runtime) private readonly r: Runtime, @Inject(StillNeededRead) private readonly read: StillNeededRead) {}
  // The case is checked as the client's own first (ClientIdentity.case: any other id is the one 404), then read as its family.
  @Get(":id/still-needed") @Header("Cache-Control", "no-store") @PortalClient("the Still needed list of one of a client's own cases; any other id is the one 404")
  async family(@Req() req: { portalClient?: ClientContext }, @Param("id") id: string) {
    const own = await this.id.case(clientOf(req), id);
    return this.read.forReader(await this.r.reachByLink(own.caseId), null);
  }
}

@CaseRead()
@Controller("api/runtime/cases")
export class CaseStillNeededController {
  constructor(@Inject(Runtime) private readonly r: Runtime, @Inject(StillNeededRead) private readonly read: StillNeededRead, @Inject(Db) private readonly db: Db) {}
  // The family link: the case's own client (or its staff) reach it as they reach the questionnaire; anyone else is refused there.
  // CP1-ACTIVITY: the client's documents list on their family link (this read), once answered, leaves one VIEW_DOCUMENT act.
  @Get(":id/still-needed") async family(@Headers("x-actor") a: string | undefined, @Param("id") id: string) {
    const who = actorOf(a), out = await this.read.forReader(await this.r.reach(who, id, "read"), null);
    const act = familyAct(this.db, who, { caseId: id }, "VIEW_DOCUMENT");
    if (act) logClientAct(this.db, act, "VIEW_DOCUMENT", "family-link");
    return out;
  }
}
