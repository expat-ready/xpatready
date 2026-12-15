Title: screens: F-10 — the film's first-impression words (QA-1300, QA-1304, QA-1305, QA-1306)

Changed shared contract: `contracts/person-link.ts` (additive: `LINK_WORDS.consentFor(firm)`; `consent` and `consentNote` unchanged). No migration. Live AI off. Cost: US$0.

**F-10 (tech lead, Lead 3, 15 Dec; "these are the film's first-impression words"), screens lane.** Fixes four qa rows from #7258 (`qa/BUGS.md` on its branch `claude/qa-film-path`, not yet merged): QA-1300, QA-1304, QA-1305, QA-1306.

## Explainer
What changed, as a person sees it with recording mode on (IR-1, as the film is shot):
* **Sign-in (QA-1300):** no "Simulated" anywhere: the intro reads "Pick a role; buttons carry you on when work changes hands.", the cards read "ExpatReady staff" / "Firm", the More-people note says "Hand to Client A". Recording off: unchanged.
* **The family case (QA-1304):** no decision number ("P-380 Q3" left the Sample paper-filing reason in `samples/finished-story.json`), no "US$0" (the Review line now reads "Rules checks run on every form each time the case is read. The independent AI review of a filled form runs from the Review page."), and the fee basis drops "Paying is not built." while recording (kept with recording off: the B5 concept's honest note and `check_pl22_k5_plain_browser.ts` read it).
* **Case number (QA-1305):** the case's place line and browser tab, every case sub-page's place line (`useCaseWhere`), and the client's "Case …" line name the case by its number (C-2026-00001), as the case list does; the firm's own reference stays in Details and under the number on the list.
* **Client link (QA-1306):** the link email starts "Sample immigration firm asked you to answer your own questions for your application."; the link page's header and the consent card name the firm ("Your answers go to Sample immigration firm, the firm handling this application. …"); the "Unconfirmed: no counsel" pill shows only as demo chrome (a local copy, recording off); the Send dialog's "Sample addresses only in the prototype" hint is hidden while recording.
Why: the investor film's first impression (Lead 3). What could break: a test reading the old words (searched: none besides `check_pl22_k5`, kept by the recording-only rule); `/runtime/cases/:id/prepare` and the link's `/me` gain one field each (`case_number`, `firm`; additive).

## Plan
1. Duplicate check (below). 2. Sign-in words under `useRecording` (QA-1300). 3. Case words: seed reason, findings line, fee basis while recording (QA-1304). 4. Case number on the line, tab and client line (QA-1305). 5. Firm name in the email, `/me`, header, consent card; counsel pill as demo chrome; dialog hint (QA-1306). 6. `tests/check_f10_film_words_browser.cjs` on a fresh isolated golden copy at 1440 and 390 px. 7. Fresh reviewer and breaker on the exact head.

## Done when; stop after 3 tries on any step
* QA-1300: "QA-1300 pass" (no "Simulated" on sign-in while recording, 1440 and 390) and "QA-1300 fail-side" (recording off still says it) in `tests/check_f10_film_words_browser.cjs`.
* QA-1304: "QA-1304 pass" (no P-nnn, "US$0", "Paying is not built" on the case while recording, every fold open) and "QA-1304 fail-side".
* QA-1305: "QA-1305 pass" (line, tab, sub-page tab and client line read C-2026-00001) and "QA-1305 fail-side" (the reference still on the case).
* QA-1306: "QA-1306 pass" (email, header and consent card name the firm; no counsel tag; no prototype words in the dialog) and "QA-1306 fail-side" (recording off shows our tag and hint).
* The check exits 0 on a fresh isolated golden copy started and stopped in the same command; reviewer Approve on the exact head.

Mutation: (to fill after the run)

## Checks and results
(to fill)

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md ("F-10", "Simulated people", "consent_note", "caseWords", "Paying is not built"), open PRs (#7258 is qa's records PR that logs these rows; no fix PR open), main's code and qa/BUGS.md on #7258's branch; none. F-10 is not a BACKLOG row on main (`task-spec.py F-10`: no row): built from the Lead's brief.
Docs read: none (no new library API)
Card unchanged: no entry point, invariant, table or test line of a module card changes (words only; two additive response fields).

On the demo: :4400 with `?recording=on`: /sign-in, then a case as the officer (place line and tab read C-2026-00001), then Send… a person's link and open it from Demo › Inbox.
Cost: US$0. Context share: about 30%.

## Questions
1. QA-1305 and P-492 (A24-2): `caseName` says words name a case by the firm's own reference when it gave one. This PR names it by its number on the place line, tab and client line only (as the case list leads with the number); `caseName` itself is unchanged (audit lines, toasts). Recommendation: keep this split; confirm or ask the founder.
2. QA-1304's "Stand-in" chip with recording off and QA-1305's Activity "on case 98dcf35b" and client address `/cases/clients/user-P` are not in the Lead's four asks; left for runtime rows.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKGszNJ4e8Eq6jF8iGX
