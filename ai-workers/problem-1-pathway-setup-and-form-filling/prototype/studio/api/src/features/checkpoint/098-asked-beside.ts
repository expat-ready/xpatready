// QA-439 (QA439-DECIDERS-FIRST; P-319): a question the forms read of every person is asked beside the person's other
// questions named in samples/asked-beside.json, not in the section of the first form box the library grouped it with (a
// form only some people file: a 2024 child kept "Statutory declaration of common-law union" for their full name alone).
// Moved through the author's own placement route (Studio.placeField: who fills, how often, its words and its condition
// kept), before release 1 (step 110) carries it. Data, not code: this file names no fact. US$0, no AI.
import { Studio } from "../../studio.ts";
import type { CheckpointStep } from "./_context.ts";
import { askedBesideFrom } from "./_asked-beside.ts";

export default {
  async run(ctx) {
    const { db, workspaceId, author, said, log } = ctx;
    const studio = ctx.get(Studio), done: string[] = [], left: string[] = [];
    for (const e of askedBesideFrom()) {
      const now = await db.sectionQuestion.findFirst({ where: { workspaceId, lineageKey: e.fact, status: { in: ["DRAFT", "PUBLISHED"] } }, orderBy: { version: "desc" } });
      if (!now) { left.push(`${e.fact}: no question asks it in this library`); continue; }
      const near = await db.sectionQuestion.findMany({ where: { workspaceId, lineageKey: { in: e.beside }, status: { in: ["DRAFT", "PUBLISHED"] } }, orderBy: { version: "desc" }, select: { lineageKey: true, sectionKey: true } });
      const to = e.beside.map((k) => near.find((x) => x.lineageKey === k)).find(Boolean);
      if (!to) { left.push(`${e.fact}: none of ${e.beside.join(", ")} is asked in a section`); continue; }
      if (to.sectionKey === now.sectionKey) { done.push(`${e.fact} (already beside ${to.lineageKey})`); continue; }
      try {
        await studio.placeField(author, e.fact, { sectionKey: to.sectionKey, collectedFrom: now.collectedFrom, repeats: now.repeats, tier: now.tier ?? "case",
          ...(now.questionText ? { questionText: now.questionText } : {}), ...(now.helpText ? { helpText: now.helpText } : {}),
          ...(now.predicateJson ? { condition: now.predicateJson, conditionEffect: now.conditionEffect, conditionPlain: now.conditionPlain ?? undefined } : {}), ruleOnly: now.ruleOnly });
        done.push(`${e.fact} (from ${now.sectionKey} to ${to.sectionKey}, beside ${to.lineageKey})`);
      } catch (err) { left.push(`${e.fact}: ${said(err)}`); }
    }
    log.push(`  asked beside (QA-439, samples/asked-beside.json): ${done.length ? done.join(", ") : "nothing changed"}${left.length ? `; left: ${left.join("; ")}` : ""}`);
  },
} satisfies CheckpointStep;
