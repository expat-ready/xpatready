// PL-16c CLIENT-WORDS AS RELEASE CONTENT (CR-363; Lead 62's ruling on #5900 I1; P-473 (2), P-170). Client wording and
// IRCC's three country lists are library content a release freezes, so a case pinned to a release keeps them when the
// seed changes (engine/snapshot.ts carries them; engine/runtime/case.ts reads them from the case's release).
//   * seedReleaseContent: engine/runtime/client-words.ts DRAFTED onto the placements that ask those facts, as DRAFTED (never
//     shown to a client), and the country lists (engine/runtime/country-lists.ts through countryOptions) as answer lists,
//     a new version only when the values change (one version per form edition). Idempotent; an ACCEPTED wording is never
//     overwritten (a person's accepted wording wins over the seed). No model call (US$0).
//   * POST /api/library/fields/:key/client-words: the author accepts the drafted wording, or their own, which saves a draft
//     version of the placement; the next release publishes it.
// Test: tests/check_pl16c_release_words.ts.
import { Body, Controller, Headers, HttpCode, HttpStatus, Inject, Injectable, Param, Post } from "@nestjs/common";
import { CLIENT_WORD_SLOTS, clientQuestion, COUNTRY_LIST_OF, countryOptions, DRAFTED, MAX_CLIENT_WORDS, wordCount } from "../../engine/runtime/client-words.ts";
import { actorOf, Audit, Db, fail, need, revise, strip, Workspace, type Actor } from "./core.ts";
import { lockItem, refuseRetired } from "./library-items.ts";

type Opt = { key: string; label: string };
/** Where IRCC's three lists come from (P-170): the same edition, URL, checksum and date engine/runtime/country-lists.ts
 *  states in its header (the test checks they agree). */
export const COUNTRY_LIST_SOURCE = "IMM 5257 (09-2023), https://www.canada.ca/content/dam/ircc/documents/pdf/english/kits/forms/imm5257/01-09-2023/imm5257e.pdf, sha256 0dc03b24e7914a178ad29e2cfae811045835a1d36d7a3c35f040251d0aca562e, downloaded 2026-10-19";
const LIST_WORDS: Record<string, string> = { birth: "Country of birth", citizenship: "Citizenship", travel_document: "Country or territory of issue (travel document)" };
export const countryListKey = (fact: string) => `ircc_country.${COUNTRY_LIST_OF[fact]}`;

export type Seed = { drafted?: Readonly<Record<string, string>>; options?: (fact: string) => Opt[] | null; source?: string };
export type Seeded = { drafted: number; redrafted: number; lists: string[] };

/** The seed, run where the library is loaded (Demo's six, the configured checkpoint) and safe to run again. */
export async function seedReleaseContent(db: Db, workspaceId: string, seed: Seed = {}): Promise<Seeded> {
  const drafted = seed.drafted ?? DRAFTED, options = seed.options ?? countryOptions, source = seed.source ?? COUNTRY_LIST_SOURCE;
  const out: Seeded = { drafted: 0, redrafted: 0, lists: [] };
  // Client wording on each lineage's newest row. A DRAFTED wording is not release content (engine/snapshot.ts leaves it
  // out), so it is set on the row as it stands; an ACCEPTED one is a person's and stays.
  const rows = await db.sectionQuestion.findMany({ where: { workspaceId, canonicalFieldKey: { in: Object.keys(drafted) } }, orderBy: { version: "desc" } });
  const seen = new Set<string>();
  for (const r of rows) {
    if (seen.has(r.lineageKey)) continue;
    seen.add(r.lineageKey);
    const text = drafted[r.canonicalFieldKey];
    if (r.status === "RETIRED" || r.clientWordsStatus === "ACCEPTED" || r.clientQuestionText === text) continue;
    await db.sectionQuestion.update({ where: { id: r.id }, data: { clientQuestionText: text, clientWordsStatus: "DRAFTED", clientWordsBy: null, clientWordsAt: null } });
    if (r.clientWordsStatus === "DRAFTED") out.redrafted++; else out.drafted++;
  }
  // IRCC's country lists: a new published version when the values or the source change; the one before is superseded.
  for (const fact of Object.keys(COUNTRY_LIST_OF)) {
    const values = options(fact);
    if (!values?.length) continue;
    const key = countryListKey(fact);
    const all = await db.answerList.findMany({ where: { workspaceId, answerListKey: key }, include: { values: { orderBy: { sortOrder: "asc" } } }, orderBy: { version: "desc" } });
    const live = all.find((l) => l.status === "PUBLISHED");
    const same = live && live.sourceNote === source && live.forFact === fact && JSON.stringify(live.values.map((v) => [v.valueKey, v.label])) === JSON.stringify(values.map((v) => [v.key, v.label]));
    if (same) continue;
    await db.$transaction(async (tx) => {
      if (live) await tx.answerList.update({ where: { id: live.id }, data: { status: "SUPERSEDED" } });
      await tx.answerList.create({ data: { workspaceId, answerListKey: key, version: (all[0]?.version ?? 0) + 1, status: "PUBLISHED", label: `IRCC list: ${LIST_WORDS[COUNTRY_LIST_OF[fact]]}`, sourceBasis: "SOURCE_BACKED", origin: "CODE_MATCH", forFact: fact, sourceNote: source, updatedBy: "system:studio",
        values: { create: values.map((v, i) => ({ valueKey: v.key, label: v.label, sortOrder: i })) } } });
    });
    out.lists.push(key);
  }
  return out;
}

/** A client wording a person writes: a question to "you" in at most 20 words, with only the template words ({you} …). */
export function clientWordsProblem(text: string): string | null {
  const t = text.trim();
  if (!t) return "Write the question as the client reads it.";
  if (t.length > 300) return "Keep the question to 300 characters.";
  const slots = [...t.matchAll(/\{(\w+)\}/g)].map((m) => m[1].toLowerCase()).filter((k) => !(CLIENT_WORD_SLOTS as readonly string[]).includes(k));
  if (slots.length || /[{}]/.test(t.replace(/\{\w+\}/g, ""))) return `Only {you}, {your}, {them} and {yourself} may be in braces: they read "they", "their", "them" and "themselves" when the client answers for someone else.`;
  const read = clientQuestion("", "", { self: false, released: t });
  if (wordCount(read) > MAX_CLIENT_WORDS) return `Keep it to ${MAX_CLIENT_WORDS} words at most (it has ${wordCount(read)}): the form's own words stay one tap away under "Why we ask".`;
  return null;
}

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
