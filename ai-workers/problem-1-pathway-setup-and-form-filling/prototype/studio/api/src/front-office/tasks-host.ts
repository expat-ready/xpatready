// PF-29d (R1.75 part 2; shape screens/tk-tasks/shape-r175.md p2; AG-13-1, AG-13-67, AG-7-88): the front office's task host
// `fo_person`, registered on the platform's TaskHosts at start-up (as lead-notification-labels.ts registers its labeller).
// A task on a person is made in a context: the lead (LEAD) or the prospect (PROSPECT) it was added from. The reader sees it
// by that record's own rule, the one its list and read use: a lead by common.ts `visibilityOf` + `sees` (an inactive owner
// counting as Unassigned, as leads.ts), a prospect by prospects.ts's (all with "everyone sees all", else their own). Either
// needs agent/prospect:view.own or view.all, and agent/prospect:show (the key the lead and prospect reads ask; review r1 nit 1). No context, a context of another person, or another firm's record: nothing,
// so the task is Restricted to its assignee or maker and absent for everyone else (AG-13-67). The label is the person's
// name and the record's stage and number ("Client A Sample · Lead L-00012"), never an email, phone or note.
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { firmScope } from "../platform/firm-scope.ts";
import type { StaffContext } from "../platform/identity/keys.ts";
import { cutText, refKey, TaskHosts, type HostDb, type HostRef, type HostView } from "../platform/tasks/hosts.ts";
import { sees, visibilityOf } from "./sales/common.ts";

const VIEW_KEYS = ["agent/prospect:view.own", "agent/prospect:view.all"], READ_KEY = "agent/prospect:show";
const TYPE_WORDS = { INDIVIDUAL: "Individual", CORPORATE: "Corporate" } as const;
const NAME_MAX = 150;
/** #4421 carried item: the merge review's depth (a chain of up to 64 merges), was 5. */
const MERGE_MAX = 64;
const nameOf = (p: { givenNames: string | null; familyName: string | null } | undefined) => cutText(p ? [p.givenNames, p.familyName].filter(Boolean).join(" ") || "(no name)" : "(no name)", NAME_MAX);

@Injectable()
export class FrontOfficeTaskHost implements OnModuleInit {
  constructor(@Inject(TaskHosts) private readonly hosts: TaskHosts) {}
  onModuleInit() { this.hosts.register("fo_person", (reader, refs, db) => this.see(reader, refs, db)); }

  /** The person records among `refs` this reader may see now, keyed by refKey, read on `db` (the caller's transaction). */
  async see(reader: StaffContext, refs: HostRef[], db: HostDb): Promise<Map<string, HostView>> {
    const out = new Map<string, HostView>();
    if (!refs.length || !reader.keys.includes(READ_KEY) || !VIEW_KEYS.some((k) => reader.keys.includes(k))) return out;
    const leadIds = refs.filter((r) => r.contextType === "LEAD" && r.contextId).map((r) => r.contextId!);
    const prospectIds = refs.filter((r) => r.contextType === "PROSPECT" && r.contextId).map((r) => r.contextId!);
    const [leads, prospects, vis] = await Promise.all([
      leadIds.length ? db.foLead.findMany({ where: firmScope(reader.firmId, { id: { in: leadIds } }), select: { id: true, number: true, personId: true, ownerStaffId: true } }) : [],
      prospectIds.length ? db.foProspect.findMany({ where: firmScope(reader.firmId, { id: { in: prospectIds } }), select: { id: true, number: true, type: true, subjectPersonId: true, primaryContactPersonId: true, ownerStaffId: true, stage: { select: { label: true } } } }) : [],
      visibilityOf(db, reader),
    ]);
    const owners = [...new Set(leads.map((l) => l.ownerStaffId).filter((o): o is string => !!o))];
    const active = new Set(owners.length ? (await db.platformStaff.findMany({ where: firmScope(reader.firmId, { id: { in: owners }, status: "ACTIVE" as const }), select: { id: true } })).map((s) => s.id) : []);
    // Break r1 M2: a task's person may since have been merged into another (duplicates merge, FO-9): the lead or prospect
    // then names the survivor, so each person's merge chain is followed (at most MERGE_MAX steps, one query) and the
    // survivor's name shown.
    type P = { id: string; givenNames: string | null; familyName: string | null; mergedIntoId: string | null };
    const firmId = firmScope(reader.firmId).firmId, ids0 = [...new Set(refs.map((r) => r.id))];
    const rows = await db.$queryRaw<P[]>`with recursive c(id, d) as (select unnest(${ids0}::uuid[]), 0
      union select p.merged_into_id, c.d + 1 from fo_person p join c on p.id = c.id where p.firm_id = ${firmId}::uuid and p.merged_into_id is not null and c.d < ${MERGE_MAX})
      select p.id::text as id, p.given_names as "givenNames", p.family_name as "familyName", p.merged_into_id::text as "mergedIntoId"
      from fo_person p where p.firm_id = ${firmId}::uuid and p.id in (select id from c)`;
    const people = new Map(rows.map((p) => [p.id, p]));
    const chain = (id: string) => { const out: P[] = []; for (let p = people.get(id); p && out.length <= MERGE_MAX; p = p.mergedIntoId ? people.get(p.mergedIntoId) : undefined) out.push(p); return out; };
    const leadOf = new Map(leads.map((l) => [l.id, l])), prospectOf = new Map(prospects.map((p) => [p.id, p]));
    for (const r of refs) {
      const ch = chain(r.id), ids = new Set(ch.map((p) => p.id)), person = ch[ch.length - 1];
      if (!person) continue;
      if (r.contextType === "LEAD") {
        const l = leadOf.get(r.contextId ?? "");
        if (!l || !ids.has(l.personId) || !sees(vis, reader, l.ownerStaffId && active.has(l.ownerStaffId) ? l.ownerStaffId : null)) continue;
        out.set(refKey(r), { label: `${nameOf(person)} · Lead ${l.number}`, url: `/front-office/leads/${l.id}`, typeLabel: null, zone: null, ...(ch.length > 1 ? { retired: true } : {}) });
      } else if (r.contextType === "PROSPECT") {
        const p = prospectOf.get(r.contextId ?? "");
        if (!p || (!ids.has(p.subjectPersonId ?? "") && !ids.has(p.primaryContactPersonId)) || !(vis.seesAll || p.ownerStaffId === reader.staffId)) continue;
        out.set(refKey(r), { label: `${nameOf(person)} · ${cutText(p.stage.label, 30)} ${p.number}`, url: `/front-office/prospects/${p.id}`, typeLabel: TYPE_WORDS[p.type], zone: null, ...(ch.length > 1 ? { retired: true } : {}) });
      }
    }
    return out;
  }
}
