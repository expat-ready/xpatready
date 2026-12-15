// C10.2 row 16 (finished story only): a thin second Visitor visa case, opened by the case officer on release 1 before
// release 2 goes out (130), so the story shows a case staying on the release it started on while the family case moves
// (200). Through the product's own route (POST /api/runtime/cases); a new case always takes the newest release, so it is
// opened here, between the family case (120) and release 2 (130). Nothing is answered on it.
// QA-1307: its principal, Tomas Novak, is a person the demo front office already won: his retainer is signed at the reset,
// so the won-prospect poll makes his client, with no case and its "Open a case?" offer open. The case is then opened from
// that offer, as the case officer's own click does (Runtime.openCaseFromOffer, FO-8; FO-8-f2 refuses any other opening
// for a client whose offer is open), so Clients lists him once, with this case. The client is read from the firm's own
// table in the firm (withFirm), as the golden check reads it, and the opening runs in the firm as the Sample case's does:
// the Clients and offer routes need a staff session (PF-4's keys), which the story's x-actor calls do not carry.
import { HttpException } from "@nestjs/common";
import { ownerContext, readDemoFrontOffice } from "../../demo-front-office.ts";
import { stateOf } from "../../features.ts";
import { firmIdByKey } from "../../firms.ts";
import { openThinCase, personKey, routesAt, storySample, waitForClient, WON_CLIENT_WAIT_MS, wonInFrontOffice } from "../../finished-story.ts";
import { withFirm } from "../../platform/firm-scope.ts";
import { Runtime } from "../../runtime.ts";
import type { CheckpointStep, CheckpointContext } from "./_context.ts";
import { releaseOne } from "./110-release-one.ts";

export const thinCase = stateOf(() => ({ caseId: null as string | null, release: null as number | null, why: null as string | null }));

/** The case officer who opens the thin case (finished-story.ts openThinCase's opener). */
const OFFICER = "user-O";

/** QA-1307: the firm's first person client named `name` (as the Clients page shows it: spaces and letter case aside), or null. */
export async function personClientOf(db: CheckpointContext["db"], workspaceId: string, firmId: string, firmKey: string, name: string): Promise<string | null> {
  return withFirm(firmId, async () => {
    const rows = await db.caseClient.findMany({ where: { workspaceId, firmKey, displayKind: "PERSON" }, orderBy: { clientNumber: "asc" }, select: { id: true, displayName: true } });
    return rows.find((c) => personKey(c.displayName) === personKey(name))?.id ?? null;
  });
}

/** QA-1307: the thin case opened from its client's offer, in the firm, as the case officer; a refusal is said, never thrown. */
async function openFromOffer(ctx: CheckpointContext, firmId: string, clientId: string, combinationId: string): Promise<{ caseId: string | null; release: number | null; why: string | null }> {
  const t = storySample().thin_case;
  // platform_staff is walled (PF-12): read in the firm, as the front office seed reads its Owner (review I1, round 3).
  const staff = await withFirm(firmId, () => ownerContext(ctx.db, firmId, OFFICER));
  if (!staff) return { caseId: null, release: null, why: `${OFFICER} is not an active staff member of the Sample firm with a current role` };
  try {
    const made = await withFirm(firmId, () => ctx.get(Runtime).openCaseFromOffer(staff, clientId, { combinationId, reference: t.reference, clientActor: t.client })) as { id?: string; pin?: { release_version?: number } } | null;
    return { caseId: made?.id ?? null, release: made?.pin?.release_version ?? null, why: made?.id ? null : "the offer opened no case" };
  } catch (e) {
    const r = e instanceof HttpException ? e.getResponse() as { detail?: unknown; code?: unknown } : null;
    return { caseId: null, release: null, why: `from the client's offer: ${String(r?.detail ?? r?.code ?? (e as Error).message).slice(0, 300)}` };
  }
}

export default {
  async run(ctx) {
    if (ctx.story !== "finished") return;
    const state = thinCase(ctx);
    if (!releaseOne(ctx).visitor || !ctx.vvId) { state.why = "Waits for the Visitor visa's release 1 (a case runs on a release)."; return; }
    const principal = storySample().thin_case.principal, firmKey = readDemoFrontOffice().firmKey, firmId = await firmIdByKey(ctx.db, firmKey);
    const clientId = firmId ? await waitForClient(() => personClientOf(ctx.db, ctx.workspaceId, firmId, firmKey, principal), wonInFrontOffice(principal) ? WON_CLIENT_WAIT_MS : 0) : null;
    Object.assign(state, await ctx.timed("thin case on release 1 (row 16)", () => (clientId && firmId ? openFromOffer(ctx, firmId, clientId, ctx.vvId!) : openThinCase(routesAt(), ctx.vvId!))));
    ctx.log.push(`  finished story: thin case ${state.caseId ? `opened on release ${state.release}${clientId ? `, from ${principal}'s "Open a case?" offer` : ""}` : `not opened: ${state.why}`}`);
  },
} satisfies CheckpointStep;
