Title: screens: C6.2 QA-1127 — the family questionnaire counted by topic, pages of at most 5 answer boxes (shared contract: contracts/runtime.ts ViewSection topic, topic_title, additive)

Shared contract changed: `contracts/runtime.ts` ViewSection gains optional `topic`, `topic_title` (additive, client view only). No migration.

## What and why
**QA-1127 (UX · Major, qa milestone UI scoring lane 2, 13 Dec):** the family questionnaire read "Part 1 of 106" and part 1 showed 10 answer boxes; PL-17 counted questions, not boxes. The family has 693 visible answer boxes, so "at most 5 boxes a page" and "fewer parts" cannot hold for one unit. Concept `screens/QA-1127/concept.md` (fresh challenge `challenge.md`: build after changes, six Majors folded in) splits them: the client counts **topics** (each of a person's sections, each relative), and **pages** inside a topic hold at most 5 boxes. **Lead 7 approved the concept (13 Dec) with the trade-off (more pages, never shown) and two conditions:** the client never reads a page count (overview and progress line show topics only), and the follow-up row SAME-AS-PRINCIPAL below.

| Measure (finished story family, Client A) | Before (main e57e8e959) | After (this branch) | Target |
|---|---|---|---|
| Counted units the client sees | 107 parts ("Part 1 of 107") | **65 topics** ("x of 65 topics done") | ≤ 70 |
| Boxes on the first page | 10 | **5** | ≤ 5 |
| Pages over 5 boxes (not a list; an address alone at 7) | 26 + 6 relatives | **0** | 0 |
| Pages walked (never shown: Lead 7) | 107 | 170 | more, accepted |
| UX-12's own page and box targets (family of three) | not met | **still not met: not claimed here** | SAME-AS-PRINCIPAL |

## Plan
1. Engine `engine/runtime/client-parts.ts`: `boxesOf(q)` (address 7, date 3, month 2, phone 2, name 2, else 1); pages cut by boxes, the cap winning over the follow-up glue; only whole short sections share a page (a page is in one topic); each client page carries `topic`, `topic_title`; a relative is one topic cut into pages. Base cut kept (QA-388, review I1; QA-439's base order kept).
2. Web `web/src/runtime/questionnaire.tsx`: the overview lists topics by person ("x of N topics done", a topic part-way reads "In progress"); a page line names whom and the topic, no page count; the bar shows topics done; a page whose questions a rule hides all is done and skipped.
3. `engine/runtime/privacy.ts` progressOf and `web/src/runtime/privacy.tsx`: the adult's progress line counts topics.
4. Checks: new `tests/check_qa1127_topics_browser.ts`; `tests/runtime/check_pl17_grouping.ts` extended; the 17 checks that read "Part n of N" or "parts done" read the page line's data (`data-part`, `data-parts`, `data-title`) or "topics done".

## Done when; stop after 3 tries
Done when (the brief's words): "a browser check counts parts and boxes below the concept's targets, all questionnaire checks pass, and the reviewer approves". Stop after 3 tries.

| Done-when line | Test | Result |
|---|---|---|
| topics ≤ 70 and every page ≤ 5 boxes, first page ≤ 5, no page count, axe clean at 375/1024/1440 | `tsx tests/check_qa1127_topics_browser.ts 4441` (fresh isolated copy) | 36/36, exit 0: 65 topics, 170 pages, first page 5 boxes, largest non-list page 5; headings are the topic, no "(i of k)" anywhere, topic states in words |
| engine: boxes, one topic per page, cap over glue, stable cut, same facts and answers, cut order in a topic, topic named for what it asks | `tsx tests/runtime/check_pl17_grouping.ts` | 44/44, exit 0 |
| adult's progress counts topics | `tsx tests/check_c616_privacy.ts` | 49/49, exit 0 |
| every questionnaire check passes | `--changed` selects ALL (shared contract), so each touched suite by its usage line, fresh isolated copy each | `check_case_engine` 86/86 · `check_qa439_deciders_first.ts` 21/21 · `check_qa439_asked_beside` 8/8 · `check_c616_privacy` 49/49 · `check_pl17_grouping_browser` 22/22 · `check_qa445_every_part_browser` 24/24 · `check_qa441_next_not_done_browser` 13/13 · `check_c44_question_types_browser` exit 0 · `check_c616_privacy_browser` 50/50 · `check_bk4c_browser` exit 0 · `qa/check_qa445_save_and_continue` exit 0 · `qa/check_qa439_deciders_first.cjs` 18/18 · `acceptance/C6.16` 15/15 · `check_b157_relative_subject_unique` 11/11 · `runtime/check_b128_relatives` 20/20 (all rerun on fresh copies at aefb0b1a5b) · typecheck.mjs: no new errors · graph.mjs --check exit 0 · count-any 413 = base |
| (pre-existing, not this PR) | same suites on the base (#6758's head f01186dfb4), fresh copies | `runtime/check_runtime_r1c` 2 FAIL ("part 1 is about the application", "labels") and `qa/check_qa_r1c_walk` exit 2 ("Your questionnaire" heading): the same on base and branch; `check_qa441` failed on base (funds not on part 1), fixed here; acceptance setup S2w and S7a fail on both (release signer warning, `PUT /api/library/fees`), so `check_b155_siblings` cannot reach its own steps on either |
| walk like a person at 1440 px (P-352) | finished story on a fresh isolated copy: overview → page 1 → Save and continue → overview → a relative's page | exit 0: overview "65 of 65 topics done"; page 1 "Priya Raman · Personal details", 3 questions; Save and continue 263 ms back to "Every part is answered"; relative page "Priya Raman's mother"; 0 page errors |
| reviewer approves | screen-reviewer + screen-breaker | round 1 on 951783c33c: Changes (I1: the page heading showed "(1 of 11)"; breaker B1 the same, B2–B5 minor); all fixed in fe30b847db and 0ffb6b19ef, I1 with a fail-first test (3 FAIL on the old heading, 36/36 after); round 2 on e765346418: reviewer Approve (N3 Start after a part-answered page, N4 a topic named two ways: both Nits), breaker 5 Minor (R2-1/R2-4 Start vs Continue, R2-2 a list-only section's added questions, R2-3 = N4, R2-5 brothers and sisters not named for whom); all fixed in feb98b5522 and aefb0b1a5b, the engine ones with fail-first tests (pl17 44/44; each new check red without its fix); round 3 (a fresh reviewer, whole head) after the move onto main |

Mutation: make `boxesOf` return 1 for an address → "1 fail (QA-1127)" and "1 (QA-1127 BR-2)" fail; let a split section's last piece share a page → "1 fail (QA-1127 BR-3)" fails (both run, both red). Fail-before for the browser check: on the copy built before Lead 7's condition, "never a page count" failed on every page (3 FAIL). Round 1: put the heading back to `part.title` → "each page's heading is its topic" fails at 375, 1024 and 1440 px; drop the added-questions topic join → "questions an answer adds to a section with pages join its topic" fails.

## Explainer
What changed: the client's questionnaire is counted by topic, and each page holds at most 5 answer boxes.
Why: QA-1127 found 106 parts and 10 boxes on part 1; the boxes are the work, so the count the client reads is now topics.
What could break: checks or links that read "Part n of N" (all updated to the page line's data); per-device "passed" marks for pages renamed by the new cut read Optional once (challenge m5, accepted).

## Follow-up row for the Lead to queue (Lead 7's condition 2)
| SAME-AS-PRINCIPAL | screens + runtime | **Family members reuse the principal's shared facts.** On a family member's page, a fact the principal already answered and the forms ask of both (addresses: residential, mailing, present; contact details) offers "Same as Client A" with one tap, which saves the principal's answer as that person's (the same facts and IRCC meaning; nothing new asked); the page then shows the answer on one line with Change. Finished story family: 22 address questions = 154 boxes, plus contact details; expected about 25-30 fewer pages. Touch: `web/src/runtime/questionnaire.tsx` (page), the answer save route (existing PUT, no new endpoint), one engine helper naming which facts are shared (from the release's placements, P-319), one browser check. Size **M** (1.5 lane-days). Waits on: this PR. Decisions: P-473 (2) client words; BIC-01 ask once. |

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (PL-17 #6405 merged; #6758 QA439-DECIDERS-FIRST and #6805 CP1-PORTAL-Q touch the same files: this branch waits for both to merge, baton), main's code and qa/BUGS.md (QA-1127, QA-388, QA-439, QA-1123) at 13 Dec 16:0x UTC; none duplicate.
Docs read: none (no new library API)
Module card: `web/src/runtime/MODULE.rows/QA-1127.md` adds the new browser check (P-712); entry points, invariants and tables unchanged.

On the demo: http://localhost:4400 → a family case → Client questionnaire as Client A: "x of N topics done", one row per topic by person; open a topic: "Client A · Personal details", at most 5 boxes, Save and continue.
Cost: US$0 (no model call).
Context share: about 45% at the build.

## Questions
None open: Lead 7 approved the concept and the trade-off (13 Dec).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotAJKcLYyTHQPqs5Sh
