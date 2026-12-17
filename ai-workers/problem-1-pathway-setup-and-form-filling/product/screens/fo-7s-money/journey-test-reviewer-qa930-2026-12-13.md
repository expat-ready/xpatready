# Journey test: QA930-CARD-FOCUS, Money › Settings › Getting paid › Card payments, refused Connect (reviewer)

Reviewer, 13 Dec 2026. Commit reviewed `3101c5e5845d922f0043af83958aa468da12afe9` (test-only; `section.tsx` unchanged from main). Isolated copy `qa930` on :4931 (db `xr_studio_qa930`, `AI_LIVE=off PLATFORM_IDENTITY=local`, no Stripe key), the builder's copy; never :4400. Headless Chromium through the studio's Playwright. US$0.

Scope: the change is a test fix for one moment of FO-7s2 (the card payments section): after a refused Connect, focus lands on the refusal's words. The journeys below walk that moment; the rest of FO-7s2 was scored in `journey-test-reviewer-fo7s2-p1-fresh-2026-12-04.md` and is not re-scored here (P-26, the scope test).

## Journeys
1. **Main, keyboard only (Owner user-R, 1024 px, CPU slowed 4x).** Open Getting paid; Tab until "Connect with Stripe" has focus; Enter. Expected: "Card payments are not set up on this server yet. Nothing was changed." shows and focus moves onto those words, so a keyboard or screen-reader user is not dropped on the page. Walked 25 times by keyboard and 25 by click at 4x CPU, and 30 + 30 at normal CPU (script `/tmp/claude-0/s/815931689439/scratchpad/walk/walk.mts`).
2. **Error, the same on a normal-speed CPU** (the suite's S3 and K lines, 10 runs, builder's loop observed: below).
3. **Error, a refusal that never takes focus** (the suite's new bare-page fail step): the wait reports it, the suite exits 1.
4. **Recovery: focus a frame late** (the suite's new pass step): accepted, as a person would experience it.
5. **Across the boundary:** none for this change (the refusal ends the journey on this page; S3 confirms nothing was written).

## What held
* Every walk: the keyboard reached the button (13 Tabs; the copy was in the Disconnected state, so the button was "Reconnect"), and the refusal words were exactly the concept's.
* Focus landed on the words in 105 of 110 walks: at once in 98, after the wait in 7.
* **It did not in 5 of 110**: focus stayed on `<body>` for over 10 s. By keyboard 3/25 and by click 1/25 at 4x CPU; by keyboard 1/30 and by click 0/30 at normal CPU. This is review finding 1: an app race at `section.tsx:68`.
* Data underneath (suite S3, every run): no payment account row changed (`NOT_CONNECTED`), no audit line, the page stayed on Getting paid.
* Builder's loop on the same copy and commit (`runs.log`, `t1..t10.log` in the shared scratch): 10 plain and 10 with `CPU_THROTTLE=4`: all exit 0 and 55/55, with the K pass and K fail lines PASS in each.

## Findings
**Major: a keyboard user's focus drops to the page after a refused Connect, in about 1 walk in 20** (review finding 1, Important). App code is unchanged by this PR, but the PR claims QA-930 is fixed. Test findings are in `review-qa930.md`.

## Score (this moment only)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Refused Connect ends with clear words; nothing written (S3) |
| Next step obvious | 1 | Words say nothing changed; the button stays for a retry |
| Plain words | 1 | "Card payments are not set up on this server yet. Nothing was changed." |
| Feedback and state | 1 | Refusal shown in place; focus moves to it |
| Correct data | 1 | S3 fail line: no account change, no audit line, same URL |
| Error recovery | 1 | Retry possible; no dead end |
| Accessibility and screen sizes | ½ | Keyboard walk at 1024 px; axe 0 serious; but focus drops to the page in 5/110 walks |
| Speed | 1 | When focus arrives, it is within a frame of the words (wait 58 ms at 4x) |
| Visual quality | ½ | Not re-checked here (no visual change); carried from the 4 Dec score |
| Trust and sources | 1 | No AI on this screen; the refusal says why |
| **Total** | **9 / 10** | Pass (8 or more, no 0) |

## Could not test
A real screen reader announcing the focused words; an intended user's unaided walk (D17/D20 stay with the founder); the mutation (removing the `ref` focus line) myself, since the brief forbids editing app files: the builder's 54/55 exit 1 is taken from the PR body.
