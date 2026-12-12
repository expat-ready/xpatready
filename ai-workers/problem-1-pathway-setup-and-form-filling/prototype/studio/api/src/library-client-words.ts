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

  /** The author accepts the client wording of a field's placement: the drafted one as it is, or their own. */
  async accept(actor: Actor, key: string, b: { text?: unknown }) {
    need(actor, "author");
    const workspaceId = await this.ws.id();
    if (b?.text !== undefined && typeof b.text !== "string") fail("Write the question as text.");
    const row = await this.db.$transaction(async (tx) => {
      await lockItem(tx, workspaceId, "field", [key]); await refuseRetired(tx, workspaceId, "field", [key]);
      // The field's placement (its lineage, as the field page reads it: the newest row asking the field).
      const all = await tx.sectionQuestion.findMany({ where: { workspaceId, canonicalFieldKey: key }, orderBy: [{ updatedAt: "desc" }, { version: "desc" }] });
      const lineage = (all.find((r) => r.status !== "RETIRED") ?? all[0])?.lineageKey;
      const rows = all.filter((r) => r.lineageKey === lineage);
      const now = [...rows].sort((x, y) => y.version - x.version)[0];
      if (!now || now.status === "RETIRED") fail("This field is not asked anywhere yet: place it first.", HttpStatus.NOT_FOUND);
      const text = typeof b?.text === "string" && b.text.trim() ? b.text.trim() : now!.clientQuestionText;
      if (!text) fail("There is no drafted client wording to accept: write the question as the client reads it.");
      const problem = clientWordsProblem(text!);
      if (problem) fail(problem);
      return (await revise(tx.sectionQuestion, rows, { clientQuestionText: text, clientWordsStatus: "ACCEPTED", clientWordsBy: actor.id, clientWordsAt: new Date(), origin: "HUMAN" }, actor.id, strip)).row;
    });
    await this.audit.log(workspaceId, actor.id, "updated", "placement", key, `${actor.name} accepted the client wording of ${key} (draft v${row.version}): "${row.clientQuestionText}"; the next release publishes it`, { clientQuestionText: row.clientQuestionText });
    return { key, version: row.version, status: row.status, client_question_text: row.clientQuestionText, client_words_status: row.clientWordsStatus, client_words_by: row.clientWordsBy, client_words_at: row.clientWordsAt };
  }
}

@Controller("api")
export class ClientWordsReleaseController {
  constructor(@Inject(ClientWordsRelease) private readonly s: ClientWordsRelease) {}
  @Post("library/fields/:key/client-words") @HttpCode(200)
  accept(@Headers("x-actor") a: string | undefined, @Param("key") key: string, @Body() b: { text?: unknown }) { return this.s.accept(actorOf(a), key, b ?? {}); }
}
