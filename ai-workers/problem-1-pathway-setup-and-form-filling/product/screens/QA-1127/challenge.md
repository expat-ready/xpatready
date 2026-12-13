# QA-1127: fresh challenge (screen-concept part B)

Challenger: a fresh session that did not draft `concept.md`. Read: QA-1127, QA-388, QA-439 (`qa/BUGS.md`), lane 2 §PL-17,
EXPERIENCE §3 and §6 (BIC-02/10/19), UX-12 (`design/ux-2026-11-11/03-plan-to-9.md` l. 58), `engine/runtime/client-parts.ts`,
`case.ts` l. 616-677, `questionnaire.tsx` (Sqr, SqrOverview, SqrPart, partState, nextNotDone), `api/src/person-link.ts`,
`engine/runtime/privacy.ts`, PR #6758's diff. Measured on the isolated copy (:4440, client view, finished story family).

## Verdict
**Build after these changes.** The two-level split (topics counted, short pages inside) is the right shape and the
arithmetic holds (693 boxes / 5 ≥ 139 pages). Six Majors are gaps in the rules and the test list, not in the idea.

## Objections
**Major (all Needed for the proof)**
* **M1 Targets relabel UX-12.** UX-12's own targets are *part pages ≤ 30, boxes ≤ 250, 0 parts over 5 boxes* for E1's
  family of three. The concept's "≤ 70 topics" is a new unit, not UX-12's pages, and the measured family is larger
  (5 people + 9 relatives). It meets only the box clause; pages go 107 → ~146 and boxes stay 693. Fact (high). Judgment:
  the topic count is a real cut of the overview rows (107 → 69), not of the work (18 of 69 topics hold 1-2 questions).
  Fix: Targets table says UX-12's page and box targets are **not met** by this row and stay open (the SAME-AS-PRINCIPAL
  follow-up); the done-line claims "≤ 5 boxes a page, topics counted", never "shorter questionnaire".
* **M2 BR-4 promises more than today gives.** "The topic total never moves … as today" is not true today: the head of
  `client-parts.ts` and `byBase` (`~new`) add parts when a form starts to apply; relatives are never cut on the base; QA-388
  is still Open. Topics built from sections would appear the same way. Fix: BR-4 = "an answer never moves a question
  between pages or topics; a topic appears only when a form starts to apply (as parts do today)"; the BR-4 test
  checks that, not a fixed total.
* **M3 BR-5 conflicts with BR-4/QA-388 and with today's states.** (a) "page i of k" counting only shown pages makes k
  and i jump inside a topic when an answer hides or shows a page, the same complaint QA-388 makes. (b) An all-hidden
  page reads "Optional" in `partState` (not done), so `nextNotDone` stops on it and its topic never reads Done;
  `progressOf` counts it done *and* optional. Fix: k = the topic's pages as cut (fixed); a page with nothing to ask is
  done in `partState`, skipped by Save and continue, and not offered by Continue; one rule shared by `progressOf`.
* **M4 BR-2 is silent on the glue.** `pieces()` keeps a follow-up on its gate's piece (`reads` glue). A gate plus an
  address (1 + 7 = 8 boxes) breaks BR-2 or the glue. Fix: say the cap wins; the follow-up starts the next page (skipped
  while hidden, M3); engine test with a yes/no + address chain.
* **M5 Other counts still count pages.** `person-link.ts:145` → `privacy.ts` `progressOf`/`progressWords` and web
  `privacy.tsx` say "x of y parts done" over the client view's sections, which become pages: the principal's line for an
  adult would read ~40 pages while the overview reads topics (BIC-19 "counts say what they count"). Fix: `progressOf`
  counts topics, words "topics done"; `check_c616_privacy*` updated.
* **M6 Test list incomplete.** 17 test files match "Part n of N" or "parts done"; §6 names 8. Missing:
  `check_qa445_every_part_browser`, `check_qa441_next_not_done_browser`, `check_bk4c_browser`, `check_c616_privacy`
  (+`_browser`), `check_ir1_recording_browser`, `qa/check_qa_r1c_walk`, `qa/check_qa439_deciders_first`,
  `qa/check_demo_rehearsal_20261212`, `demo/capture-demo`. Fix: list them all in §6; each green.

**Minor**
* m1 Topic pages are not always next to each other: QA-439 interleaving already splits 2 topics (spouse's and a child's
  `military_service`, parts 67/71 and 97/101). "Next page of the topic, then the next topic" contradicts BR-6's view
  order. Fix: Save and continue keeps the view order (`nextNotDone`, as today); a topic is grouping only. Needed.
* m2 ~146 is low: pages are cut on the base and count hidden questions (BR-4); the finished family already has 40 of
  467 questions hidden. Measure the real cut before approval. Needed.
* m3 SqrPart's bar is `(index+1)/total` over all parts; say what it shows (the topic's pages). Needed.
* m4 §5 copy uses a personal name; AGENTS.md rule 5: write "Client A · Personal details — page 2 of 6". Needed.
* m5 New page keys void the device's "passed" marks (`passedParts`, keyed `subject|section`): pages passed as
  Optional before the deploy read "Optional" again. Accept; note it once. Not built.
* m6 Rebase on #6758: its `PartMap.order`/`inBaseOrder` keys parts by `<person>|<part key>`; new page keys must be in
  that order list. The baton already waits on it. Needed.

## What is sound
* Two levels match BIC-10 (task list) and BIC-19 (≤ 5 inputs) at once; no regrouping can do both with one unit.
* 146 screens for 107 is acceptable (judgment): the boxes are the work, BIC-19 is a Must, each page is one glance on a
  phone; the levers that cut screens (shared facts, own links) are correctly left to UX-12's follow-up, not added here.
* `?part=n` stays an index into `view.sections` (pages); the QA-445 pin keys by `partKey`, so it works unchanged.
* Checks: `partOfFact` maps each fact to its page key; a topic's state is its pages' states. No server reader of the
  client view's keys breaks: `api/src/runtime.ts` confirm/add-row read the agent view or a list's own section key,
  which BR-2 keeps whole.
* Contract change is additive (`topic`, `topic_title` optional); staff views untouched; no record or migration.

## Back-end plan
| Element | Record | API | Rule | Test |
|---|---|---|---|---|
| Page cut by boxes | none | client view (sqr) | BR-2, M4 | `check_pl17_grouping.ts` + mutation (address weight 1 fails) |
| No cross-topic page | none | same | BR-3 | same |
| `topic`, `topic_title` | none | `contracts/runtime.ts` ViewSection | BR-1 | contract test, browser overview |
| Stable cut | none | `case.ts` base (`noAnswerParts`) | BR-4 as fixed by M2 | half-filled copy: same pages and topics |
| Empty page skipped, k fixed | none | web `partState`/`nextNotDone` | BR-5 as fixed by M3 | browser: hide a page, k and total unchanged |
| Person progress | none | `person-link.ts` → `progressOf` | M5 | `check_c616_privacy*` |

## Questions for the founder
1. **Accept ~146 short pages (more than 107) so each page has ≤ 5 boxes, counted as ~69 topics?** Recommended: yes;
   fewer screens come from the SAME-AS-PRINCIPAL follow-up, not from wider pages. (The tech lead may settle this
   under P-223 (4).)

## Lead response

## Agreement

## Build discoveries
Builder (screens lane, not the Lead): every Major and the Needed Minors are folded into `concept.md` (M1 targets table and
claim line; M2 BR-4; M3 BR-5; M4 BR-2 cap wins; M5 progressOf counts topics; M6 the 17 files; m1 view order; m2 measured
at build; m3 the bar; m4 no name; m5 accepted; m6 after #6758 merges). The Lead's approval (P-223 (4)) is still owed.
