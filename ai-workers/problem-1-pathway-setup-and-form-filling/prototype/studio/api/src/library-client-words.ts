// PL-16c CLIENT-WORDS AS RELEASE CONTENT (CR-363; Lead 62's ruling on #5900 I1; P-473 (2), P-170). Client wording and
// IRCC's three country lists are library content a release freezes, so a case pinned to a release keeps them when the
// seed changes (engine/snapshot.ts carries them; engine/runtime/case.ts reads them from the case's release).
//   * seedReleaseContent: engine/runtime/client-words.ts DRAFTED onto the placements that ask those facts, as DRAFTED (never
//     shown to a client), and the country lists (engine/runtime/country-lists.ts through countryOptions) as answer lists,
//     a new version only when the values change (one version per form edition). Idempotent; an ACCEPTED wording is never
//     overwritten (a person's accepted wording wins over the seed). No model call (US$0).
//   * POST /api/library/fields/:key/client-words: the author accepts the drafted wording, or their own, which saves a draft
//     version of the placement; the next release publishes it.
// The seed and the wording check: api/src/library-client-words-seed.ts (no Nest). Test: tests/check_pl16c_release_words.ts.
export { seedReleaseContent } from "./library-client-words-seed.ts";
import { Body, Controller, Headers, HttpCode, HttpStatus, Inject, Injectable, Param, Post } from "@nestjs/common";
import { actorOf, Audit, Db, fail, need, revise, strip, Workspace, type Actor } from "./core.ts";
import { clientWordsProblem } from "./library-client-words-seed.ts";
import { lockItem, refuseRetired } from "./library-items.ts";

@Injectable()
export class ClientWordsRelease {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Workspace) private readonly ws: Workspace, @Inject(Audit) private readonly audit: Audit) {}

  /** The author accepts the client wording of a field's placements: the words they saw (`text`, always sent: break m3),
   *  and `seen`, the wording stored when they read the page; a wording changed since is refused (409, break m4), so a
   *  stale tab never accepts words its person did not see. Every current placement of the field takes it (break m5: a
   *  merged field has more than one, and a case reads whichever its release holds). */
  async accept(actor: Actor, key: string, b: { text?: unknown; seen?: unknown }) {
    need(actor, "author");
    const workspaceId = await this.ws.id();
    if (typeof b?.text !== "string" || !b.text.trim()) fail("Write the question as the client reads it.");
    if (b.seen !== undefined && b.seen !== null && typeof b.seen !== "string") fail("Send the wording you saw as text, or null.");
    const text = (b.text as string).trim();
    const problem = clientWordsProblem(text);
    if (problem) fail(problem);
    const rows = await this.db.$transaction(async (tx) => {
      await lockItem(tx, workspaceId, "field", [key]); await refuseRetired(tx, workspaceId, "field", [key]);
      const all = await tx.sectionQuestion.findMany({ where: { workspaceId, canonicalFieldKey: key } });
      const lineages = [...new Set(all.map((r) => r.lineageKey))].map((l) => all.filter((r) => r.lineageKey === l)).map((rs) => ({ rs, now: [...rs].sort((x, y) => y.version - x.version)[0] })).filter((x) => x.now.status !== "RETIRED");
      if (!lineages.length) fail("This field is not asked anywhere yet: place it first.", HttpStatus.NOT_FOUND);
      if (b.seen !== undefined && lineages.some((x) => (x.now.clientQuestionText ?? null) !== (b.seen ?? null))) fail("The client wording changed since you opened this page: reload it to see the current words, then accept again.", HttpStatus.CONFLICT);
      const out = [];
      for (const x of lineages) out.push((await revise(tx.sectionQuestion, x.rs, { clientQuestionText: text, clientWordsStatus: "ACCEPTED", clientWordsBy: actor.id, clientWordsAt: new Date(), origin: "HUMAN" }, actor.id, strip)).row);
      return out;
    });
    const row = rows[0];
    await this.audit.log(workspaceId, actor.id, "updated", "placement", key, `${actor.name} accepted the client wording of ${key} (draft v${row.version}${rows.length > 1 ? `, ${rows.length} placements` : ""}): "${row.clientQuestionText}"; the next release publishes it`, { clientQuestionText: row.clientQuestionText });
    return { key, version: row.version, status: row.status, client_question_text: row.clientQuestionText, client_words_status: row.clientWordsStatus, client_words_by: row.clientWordsBy, client_words_at: row.clientWordsAt };
  }
}

@Controller("api")
export class ClientWordsReleaseController {
  constructor(@Inject(ClientWordsRelease) private readonly s: ClientWordsRelease) {}
  @Post("library/fields/:key/client-words") @HttpCode(200)
  accept(@Headers("x-actor") a: string | undefined, @Param("key") key: string, @Body() b: { text?: unknown; seen?: unknown }) { return this.s.accept(actorOf(a), key, b ?? {}); }
}
