// PL-16c (CR-363; P-473 (2): "wording is content (AI drafts, a person accepts, Sample until the expert confirms)"): before
// release 1 (110), the library's client wording and IRCC's country lists are seeded (api/src/library-client-words.ts), and
// the Sample author reads and accepts each drafted client wording through the library's own route, so release 1 and the
// releases after it carry them and every case opened on them reads them from its release. The wordings stay Sample
// (drafted in PL-16, not confirmed by the immigration expert). No model call (US$0).
import { ClientWordsRelease } from "../../library-client-words.ts";
import { seedReleaseContent } from "../../library-client-words-seed.ts";
import type { CheckpointStep } from "./_context.ts";

export default {
  async run(ctx) {
    const seeded = await ctx.timed("client wording and country lists (PL-16c)", () => seedReleaseContent(ctx.db, ctx.workspaceId));
    const drafted = await ctx.db.sectionQuestion.findMany({ where: { workspaceId: ctx.workspaceId, clientWordsStatus: "DRAFTED" }, select: { canonicalFieldKey: true, clientQuestionText: true }, distinct: ["canonicalFieldKey"] });
    const svc = ctx.get(ClientWordsRelease), refused: string[] = [];
    let accepted = 0;
    for (const { canonicalFieldKey: key, clientQuestionText: text } of drafted) {
      try { await svc.accept(ctx.author, key, { text }); accepted++; } catch (e) { refused.push(`${key}: ${ctx.said(e)}`); }
    }
    ctx.log.push(`  PL-16c: ${seeded.drafted + seeded.redrafted} client wordings drafted, ${accepted} accepted by the Sample author${refused.length ? `, refused: ${refused.join("; ")}` : ""}; country lists ${seeded.lists.length ? seeded.lists.join(", ") : "unchanged"}`);
  },
} satisfies CheckpointStep;
