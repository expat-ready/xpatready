// PL-16c (CR-363; P-473 (2), P-170): the seed of client wording and IRCC's country lists, and the check of a wording a
// person writes. No Nest, so a check imports it directly (tests/check_pl16c_release_words.ts). The route that accepts a
// wording is api/src/library-client-words.ts.
import { CLIENT_WORD_SLOTS, clientQuestion, COUNTRY_LIST_OF, countryOptions, DRAFTED, MAX_CLIENT_WORDS, wordCount } from "../../engine/runtime/client-words.ts";
import type { Db } from "./core.ts";

export type Opt = { key: string; label: string };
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
  // P-149 exception (Lead 7 on #6513, option A): these rows skip the proposal door only because they are official values
  // cited per P-170, so a list is written (checked before anything is written, review N4) only SOURCE_BACKED and with its citation (tests/check_s6_p149.ts holds both).
  if (!source.trim()) throw new Error("PL-16c: an IRCC country list is written only with its citation (P-170, P-149 exception)");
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

/** Characters a reader cannot see or that move text (break M1, m1): control and format characters (zero-width spaces,
 *  direction marks and overrides, the byte order mark), the Hangul fillers that render blank, line and paragraph
 *  separators, and any whitespace but a plain space (tabs, new lines). */
export const UNSEEN = /[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Zl}\p{Zp}\u115F\u1160\u3164\uFFA0]|[^\S ]/u;
/** A client wording a person writes: a question to "you" in at most 20 words, with a "?", in letters a reader sees,
 *  with only the template words ({you} …). */
export function clientWordsProblem(text: string): string | null {
  const t = text.trim();
  if (!t) return "Write the question as the client reads it.";
  if (t.length > 300) return "Keep the question to 300 characters.";
  if (UNSEEN.test(t)) return "Use letters a reader sees, on one line: invisible characters, tabs, new lines and direction marks are not allowed.";
  if (/ {2}/.test(t)) return "Use one space between words.";
  const slots = [...t.matchAll(/\{(\w+)\}/g)].map((m) => m[1].toLowerCase()).filter((k) => !(CLIENT_WORD_SLOTS as readonly string[]).includes(k));
  if (slots.length || /[{}]/.test(t.replace(/\{\w+\}/g, ""))) return `Only {you}, {your}, {them} and {yourself} may be in braces: they read "they", "their", "them" and "themselves" when the client answers for someone else.`;
  // Break m2: a question in words, as the client is asked it.
  if (!t.includes("?") || (t.match(/\p{L}{2,}/gu) ?? []).length < 2) return "Write it as a question in words, with a question mark.";
  const read = clientQuestion("", "", { self: false, released: t });
  if (wordCount(read) > MAX_CLIENT_WORDS) return `Keep it to ${MAX_CLIENT_WORDS} words at most (it has ${wordCount(read)}): the form's own words stay one tap away under "Why we ask".`;
  return null;
}
