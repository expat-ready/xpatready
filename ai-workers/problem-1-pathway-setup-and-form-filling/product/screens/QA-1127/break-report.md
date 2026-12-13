# QA-1127 break report (family questionnaire as topics, pages of at most 5 boxes)

Breaker: a fresh session that did not build the row. Commit 951783c33c (branch `wip-q1127`), isolated copy `brk1127` on
:4447 (stopped after), finished story loaded (`POST /api/demo/reset`, then `POST /api/demo/checkpoints/finished-story`,
`confirm: RESET`, as `user-A`). Client views: family case as `user-P`; the open "thin" case (C-2026-00002) as its client
`user-Q`, with a spouse added by the officer (`user-O`) to get unanswered topics. Playwright with `chromiumOptions({headless:true})`.
Scope: concept "What gets built" (§3 BR-1..BR-6, §4 layout, §5 copy). The builder's `tests/check_qa1127_topics_browser.ts 4447`: 29 passed, 0 failed.

## Breaks

**B1 Blocker: every split topic shows a page count in the page heading ("Personal details (1 of 11)").**
Lead 7 approved on one condition: "no page count anywhere" (concept §4). The grey line now reads "Priya Raman · Personal
details", but the `<h1>` under it still shows `part.title`, and the engine builds that title with the page count in it.
* Steps: finished story, client `user-P`, 375 px, open `/cases/<family>/questionnaire?part=1`. The heading reads
  **"Personal details (1 of 11)"**. `?part=13` gives "National identity document (1 of 3)". A relative's page gives
  "Priya Raman's mother (1 of 3)" (the same title pattern).
* Scale: 122 of the 170 page titles in the client API carry "(n of m)".
* Keyboard and screen reader: opening a topic row moves focus to this heading, so a screen reader reads
  "Personal details (1 of 11)" aloud (seen on the thin case: focus = `H1 Personal details (1 of 11)`).
* It also misleads. On "National identity document (1 of 3)", answering No and pressing Save and continue skips
  pages 2 and 3 (BR-5, correct) and lands on "Signature" (`?part=16`), so "of 3" was never true. On the thin case,
  once the marital status was answered, "Other documentary evidence (2 of 2)" showed with no page "(1 of 2)" (that
  page's form stopped applying).
* Code: `web/src/runtime/questionnaire.tsx:733` (`<h1 …>{part.title}</h1>`); the titles are built at
  `engine/runtime/client-parts.ts:150` (relatives), `:176` (sections) and `:234` (sections added by an answer).
* Why the check misses it: `tests/check_qa1127_topics_browser.ts:107` looks for page counts only in the
  `[data-part]` line, never in the `<h1>`.
* Screenshot (scratch, not committed): `/tmp/claude-0/s/395258189067/scratchpad/thin_p1.png` (thin case, part 1, 375 px). The heading "Personal details (1 of 11)" sits right under
  "Tomas Novak · Personal details".

**B2 Minor: the overview's main button reads "Start" after the client has answered pages.**
* Steps: thin case as `user-Q`. Answer all of page 1 (marital status, date of birth, gender identifier). Open the
  overview. It shows "0 of 20 topics done", the row "Personal details · In progress", and the button **"Start"**.
* Expected: "Continue where you left off". Before this change the label read the parts done; it now reads topics done.
  A topic can have 11 pages, so the client may answer up to 10 pages and still see "Start".
* Code: `questionnaire.tsx:571` (`{done ? "Continue where you left off" : "Start"}`, where `done` now counts topics).

**B3 Minor: words that still say "part" on the client's overview.**
* With every topic done, the overview's notice reads **"Every part is answered"** (`questionnaire.tsx:571`) right
  under "65 of 65 topics done".
* For a person kept private, the card's text reads "0 of 19 topics done", but its progress bar's screen-reader name
  is **"Parts Partner B has done"** (`web/src/runtime/privacy.tsx:45`). Concept §4 (challenge M5) says a count says
  what it counts.

**B4 Minor: a one-page topic's pill says "3 to answer", not one of the three states in the layout.**
* Steps: thin case, the overview under "The application": the row "Personal details" reads **"3 to answer"** (1
  answered, 3 missing). A topic of several pages in the same position reads "In progress".
* Expected (concept §4): Not started · In progress · Done.
* Code: `questionnaire.tsx:325` (`st.length === 1 ? st[0].text : "In progress"`).

**B5 Minor: the page's progress bar does not move while the client works through a long topic.**
* The bar under the page line counts topics done (`questionnaire.tsx:719-720`), so it stays still across all 11
  pages of "Personal details".
* Concept §4 says both things: "the bar on a page shows topics done" and, two bullets later, "The bar on a page shows
  the topic's pages". The build chose the first. The bar is `aria-hidden`.
* Raised so the Lead settles which one the concept means. It is not a separate defect.

## Attempts that held
* **Topic count stable while follow-ups show and hide (BR-4):** family case, `has_national_id` set to Yes by API.
  Before and after: 170 pages and 65 topics. Pages 14 and 15 change from hidden to asked; no question moves page.
  Set back to No in the browser: the topic reads Done and "65 of 65 topics done" again.
* **Save and continue onto hidden pages (BR-5):**
  * Thin case, page 13 answered No, then Save and continue: it goes to `?part=16` (Signature) and skips 14 and 15.
  * Family case: it goes to the overview when nothing else is left.
  * A topic whose pages are open and hidden reads "Not started" or "Done" as it should.
* **`?part=` addresses:**
  * `0`, `-3`, `abc` and `1.9` open page 1.
  * `999` opens the last page (170).
  * `14` (a hidden page) shows "Nothing to answer here for now". There are no page errors.
  * Browser Back and reload keep `?part=13`.
* **Overview against the real answers (BR-1):**
  * 65 topic rows, "x of N topics done" equal to the API's topic count.
  * "In progress" after one of a topic's pages is answered; "Not started" on a person with no answers; "Done" when
    every page is done.
  * A row opens its first page not done (`?part=2` after page 1 was answered).
* **Relative added:** a spouse added by the officer brings their topics, including their parents. Adding a person
  as the client is refused (403). Adding one to the submitted family case is refused (409).
  Removing a relative was not tried: the family case is recorded as submitted and the thin case has no relatives to remove.
* **Adult's privacy view (challenge M5):**
  * "0 of 19 topics done" for the private spouse.
  * The officer's view of that spouse also shows 19 topics (12 + the two parents' pages, keyed by relative).
  * The client's view drops that person's pages.
* **Boxes:** finished story, all 170 pages walked at 375 px. The most on any page that is not a list is 5 boxes, and
  page 1 holds 5. The API's own weights (address 7, date 3, name 2, phone 2) put no cut page over 5, hidden
  questions included.
* **Layout:**
  * No sideways scroll at 375 px, 1024 px, 1440 px, or 512 px CSS (1024 px at 200 % zoom).
  * axe finds nothing serious or critical (builder's check).
  * With the keyboard, the first topic row is reached on the 3rd Tab and Enter opens it. Row buttons are named
    "Personal details Not started".
* **Other views and roles:**
  * Staff views are unchanged: `?mode=agent` has no `topic` on any section.
  * Wrong role: `user-A` gets 403; `user-P` on another family's case gets 404.
  * Two sessions saving the same answer: the stale `expectedId` gets 409 "Changed by someone else".
* **Words:** the overview text has no "Part n of N", no "parts done", and no page total.

## Round 2 (commit e765346418)
Isolated copy `brk1127b` on :4447 (web build of e765346418; stopped after), finished story loaded three times for clean
states. Family case as `user-P`; thin case (C-2026-00002) as `user-Q`, officer `user-O`. An engine probe called
`clientParts` directly for "added pages" (no live data reaches the `~new` path: Priya switched to common-law adds 3
topics, all with their own base keys). Commit feb98b5522 (review round 2, N3 and N4) landed during the run; see R2-4.

### Breaks
**R2-1 Minor: B2 is half fixed. Answers on a page that is not finished still give "Start".**
* Steps: fresh thin case, as `user-Q` answer only the marital status on page 1, and the family name, birth city and
  passport number (pages 2, 7 and 10). Open the overview. It shows "0 of 17 topics done", the row "Personal details ·
  In progress", and the button **"Start"**. Answering the last two questions on page 1 turns it into "Continue where you
  left off" (round 1's B2 steps now pass).
* Code: `questionnaire.tsx:557`: `begun` counts only pages that are done, but the row's "In progress" counts any answer
  (`topicState`, `:490`).

**R2-2 Minor: questions added to a section that is only a list still make a second topic with the same name.**
* Engine probe (scratch `probe2/p.mts`): a person with "Personal details" and "Previous travel" (a list only). An answer
  adds one ordinary question to "Previous travel". `clientParts` gives the topics `trav` "Previous travel" **and**
  `trav~new` "Previous travel", so the overview lists "Previous travel" twice.
* Code: `client-parts.ts:226`: `had` skips base parts that are lists (`!groupKeys.has(x.id)`), so the added questions fall to
  `{ id: "<section>~new" }`. The new test (`check_pl17_grouping.ts`, round 1 question) covers only a section of single
  questions. Not met in live data.

**R2-3 Minor: a topic's added page can carry a different name from the topic's first page (fixed by feb98b5522).**
* Probe: "Employment" and "Education" are short and share a page, which is one topic called "Employment · Education".
  An answer then drops Employment and adds a question to Education. The first page is called "Education", and the added
  page "Employment · Education", in the same topic. So the overview row and the first heading read "Education" while
  the added page's heading reads "Employment · Education".
* At e765346418: `client-parts.ts:235` (the base page is renamed, the added page keeps `had.topic.title`). On
  feb98b5522 both read "Education" (N4). Not met in live data.

**R2-4 Minor (on feb98b5522, by reading code and the case data; that web build was not run): a fresh case now reads
"Continue where you left off".**
* N3 changed `begun` to `parts.some((s) => s.answered > 0)`. A brand-new thin case already has an answer the officer
  recorded: "The application · Personal details" has `answered: 1` (case.uses_representative = Yes) before the client
  opens anything. With N3, the client's first visit says "Continue where you left off". Before N3 it said "Start".
* With an officer's prefill the same happens on e765346418 too: `user-O` answers "US PR card" (one question) and the
  client's first visit reads "1 of 19 topics done", "Continue where you left off" (`done > 0`). That button only opens
  page 1, where the client has never been.
* A suggested basis (not a fix): count the answers the client gave, or the pages the client passed, not every answer.

**R2-5 Minor: a brothers-and-sisters page names the topic twice in its line, and its heading does not say whose it is.**
* Family case, `?part=45`: the line reads "Priya Raman's brothers and sisters · Brothers and sisters" and the `<h1>` reads
  "Brothers and sisters". The same happens on 95 and 170. A parent's page reads "Priya Raman's mother" once, as
  intended.
* Code: `questionnaire.tsx:501` (`pageLine` leaves out the person only when the topic equals `about_label`); the list
  relative's topic title is `g.title` (`client-parts.ts:140`).

### Held
* **B1 heading:** all 170 family pages walked at 375 px. Each `<h1>` equals the API's `topic_title`. No "(i of k)",
  "Part n of N" or "page n of N" anywhere in `main` or in the document title. Parents read "Priya Raman's mother" and
  "…'s father" on all 4 of their pages. List pages read the topic ("Personal details", not "Personal details: list").
  The API's 65 topics each have one name and no count. A topic row and Continue move focus to the `<h1>`.
* **B2 steps:** with page 1 answered, the button reads "Continue where you left off" and opens `?part=2`. On a fresh
  thin case it reads "Start", and the hidden pages 14 and 15 ("Nothing to answer") do not count as begun.
* **B3:** the family overview says "Every topic is answered" under "65 of 65 topics done". Partner B (added by `user-O`,
  date of birth given, made private) shows "0 of 19 topics done", and the bar's name is "Topics Partner B has done".
* **B4:** no row on either case shows a number. "The application · Personal details" (1 answered, 3 missing) reads "In
  progress".
* **Added pages, live:** Priya switched from married to common-law gives 174 pages and 68 topics. There are no `~new`
  parts and no topic name twice under any person. "Statutory declaration…" opens `?part=26` and "Other documentary
  evidence" opens `?part=36`, its first page not done. Both of that topic's pages have the heading "Other documentary
  evidence". Switched back, it returns to 65 topics.
* **Probe, a split section with 7 questions added:** all 4 pages are in topic `pd` "Personal details".
* **Keyboard and zoom:** at 1024 px and 200 % (512 px CSS), Continue is the 3rd Tab and Enter opens `?part=2` with
  focus on `<h1>`. Nothing scrolls sideways. Back returns to the overview; Forward and reload keep `?part=2`.
  No page errors.
