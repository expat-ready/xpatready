# PL-19 journey test: reviewer, 8 Dec 2026 (fresh review of head 61d795dd31; code = f214cdf0f5)

Own isolated copy `rev6_pl19` on :4437 (runtime range); live AI off, US$0; copy stopped afterwards. Demo › Reset to the six through the API, then walked in headless Chromium (scripted, like a person: read, Tab, Enter, click). This replaces the earlier reviewer's same-day report (git history keeps it).

## Journeys
1. **Author, main path:** "What blocks Visitor visa, and what do I do next?" Open Visitor visa, read the tab, step 5, the tile and the header, press the next step, then open Review and release.
2. **Approver and expert, wrong role:** the same page; the next step must say who it waits for, never a control they lack. The approver also saves the people list by API.
3. **Empty draft:** Study permit › Outside Canada; Review and release must say "nothing to release yet", with a way forward.
4. **Cross-screen:** To review's row for Visitor visa shows the same number.
5. **Recovery:** remove a rule with no reload; the counts follow (the builder's browser check, rerun here).
6. **Screen sizes:** Review at 1440, 1024 and 400 px; Overview at 1024 and 400 px.

## What held
* Every place reads 7 on Visitor visa: tab "Review and release 7 to fix" (aria-label the same), step 5 "Not released yet · 7 problems block release", tile "7 problems block release: see them" (browser check), card "7 draft changes; 7 problems block release · 7 forms to map", list "6 other problems block release · 7 forms to map · 1 warning" plus one "No document line" box, To review "7 problems to fix before release (first: …)".
* Author's header: "Next step · Who can be in this application [Confirm who can apply]". Keyboard: Tab reaches it, and Enter opens `/forms` with focus on `people:card`.
* Approver and expert: "Waiting for the configuration author: Confirm who can apply (Not confirmed yet) · See it on Forms". The approver's API save of the people list gets 403.
* Step 1 says "Choose the checklist page: no page offers this yet" as text, not a link, and it is never the next step.
* Empty draft: the card reads "0 draft changes; nothing to release yet". A warn box "This combination cannot be released yet" has Find forms. The list has only the warning, with no error row.
* After Remove on a rule (no reload), the draft changes went 0 → 3 → 0 and the badge equals the API count (0).
* axe WCAG 2.2 A/AA: no violations on Review at 1440, 1024 and 400 px, or on the empty draft at 1024 px. No sideways scroll at any width. No page or console error.
* The summary answers in 21 ms.

## Findings
* None blocking. One Nit is in `review.md`: the To review half of Done-when 1 is proved by the older `check_uxa2_to_review_browser.cjs:86`, which the PR does not name.
* Words: To review says "problems to fix before release" where the pathway says "problems block release". Same number, and the tech lead agreed it as a later row, so it is not raised.

## Score (QUALITY.md journey score)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | One count of 7 in six places; next step pressed and landed |
| Next step obvious | 1 | Author button; others told whom it waits for |
| Plain words | 1 | "7 problems block release"; To review's wording is an agreed later row |
| Feedback and state | 1 | Rule removal updates the badge and header without reload |
| Correct data | 1 | API parity 87/87; 403 for the wrong role |
| Error recovery | ½ | The "count not loaded: Retry above" state is in code, but I did not force a failed summary |
| Accessibility and screen sizes | 1 | axe clean; keyboard path; 400/1024/1440 with no sideways scroll |
| Speed | 1 | Summary 21 ms; no wait over 1 s |
| Visual quality | 1 | Screenshots at 1440 (Overview) and 1024 (empty Review) in my scratchpad; the box matches the other line boxes |
| Trust and sources | 1 | Sample labels kept; "Proposed by the rules, not confirmed" on step 1 |
| **Total** | **9.5 / 10** | **Pass** (8 or more, no 0) |

To raise error recovery: walk the failed-summary state (the tile's "count not loaded: Retry above", the card's "the problem count could not be loaded") in a browser check.

## Could not test
* A real screen reader, 200 % zoom, and an intended user's unaided walk (D17/D20 stay with the founder).
* A visible (headed) browser: the walk was scripted headless.
