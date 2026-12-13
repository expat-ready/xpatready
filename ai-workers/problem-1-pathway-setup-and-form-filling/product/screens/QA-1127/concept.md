# QA-1127: the family questionnaire as topics, with short pages inside (concept)

Bug: QA-1127 (UX · Major, qa milestone UI scoring lane 2, 13 Dec): "Part 1 of 106", part 1 shows 10 answer boxes; PL-17
counted questions, not boxes. Rows: PL-17 (UX-12, `design/ux-2026-11-11/03-plan-to-9.md` line 58), BIC-19 ("client pages
hold at most five inputs per page"), BIC-10 ("task list, not stepper"), QA-388 (the total never jumps). No board: the tech
lead approves after the independent challenge (P-223 (4)); `challenge.md` is the fresh challenger's.

## 1. Job and journey
Client A answers for the whole family on a phone. Job: see a short list of what is left, by person, and answer one short
page at a time. Persona: Client A (principal applicant answering for spouse and children). Screen: client questionnaire
(`/cases/:id/questionnaire`, `web/src/runtime/questionnaire.tsx` SqrOverview and SqrPart). Activity C6.2, C4.9.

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
* BR-3 **A page never straddles two topics** (today "Background information (3 of 3) · Government positions" does).
* BR-4 **Stable (QA-388, review I1 of PL-17):** topics and pages are cut once on the questionnaire with no answers given
  (`base`), as today; an answer never moves a question between pages, and the topic total never moves.
* BR-5 **Only what the answers need (BIC-02):** a page whose questions a rule hides is skipped by "Save and continue" and
  is not shown in the topic's "page i of k"; a topic with nothing to ask reads "Nothing to answer" and counts done.
* BR-6 **Same questions, same answers, same IRCC meaning;** official form order kept inside each person (the view's order;
  QA-439's deciders-first order, #6758, is kept). Staff views unchanged.

## 4. Layout (pattern: task list, EXPERIENCE §3)
* Overview: per person (and their relatives under them), one row per **topic**: title, state pill (Not started · In
  progress · Done), chevron. Top: "x of N topics done" and Continue.
* Page header (replaces "Part n of N · title"): `<Person> · <Topic> — page i of k` in the team's 14 px muted style (QA-1123:
  no 13 px). "Save and continue" goes to the next page of the topic, then the next topic's first page.
* `?part=n` addresses stay (pages), so links, the QA-445 pin and "Continue where you left off" work unchanged.

## 4b. Best in class
Tax interviews (topic list, short pages, progress by topic) and GOV.UK task list (sections by person, "x of y completed").
Beat them on: never moving the total while answering (BR-4).

## 4c. Scorecard (changed lines only)
BIC-02 Met (BR-5) · BIC-10 Met (topics are tasks) · BIC-19 Met for every non-list page (BR-2) · BIC-20 unchanged (Tab order
Back, boxes, Why we ask, Save). Others unchanged from PL-17's walk.

## 5. Copy
"12 of 69 topics done" · header "Priya Raman · Personal details — page 2 of 6" · empty topic "Nothing to answer here".

## 6. Contract and tests
* Engine `engine/runtime/client-parts.ts`: `boxesOf(q)` (BR-2); pieces cut by boxes; no cross-topic merge (BR-3); each
  client part carries `topic` and `topic_title`. Contract `contracts/runtime.ts` ViewSection gains optional `topic`,
  `topic_title` (additive; named in the PR's first line). Web: overview and header read them.
* Engine test `tests/runtime/check_pl17_grouping.ts` (extended): BR-2 pass/fail (mutation: weight address 1 → fails),
  BR-3, BR-4 (half-filled copy: same topics and pages), facts and answers equal before and after.
* Browser check `tests/check_qa1127_topics_browser.ts` (new, 375/1024/1440, finished story): counts **topics** on the
  overview and **boxes on every page**; targets below; axe; no sideways scroll; the total equal on every page.
* Existing questionnaire checks updated for the new header (they match "Part n of N" today): qa445, qa441, c44, r1c,
  pl17 browser, golden_2, vv_answer_sheet, j_91; each must pass.

## Targets (the browser check's pass line)
| Measure | Before | Target |
|---|---|---|
| Counted units the client sees (topics) | 107 parts | **≤ 70** topics, by person |
| Pages over 5 boxes (not a list; an address alone allowed at 7) | 26 + 6 relatives | **0** |
| Boxes on the first page | 10 | **≤ 5** (or one address alone) |
| Total pages (screens walked) | 107 | about 146 (**more**, see Question 1) |

## 7. Questions for the tech lead
1. **Screens go up (107 → about 146) while counted topics go down (107 → 69).** No regrouping cuts both: the boxes are the
   work. The levers that cut screens are UX-12's other clauses, not this bug: "same as Client A" for shared facts (22
   addresses = 154 boxes, contact details) and each adult answering on their own link. **Recommendation:** build this as
   the bug's fix; a follow-up row SAME-AS-PRINCIPAL for the shared facts.
2. No conflict with official form order found: pages keep the view's order inside a topic (BR-6).

## Definition of ready
Acceptance test: `tests/check_qa1127_topics_browser.ts` (targets above) + the extended engine test; every existing
questionnaire check green. Waits on: #6758 (QA-439, same files) and #6805 (`questionnaire.tsx`) to merge (baton).
Decisions: P-944, P-473 (2); none open except Question 1.
