# QA-1127 screen review, round 1 (reviewer, fresh context)

**1 Important, 2 Nit, 0 Pre-existing.**
Commit reviewed: `951783c33c1f947824738908722a913ad4f9cab8` (local branch `wip-q1127`); diff `f01186dfb4..951783c33c` (#6758's head).
The working copy's head `1d88c3de44` differs only in the PR body. Isolated copy `rev1127` on :4442 (stopped after use).
Verdict (screen skill): **Ship after fixes.** The approach is right: topics are counted, pages hold at most 5 boxes, and the engine
and browser proofs are real. One of Lead 7's two approval conditions is not met on screen, and no test catches it.

## Findings
**I1 Important: the page heading still shows a page count (Lead 7's condition: "no page count anywhere")**. Bug class:
approval condition not met, and the test does not prove the claim. `web/src/runtime/questionnaire.tsx:733` renders
`<h1>{part.title}</h1>`. The engine titles split pages `"<topic> (i of k)"`: `engine/runtime/client-parts.ts:176`
(a person's split section), `:150` (a relative), `:234` (pages an answer adds). On the finished story, **122 of 170 pages**
have such a heading. Seen on screen: "Personal details (1 of 11)" (builder's `walk/2-page-0-1440.png`; my
`rev/w5-page1-1024-200pct.png`) and "Priya Raman's mother (1 of 4)" (`walk/3-relative-1440.png`). The line above the bar
correctly reads "Priya Raman · Personal details", so the screen gives the count right under the line that leaves it out.
Concept §4 and the PR body both claim "No page count anywhere". `tests/check_qa1127_topics_browser.ts:107` checks
only `r.line` (the `[data-part]` line), so it passes 30/30 with the count on every split page.
Failure scenario: Client A opens Personal details on a phone and reads "(1 of 11)". That is the page count Lead 7 ruled
out, and it shows the 11 steps the topic count was meant to hide.
Fix: on the client page the h1 shows the topic title (`part.topic_title ?? part.title`), or the unit title without
"(i of k)". Keep `data-title` for the checks. Then extend `:107` to test the h1, and the whole `main` text of each page,
against `/\(\d+ of \d+\)|Part \d+ of|page \d+/i`. That check must fail on `951783c33c`.

**N1 Nit: "Every part is answered"** (`web/src/runtime/questionnaire.tsx:571`). The overview now counts topics ("65 of
65 topics done"), but the done notice still says "part". BIC-19: counts say what they count; challenge M5. Bug class: stale
unit word. Fix: "Every topic is answered". Also update the matching strings in `check_bk4c_browser.cjs:179,199-200` and
`check_qa441_next_not_done_browser.cjs:49`.
**N2 Nit: a stale comment** at `tests/check_qa441_next_not_done_browser.cjs:36`. It says the page line names "page i of k",
which contradicts the shipped rule (Lead 7). Fix the comment.

## Questions (left out, for the Lead)
* A latent case, not reached on the release: questions that a form adds to a section **already in the base**. They get a
  second topic with the same name (`client-parts.ts:219`, topic `<section>~new`). My engine probe (scratchpad
  `probe/_rev1127_probe.ts`) gave two "Personal details" topics, and "Personal details · Contact" plus "Contact". On the
  live copy, switching Client A to common-law added 3 topics, all with their own base keys (no `~new`), so I did not raise
  it as a finding. A row could make `~new` questions join their section's base topic.
* Concept §4 says two things about the bar on a page: "shows topics done" and "shows the topic's pages". The build shows
  topics done, which fits Lead 7. Settle the wording in the concept.

## D1-D20 (one line of evidence each)
D1 Requirement fit 1/2: BR-1 to BR-6 are built and tested (engine 39/39, browser 30/30); I1 leaves the Lead 7 condition unmet.
D2 Data integrity: engine property 3 holds (same facts, answers and rows before and after); one PUT on the copy stored once.
D3 Reuse: no new fields; the shared contract change is additive (`topic`, `topic_title`).
D4 Rule integrity: pages with every question hidden are done and skipped (BR-5); 8 such pages on the story.
D5 Stability: the cut is stable (property 4, QA-388); the total stayed at 170 on every page opened.
D6 Freshness/governance: N/A (no content change). D7 AI trust: N/A (no model call).
D8 Orientation: "<Person> · <Topic>" line plus "Answering for …". D9 Flow: Continue goes to the first page not done; Save and continue skips done pages (QA-441 suite).
D10 Language: plain, except I1's "(1 of 11)" and N1. D11 Feedback: In progress / Needs fixing / Done pills; "✓ Saved"; problem summary.
D12 Visual: team tokens, 14 px muted line (QA-1123). D13 Accessibility: axe clean at 375/1024/1440; the h1 takes focus; no sideways scroll at 200 %.
D14 Team look: unchanged components. D15 Speed: a page opens in 96 ms, a save takes 426 ms (isolated copy).
D16 Testability: mutations are recorded and tests fail before the change, but the "no page count" claim is not proved (I1).
D17, D20: simulated only (no intended user walked it). D18 Provenance: unchanged. D19 Closure: the client answers flow end to end; staff views are unchanged.

## BIC scorecard (EXPERIENCE §6, case side; screenshots under scratchpad `walk/` and `rev/`)
| Check | Score | Evidence |
|---|---|---|
| BIC-01 Ask once | N/A | no change to what is asked (BR-6) |
| BIC-02 Asked for a reason | Met | all-hidden pages are skipped and done; "Why we ask" on each question |
| BIC-03, 05-09, 12, 15-17 | N/A | not on this screen's scope |
| BIC-04 Incomplete normal | Met | "1 to answer" and Not started pills; a save with gaps is kept |
| BIC-10 Task list | Met | one row per topic with calculated status; nothing numbered on the overview |
| BIC-11 One primary | Met | "Save and continue" / "Continue where you left off" |
| BIC-13 Errors | Met | a bad date gives "There is a problem" with links, and the typing is kept (`rev/w3`) |
| BIC-14 Help in place | Met | "Why we ask" Details, unchanged |
| BIC-18 States | Met | "Nothing to answer here for now"; saving / saved / failed |
| BIC-19 Low load | **Partly** | at most 5 boxes on every non-list page (measured); but a page count shows on 122 h1s (I1), and "part" vs "topics" (N1) |
| BIC-20 Accessible | Met | keyboard: Enter on Continue opens the page with focus on the h1; 200 % zoom has no sideways scroll |

## Could not check
A real screen reader; an unaided walk by an intended user (D17, D20); the suites the PR body lists other than the engine
test, the new browser check and the QA-441 diff read. I did not rerun them; the builder reports them green.
The graph (`graph.mjs --check`) shows G1, G2, G4 and G5 at 0. I saw `403 /api/demo/status` on client pages (demo chrome)
but did not compare it with the base, so it is not a finding here.

Journey test (reviewer role): **9.5 / 10, pass** (`journey-test-reviewer-2026-12-13.md`).

**Verdict: Changes.** To fix: I1.
Reviewer: Changes 951783c33c1f947824738908722a913ad4f9cab8

## Round 2 (diff only: `951783c33c..e7653464183af43db7d6b411a6025dd4118739d3`)
**0 Important, 2 Nit, 0 Pre-existing.** Isolated copy `rev1127b` on :4442 (stopped after use).

**Round-1 findings**
* **I1 fixed.** `web/src/runtime/questionnaire.tsx:736` renders `topicTitle(part)`. `tests/check_qa1127_topics_browser.ts:113-116`
  checks the h1 against the topic and the whole `main` text against `PAGE_COUNT`. Rerun on :4442: 36 passed, 0 failed. On the thin
  case, page 1 reads h1 "Personal details" under "Tomas Novak · Personal details".
* **N1 fixed** (`:574` "Every topic is answered", with the strings in `check_bk4c_browser.cjs` and `check_qa441_next_not_done_browser.cjs`;
  QA-441 rerun 13/13). **N2 fixed** (`check_qa441_next_not_done_browser.cjs:36`). B3 (the `privacy.tsx:45` aria label) and B4 (`:494`, "In
  progress", with a test at `check_qa1127_topics_browser.ts:97-99`) are fixed too.
* **Duplicate-topic question answered.** `engine/runtime/client-parts.ts:223-228`: added questions join their section's topic.
  `check_pl17_grouping.ts` gives 41/41. With the old engine (951783c33c) put back, it gives 40/41, and the new check fails as it should.
  On the release neither case has a `~new` page (family: 170 pages, 65 topics; thin: 44 pages, 19 topics), and no topic has two titles.
* **B5:** concept line 49 settles it as "topics done", and that matches the build.

**New findings (inside the diff)**
**N3 Nit: "Start" still shows after the client answers part of a page** (`web/src/runtime/questionnaire.tsx:557`). Bug class: the fix
covers the reported case but not the one next to it. `begun` counts only *done* pages. Seen on :4442: as Client B (`user-Q`) on the thin
case, the client answers only marital status on page 1 and presses Save and continue. The overview then reads "0 of 19 topics done", the
row reads "Personal details · In progress", and the button reads **"Start"**. The row and the button disagree. Fix: use the same test
`topicState` uses, `const begun = done > 0 || parts.some((s) => s.answered > 0)`. On a fresh case where the officer filled in answers, this
also gives "Continue where you left off", which matches the row's "In progress" for that topic. Add the one-answer step to the QA-1127
browser check.
**N4 Nit (latent, not reached on the release): a joined page can carry the name of a section an answer took away**
(`engine/runtime/client-parts.ts:226`). Bug class: one topic with two titles. The `~new` page takes the base's topic title (`had.topic`),
but a base page that is the whole topic gets its title again from what it now shows (`:233`). My engine probe used two short sections on
one page, s0 and s1. An answer removes s0 and adds a question to s1. The result: page `s0` has topic `s0` with title "Title of s1", and
page `s1~new` has topic `s0` with title "Title of s0 · Title of s1". So that page's h1 names the removed section, and the overview row
(first page) says something else. Fix: take a joined `~new` page's topic title from the base bucket's output part when it has the same
topic id (fill in the added buckets after the others). Extend the new pl17 check with an "s0 gone" case, `topic_title` the same for
every page of a topic.

**Not checked this round:** a fresh full journey (round 1's 9.5/10 stands; this round I walked only the thin-case overview and page 1 at
1024 px); the other suites the builder lists (not rerun: bk4c, c44, c616, qa445, qa439, acceptance C6.16).

Journey test (reviewer role): **9.5 / 10, pass** (round 1 report `journey-test-reviewer-2026-12-13.md`; the round-2 walk found N3 only).

**Verdict: Approve.** No Important is open. N3 and N4 are Nits that can be fixed in this PR or in a follow-up.
Reviewer: Approve e7653464183af43db7d6b411a6025dd4118739d3
