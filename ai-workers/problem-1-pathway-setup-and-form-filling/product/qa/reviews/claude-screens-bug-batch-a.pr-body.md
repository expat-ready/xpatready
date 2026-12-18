Title: screens: BUG-BATCH A (P-1094) — Case page 1 (C6), 3 Minor bugs

Labels: bug-batch

Touches: prototype/studio/web/src/runtime/bug-batch-a.ts prototype/studio/web/src/runtime/privacy.tsx prototype/studio/web/src/runtime/questionnaire.tsx prototype/studio/web/src/runtime/readiness.tsx prototype/studio/web/src/runtime/representative-review.tsx prototype/studio/web/src/runtime/MODULE.rows/BUG-BATCH-A.md prototype/studio/tests/check_bug_batch_a.ts prototype/studio/tests/check_bug_batch_a_browser.cjs

Bug batch A of decision P-1094 (the founder, 18 Dec 07:4x IST: Minor bugs fixed in area batches of up to 15, one PR, one fresh review, qa retests within 2 h of the merge, a bug closes only on a passed retest). Area: **Case page 1 (C6, Film 1 path first)**. No migration, no schema, no money, sign-in or permission change, no immigration value, no new screen, no shared contract changed. Builders never edit `qa/BUGS.md` (P-314): qa closes the rows on its retest. Live AI off; US$0.

## Explainer
What changed, in plain words:
1. **QA-358.** On an adult's own link (for example the partner's), a part that holds an answer the principal gave for them no longer says "…is confirmed before filing (the officer's "Confirm section")". It now says "Answered for you by the person who started the application: it fills your forms now. Keep it as your answer, or change it." The Confirm line under the field (unchanged) names who answered.
2. **QA-360, part 1.** On the case officer's "Own links and privacy" table, a link that no longer works no longer shows the words meant for the person holding it ("Ask whoever sent it for a new one", "Use the newest email"): staff read "Send a new link to let them answer on their own again." / "Only the newest link works." The person's own dead-link page keeps its words (BR-10).
3. **QA-407.** Ready to file's record line ("Prepared by · Reviewed by … <time>") now shows the time in Toronto, the same zone and words as the Representative's review, so one approval reads the same time on both screens (main used the browser's zone there, so in India or UTC the two screens disagreed by hours).

Why: these are the open Minor rows of the case page (C6) whose files no open PR changes, that are not product questions and not already fixed on main.

What could break: (1) only the words under a part on the person's own link (mode `link`); the client's family link and staff views keep theirs. (2) only the officer's table line under a dead link. (3) Ready to file's time line in a browser outside Toronto's zone now shows Toronto's time (as the review already did); in Toronto nothing changes.

## What and why
Duplicate check: searched the open PRs (REST, 50 listed 18 Dec 02:3x UTC), their changed files (REST `pulls/<n>/files`), `BACKLOG.md`, main's code (`grep` for each QA id) and `qa/BUGS.md`. None for QA-358, QA-360 or QA-407. Earlier batches (MINOR-BATCH-B, BULK-MINOR-E, F-10, MINOR-BATCH-S3) already fixed several C6 rows on main: listed below as already fixed, for qa.

Files held by open PRs, so their rows are left (baton): `runtime/cases.tsx` (#7634, #7679, #7484, #7627), `runtime/case-header.tsx` (#7634), `components/ui/controls.tsx` (#7679), `components/frame.tsx` (#7572, #7631), `modules/platform/frame.tsx` (#7677). No open PR touches the four screen files this PR changes (checked through every open PR's file list).

Plan: one rule file `web/src/runtime/bug-batch-a.ts` (no React; each export names its row), wired into its screen; a check per row in `tests/check_bug_batch_a.ts` (FIX, fail side, main, WIRED) and the two screen rows walked like a person in `tests/check_bug_batch_a_browser.cjs`; then the changed suites twice, then the reviewer agent.

Docs read: none (no new library API; `Date.prototype.toLocaleString` with `timeZone` as already used in `representative-review.tsx`).

Card unchanged: web-runtime (`web/src/runtime/MODULE.md`): no entry point, table or invariant changes; the row file `MODULE.rows/BUG-BATCH-A.md` lists the new checks.

### Each QA id

**Fixed here (film-path first: none of the open film-path C6 rows was free to fix; see below):**
* **QA-358** (adult's own link shows staff words): fixed by `web/src/runtime/bug-batch-a.ts` (`linkAnswerWords`) and `web/src/runtime/questionnaire.tsx` (the part's answer words in link mode), proven by `tests/check_bug_batch_a.ts` QA-358 lines and `tests/check_bug_batch_a_browser.cjs` "QA-358" lines (on Partner's own link, Contact information (2 of 6)). qa's own `tests/qa/check_qa357_qa358_c616_words.cjs` still stops on its locator (`getByText(/Answered by Client A/)` after clicking the first "Contact information" part; QA-1127 split the part, so Client A's answer is on part 2 of 6), as qa's close sweep of 16 Dec already said; the batch's browser check walks to the right part instead.
* **QA-360, part 1** (officer's row speaks the adult's words): fixed by `web/src/runtime/bug-batch-a.ts` (`officerLinkWhy`) and `web/src/runtime/privacy.tsx` (the officer's row), proven by `tests/check_bug_batch_a.ts` QA-360 lines and `tests/check_bug_batch_a_browser.cjs` "QA-360" lines. **Part 2 skipped:** whether staff see the whole old and new address instead of the mask (`engine/runtime/privacy.ts` `maskAddress`) is a decision on what staff may see of personal data, a permissions question: its own PR, Question below.
* **QA-407** (one approval, two times): fixed by `web/src/runtime/bug-batch-a.ts` (`torontoWhen`), used by `web/src/runtime/readiness.tsx` and `web/src/runtime/representative-review.tsx`, proven by `tests/check_bug_batch_a.ts` QA-407 lines (with `TZ=UTC`, main's Ready to file line reads "Nov 14, 2026, 02:04 a.m." where the review reads "Nov 13, 2026, 09:04 p.m."; now both read the latter). The row's 5 Dec instances (prospect page, lead page, bell) are front-office screens outside C6 and are left in the row.

**Already fixed on main (for qa's retest; evidence on main 627327e553):**
* **QA-433:** `runtime/filing-changes.tsx:74-76` disables "Add <role>" with the reason when the release's maximum is reached (`addRoleOffer`, `runtime/minor-batch-b.ts`); `tests/check_minor_batch_b.ts` 42/42, exit 0, twice.
* **QA-313:** `runtime/filing-changes.tsx:89,99` shows the add-back and its reason on the person's row (`rowChange`, `rowChangeWords`); `tests/check_minor_batch_b.ts` as above.
* **QA-413 (its 14 Nov part):** `runtime/filing-changes.tsx:94,100` name cells wrap between words (`NAME_CELL_WRAP`); `tests/check_minor_batch_b.ts` as above (the 400 px part already passed qa's check).
* **QA-357:** `privateHeadline` (`runtime/minor-batch-b.ts`) in `runtime/privacy.tsx`; `tests/check_minor_batch_b.ts`, and qa's `tests/qa/check_qa357_qa358_c616_words.cjs` QA-357 line PASS twice on a fresh isolated copy (scr_bba :4471, configured checkpoint).
* **QA-368:** `resendEndsLinkWords` (`runtime/minor-batch-e.ts`) with its confirm in `runtime/privacy.tsx`; `tests/check_bulk_minor_e.ts` 38/38, exit 0, twice.

**Partly fixed on main, the rest skipped (reason):**
* **QA-435:** "(M3)" gone (`tests/check_bulk_minor_e.ts` QA-435 FIX line); "values: cicc" is in no file of web, api, engine or contracts. Left: "(CIC on the form)" is in released sample data (`samples/own-yes-no.json`), and a change there moves every pinned case's release fingerprint (data, not a Minor screen fix); and the Agent view shows the regulatory body as "Cicc" (seen in this PR's 1440 px shot), from the firm record's value: its own fix.
* **QA-437:** Escape returns focus (`components/ui/controls.tsx:100`). Left: the "Stand-in" chip is in the tab order on purpose (`Tip focusable`, so keyboard users reach its tooltip, WCAG 1.4.13): Question below.
* **QA-1303 (film-path):** the firm's pages no longer link to Content (`components/frame.tsx:70`). Left: the module's one name on screen, in `components/frame.tsx`, which #7572 and #7631 change (baton).
* **QA-1304 (film-path):** narrowed on main by F-10 (`api/src/findings.ts:51`, `runtime/review.tsx:116`, `runtime/fees.tsx:145`). Left: the "Stand-in" chip on Own links with recording off; recording hides it (IR-1) and off recording the chip is the honest label (AGENTS rule 4): Question below.
* **QA-1305 (film-path):** F-10 names the case by its number on the case pages' place line and tab (`runtime/questionnaire.tsx:70`, `runtime/cases.tsx:479`, `runtime/review.tsx:48`, `runtime/eligibility.tsx:140`; API `case_number` in `api/src/runtime.ts:817`, `api/src/case-prepare.ts:180,756`). Not re-walked here (qa's `tests/qa/check_qa_film_path_1215.cjs` needs the golden copy): for qa's retest.
* **QA-1310 (film-path):** Home's two zone captions are one (`modules/platform/home/contract.ts:34`). Left: six date formats across six areas, wider than one case-page batch.

**Skipped (reason):**
* **QA-431** (case status "Open" after submission): `runtime/cases.tsx` and `case-header.tsx`, changed by #7634, #7679 (baton).
* **QA-374** (Open a case at a later stage shows no deadline): the Open a case dialog in `runtime/cases.tsx`; #7679 also changes its qa check (baton).
* **QA-393** (error pages' words and headings): (b) the Notice title in `components/ui/controls.tsx` (#7679), (c) `runtime/cases.tsx` (#7634, #7679); (a) alone does not close it.
* **QA-434** (employer line shown when not offered): a product question. `tests/runtime/check_c115_employer_browser.cjs` (C11.5, board r5c frame 1, P-106) asserts the "Not offered: … has no employer facts." line on Open a case and on the case; hiding it would turn a passing design check red. Question below.
* **QA-438** (Start next stage before the study permit is submitted): ruled by the founder (P-1024) as its own row QA438-STUDY-PERMIT-GATE, a server rule (`cannot_start_why`), not a Minor screen fix.
* **QA-310** ("Release 6" for Visitor visa's second release): `releaseLabel` shows the pack number on purpose (G13, QA-140: the same words in the studio and on a case); a product question.
* **QA-369** (may Client A take back the firm's re-addressed link): the founder's question; no decision on main.
* **QA-371** (rest): the last stage's own key details can never be recorded: a product question (left open by MINOR-BATCH-S3).
* **QA-185** (counts without units across five screens): a product question (which counts are one number).
* **QA-447** (list of 5): W5 passes on main; W3 is an engine rule by age, W1, W2 and W4 are configurator and form-order points outside C6's case page.
* **QA-360, part 2:** permissions (above).

**Fewer than 15:** after the rows in open PRs' files, the product questions and the rows already fixed on main, three C6 rows were free to fix.

## Done when
* QA-358, QA-360 (1), QA-407: `tests/check_bug_batch_a.ts` 16/16, exit 0, twice; with main's four screen files put back it fails (Mutation line).
* QA-358, QA-360 (1) on screen: `tests/check_bug_batch_a_browser.cjs` 12/12, exit 0, twice, on a fresh isolated copy (configured checkpoint), with shots at 1440 and 390 px.
* `run-suites.sh --changed origin/main..HEAD` exit 0, twice; `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` not above base; `pr-body-check.py` exit 0; the reviewer agent's Approve on the head. Stop after 3 tries per bug, then skip it with what was found.

Mutation: `tests/check_bug_batch_a.ts` with main 627327e553's `privacy.tsx`, `questionnaire.tsx`, `readiness.tsx` and `representative-review.tsx` put back (this branch's rule file kept): 13/16, exit 1 (head 8ca2800e6b); the 3 failing lines are this PR's WIRED lines (QA-358, QA-360, QA-407). Restored: 16/16, exit 0.

## Checks and results
On head 8ca2800e6b (code as reviewed at 9b0dfec704; the later commit adds only the review file) — this cloud lane's own copies, never :4400, live AI off:
* `TZ=UTC tsx … tests/check_bug_batch_a.ts`: 16/16, exit 0; again 16/16, exit 0.
* `node tests/check_bug_batch_a_browser.cjs 4472` on isolated copy scr_bba2 (fresh, configured checkpoint loaded by `POST /api/demo/load`, started and stopped in one command), head 9b0dfec704: 12/12, exit 0; again 12/12, exit 0 (also 12/12 twice on 8e56b70f, copy scr_bba).
* `tests/check_minor_batch_b.ts` 42/42 exit 0, `tests/check_bulk_minor_e.ts` 38/38 exit 0 (the already-fixed rows' evidence).
* `npx tsc --noEmit -p web`: no errors.
* `run-suites.sh --changed origin/main..HEAD` selects every suite (442: `bug-batch-a.ts` sits under the runtime shell), so per `/next` §4 the touched files' own suites ran by name, twice, on 8ca2800e6b:
  `run-suites.sh --only "check_bug_batch_a.ts check_minor_batch_b.ts check_bulk_minor_e.ts check_c616_privacy.ts check_c616_privacy_browser.cjs check_c76_readiness.ts check_c76_ready_browser.ts check_c83_review_browser.cjs"`: run 1 exit 0 (16/16, 42/42, 38/38, 48/48, 52/52, 92/92, 53/53, 26/26); run 2 exit 0 (the same counts). The PR's GitHub check runs the rest.
* CI `types` on 97af91ce79 found one new type error: `bug-batch-a.ts` imported `contracts/person-link` without `.ts`, which the api tsconfig (node16 resolution) refuses (TS2835). Fixed by importing it as `person-link.ts`, as `minor-batch-e.ts` does. `npm run typecheck`: PASS, no new type errors (15 known, 0 fixed); `check_bug_batch_a.ts` 16/16, exit 0, twice.
* CI `pr-suites` part 1 on 3e044533d1: `check_bug_batch_a_browser.cjs` failed twice, "STOP  fetch failed". Its usage line was not in run-suites' one form (`isolated.sh <name> <port> start && node studio/tests/<file> <port>`; mine had a `curl` to load the checkpoint between them), so CI ran it with no copy. Fixed: the check loads the configured checkpoint itself when Visitor visa is not released, and its usage line is `zsh studio/tools/isolated.sh scr_bba 4509 start && node studio/tests/check_bug_batch_a_browser.cjs 4509` (port 4509, used by no other suite). `run-suites.sh --only "check_bug_batch_a_browser.cjs"` (a blank copy, as CI): PASS 12/12 in 135 s, exit 0; again PASS 12/12 in 131 s, exit 0. Parts 2 and 3 and `fast` passed on 3e044533d1.
* `graph.mjs --check`: exit 0 (G1 0, G2 0). `count-any.mjs --against origin/main`: 413 = base. `pr-body-check.py`: exit 0.

Screens changed (shots on this copy, git-ignored, kept for the reviewer): `qa358-partner-link-contact-1440.png`, `qa358-partner-link-contact-390.png` (Partner's own link, Contact information (2 of 6)), `qa360-officer-own-links-1440.png`, `qa360-officer-own-links-390.png` (the officer's Own links and privacy after a take back). Ready to file's line changes zone only (no layout change).

On the demo: open a family case with an adult partner, send the partner their own link, open it from the demo inbox, go to Contact information (2 of 6); then, as the case officer, take the link back and read the partner's row under Own links and privacy.

Cost: US$0 (no model call). Context share: about 45% of this session.

## Review round 1 (8e852dfb80c5cf80c45ff86af39b1cc6457a5a20): Reviewer Changes
1 Important, 2 Nit, 1 Pre-existing (`product/screens/BUG-BATCH-A/review.md`).
* Important (a not_adult link's words told staff to send a new link; that row has no Send): fixed in a88372d01e (`officerLinkWhy` maps it on its own; new FIX line).
* Nit (the 390 px shot lost the row): fixed in a88372d01e, 9b0dfec704.
* Nit (the row file named qa's check that stops on its locator): fixed in a88372d01e.
* Pre-existing (case screens use Toronto, not a firm's own zone, `api/src/platform/settings.ts:220`): left for a later row.

## Review round 2 (9b0dfec70488bc89584ad1fefd67d792b52f4e34, diff since 8e852dfb80): Reviewer Approve
0 Important, 1 Nit: the not_adult words are in the present tense, so if staff later add a date of birth showing an adult, Send comes back beside them. Main's own `LINK_WORDS.notAdult` has the same gap; not changed here (a push would need another round), noted for qa.

Seen on the walk, outside this PR (pre-existing): at 390 px the Own links and privacy table breaks names mid-word ("Sampl e Client A"), as QA-413 did for People and filings: for qa to log.

## Questions
* Question for the tech lead (QA-434): hide "Relies on an employer case" when not offered (the row's ask) or keep it (C11.5's design, asserted by `check_c115_employer_browser.cjs`)? Recommendation: keep it on Open a case (it explains why no employer link is offered) and hide it on the case page; one screens row.
* Question for the tech lead (QA-437 rest, QA-1304 rest): the "Stand-in" chip is focusable so its tooltip reaches keyboard users, and it shows whenever recording is off. Recommendation: keep both as designed and close those parts as "by design" on qa's retest.
* Question for the tech lead (QA-360 part 2): may staff see the full old and new address of an adult's link? Recommendation: yes for staff only (they already see every answer), in its own permissions PR.
