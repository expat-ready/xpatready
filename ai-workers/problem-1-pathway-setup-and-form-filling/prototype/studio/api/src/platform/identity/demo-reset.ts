// PF-4 (P-571 (1), B-6; PF-3 review m3): the demo reset's one platform step. The reset deletes the demo workspace's rows
// and never platform rows or platform audit lines (those carry the platform's own audit workspace, audit.ts). This step
// returns the Sample firms' settings to their seed values through the settings write path (writeSetting), so each change
// leaves its own audit line (actor "system", reason "demo reset") and no value is ever left without a trail. A Sample
// firm's seed value of a key is its Sample value (SAMPLE_SETTING_VALUES, AUD-5) or else its registered default. Only the demo calls it
// (Demo.wipe, one line); a firm that is not seeded is skipped.
// IR-2b (second track): the Sample staff's names in samples/firms.json became realistic names; the seed never changes an
// existing staff row, so on a database seeded before, the reset also gives a Sample staff member the seed's name, only
// while their name is still the one the seed gave before IR-2b (FORMER_SAMPLE_NAMES; a name a person changed is kept),
// through one audited update (platform.staff.renamed, actor "system:demo-reset", reason "demo reset").
// The Sample consultation type (DEMO-LINK, slug sample-free-consultation) likewise: renamed to SAMPLE_TYPE's name only
// while it is still named FORMER_SAMPLE_TYPE_NAME, with one audit line (booking_type.updated, the same actor and reason).
import type { Prisma, PrismaClient } from "@prisma/client";
import { asBypass, firmScope, touchFirm } from "../firm-scope.ts";
import { SAMPLE_SETTING_VALUES, readSampleFirms } from "../seed-sample-firms.ts";
import { CHECK_ONLY, registeredSettings, writeSetting } from "../settings.ts";
import { auditStaff, platformAuditWorkspaceId } from "./audit.ts";
import { auditEvent } from "../audit/audit-event.ts";
import { FORMER_SAMPLE_TYPE_NAME, SAMPLE_TYPE } from "../../front-office/booking-seed.ts";

export const RESET_ACTOR = "system";
export const RESET_REASON = "demo reset";
/** IR-2b: the names the seed gave the Sample staff before IR-2b, by actor id (only these are renamed by a reset). */
export const FORMER_SAMPLE_NAMES: Record<string, string> = {
  "user-R": "Representative (Sample)", "user-O": "Case officer (Sample)", "user-T": "Second representative (Sample)", "user-S": "Solo representative (Sample)",
};

export async function resetSampleFirmSettings(db: PrismaClient, firmKeys: string[] = readSampleFirms().map((f) => f.key)): Promise<{ changed: { firmKey: string; key: string }[]; unregistered: string[] }> {
  return asBypass("platform.demo.reset", () => resetSettings(db, firmKeys));   // PF-12: every Sample firm
}
async function resetSettings(db: PrismaClient, firmKeys: string[]): Promise<{ changed: { firmKey: string; key: string }[]; unregistered: string[] }> {
  const defs = new Map(registeredSettings().map((d) => [d.key, d]));
  const changed: { firmKey: string; key: string }[] = [], unregistered: string[] = [];
  for (const firmKey of firmKeys) {
    // PF-12b: each firm's share is one transaction, its platform.bypass line first: a line that cannot be written rolls
    // that firm's reset back and stops the reset (P-607).
    const done = await db.$transaction(async (tx) => {
      const firm = await tx.platformFirm.findUnique({ where: { key: firmKey }, select: { id: true } });
      if (!firm) return null;
      await touchFirm(tx, firm.id);
      const mine: { firmKey: string; key: string }[] = [], skipped: string[] = [];
      for (const row of await tx.platformFirmSetting.findMany({ where: firmScope(firm.id), orderBy: { key: "asc" } })) {
        const def = defs.get(row.key);
        if (!def) { skipped.push(`${firmKey}:${row.key}`); continue; }   // another module's key, not loaded here: left as it is
        if (row.key === CHECK_ONLY.key) continue;   // STAGING-NO-SEED-DEMO: the check-only mark is not a seed value; the reset keeps it
        const seedValue = Object.hasOwn(SAMPLE_SETTING_VALUES, row.key) ? SAMPLE_SETTING_VALUES[row.key] : def.default;
        if (JSON.stringify(row.value) === JSON.stringify(seedValue)) continue;
        await writeSetting(tx, { firmId: firm.id, key: row.key, value: seedValue, by: RESET_ACTOR, workspaceId: await platformAuditWorkspaceId(tx), reason: RESET_REASON });
        mine.push({ firmKey, key: row.key });
      }
      await renameFormerSampleStaff(tx, firm.id, firmKey);
      await renameFormerSampleType(tx, firm.id, firmKey);
      return { mine, skipped };
    });
    if (done) { changed.push(...done.mine); unregistered.push(...done.skipped); }
  }
  if (unregistered.length) console.warn(`demo reset: platform settings of keys not registered in this process were left as they are: ${unregistered.join(", ")}`);
  return { changed, unregistered };
}

/** IR-2b: a Sample staff member still named as the seed named them before IR-2b gets the seed's name now, audited. */
async function renameFormerSampleStaff(tx: Prisma.TransactionClient, firmId: string, firmKey: string) {
  for (const u of readSampleFirms().find((f) => f.key === firmKey)?.users ?? []) {
    const former = FORMER_SAMPLE_NAMES[u.id];
    if (!former || former === u.name) continue;
    const s = await tx.platformStaff.findFirst({ where: firmScope(firmId, { actorId: u.id }), select: { id: true, displayName: true } });
    if (!s || s.displayName !== former) continue;
    await tx.platformStaff.update({ where: { id: s.id }, data: { displayName: u.name } });
    await auditStaff(tx, { firmId, firmKey, actor: "system:demo-reset", action: "platform.staff.renamed", entityKey: s.id, summary: "a Sample staff member's seeded name was replaced by the seed's realistic name (demo reset)",
      detail: { actorId: u.id, reason: RESET_REASON }, before: { displayName: former }, after: { displayName: u.name } });
  }
}

/** IR-2b: the Sample consultation type still named as the seed named it before IR-2b gets the seed's name now, audited. */
async function renameFormerSampleType(tx: Prisma.TransactionClient, firmId: string, firmKey: string) {
  if (firmKey !== SAMPLE_TYPE.firmKey) return;
  // A type a person deleted (soft) is never touched again (booking-seed.ts's rule); the update holds only while the old name does.
  const t = await tx.foConsultationType.findFirst({ where: firmScope(firmId, { slug: SAMPLE_TYPE.slug, name: FORMER_SAMPLE_TYPE_NAME, deletedAt: null }), select: { id: true } });
  if (!t) return;
  const n = await tx.foConsultationType.updateMany({ where: firmScope(firmId, { id: t.id, name: FORMER_SAMPLE_TYPE_NAME, deletedAt: null }), data: { name: SAMPLE_TYPE.name, version: { increment: 1 } } });
  if (n.count !== 1) return;
  await auditEvent.record(tx, { firmId, actor: "system:demo-reset", action: "booking_type.updated", entity: "fo_consultation_type", entityKey: t.id,
    summary: "the Sample consultation type's seeded name was replaced by the seed's realistic name (demo reset)", detail: { slug: SAMPLE_TYPE.slug, reason: RESET_REASON },
    before: { name: FORMER_SAMPLE_TYPE_NAME }, after: { name: SAMPLE_TYPE.name } });
}
