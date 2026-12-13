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
