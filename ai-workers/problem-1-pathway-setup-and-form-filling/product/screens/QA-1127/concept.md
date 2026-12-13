# QA-1127: the family questionnaire as topics, with short pages inside (concept)

Bug: QA-1127 (UX · Major, qa lane 2, 13 Dec): "Part 1 of 106", part 1 shows 10 answer boxes (PL-17 counted questions). Rows: PL-17 (UX-12, `design/ux-2026-11-11/03-plan-to-9.md` line 58), BIC-19 ("client pages
hold at most five inputs per page"), BIC-10 ("task list, not stepper"), QA-388 (the total never jumps). No board: the tech
lead approves after the independent challenge (P-223 (4)); `challenge.md` is the fresh challenger's.

## 1. Job and journey
Client A, answering for the family on a phone, sees what is left by person and answers one short page at a time.
Screen: client questionnaire (`/cases/:id/questionnaire`, `questionnaire.tsx` SqrOverview, SqrPart). C6.2, C4.9.

## 2. Measured before (main e57e8e959, isolated copy, finished story family case, Client A, API + 375 px)
| Measure | Before |
|---|---|
| Parts counted to the client ("Part n of N", the overview rows) | **107** (qa saw 106 on 1624c66b8) |
| Boxes on the first part ("Details of visit to Canada (1 of 2)") | **10** (an address of 7 + 3) |
| Parts that are not a list over 5 boxes (relatives included) | **26** + 6 relatives (15 boxes each) |
| Visible questions / visible answer boxes, whole family | 427 / **693** |
| Topics (each person's source sections, each relative one) | 69 |

Boxes counted as the page draws them: address 7, date 3, month-and-year 2, phone 2, name 2, every other answer 1.
**Arithmetic (why this is two levels):** 693 boxes at ≤ 5 a page is at least 139 pages, so "fewer parts" and "≤ 5 boxes"
cannot both hold for the same unit. Today's one unit ("part") serves as both the counted step and the page. The fix splits
them, as tax interviews and GOV.UK task lists do: the client counts **topics**, and pages are short steps inside one topic.

## 3. Business rules
* BR-1 **Topics are what is counted.** A topic is one of a person's sections as the release places it, or one relative
  (one per relative, PL-17). The overview lists topics by person; its progress line counts topics ("12 of 69 topics done").
  Source: BIC-10, qa's QA-1127 expectation ("sections done out of sections").
* BR-2 **A page holds at most 5 answer boxes**, counted as in §2; one question with more than 5 (an address, 7) is alone
  on its page. A repeating list (entries) stays one page, whole (PL-17; an entry is never split). Source: BIC-19.
  **The cap wins over the follow-up glue** (challenge M4): a follow-up that would take its gate's page over 5 boxes starts
  the next page of the same topic (skipped while hidden, BR-5). Engine test: a yes/no + address chain.
* BR-3 **A page never straddles two topics** (today "Background information (3 of 3) · Government positions" does).
* BR-4 **Stable (QA-388, review I1 of PL-17; corrected per challenge M2):** topics and pages are cut once on the
  questionnaire with no answers given (`base`), as today; an answer never moves a question between pages or topics. A
  topic appears only when a form starts to apply, as parts do today (QA-388 stays open for that case; not fixed here).
* BR-5 **Only what the answers need (BIC-02; challenge M3):** a page whose questions a rule hides all is **done** in
  `partState`, skipped by Save and continue, never offered by Continue; a topic of only such pages reads Done.
* BR-6 **Same questions, same answers, same IRCC meaning;** official form order kept inside each person (the view's order;
  QA-439's deciders-first order, #6758, is kept). Staff views unchanged.

## 4. Layout (pattern: task list, EXPERIENCE §3)
* Overview: per person (and their relatives under them), one row per **topic**: title, state pill (Not started · In
  progress · Done), chevron. Top: "x of N topics done" and Continue.
* Page header (replaces "Part n of N · title"): `<Person> · <Topic>` in the team's 14 px muted style (QA-1123: no 13
  px). **No page count anywhere** (Lead 7, approval): the bar on a page shows topics done; a topic part-way reads "In progress". "Save and continue" goes to the next page of the topic, then the next topic's first page.
* `?part=n` addresses stay (pages), so links, the QA-445 pin and "Continue where you left off" work unchanged.
* Save and continue keeps the view's order (`nextNotDone`, as today; QA-439's interleaving can put a topic's pages apart,
  challenge m1); a topic is grouping on the overview, not a separate walk. The bar on a page shows topics done, the overview's count (Lead 7: no page count; review round 1, breaker B5, settled it this way). The page heading is the topic's name, never "(i of k)" (review I1).
* The adult's progress line (`person-link.ts` → `engine/runtime/privacy.ts` progressOf, `privacy.tsx`) counts topics,
  "x of y topics done" (challenge M5: counts say what they count).
* Pages passed as Optional on a device before the change read Optional again once (new page keys; challenge m5): accepted.

## 4b-4c. Best in class; scorecard
Tax interviews (topics, short pages) and GOV.UK task list (by person, "x of y completed"); beat them: no total moves (BR-4).
BIC-02 Met (BR-5) · BIC-10 Met (topics are tasks) · BIC-19 Met on every non-list page (BR-2) · others as PL-17's walk.

## 5. Copy
"12 of 69 topics done" · header "Client A · Personal details" · empty topic "Nothing to answer here".

## 6. Contract and tests
* Engine `engine/runtime/client-parts.ts`: `boxesOf(q)` (BR-2); pieces cut by boxes; no cross-topic merge (BR-3); each
  client part carries `topic` and `topic_title`. Contract `contracts/runtime.ts` ViewSection gains optional `topic`,
  `topic_title` (additive; named in the PR's first line). Web: overview and header read them.
* Engine test `tests/runtime/check_pl17_grouping.ts` (extended): BR-2 pass/fail (mutation: weight address 1 → fails),
  BR-3, BR-4 (half-filled copy: same topics and pages), facts and answers equal before and after.
* Browser check `tests/check_qa1127_topics_browser.ts` (new, 375/1024/1440, finished story): counts **topics** on the
  overview and **boxes on every page**; targets below; axe; no sideways scroll; the total equal on every page.
* Existing checks that match "Part n of N" or "parts done" (17 files, challenge M6), each updated and green:
  `check_pl17_grouping_browser`, `check_qa445_every_part_browser`, `check_qa441_next_not_done_browser`,
  `check_c44_question_types_browser`, `check_vv_answer_sheet`, `check_bk4c_browser`, `check_c616_privacy` (+`_browser`),
  `check_ir1_recording_browser`, `runtime/check_runtime_r1c`, `qa/check_qa445_save_and_continue`, `qa/check_qa_r1c_walk`,
  `qa/check_qa439_deciders_first`, `qa/check_qa_golden_2`, `qa/check_demo_rehearsal_20261212`, `journeys/j_91`,
  `demo/capture-demo` (the build re-greps; any further match joins the list).

## Targets (the browser check's pass line)
| Measure | Before | Target |
|---|---|---|
| Counted units the client sees (topics) | 107 parts | **≤ 70** topics, by person (65 measured) |
| Pages over 5 boxes (not a list; an address alone allowed at 7) | 26 + 6 relatives | **0** |
| Boxes on the first page | 10 | **≤ 5** (or one address alone) |
| Total pages (screens walked) | 107 | 170 measured (**more**; never shown to the client: Lead 7) |
| UX-12's own targets (pages ≤ 30, boxes ≤ 250, family of three) | not met | **still not met: this row does not claim them** |

This row claims "≤ 5 boxes a page, topics counted", never "a shorter questionnaire": the boxes stay 693 (challenge M1).
UX-12's page and box targets stay open for the SAME-AS-PRINCIPAL follow-up.

## 7. Questions for the tech lead
1. **Screens go up (107 → about 146) while counted topics go down (107 → 69).** No regrouping cuts both: the boxes are the
   work. The levers that cut screens are UX-12's other clauses, not this bug: "same as Client A" for shared facts (22
   addresses = 154 boxes, contact details) and each adult answering on their own link. **Recommendation:** build this as
   the bug's fix; a follow-up row SAME-AS-PRINCIPAL for the shared facts.
2. No conflict with official form order found: pages keep the view's order inside a topic (BR-6).

**Lead 7 (13 Dec): approved with the trade-off; conditions: no page count shown; SAME-AS-PRINCIPAL row in the PR.**

## Definition of ready
Acceptance test: `tests/check_qa1127_topics_browser.ts` (targets above) + the extended engine test; every existing
questionnaire check green. Waits on: #6758 (QA-439, same files) and #6805 (`questionnaire.tsx`) to merge (baton).
Decisions: P-944, P-473 (2); none open except Question 1.
