Title: screens: F-10 — the film's first-impression words (QA-1300, QA-1304, QA-1305, QA-1306)

Changed shared contract: `contracts/person-link.ts` (additive: `LINK_WORDS.consentFor(firm)`; `consent` and `consentNote` unchanged). No migration. Live AI off. Cost: US$0.

**F-10 (tech lead, Lead 3, 15 Dec; "these are the film's first-impression words"), screens lane.** Fixes four qa rows from #7258 (`qa/BUGS.md` on its branch `claude/qa-film-path`, not yet merged): QA-1300, QA-1304, QA-1305, QA-1306.

## Explainer
What changed, as a person sees it with recording mode on (IR-1, as the film is shot):
* **Sign-in (QA-1300):** no "Simulated" anywhere: the intro reads "Pick a role; buttons carry you on when work changes hands.", the cards read "ExpatReady staff" / "Firm", the More-people note says "Hand to Client A". Recording off: unchanged.
* **The family case (QA-1304):** no decision number ("P-380 Q3" left the Sample paper-filing reason in `samples/finished-story.json`), no "US$0" (the Review line now reads "Rules checks run on every form each time the case is read. The independent AI review of a filled form runs from the Review page."), and the fee basis drops "Paying is not built." while recording (kept with recording off: the B5 concept's honest note and `check_pl22_k5_plain_browser.ts` read it).
* **Case number (QA-1305):** the case's place line and browser tab, every case sub-page's place line (`useCaseWhere`), and the client's "Case …" line name the case by its number (C-2026-00001), as the case list does; the firm's own reference stays in Details and under the number on the list.
* **Client link (QA-1306):** the link email starts "Sample immigration firm asked you to answer your own questions for your application."; the link page's header and the consent card name the firm ("Your answers go to Sample immigration firm, the firm handling this application. …"); the "Unconfirmed: no counsel" pill is hidden while recording (shown otherwise, as before: Question 3); the tab reads "Your questions · Sample immigration firm"; the Send dialog's "Sample addresses only in the prototype" hint is hidden while recording.
Why: the investor film's first impression (Lead 3). What could break: a test reading the old words (searched: none besides `check_pl22_k5`, kept by the recording-only rule); `/runtime/cases/:id/prepare` and the link's `/me` gain one field each (`case_number`, `firm`; additive).

## Plan
1. Duplicate check (below). 2. Sign-in words under `useRecording` (QA-1300). 3. Case words: seed reason, findings line, fee basis while recording (QA-1304). 4. Case number on the line, tab and client line (QA-1305). 5. Firm name in the email, `/me`, header, tab, consent card; counsel pill hidden while recording; dialog hint (QA-1306). 6. `tests/check_f10_film_words_browser.cjs` on a fresh isolated golden copy at 1440 and 390 px. 7. Fresh reviewer and breaker on the exact head.

## Done when; stop after 3 tries on any step
* QA-1300: "QA-1300 pass" (no "Simulated" on sign-in while recording, 1440 and 390) and "QA-1300 fail-side" (recording off still says it) in `tests/check_f10_film_words_browser.cjs`.
* QA-1304: "QA-1304 pass" (no P-nnn, "US$0", "Paying is not built" on the case while recording, every fold open) and "QA-1304 fail-side" (recording off keeps the build note).
* QA-1305: "QA-1305 pass" (the case page's line and tab, a sub-page's line and the client's line read C-2026-00001) and "QA-1305 fail-side" (the reference still on the case).
* QA-1306: "QA-1306 pass" (email, consent card and the page's tab "Your questions · Sample immigration firm" name the firm; no counsel tag; no prototype words in the dialog) and "QA-1306 fail-side" (recording off shows our tag and hint).
* The check exits 0 on a fresh isolated golden copy started and stopped in the same command; reviewer Approve on the exact head.

Mutation: sign-in.tsx the cards' " · Simulated" shown whatever recording says -> "QA-1300 pass" fails at 1440 and 390 (exit 1)
Mutation: cases.tsx the case page's line back to caseWords (the reference) -> "QA-1305 pass" fails at 1440 and 390 (exit 1)
Mutation: person-link.ts /me's consent back to LINK_WORDS.consent (no firm) -> "QA-1306 pass" (first page names the firm) and "QA-1306 fail-side" fail (exit 1)
(All three in one run on a fresh golden copy f10m :4444: 14 passed, 6 failed, exit 1; restored with git checkout and the web rebuilt.)

## Checks and results (on dfe7226f37)
* `tests/check_f10_film_words_browser.cjs` on a fresh isolated golden copy (f10e :4443, `PLATFORM_SAMPLE_SEED=on`, `demo-golden.sh`), started and stopped in the same command, recording on as filmed, 1440 and 390 px: **20 passed, 0 failed, exit 0**. Earlier runs at 9291982215 and cc00e90572 found two of the check's own reads wrong (a sub-page's tab names the page, not the case; at 390 px the header hides the frame title) and one gap (the link page's tab read "ExpatReady"): fixed in cc00e90572 and dfe7226f37.
* `run-suites.sh --changed origin/main..HEAD` selected ALL (1131 suites: `contracts/person-link.ts` is shared); per `/next` §4 the suites of the touched files ran by their usage lines: `check_bk4a.ts` 22/22, `check_bk4a_browser.cjs` 48/48, `check_c612_fees_browser.ts` 58/58, `check_pl22_k5_plain_browser.ts` 20/20 (d66bcaabc0); `check_bk384_names_browser.ts` 34/34, `check_bk3_client_browser.cjs` 75/75, `check_bk3_frame_browser.cjs` 431/431, `check_c616_privacy_browser.cjs` 50/50 (dfe7226f37; bk3_frame and c616 read the old words on purpose changed here: the line now names the case number, the consent card the firm; updated in a65ef7d28f). `acceptance/C6.16.test.ts` 74/74 (its setup step `setup_vv_m3.ts` printed 44/46 on that copy; untouched by this PR). pr-suites runs the rest on GitHub.
* `npm run typecheck`: no new type errors (15 known, 0 fixed); web `tsc` exit 0 at dfe7226f37. `node product/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 at base 413.
* Walk at 1440 (and 390) by the check above: sign-in, the family case as the officer (every fold open), the client questionnaire, the case as Client A, Send… a link, the client's link from the demo inbox to Before you start, with recording on and off.
* Also on the case's other pages (found by `check_bk3_frame_browser.cjs`): Case check, Review and the answer sheet name the case by its number on their line, and Case check's and Review's headings too (dfe7226f37's parent 9291982215).
* Counsel tag (QA-1306): hidden while recording, shown with recording off, as the link page's own Stand-in chip; the first build gated it on `useDemoChrome`, which reads false on `/link` (the demo status request goes without the client's person), so the tag vanished with recording off too; `useRecording` it is.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md ("F-10", "Simulated people", "consent_note", "caseWords", "Paying is not built"), open PRs (#7258 is qa's records PR that logs these rows; no fix PR open), main's code and qa/BUGS.md on #7258's branch; none. F-10 is not a BACKLOG row on main (`task-spec.py F-10`: no row): built from the Lead's brief.
Docs read: none (no new library API)
Reviewer and breaker: a fresh reviewer and the breaker on this body's own commit (the exact head, nothing committed after it); their verdict is the "Reviewer: <verdict> <full head SHA>" line in the hand-over PR comment.
Card unchanged: no entry point, invariant, table or test line of a module card changes (words only; two additive response fields).

On the demo: :4400 with `?recording=on`: /sign-in, then a case as the officer (place line and tab read C-2026-00001), then Send… a person's link and open it from Demo › Inbox.
Cost: US$0. Context share: about 30%.

## Questions
1. QA-1305 and P-492 (A24-2): `caseName` says words name a case by the firm's own reference when it gave one. This PR names it by its number on the place line, tab and client line only (as the case list leads with the number); `caseName` itself is unchanged (audit lines, toasts). Recommendation: keep this split; confirm or ask the founder.
2. QA-1304's "Stand-in" chip with recording off and QA-1305's Activity "on case 98dcf35b" and client address `/cases/clients/user-P` are not in the Lead's four asks; left for runtime rows.
3. QA-1306's counsel tag still shows with recording off, on any copy (as before). Recommendation: hide it from clients everywhere once counsel's wording lands, or gate it on a staff session; not this row (AGENTS rule 4 asks the mark on legal points).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKGszNJ4e8Eq6jF8iGX
