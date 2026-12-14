// FO-12b (R1.36; AG-2-31 rules 1-9 and §11, AG-2-39 rules 1-9, AG-2-56 rules 1, 3, 6, 7, 12): the front office's side of
// the automation engine (PF-20). It registers the four lead recipes and the FO_PERSON quiet check, starts each recipe
// from its own event, ends runs when their goal is met, starts the going-cold follow-up when the mark appears, and gives
// the screens their reads: the firm's recipes, a lead's or prospect's going-cold mark and "Enrolled in", and Add to
// follow-up. Everything a step sends goes through the engine, so the engine's send-time checks hold (consent, quiet,
// mode, recipe on; AG-2-31 rule 5).
//   * Starts (rule 3): `lead.created` of an OPEN web-form lead with no possible match → fo.new_lead (AG-2-56 rules 1, 6:
//     the thanks email; hand-added, booking-born, already-ENGAGED and possible-match leads get none); `booking.no_show`
//     → fo.no_show; `booking.completed` → fo.post_consult (both only from the host's attendance answer, FO-3); the
//     going-cold mark → fo.going_cold, once per mark (a run that started after the mark appeared counts).
//   * Ends (rule 8; each end logged with its reason by the engine): a booking (`booking.scheduled`) ends the person's
//     follow-ups ("booked"; not the new-lead run: a self-booking is not a first response, AG-2-56 rule 8); a closed lead
//     ends only that lead's runs (§12), Engage ends the lead's runs ("engaged"), won and lost end the prospect's and its
//     lead's runs. Unsubscribing ends a run at its next step (the engine). Not known yet: a reply (`message.received`,
//     AG-10) and a call as first response (call.logged has no outbox row yet): their ends come with those events.
//   * Who may be enrolled (rule 4): the person with a lead or prospect as context; a quiet person never (the engine,
//     through foPersonQuiet); the going-cold follow-up never a closed lead, a lost or won prospect or one in Nurture.
//   * Channel (rule 6): the person's email. Not known yet: `preferredChannel` is not on fo_person and no WhatsApp template
//     is approved in Release 1's library, so every step goes by email; a person with no email is not enrolled ("no usable
//     channel", one audit line).
import { HttpException, HttpStatus } from "@nestjs/common";
import type { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import type { AuditPort } from "../../../../../ports/audit.ts";
import { normaliseAddress } from "../../../../../ports/consent.ts";
import { EVENT, BookingEvent, LeadEventPayload } from "../../../../../ports/events.ts";
import type { Automation, EnrolResult } from "../../../platform/automation/engine.ts";
import type { AutomationRegistry } from "../../../platform/automation/registry.ts";
import { readFirmCalendar } from "../../../platform/calendar/working-days.ts";
import { firmScope, withFirm } from "../../../platform/firm-scope.ts";
import type { StaffContext } from "../../../platform/identity/keys.ts";
import { coldRecords, goingColdDays, markOf } from "./going-cold.ts";
import { RECIPE, registerLibrary } from "./library.ts";
import { foPersonQuiet } from "./quiet.ts";

type Tx = Prisma.TransactionClient;
type Context = { kind: "lead" | "prospect" | "booking"; id: string };
/** The library follow-ups a person may add someone to by hand (AG-2-31 rule 9); the new-lead recipe starts only by itself. */
export const FOLLOW_UPS = [RECIPE.NO_SHOW, RECIPE.GOING_COLD, RECIPE.POST_CONSULT] as const;
export const EXIT_WORDS = { BOOKED: "booked", LEAD_CLOSED: "lead closed", ENGAGED: "engaged", WON: "prospect won", LOST: "prospect lost" } as const;
export const GOING_COLD_ACTOR = "system:going-cold";
const EVENT_ACTOR = "system:automation-events";
export const KEY = { CONFIGURE: "agent/template:configure", SEQUENCE: "agent/prospect:sequence", SHOW: "agent/prospect:show" } as const;

/** What the screens read and do: a record the reader may see, or the one not-found (the sales reads' own rule). */
export type RecordReads = {
  lead(ctx: StaffContext, id: string): Promise<{ id: string; state: string; person: { id: string } }>;
  prospect(ctx: StaffContext, id: string): Promise<{ id: string; leadId: string; stage: { kind: string } }>;
};
export type FrontOfficeRecipesDeps = { db: PrismaClient; automation: Automation; registry: AutomationRegistry; audit: AuditPort<Tx>; reads: RecordReads; now?: () => Date };

const problem = (status: number, code: string, detail: string) => new HttpException({ type: `https://expatready.local/problems/${code.toLowerCase()}`, title: detail, status, detail, code }, status);
/** The going-cold mark as the screens read it (AG-2-39 §3): shown from `since`, counted from `lastActivityAt`. */
export type ColdView = { cold: boolean; openDays: number; openDaysMore?: boolean; since: string; lastActivityAt: string };
export const AddShape = z.strictObject({ recipeKey: z.enum(FOLLOW_UPS) });

export class FrontOfficeRecipes {
  readonly #now: () => Date;
  constructor(private readonly d: FrontOfficeRecipesDeps) { this.#now = d.now ?? (() => new Date()); }

  /** Registers the library and the quiet check (once per registry). */
  register(): void {
    registerLibrary(this.d.registry);
    if (!this.d.registry.quietCheck("FO_PERSON")) this.d.registry.registerQuiet("FO_PERSON", (tx, firmId, id) => foPersonQuiet(tx as Tx, firmId, id));
  }
  onModuleInit(): void { this.register(); }

  // ------------------------------------------------------------------------------------------------ enrolment

  /** Rule 6: the address a step goes to. Email only today (see the file's head). */
  async #channel(tx: Tx, firmId: string, personId: string): Promise<{ channel: "EMAIL"; address: string } | null> {
    const p = await tx.foPerson.findFirst({ where: firmScope(firmId, { id: personId }), select: { email: true } });
    if (!p?.email) return null;
    // The engine keeps only an address MessagePort can use (EMAIL_KEPT); a stored one it would refuse is "no usable
    // channel" here, never a throw that rolls back a whole scan or event (review round 1, finding 1).
    try { return { channel: "EMAIL", address: normaliseAddress("EMAIL", p.email) }; } catch { return null; }
  }

  /** Enrols one person in one recipe in `tx`; a person with no usable channel is not enrolled (one audit line). */
  async #enrol(tx: Tx, firmId: string, key: string, personId: string, context: Context, by: string, startedAt?: Date): Promise<EnrolResult | { started: false; reason: "no usable channel" }> {
    const ch = await this.#channel(tx, firmId, personId);
    if (!ch) {
      // One literal entity per context kind: an AuditPort write names its area entity as written (check_case_feed).
      const summary = `Not added to "${this.d.registry.get(key)?.label ?? key}": the person has no email address an email can go to (no usable channel).`;
      const action = "automation.enrol.skipped", entityKey = context.id, detail = { key, personId, reason: "no usable channel" };
      if (context.kind === "lead") await this.d.audit.record(tx, { firmId, actor: by, action, entity: "fo_lead", entityKey, summary, detail, before: null, after: null });
      else if (context.kind === "prospect") await this.d.audit.record(tx, { firmId, actor: by, action, entity: "fo_prospect", entityKey, summary, detail, before: null, after: null });
      else await this.d.audit.record(tx, { firmId, actor: by, action, entity: "fo_booking", entityKey, summary, detail, before: null, after: null });
      return { started: false, reason: "no usable channel" };
    }
    return this.d.automation.enrol(tx, { firmId, recipeKey: key, subject: { kind: "FO_PERSON", id: personId }, channel: ch.channel, address: ch.address, context, by, ...(startedAt ? { startedAt } : {}) });
  }

  /** The running runs of a person whose context is one of `contexts` (all of the person's when none), minus `except` keys. */
  async #running(tx: Tx, firmId: string, personId: string | null, contexts: Context[] | null, except: string[] = [], before: Date | null = null): Promise<string[]> {
    const rows = await tx.autoRun.findMany({ where: firmScope(firmId, {
      state: "RUNNING" as const, subjectKind: "FO_PERSON",
      ...(personId ? { subjectId: personId } : {}),
      ...(contexts ? { OR: contexts.map((c) => ({ contextKind: c.kind, contextId: c.id })) } : {}),
      ...(except.length ? { recipe: { key: { notIn: except } } } : {}),
      // Only runs that began before the event: a replayed event (the poller re-reads a day) never ends a later run
      // (fresh review, finding 1).
      ...(before ? { startedAt: { lt: before } } : {}),
    }), select: { id: true } });
    return rows.map((r) => r.id);
  }

  /** One event from the outbox (module_event), as its firm: starts or ends runs (see the file's head). Safe to repeat: a
   *  second start meets the running run, a finished one starts nothing new for the same lead (new-lead: once per lead). */
  async onEvent(firmId: string, e: { type: string; subjectId: string | null; payload: unknown; occurredAt?: Date }): Promise<{ started: number; ended: number }> {
    const at = e.occurredAt && Number.isFinite(e.occurredAt.getTime()) ? e.occurredAt : null;
    const out = { started: 0, ended: 0 }, schedule: string[] = [], cancel: string[] = [];
    await withFirm(firmId, () => this.d.db.$transaction(async (tx) => {
      const start = async (key: string, personId: string, ctx: Context) => {
        const r = await this.#enrol(tx, firmId, key, personId, ctx, EVENT_ACTOR, at ?? undefined);   // stamped with its event's time (round 3, 15)
        if (r.started) { out.started++; schedule.push(...r.stepRunIds); }
      };
      const end = async (ids: string[], reason: string) => { if (!ids.length) return; cancel.push(...await this.d.automation.endRuns(tx, firmId, ids, reason)); out.ended += ids.length; };
      switch (e.type) {
        case EVENT.LEAD_CREATED: {
          const p = LeadEventPayload.safeParse(e.payload);
          if (!p.success || p.data.state !== "OPEN" || p.data.door !== "WEB_FORM" || p.data.possibleMatchPersonId) return;
          // Once per lead (AG-2-56 rule 1): a repeated event, even after the run ended, starts nothing.
          if (await tx.autoRun.count({ where: firmScope(firmId, { contextKind: "lead", contextId: p.data.leadId, recipe: { key: RECIPE.NEW_LEAD } }) })) return;
          await start(RECIPE.NEW_LEAD, p.data.personId, { kind: "lead", id: p.data.leadId });
          return;
        }
        case EVENT.BOOKING_NO_SHOW: case EVENT.BOOKING_COMPLETED: {
          const b = BookingEvent.safeParse(e.payload);
          if (!b.success || !b.data.personId) return;
          const key = e.type === EVENT.BOOKING_NO_SHOW ? RECIPE.NO_SHOW : RECIPE.POST_CONSULT;
          // Once per booking (break round 1 M4, review round 2 finding 13): attendance is answered once the booking has
          // started, so a run of this recipe for this person started since the booking's start already answered it; a
          // replayed or repeated event starts nothing. A later booking starts after that run, so it starts again.
          const begin = new Date(b.data.startsAt);
          if (Number.isFinite(begin.getTime()) && await tx.autoRun.count({ where: firmScope(firmId, { subjectKind: "FO_PERSON", subjectId: b.data.personId, recipe: { key }, startedAt: { gte: begin } }) })) return;
          // The run hangs on the prospect, else on the person's newest open lead (so closing or engaging it ends the run,
          // review round 1, finding 2), else on the booking itself.
          const lead = b.data.prospectId ? null : await tx.foLead.findFirst({ where: firmScope(firmId, { personId: b.data.personId, state: "OPEN" as const }), orderBy: [{ arrivedAt: "desc" }, { id: "asc" }], select: { id: true } });
          await start(key, b.data.personId, b.data.prospectId ? { kind: "prospect", id: b.data.prospectId } : lead ? { kind: "lead", id: lead.id } : { kind: "booking", id: b.data.bookingId });
          return;
        }
        case EVENT.BOOKING_SCHEDULED: {
          const b = BookingEvent.safeParse(e.payload);
          if (b.success && b.data.personId) await end(await this.#running(tx, firmId, b.data.personId, null, [RECIPE.NEW_LEAD], at), EXIT_WORDS.BOOKED);
          return;
        }
        case EVENT.LEAD_CLOSED: case EVENT.LEAD_ENGAGED: {
          const leadId = e.type === EVENT.LEAD_CLOSED ? e.subjectId : z.object({ leadId: z.string().uuid() }).safeParse(e.payload).data?.leadId;
          if (leadId) await end(await this.#running(tx, firmId, null, [{ kind: "lead", id: leadId }], [], at), e.type === EVENT.LEAD_CLOSED ? EXIT_WORDS.LEAD_CLOSED : EXIT_WORDS.ENGAGED);
          return;
        }
        case EVENT.PROSPECT_WON: case EVENT.PROSPECT_LOST: {
          const p = e.subjectId ? await tx.foProspect.findFirst({ where: firmScope(firmId, { id: e.subjectId }), select: { id: true, leadId: true } }) : null;
          if (p) await end(await this.#running(tx, firmId, null, [{ kind: "prospect", id: p.id }, { kind: "lead", id: p.leadId }], [], at), e.type === EVENT.PROSPECT_WON ? EXIT_WORDS.WON : EXIT_WORDS.LOST);
          return;
        }
      }
    }));
    await this.d.automation.schedule(firmId, schedule);
    await this.d.automation.cancelJobs(cancel);
    return out;
  }

  /** AG-2-39 rule 7, AG-2-31 rule 3: starts the going-cold follow-up for each record whose mark has appeared, once per
   *  mark, only while the firm has the recipe on (off → nothing starts, not even a check). Returns how many started. */
  async scanGoingCold(firmId: string): Promise<{ cold: number; started: number }> {
    const now = this.#now(), schedule: string[] = [];
    const on = (await this.d.automation.recipes(firmId)).find((r) => r.key === RECIPE.GOING_COLD)?.on;
    if (!on) return { cold: 0, started: 0 };
    const out = await withFirm(firmId, () => this.d.db.$transaction(async (tx) => {
      const [n, cal, recs] = await Promise.all([goingColdDays(tx, firmId), readFirmCalendar(tx, firmId), coldRecords(tx, firmId)]);
      let cold = 0, started = 0;
      for (const rec of recs) {
        const m = markOf(rec.lastActivityAt, n, cal, now);
        if (!m.cold) continue;
        cold++;
        const had = await tx.autoRun.count({ where: firmScope(firmId, { contextKind: rec.kind, contextId: rec.id, recipe: { key: RECIPE.GOING_COLD }, startedAt: { gte: m.since } }) });
        if (had) continue;
        const r = await this.#enrol(tx, firmId, RECIPE.GOING_COLD, rec.personId, { kind: rec.kind, id: rec.id }, GOING_COLD_ACTOR);
        if (r.started) { started++; schedule.push(...r.stepRunIds); }
      }
      return { cold, started };
    }, { timeout: 60_000 }));
    await this.d.automation.schedule(firmId, schedule);
    return out;
  }

  // ------------------------------------------------------------------------------------------------ the screens' reads

  /** The firm's recipes for the Automatic messages page (agent/template:configure). */
  recipes(ctx: StaffContext) { return this.d.automation.recipes(ctx.firmId); }
  async setOn(ctx: StaffContext, key: string, on: boolean) {
    const r = await this.d.automation.setOn(ctx.firmId, key, on, `staff:${ctx.staffId}`);
    if (!r) throw problem(HttpStatus.NOT_FOUND, "NOT_FOUND", "There is no such automatic message.");
    return r;
  }
  async editStep(ctx: StaffContext, key: string, position: number, patch: Parameters<Automation["editStep"]>[3]) {
    const r = await this.d.automation.editStep(ctx.firmId, key, position, patch, `staff:${ctx.staffId}`);
    if (!r) throw problem(HttpStatus.NOT_FOUND, "NOT_FOUND", "There is no such message in this automatic message.");
    return r;
  }

  /** A lead's or prospect's going-cold mark (null when it never applies: closed, lost, won, Nurture) and "Enrolled in":
   *  its person's runs, newest first (AG-2-94; agent/prospect:show and the record's own visibility). */
  async ofRecord(ctx: StaffContext, kind: "lead" | "prospect", id: string): Promise<{ goingCold: ColdView | null; enrolledIn: Awaited<ReturnType<Automation["runsFor"]>> }> {
    const seen = kind === "lead" ? await this.d.reads.lead(ctx, id) : await this.d.reads.prospect(ctx, id);
    const [recs, n, cal] = await Promise.all([coldRecords(this.d.db, ctx.firmId, kind === "lead" ? { leadIds: [seen.id] } : { prospectIds: [seen.id] }), goingColdDays(this.d.db, ctx.firmId), readFirmCalendar(this.d.db, ctx.firmId)]);
    const personId = kind === "lead" ? (seen as { person: { id: string } }).person.id : await this.#prospectPerson(ctx.firmId, seen.id);
    const m = recs[0] ? markOf(recs[0].lastActivityAt, n, cal, this.#now(), true) : null;   // QA-894: the real count, this one record only
    return { goingCold: m ? { cold: m.cold, openDays: m.openDays, ...(m.openDaysMore ? { openDaysMore: true } : {}), since: m.since.toISOString(), lastActivityAt: m.lastActivityAt.toISOString() } : null, enrolledIn: personId ? await this.d.automation.runsFor(ctx.firmId, { kind: "FO_PERSON", id: personId }) : [] };
  }

  async #prospectPerson(firmId: string, prospectId: string): Promise<string | null> {
    const p = await this.d.db.foProspect.findFirst({ where: firmScope(firmId, { id: prospectId }), select: { subjectPersonId: true, primaryContactPersonId: true } });
    return p ? p.subjectPersonId ?? p.primaryContactPersonId : null;
  }

  /** AG-2-31 rule 9: "Add to follow-up" on a lead or prospect the reader sees (agent/prospect:sequence): one library
   *  follow-up for its person. A closed lead, or a prospect not in an open stage, is refused (rule 4); a follow-up that is
   *  off, a quiet person or one already in it are said, never silently dropped. */
  async addToFollowUp(ctx: StaffContext, kind: "lead" | "prospect", id: string, body: z.output<typeof AddShape>) {
    const seen = kind === "lead" ? await this.d.reads.lead(ctx, id) : await this.d.reads.prospect(ctx, id);
    if (kind === "lead" && (seen as { state: string }).state !== "OPEN") throw problem(HttpStatus.CONFLICT, "NOT_OPEN", "This lead is not open, so it cannot be added to a follow-up.");
    if (kind === "prospect" && (seen as { stage: { kind: string } }).stage.kind !== "ACTIVE") throw problem(HttpStatus.CONFLICT, "NOT_OPEN", "This prospect is not in an open stage, so it cannot be added to a follow-up.");
    const personId = kind === "lead" ? (seen as { person: { id: string } }).person.id : await this.#prospectPerson(ctx.firmId, seen.id);
    if (!personId) throw problem(HttpStatus.NOT_FOUND, "NOT_FOUND", "Not found.");
    const r = await withFirm(ctx.firmId, () => this.d.db.$transaction((tx) => this.#enrol(tx, ctx.firmId, body.recipeKey, personId, { kind, id: seen.id }, `staff:${ctx.staffId}`)));
    if (r.started) { await this.d.automation.schedule(ctx.firmId, r.stepRunIds); return { started: true, runId: r.runId, recipeKey: body.recipeKey }; }
    const words: Record<string, string> = {
      "recipe off": "This follow-up is switched off on the Automatic messages page.", "already running": "This person is already in this follow-up.",
      quiet: "This person is not started (quiet), so no automatic message goes to them.", "quiet state unknown": "This person's quiet state is not known, so no automatic message goes to them.",
      "no usable channel": "This person has no email address, so no follow-up can reach them.",
    };
    throw problem(HttpStatus.CONFLICT, r.reason.toUpperCase().replace(/ /g, "_"), words[r.reason] ?? `Not added: ${r.reason}.`);
  }
}
