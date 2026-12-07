// IR-4 (second track, Lead 44's brief design/second-track-IR-rows-2026-12-07.md): the staff Home's "Get your firm ready"
// checklist. Read-only: each item ticks itself from what is stored (never a flag of its own), and a person sees only the
// items they may do: the same permission key the item's own page's write route asks (Owner holds them all), and "Set your
// hours" is everyone's own (FO-3st2: own hours need no key). Nothing here writes; billing is read from the subscription row
// only (no Stripe call, no billing file touched): a card on file shows as a Stripe subscription id, or an ACTIVE plan.
import { Controller, Get, Inject, Injectable, Req } from "@nestjs/common";
import { Db } from "../../core.ts";
import { firmScope } from "../firm-scope.ts";
import { AnyStaff, staffOf, type StaffContext } from "../identity/keys.ts";
import { BRAND_COLOUR } from "../branding/branding.ts";
import { IMAGE_SETTING } from "../branding/image-setting.ts";

export type FirmReadyKey = "branding" | "team" | "hours" | "web-form" | "retainer" | "billing";
/** The items in the order Home shows them, each with the key its page's write route asks (null: everyone's own). */
export const FIRM_READY_ITEMS: ReadonlyArray<{ key: FirmReadyKey; needs: string | null }> = [
  { key: "branding", needs: "agent/settings:edit" },               // PF-13 PUT /api/platform/branding (R1.23)
  { key: "team", needs: "agent/staff:manage" },                    // PF-4 POST staff/invitations (R1.20)
  { key: "hours", needs: null },                                   // FO-3a own availability, @AnyStaff (R1.41)
  { key: "web-form", needs: "agent/prospect:configure-form" },     // FO-4w PUT web-forms/:id/enabled (R1.26)
  { key: "retainer", needs: "agent/retainer:configure-template" }, // FO-5s POST retainer-templates
  { key: "billing", needs: "agent/subscription:pay" },             // PF-5 GET /api/platform/billing
];

export type FirmReady = { items: { key: FirmReadyKey; done: boolean }[]; done: number; total: number };

/** The items this person may do: those with no key, or whose key they hold. */
export const itemsFor = (keys: readonly string[]) => FIRM_READY_ITEMS.filter((i) => i.needs === null || keys.includes(i.needs));

@Injectable()
export class FirmReadiness {
  constructor(@Inject(Db) private readonly db: Db) {}

  /** Whether each of `which` is done for this firm (and, for hours, this person); only the items asked are read. */
  async check(firmId: string, staffId: string, which: readonly FirmReadyKey[]): Promise<Record<FirmReadyKey, boolean>> {
    const want = new Set(which), f = firmScope(firmId).firmId;
    const read = async (k: FirmReadyKey, q: () => Promise<boolean>) => [k, want.has(k) ? await q() : false] as const;
    const pairs = await Promise.all([
      // A logo AND a main colour set (a cleared one is stored as null, so a null value is not done).
      read("branding", async () => {
        const keys = [IMAGE_SETTING.logo.key, BRAND_COLOUR.key];
        const rows = await this.db.platformFirmSetting.findMany({ where: firmScope(f, { key: { in: keys } }), select: { key: true, value: true } });
        return keys.every((k) => rows.some((r) => r.key === k && r.value !== null));
      }),
      // Someone else on the team: a second staff member, or an invitation not revoked (sent counts; accepting is theirs).
      read("team", async () => (await this.db.platformStaff.count({ where: firmScope(f) })) > 1
        || (await this.db.platformInvitation.count({ where: firmScope(f, { revokedAt: null }) })) > 0),
      // My own weekly hours saved by me: the first read of my Availability page makes "Normal hours" (version 1) from the
      // firm's hours, which is not me setting them; a save (or a second set) moves a set past version 1 (FO-3a).
      read("hours", async () => (await this.db.foAvailabilitySet.count({ where: firmScope(f, { staffId, version: { gt: 1 } }) })) > 0
        || (await this.db.foAvailabilitySet.count({ where: firmScope(f, { staffId }) })) > 1),
      // The public enquiry form switched on.
      read("web-form", async () => (await this.db.foWebForm.count({ where: firmScope(f, { enabled: true }) })) > 0),
      // An active retainer template uploaded.
      read("retainer", async () => (await this.db.foRetainerTemplate.count({ where: firmScope(f, { active: true, kind: "RETAINER" as const }) })) > 0),
      // Billing set up: Stripe's subscription made (the card checkout's result), or the plan already paid.
      read("billing", async () => {
        const s = await this.db.platformSubscription.findFirst({ where: firmScope(f), select: { status: true, stripeSubscriptionId: true } });
        return !!s && (s.stripeSubscriptionId !== null || s.status === "ACTIVE");
      }),
    ]);
    return Object.fromEntries(pairs) as Record<FirmReadyKey, boolean>;
  }

  async forStaff(s: Pick<StaffContext, "firmId" | "staffId" | "keys">): Promise<FirmReady> {
    const mine = itemsFor(s.keys).map((i) => i.key), done = await this.check(s.firmId, s.staffId, mine);
    const items = mine.map((key) => ({ key, done: done[key] }));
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
