# PL-16c break report: client wording and IRCC country lists as release content (CR-363)

Commit d57f237f0eaffcde6e7f9c3c1ff1bda92df41695 (branch claude/compassionate-johnson-21chh9). Breaker, 12 Dec 2026.
Setup: isolated copy `brk_pl16c` on :4445 (never :4400), `POST /api/demo/load {"sample":"configured"}` as user-A (131 s, US$0, live AI off). The load log said "42 client wordings drafted, 42 accepted by the Sample author". Releases were made as in `tests/check_pl16c_release_words.ts`: submit (user-A), sign-off (user-C), approve (user-B). Cases were opened by user-O and read by user-P. The copy was stopped afterwards (database dropped).
Scope: the BACKLOG row PL-16c touch list and done-when (`BACKLOG.md:1243`): the placement's client wording and accept state, answer-list country lists, the release step, the case read, the library panel and the migration with its rollback.

## Findings

**M1 (Major): a wording made only of invisible characters is accepted, released and shown to the client as a blank question.**
Steps: `POST /api/library/fields/person.gender/client-words` with x-actor user-A and `{"text":"​"}` returns 200 (ACCEPTED). Release sp.outside, open a case, then `GET /runtime/cases/<id>/questionnaire` as user-P. person.gender's label is `'​'`.
- Accepted the same way: `"​​​"`, U+3164 (Hangul filler), `"‮Have {you} served?"` (right-to-left override, also reached the client view), and text with newlines and tabs inside.
- Expected: a 400 like the one for empty text. Actual: 200, then a blank question on the client's questionnaire.
- Why the review does not catch it: the release change list says only `Question placement person.gender changed`. Its label is the fact key, not the old and new wording, so the SME and the approver cannot see that the text is blank.
- Code: `api/src/library-client-words-seed.ts:53-61` (`clientWordsProblem`: `trim()` does not remove U+200B, and there is no check that a letter is present). The database check does not stop it either: `migration.sql:22-25` uses `btrim()`, which removes only spaces, so `E'\t'` and `E'​'` pass. Change label: `engine/validate.ts:321-338`.

**m1 (Minor): the 20-word limit can be bypassed.** `"word​word…"` (60 words joined by zero-width spaces) returns 200. `wordCount` splits on `\s`, which does not include U+200B (`engine/runtime/client-words.ts`, `wordCount`).

**m2 (Minor): text that is not a question is accepted.** `"12345"`, `"???"` and `"Gender"` all return 200. Nothing requires a question mark or a letter (same function as M1).

**m3 (Minor): an empty or blank text silently accepts whatever is stored.** `{"text":""}`, `"   "`, `"  "` and `"﻿"` each return 200 and accept the stored wording (`library-client-words.ts:35`). The panel's "Accept drafted wording" button also sends `{}` (`client-words-panel.tsx:20`). So a stale tab accepts text the person never saw, for example after the seed has redrafted it. That goes against "a person accepts" (P-473 (2): AI drafts, a person accepts).

**m4 (Minor): no stale-save check on the accept route.** 12 parallel accepts with different texts on person.criminal_history all return 200. Exactly one DRAFT v2 remains, so there is no duplicate row, but the last writer wins with no 409. STANDARDS §4 [M] requires optimistic concurrency (a stale save gets a 409). The request carries no version (`library-client-words.ts:22-38`).

**m5 (Minor): with several placements of one field, the accepted wording can be ignored silently.**
Steps (simulated by SQL): add a second placement of person.national_israeli_passport that sorts first (display_order 0, its own lineage). This is the state a field merge leaves, since `api/src/forms.ts:476` keeps the merged field's lineage key. Then accept a wording.
- The route writes it to only one lineage: the newest updated one (`library-client-words.ts:29-31`).
- The draft snapshot then has two placements for the fact, and the first one has no `client_question`.
- The case reads the first placement (`engine/runtime/case.ts` `placementOf`). Because `frozen` is true, the client gets the meaning-made question, not the accepted one.
- The panel still shows "Accepted" because it reads `placements[0]` by version (`library.tsx:125`).
- The checkpoint accepts once per field (`107-client-words.ts:13`), so any other lineage stays DRAFTED.

**m6 (Minor): the database check has a NULL hole.** Setting `client_words_status = NULL` on an ACCEPTED row while keeping text, by and at passes the check. The OR becomes NULL, and a CHECK treats NULL as passing (`migration.sql:22-25`). The intent ("NULL means no wording") needs `client_words_status IS NOT NULL AND …` in the second and third branches, or `coalesce`. Only reachable by direct SQL.

**m7 (Minor): long text without spaces breaks the panel layout at 1024 px.** Type 300 characters with no spaces into the field. "The client reads:" does not wrap, and the page's scrollWidth becomes 2997 px against a 1024 px window (`client-words-panel.tsx:32`, no `break-words`). Screenshot taken in the copy (not committed).

**m8 (Minor): the country-list change is named in code words.** A changed IRCC list shows in review as `Configuration country_lists: "country_lists changed"` (needs_sme true), with no plain-language name, edition or count.

**Note (not a finding): re-accepting identical text adds a version.** It creates DRAFT v2 with no fingerprint change. That is harmless, but it leaves a pending draft row.

## What held
- Roles: user-B, user-C, user-O and user-P get 403; an unknown actor and a missing header get 401. user-A is the only actor with the author duty (`core.ts:46`, `samples/firms.json`). The panel is read-only for user-B, with the input disabled.
- Braces: `{ your }`, `{{your}}`, `{constructor}`, `{__proto__}` and `{yoür}` get 400. `{YOUR}` and `{Your}` are accepted and resolved. Full-width braces are accepted as plain text.
- Bad body and length: a number, array, null or object as `text` gets 400. 301 characters gets 400; 300 characters and 150 emoji are accepted. Arabic and Hindi text are accepted and read correctly.
- Unknown field keys, path-like keys and a 500-character key get 404. A retired field gets 409 (tested by marking it retired in SQL; the lock and retired check come from `library-items.ts`).
- XSS: `<img src=x onerror=alert(1)>` and `<script>` are stored as text, shown escaped in the panel, and no dialog fired.
- Keyboard: Tab moves from the field to "Accept this wording", and Enter accepts. At 200 % zoom (640 px CSS window) there is no horizontal scroll with normal text.
- DRAFTED never leaks: the snapshot carries only ACCEPTED wording (`snapshot.ts`). The builder's test covers a fact that is DRAFTED only.
- Pinned case: a case on sp.outside release 3 kept `'​'` and 207 citizenship entries after an accept, a list change and release 4. A new case on release 4 read the new wording and 208 entries.
- Fingerprint: after the checkpoint, vv.single and fs.spouse match their release. Only combinations that use an edited field or list show changes; the bookkeeping mark is not fingerprinted. wp.lmia_inside's pending changes (marriage-ceremony field added) are checkpoint content, not PL-16c.
- The DB check refuses: lower-case 'accepted', DRAFTED with a "by", ACCEPTED with no "at", a blank "by", and 301 characters. The `for_fact` pattern refuses `Person.Birth` and `…; drop`.
- Migration and rollback:
  - The migration runs twice cleanly, and again after the rollback.
  - The rollback drops all six columns. As its header says, accepted wordings are lost (49 rows became 0), and pnp.express_entry then shows 8 changed placements.
  - Released cases keep their frozen wording.
  - Running the rollback before the code is rolled back makes the field page return 500, which its header warns about.

Verdict: Changes d57f237f0eaffcde6e7f9c3c1ff1bda92df41695
