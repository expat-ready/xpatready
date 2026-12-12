Title: migration — screens: PL-16c — client wording and IRCC country lists as release content (CR-363)

**Migration** (`20261212090000_shared__pl16c_client_words`, after main's newest 20261211120000): the tech lead reads the diff before the label. Screens lane, row **PL-16c CLIENT-WORDS AS RELEASE CONTENT** (CR-363; Lead 62's ruling on #5900 I1, `screens/PL-16-client-words/challenge.md`). Live AI off, US$0.

**What and why.**
Today the client's drafted wording (`engine/runtime/client-words.ts` DRAFTED) and IRCC's three country lists (`engine/runtime/country-lists.ts`) are engine code read at render time, so a seed change rewrites every open case at once (STANDARDS §3.1, §3.7, §3.8). Now both are library content a release freezes:
* **Client wording on the placement.** `section_question` gains `client_question_text`, `client_words_status` (DRAFTED · ACCEPTED), `client_words_by`, `client_words_at`. The seed (`api/src/library-client-words-seed.ts`) puts the drafted words on the placements as DRAFTED. A person accepts on Shared library › Fields › <field> (`POST /api/library/fields/:key/client-words`, the author only, ≤ 20 words, only `{you} {your} {them} {yourself}`). Accepting saves a draft version of the placement, and the release publishes it. Only an ACCEPTED wording goes into the snapshot (`placements[].client_question`).
* **Country lists on the release.** `answer_list` gains `for_fact` and `source_note`. The seed writes IRCC's three lists as answer lists `ircc_country.birth|citizenship|travel_document`, with the citation (P-170). A changed list is a new published version and the one before is superseded (one version per form edition). The snapshot carries `country_lists` for the facts the combination asks. These lists are not attached to the field (`answer_list_key`), so option maps, filling and the channel checks are unchanged.
* **Cases read both from their pinned release** (`engine/runtime/case.ts` `releasedWords`, `optionsOf`). A snapshot built since this change carries `client_words_from_release: true`. The mark is bookkeeping and is not in the fingerprint, so no release reads as changed. With the mark, the drafted table is never read for a case, so a DRAFTED wording reaches no client. A release made before PL-16c has no mark and no lists, so it reads the engine's tables as before.
* **The demo:** Load sample six seeds the content. The configured checkpoint gets a new step, `features/checkpoint/107-client-words.ts`: it seeds again, then the Sample author accepts each drafted wording through the library route before release 1 (P-473 (2): "AI drafts, a person accepts, Sample until the expert confirms"). So PL-16's client views read as they did.

**Plan.** 1. Migration and schema. 2. Snapshot and case read. 3. Seed, accept route, checkpoint step. 4. Library panel. 5. Check with a pass and a fail per rule. 6. Reviewer and breaker on the exact head.

**Checks and results** (each command and its exit code; head named in the comment lines):
* `tsx studio/tests/check_pl16c_release_words.ts 4442 xr_studio_screens_pl16c` on a fresh isolated copy (configured checkpoint): at d57f237f 33/33, exit 0; at a814cf16 (breaker fixes) 38/38, exit 0; at 4dd388bd (review I1 fix) 40/40, exit 0
* PL-16's own check, unchanged: `tsx studio/tests/check_pl16_client_words.ts 4443 xr_studio_screens_pl16` on a fresh isolated copy: 60/60, exit 0 (at d57f237f and again at 4dd388bd)
* `tsx studio/tests/runtime/check_case_engine.ts`: 86/86, exit 0 (unchanged).
* `tests/qa/qa_pl16_wording.ts`: 0/4, the same on origin/main (QA-1064, QA-1065: an open qa bug, not this change).
* `node product/tools/graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 at base 413. `tsc -p api/tsconfig.check.json`: no error in the changed files (pre-existing errors in four unrelated tests). `web tsc --noEmit` exit 0.
* `module-cards.py pr …`: FAIL on `api/src/MODULE.cases.md: 41 lines, over 40`. That file is pre-existing on origin/main and not touched here. Row fragments added: `MODULE.library.rows/PL-16c.md`, `MODULE.demo.rows/PL-16c.md`, `features/MODULE.rows/PL-16c.md`, `web/src/pages/MODULE.rows/PL-16c.md`.

Docs read: none (no new library API; Prisma columns and Nest decorators as used elsewhere in this app)

**Before and after:** Shared library › Fields › <field>, "Where it is asked" has a new "Client wording" block. Its pill reads None, "Drafted · Sample: not shown to clients", or "Accepted: in the next release". It shows the wording as the client reads it, with a box and an "Accept drafted wording" / "Accept this wording" button. The screenshot is on the lane's copy (`var/pl16c-library-accepted-1440.png`).

**On the demo:** after Demo › Load the configured checkpoint, open Shared library › Fields › "Physically present at marriage ceremony" (or any field the drafted table names): it shows Accepted. A client part shows the same words as before. After Demo › Load sample six alone, the same field shows "Drafted".

**Cost:** US$0 (no model call).

**Risk:** medium. A schema change on two library tables (additive, nullable). The snapshot gains `country_lists` for combinations with a country fact, so after the seed runs, a draft built from the library differs from its last release by those lists, and the next release carries them. Releases made before this change keep reading the engine's tables.

**How to revert:** revert this PR, then run `prisma/migrations/20261212090000_shared__pl16c_client_words/rollback.sql` (one transaction). Drafted and accepted wordings in the library are lost. Released cases keep theirs, because a release's snapshot is frozen JSON.

**Explainer**
What changed: client wording and IRCC's country lists are stored in the library and copied into each release; cases read them from their own release.
Why: a seed change rewrote every open case at once (CR-363, Lead 62 on #5900 I1); now a case keeps what its release had.
What could break: a combination released before this keeps the engine's tables until its next release; a drafted wording nobody accepted shows the plain rule-made question instead.

**Review round 1 (d57f237f), each finding answered:**
* Reviewer I1 (Important): the change list (`engine/validate.ts` `diff`) did not know `client_words_from_release`, so every release made before PL-16c read as changed. Fixed: the mark is covered (bookkeeping, never a change). `country_lists` and an accepted wording are now named in words for the expert ("Client wording: the client reads "…"", "Country list: IRCC's list, version N (M entries), from IMM 5257 (09-2023)"). Tests: "PL-16c change list (review I1) …" and its fail case.
* Breaker M1 (Major), m1: a wording of invisible characters, or words joined by zero-width spaces, was accepted. Fixed: `clientWordsProblem` refuses control, format, private and unassigned characters, line separators, the Hangul fillers, any whitespace but a space, and double spaces. The database check refuses control, zero-width, direction and filler characters. Tests: "accept check (break M1, m1, m2)", "accept (break M1)", "migration (break m6, M1)".
* m2: text that is not a question in words is refused (at least two words and a "?"). m3: an accept always carries the words the person saw. m4: it also carries the wording they read (`seen`); if that changed, the answer is 409 and nothing is saved. m5: every current placement of the field takes the wording. m6: each branch of the check is true or false, never NULL. m7: the preview wraps long words. Tests: "accept (break m3)", "(break m4)", "migration (break m6, M1)".
* m8 (country list shown as a raw key): fixed with I1.
* Reviewer N1 (seed runs outside the field lock): kept. Only Demo's load and the checkpoint run it, before anyone edits. N2 (placeholders in this body): fixed. P1 (refusals show as a toast, not on the field): pre-existing across the library, not changed here.

**Questions** (each with my recommendation):
1. Question for the tech lead: in the configured checkpoint the Sample author accepts all 43 drafted wordings (step 107), so PL-16's client views stay as they are. Recommendation: keep it. The wordings stay Sample (P-473 (2)), and the demo story shows a person accepting them.
2. Question for the tech lead: the seed runs on Load sample six and in the checkpoint, not at API start, so a running copy gets the new content at its next load. Recommendation: keep it. A start-up seed would change every workspace's draft without anyone acting.
3. Question for the tech lead (from the reviewer): an author can edit an IRCC country list in the library, and the new version would keep the citation of the old one. Recommendation: a follow-up row, so that an edited `ircc_country.*` list has its source re-cited or marked Sample. It is not in this row's touch list.

Mutation: validate.ts `covered` without "client_words_from_release" -> "PL-16c change list (review I1): a release made before PL-16c … lists no change" fails (exit 1)
Mutation: case.ts `releasedWords` returns `released: null` -> "PL-16c words: a release's accepted wording reaches the client" fails (exit 1)
Mutation: case.ts `optionsOf` ignores `country_lists` -> "PL-16c lists: a release's country list is the case's pick list" and "(fail case) … gives no list" fail (exit 1)

**Done when:** (BACKLOG PL-16c; stop after 3 tries on any failing check, then "Question for the tech lead")
* A case pinned to an older release keeps its wording and country lists after the seed changes: "PL-16c pinned case: …" (two checks) and "the release-2 case keeps release 2's words after release 3".
* An author's accepted wording wins over the seed: "PL-16c seed: the author's accepted wording wins over a changed seed", "PL-16c new case: the accepted wording still wins".
* A DRAFTED wording is not shown to clients until accepted: "PL-16c DRAFTED not shown: …", then "accepted then released: a new case reads the accepted wording".
* The library screen shows the accept state (browser, 1440 px, axe): "PL-16c browser 1440px: … Drafted", "… shows Accepted".
* The migration runs after itself and has its rollback: "PL-16c migration: after main's newest", "runs again …, rolls back, and runs again (6, 0, 6)", and its fail case.
* `check_case_engine.ts` and PL-16's checks pass unchanged (results above).
* Reviewer Approve on the exact head; PR labelled.

Duplicate check: searched BACKLOG*.md (PL-16c rows at lines 1243 and 1743, the same row), history/BACKLOG-done-*.md, open PRs (none titled PL-16c), remote branches (none with pl-16/client-word), main's code (`grep client_question_text|for_fact|country_lists`: none), qa/BUGS.md; none
