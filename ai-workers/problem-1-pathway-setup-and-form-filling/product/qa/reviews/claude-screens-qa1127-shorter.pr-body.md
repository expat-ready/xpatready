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
| topics ≤ 70 and every page ≤ 5 boxes, first page ≤ 5, no page count, axe clean at 375/1024/1440 | `tsx tests/check_qa1127_topics_browser.ts 4440` | pending (rerun on the rebuilt copy) |
| engine: boxes, one topic per page, cap over glue, stable cut, same facts and answers | `tsx tests/runtime/check_pl17_grouping.ts` | 37/37, exit 0 |
| adult's progress counts topics | `tsx tests/check_c616_privacy.ts` | 49/49, exit 0 |
| every questionnaire check passes | `run-suites.sh --changed origin/main..HEAD` | pending |
| reviewer approves | screen-reviewer + screen-breaker | pending |

Mutation: make `boxesOf` return 1 for an address → "1 fail (QA-1127)" and "1 (QA-1127 BR-2)" fail; let a split section's last piece share a page → "1 fail (QA-1127 BR-3)" fails (both run, both red). Fail-before for the browser check: on the copy built before Lead 7's condition, "never a page count" failed on every page (3 FAIL).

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
