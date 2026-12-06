# qa capability R1.36 — Simple automation, message many with consent (6 Dec 2026)

**Run:** `/qa capability R1.36`, Lead 38's ask (local_1109056b), cloud qa lane, Opus 5.5 medium. Main `ba0cc0e363` (after #5278, FO-12s screens, merged 08:59Z). Fresh isolated copies only (never :4400), each check twice; live AI off, live sending off (the local email adapter: the fake mail port), US$0. Started ~14:40 IST.

## Verdict: Partial, 2 of 3 clauses confirmed (c2 not: QA-895)

All three clauses work on the screens on the happy path and their fail lines hold. Clause 2 stays `not` on one edge: a Send to a list that changed after the preview reaches people the preview never named (QA-895, reproduced twice). That is the open runtime row **FO-12s-f1**. Lead 34 also ruled the item Partial until FO-12s-f1 lands (#5278 built note, P-305 (3)). So R1.36 moves to Works only when FO-12s-f1 is merged and `probe_r1_36_preview_people.ts` passes, and j_36 is green on GitHub on main's head (P-339).

| Clause | Status | Evidence |
|---|---|---|
| c1 A recipe sends at its time only to people with the purpose's consent | confirmed | j_36 C1 by screens, twice; qa walk W2 (a prospect: message 1 Sent, message 2 Queued); "at its time" for later messages on the test clock: `check_pf20_engine` DW1 (FakeClock: nothing sent before the step's time, sent at it with consent, skipped "NO_CONSENT: MARKETING" without, the run goes on), 62/62 twice |
| c2 message-many skips and counts those without | **not** (QA-895) | Preview, Send and counts work: j_36 C2 ("Will send to 1, skipped 2: no consent 1, over the frequency limit 1."), qa walk W5 ("Will send to 2, skipped 1: no consent 1.", Émile 李 named, a double-clicked Send makes one send, results sent 2 / skipped 1, Fay no mail). **Fails:** preview 2 → a lead joins the list → Send with the same preview key goes to 3 (202, recipientCount 3, Mo emailed), twice |
| c3 switching a recipe off stops queued sends | confirmed | j_36 C3, twice; qa walk W6: the Owner's confirm names 2 people, "Switched off: 4 queued messages cancelled."; the lead and the prospect read "Cancelled: recipe switched off"; 0 queued, no new mail underneath; Add with the recipe off is refused "switched off"; `check_pf20_engine` DW4, DW8-DW10 |

## Suites (each twice, each on a fresh copy)
| Suite | Run 1 | Run 2 |
|---|---|---|
| `tests/check_pf20_engine.ts` (own scratch database) | 62/62 | 62/62 |
| `tests/journeys/j_36.ts` (#5278) | 27/27 (qa_j36_1 :4470) | 27/27 (qa_j36_2 :4470) |
| `tests/check_fo12s_automation_browser.ts` (#5278) | 55/55 (qa_fo12s_1 :4471) | 55/55 (qa_fo12s_2 :4471) |
| `tests/qa/check_qa_r1_36_walk.ts` (new, qa) | 24/24 headed (xvfb, qa36h) | 24/24 headless ×2 (qa36_1, qa36_2) |
| `tests/qa/probe_r1_36_preview_people.ts` (new, qa; fails until FO-12s-f1) | 1/2 (fails as expected) | 1/2 |

GitHub: j_36 green on #5278's head 0adbd5d65 (walks [47618399087](https://github.com/expat-ready/xpatready/actions/runs/47618399087) job 145983825059); main moved 47 web/api files since (none under `front-office/automation/`). qa dispatched walks j_36 on main ba0cc0e36: run [47633043281](https://github.com/expat-ready/xpatready/actions/runs/47633043281), job 146029816571 `walk j_36`: success (P-339 met for j_36; the hold is QA-895 / FO-12s-f1).

## The walk like a person (qa's own, `check_qa_r1_36_walk.ts`)
Headed in a virtual display (the built-in browser pane is not available in a cloud session; xvfb + Playwright headed with slowMo instead), then headless twice. Owner (user-R), Case Manager (user-T), Case Officer (user-O); no Admin exists in the Sample firm (not walked).
* **W1 going-cold mark, lead:** a lead aged 40 days underneath (no movable server clock: ClockPort is `systemClock` in the server) shows "Going cold · No activity for 7 open days (last activity Oct 27 …)"; a lead from today reads "Not going cold. It shows Going cold from Dec 15 … if nothing happens before then." (UX QA-894: "7 open days" is the setting, not the real count.)
* **W2 prospect page:** the mark (not cold: engaged today; stage moves are write-once, so a prospect cannot be aged) and Add to follow-up; Enrolled in shows message 1 Sent, message 2 Queued.
* **W3 roles:** the Case Officer sees Add to follow-up (concept personas and BR-3: Case Officer adds to follow-ups); choose then Cancel enrols nothing; no Message many button; the Case Officer and the Case Manager are refused 403 switching a recipe off by the API.
* **W4 edges:** reload with the dialog open adds nothing; a double-clicked Add makes one run; adding again reads "This person is already in this follow-up."
* **W5 Message many:** empty subject sends nothing; non-Latin subject and name fine; preview counts and names; double-clicked Send = one send; results count; only consenting people mailed.
* **W6 switch off:** as in c3.
* **W7 widths:** 400 and 1024 px, no sideways scroll on the lead's Follow-ups and the Message many dialog; axe clean at 400 px on both. No page error anywhere.

Screenshots (git-ignored, local only): `qa/reports/2026-12-06-capability-R1.36/qa36-*.png`. I looked at the preview and the going-cold lead page: words plain, the reasons sit beside each name, Send says "Send to 2".

## Bugs
0 Blocker · 0 Critical · 1 Major · 1 Minor (new QA-895, QA-894). QA-888 is on main (#5288) and QA-889..893 on open #5272, #5416, #5421, so qa used the next free numbers (first QA-891/892, renumbered at the merge of main).
* **QA-895** (Gap · Major) c2: a Send after the list changed since the preview goes to people never previewed (2 previewed, 3 sent). The dialog says "The list is read again when you press Send: anyone who joined it since is checked for consent the same way", so consent still holds; but the counts differ from the preview. Owner: FO-12s-f1 (runtime). Check: `tests/qa/probe_r1_36_preview_people.ts`.
* **QA-894** (UX · Minor) W1: "No activity for 7 open days" on a lead idle for 40 days: `markOf` returns the firm's setting `n` as `openDays` (`api/src/front-office/automation/recipes/going-cold.ts:36`), and `follow-ups.tsx` prints it as the count. Expected words: "No activity for 7 or more open days" or the real count. Owner: runtime or screens.

## Not tested
Real Cognito, real mail (live off); an Admin role (none in the Sample firm); the shared demo :4400 read-only walk (the cloud copy has no :4400 started); coverage (c8) not run this round; 200% zoom; Lead assignment beyond check_fo12s BR-9 (not in R1.36's Done when).

## Questions for the tech lead
1. Question for the tech lead: once FO-12s-f1 merges, can qa move R1.36 to Works on `probe_r1_36_preview_people.ts` passing plus a walks j_36 run on that main head? Recommendation: yes, with no other part outstanding.
2. Question for the tech lead: QA-894, should "open days" show the real count, or "7 or more"? Recommendation: "7 or more open days" (no server change, one string in `follow-ups.tsx`).

## Suggestions
* A test clock the isolated server can take (e.g. a ClockPort set from a test-only route on isolated copies) so "at its time" and the going-cold mark can be walked by screens: *Later*, *Scaffolding*.
