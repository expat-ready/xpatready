// IR-4 (second track, Lead 44's brief design/second-track-IR-rows-2026-12-07.md): the staff Home's "Get your firm ready"
// checklist. Read-only: each item ticks itself from what is stored (never a flag of its own), and a person sees only the
// items they may do: the same permission key the item's own page's write route asks (Owner holds them all), and "Set your
// hours" is everyone's own (FO-3st2: own hours need no key). Nothing here writes; billing is read from the subscription row
// and the firm's address and tax numbers (no Stripe call, no billing file touched): the firm's live subscription is ACTIVE (paid). A Stripe subscription id
// alone is not a card: sign-up's trial Checkout collects none and still stores one (review I-1, round 1).
import { Controller, Get, Inject, Injectable, Req } from "@nestjs/common";
import { Db } from "../../core.ts";
import { firmScope, ownFirm } from "../firm-scope.ts";
import { taxNumbersView, taxOf } from "../billing/tax-numbers.ts";
import { AnyStaff, staffOf, type StaffContext } from "../identity/keys.ts";
import { BRAND_COLOUR } from "../branding/branding.ts";
import { IMAGE_SETTING } from "../branding/image-setting.ts";
import { seatLimitOf } from "../entitlements/limits.ts";
import { trialPending } from "../billing/account.ts";

/** The key Plan and billing's tax numbers write asks (api/src/platform/billing/routes.ts, PUT billing/tax-numbers). */
const TAX_NUMBERS_KEY = "agent/subscription:cancel";
export type FirmReadyKey = "trial" | "branding" | "team" | "hours" | "web-form" | "retainer" | "import" | "billing";
/** The items in the order Home shows them, each with the key its page's write route asks (null: everyone's own). */
export const FIRM_READY_ITEMS: ReadonlyArray<{ key: FirmReadyKey; needs: string | null }> = [
  { key: "trial", needs: "agent/subscription:update-card" },       // TRIAL-START (R1.19, QA-1545): POST billing/start-trial; shown only while it is needed
  { key: "branding", needs: "agent/settings:edit" },               // PF-13 PUT /api/platform/branding (R1.23)
  { key: "team", needs: "agent/staff:manage" },                    // PF-4 POST staff/invitations (R1.20)
  { key: "hours", needs: null },                                   // FO-3a own availability, @AnyStaff (R1.41)
  { key: "web-form", needs: "agent/prospect:configure-form" },     // FO-4w PUT web-forms/:id/enabled (R1.26)
  { key: "retainer", needs: "agent/retainer:configure-template" }, // FO-5s POST retainer-templates
  { key: "import", needs: "agent/import:run" },                    // PL-12 (CR-356): PF-10b POST imports/:id/run (R1.35)
  { key: "billing", needs: "agent/subscription:update-card" },     // PF-5 POST billing card checkout (review N-2)
];

export type FirmReady = { items: { key: FirmReadyKey; done: boolean }[]; done: number; total: number };

/** Availability's audit actions that save a set's windows (availability.ts `createSet`, `updateSet`). */
const HOURS_SAVED = ["availability.set_created", "availability.changed"] as const;

/** The items this person may do: those with no key, or whose key they hold. */
export const itemsFor = (keys: readonly string[]) => FIRM_READY_ITEMS.filter((i) => i.needs === null || keys.includes(i.needs));

@Injectable()
export class FirmReadiness {
  constructor(@Inject(Db) private readonly db: Db) {}

  /** Whether each of `which` is done for this firm (and, for hours, this person); only the items asked are read. */
  async check(firmId: string, staffId: string, which: readonly FirmReadyKey[], o: { taxNumbers: boolean } = { taxNumbers: true }): Promise<Record<FirmReadyKey, boolean>> {
    const want = new Set(which), f = firmScope(firmId).firmId;
    const read = async (k: FirmReadyKey, q: () => Promise<boolean>) => [k, want.has(k) ? await q() : false] as const;
    const pairs = await Promise.all([
      // TRIAL-START: done once the firm's free trial has started, by the start-trial door's own test (account.ts
      // trialPending: a PROVISIONING firm whose live subscription is TRIAL with no Stripe subscription). Never a flag.
      read("trial", async () => {
        const firm = await this.db.platformFirm.findFirst({ where: ownFirm(f), select: { status: true } });
        const sub = await this.db.platformSubscription.findFirst({ where: firmScope(f, { status: { not: "ENDED" as const } }), orderBy: { createdAt: "desc" }, select: { status: true, stripeSubscriptionId: true } });
        return !(firm && sub && trialPending(firm.status, sub));
      }),
      // A logo AND a main colour set (a cleared one is stored as null, so a null value is not done).
      read("branding", async () => {
        const keys = [IMAGE_SETTING.logo.key, BRAND_COLOUR.key];
        const rows = await this.db.platformFirmSetting.findMany({ where: firmScope(f, { key: { in: keys } }), select: { key: true, value: true } });
        return keys.every((k) => rows.some((r) => r.key === k && r.value !== null));
      }),
      // Someone else on the team: a second active staff member, or an invitation still open (not revoked, not expired,
      // not yet accepted; sent counts, accepting is theirs). A deactivated colleague or a dead invitation does not (N-3).
      read("team", async () => (await this.db.platformStaff.count({ where: firmScope(f, { status: "ACTIVE" as const }) })) > 1
        || (await this.db.platformInvitation.count({ where: firmScope(f, { revokedAt: null, acceptedAt: null, expiresAt: { gt: new Date() } }) })) > 0),
      // My weekly hours set: a set of mine with at least one window that someone saved through Availability's own routes,
      // i.e. a set named by one of its "set added" or "changed" audit lines (the trail every hours write keeps). The first
      // read of Availability makes "Normal hours" from the firm's hours and writes no line; making another set the default
      // demotes it (its version rises) and writes no line for it either: neither is setting hours. An empty week or an
      // empty second set has no window (break m2, R2-m1, follow-up review F-1). Never the version number.
      read("hours", async () => {
        const sets = await this.db.foAvailabilitySet.findMany({ where: firmScope(f, { staffId }), select: { id: true, _count: { select: { windows: true } } } });
        const filled = sets.filter((x) => x._count.windows > 0).map((x) => x.id);
        if (!filled.length) return false;
        const lines = await this.db.auditEvent.findMany({ where: firmScope(f, { entity: "fo_availability", entityKey: staffId, action: { in: [...HOURS_SAVED] } }), select: { detail: true } });
        const saved = new Set(lines.map((l) => (l.detail as { setId?: unknown } | null)?.setId).filter((v): v is string => typeof v === "string"));
        return filled.some((id) => saved.has(id));
      }),
      // The public enquiry form switched on.
      read("web-form", async () => (await this.db.foWebForm.count({ where: firmScope(f, { enabled: true }) })) > 0),
      // An active retainer template uploaded.
      read("retainer", async () => (await this.db.foRetainerTemplate.count({ where: firmScope(f, { active: true, kind: "RETAINER" as const }) })) > 0),
      // PL-12 (CR-356) "Import your clients": one import run of this firm has finished, whatever its target (people or
      // open cases, AG18-CASE): the engine stamps finished_at when a run ends COMPLETED or PARTIAL (FAILED: nothing was
      // imported, so not done). An undo later does not untick it: the run finished (the item says "one import run").
      read("import", async () => (await this.db.platImportBatch.count({ where: firmScope(f, { finishedAt: { not: null }, state: { not: "FAILED" as const } }) })) > 0),
      // Billing set up: the firm's live (newest not ENDED, as the webhook reads it) subscription is ACTIVE, i.e. paid, and
      // Plan and billing asks for nothing more (QA-1308: Home and that page agree): the business address saved and, for a
      // firm we ask (in Canada), its sales tax numbers recorded, read as that page reads them (taxNumbersView). The tax
      // numbers count only for a person who may record them (the Owner's agent/subscription:cancel, breaker I-3): an Admin
      // is never shown a step they cannot finish.
      read("billing", async () => {
        const s = await this.db.platformSubscription.findFirst({ where: firmScope(f, { status: { not: "ENDED" as const } }), orderBy: { createdAt: "desc" }, select: { status: true } });
        if (s?.status !== "ACTIVE") return false;
        const firm = await this.db.platformFirm.findFirst({ where: ownFirm(f), select: { countryCode: true, businessAddress: true } });
        if (!firm) return false;
        const t = taxNumbersView(firm, await taxOf(this.db, f));
        return t.addressSaved && (!o.taxNumbers || !t.asked || t.recorded);
      }),
    ]);
    return Object.fromEntries(pairs) as Record<FirmReadyKey, boolean>;
  }

  /** A plan of one seat (Solo) can never invite anyone: the step would never tick, so it is not shown (break M2). The
   *  same seat number the invitation's own seat gate reads (`seatLimitOf`); a firm with no plan yet keeps the step. */
  private async oneSeat(firmId: string) { const l = await seatLimitOf(this.db, firmId); return l.planCode !== null && l.limit !== null && l.limit <= 1; }

  async forStaff(s: Pick<StaffContext, "firmId" | "staffId" | "keys">): Promise<FirmReady> {
    let mine = itemsFor(s.keys).map((i) => i.key);
    if (mine.includes("team") && await this.oneSeat(s.firmId)) mine = mine.filter((k) => k !== "team");
    const done = await this.check(s.firmId, s.staffId, mine, { taxNumbers: s.keys.includes(TAX_NUMBERS_KEY) });
    // TRIAL-START: the trial's line is shown only while the firm needs it (a started trial is not a step to tick).
    const items = mine.filter((key) => key !== "trial" || !done.trial).map((key) => ({ key, done: done[key] }));
    return { items, done: items.filter((i) => i.done).length, total: items.length };
  }
}

/** GET /api/platform/me/firm-ready: my items and whether each is done. */
@Controller("api/platform/me/firm-ready")
export class FirmReadyController {
  constructor(@Inject(FirmReadiness) private readonly ready: FirmReadiness) {}
  @Get() @AnyStaff("a person's own Get your firm ready checklist (each item filtered by its own key)")
  get(@Req() r: { platform?: StaffContext }) { return this.ready.forStaff(staffOf(r)); }
}
