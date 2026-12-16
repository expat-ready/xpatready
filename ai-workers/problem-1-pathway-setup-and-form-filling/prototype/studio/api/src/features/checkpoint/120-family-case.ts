// Row 11 (QA-231, P-67; C10.1 rows 11–12, #1009): the story's Sample case (the family of four) opens on its release 1
// through the case officer's own steps, answered from the one Sample record, each form's copy made (C7.1), before row 17
// (170), so the case is seen staying on its release (api/src/sample-case.ts). Validate is a person's step in Adobe
// Reader (P-46, P-171): never simulated here, so the read-back waits for a person. Rows 11 and 12 are said after
// release 2 (140, 150).
// GOLDEN-PRIYA-WON (QA-1362): the family's principal, Priya Raman, is a person the demo front office wins (her retainer is
// signed at the reset, samples/demo-front-office.json), so the won-prospect poll makes her client, with its "Open a case?"
// offer open. The family case is opened from that offer, as the case officer's own click does and as the thin case is
// (125, QA-1307; FO-8-f2 refuses any other opening while the offer is open), so Clients lists her once, with this case,
// and the Prospects board, Clients and the case all read her as a won, signed client. The offer's representative is the
// retainer's (the firm's Owner, user-R), the same as the firm's default representative, so the case's facts and its
// copies are unchanged. A principal the front office does not win, or no client after the wait, opens as before; once her
// client exists, a refused opening is said and nothing else is opened (review r1 N3: a plain opening would make her a
// second client), as the thin case does.
import { HttpException } from "@nestjs/common";
import { ownerContext, readDemoFrontOffice } from "../../demo-front-office.ts";
import { personClientOf } from "../../demo-golden-check.ts";
import { stateOf } from "../../features.ts";
import { CaseForms } from "../../fill-case.ts";
import { waitForClient, WON_CLIENT_WAIT_MS, wonInFrontOffice } from "../../finished-story.ts";
import { firmIdByKey } from "../../firms.ts";
import { Runtime } from "../../runtime.ts";
import { openSampleCase, SAMPLE_CASES, type SampleOpener } from "../../sample-case.ts";
import type { CheckpointContext, CheckpointStep } from "./_context.ts";
import { releaseOne } from "./110-release-one.ts";

export const familyCase = stateOf(() => ({ fam: null as Awaited<ReturnType<typeof openSampleCase>> | null, fromOffer: null as string | null }));

/** The case officer who opens the family case (sample-case.ts's opener). */
const OFFICER = "user-O";

/** GOLDEN-PRIYA-WON: the family case opened from its principal's won client's offer (runs in the Sample firm, inside
 *  openSampleCase), or null to open it as before; a refusal is said in the load's log, never thrown. */
const fromWonClient = (ctx: CheckpointContext): SampleOpener => async ({ combinationId, reference, principal, clientActor }) => {
  if (!wonInFrontOffice(principal)) return null;
  const firmKey = readDemoFrontOffice().firmKey, firmId = await firmIdByKey(ctx.db, firmKey);
  const clientId = firmId ? await waitForClient(() => personClientOf(ctx.db, ctx.workspaceId, firmId, firmKey, principal), WON_CLIENT_WAIT_MS) : null;
  const staff = clientId && firmId ? await ownerContext(ctx.db, firmId, OFFICER) : null;
  const said = (why: string) => { ctx.log.push(`  family case: not opened from ${principal}'s "Open a case?" offer: ${why}; opened as before`); return null; };
  if (!clientId) return said(`no client for ${principal} after ${WON_CLIENT_WAIT_MS / 1000} s`);
  // Her client exists: from here a refusal opens nothing else (thrown in words, kept by openSampleCase as the case's refusal).
  const refused = (why: string): never => { throw new Error(`not opened from ${principal}'s "Open a case?" offer: ${why}`); };
  if (!staff) return refused(`${OFFICER} is not an active staff member of the Sample firm with a current role`);
  try {
    const made = await ctx.get(Runtime).openCaseFromOffer(staff, clientId, { combinationId, reference, clientActor });
    familyCase(ctx).fromOffer = principal;
    return made;
  } catch (e) {
    const r = e instanceof HttpException ? e.getResponse() as { detail?: unknown; code?: unknown } : null;
    return refused(String(r?.detail ?? r?.code ?? (e as Error).message).slice(0, 300));
  }
};

export default {
  async run(ctx) {
    // BK-12: the story's Sample case is the one samples/sample-cases.json's "story" names, opened once its combination
    // has release 1 (row 10).
    const id = [...ctx.keyOf].find(([, k]) => k === SAMPLE_CASES.story)?.[0];
    const released = !!id && ctx.six.combinations.some((c) => c.id === id && releaseOne(ctx).released.includes(c.label));
    const state = familyCase(ctx);
    state.fam = released && id ? await ctx.timed("sample family case (rows 11, 12)", () => openSampleCase(ctx.db, ctx.get(Runtime), ctx.get(CaseForms), id, SAMPLE_CASES, fromWonClient(ctx))) : null;
    if (state.fromOffer) ctx.log.push(`  family case: opened from ${state.fromOffer}'s "Open a case?" offer (a won client)`);
  },
} satisfies CheckpointStep;
