# Journey test (reviewer role), R1.114 platform banner via j_114, 5 Dec 2026

Commit cf0ee285df61054d9946474a7c532c66585b46fe. Isolated copy j114 on :4483 (checked free; never :4400), started and stopped by walk.mjs; live AI off; US$0. Sample staff and the Sample firm only. Review: `claude-ecstatic-allen-szy1tc.review.md`.

## Journeys (from CAPABILITIES R1.114 and PF-114 part 2)
1. Platform Owner: "put up a notice for tonight's maintenance, for a few minutes": console card sign-in, Banner from the menu, publish EN+FR with start and end (j_114 W1).
2. Firm user (English browser) and firm user (French browser): "do I see the notice now?": Home shows one bar, English then French (W2).
3. Firm user: a notice scheduled for later is not shown before its start (W2) and the current one leaves at its end, on an open page and after reload (W3).
4. Owner: "take it down now": End now; the firm user's next page shows nothing (W4).
5. Support member, wrong role: no menu entry, words at /system/banner, direct publish refused and audited; firm token refused (W5).
6. Firm user dismisses the notice: **not walked** (CAPABILITIES R1.114 "can dismiss it"; review finding 1).

## What held (my run)
`node studio/tests/journeys/walk.mjs j_114 <scratch dir>`: 13/13 PASS, exit 0; the walk waited 165 s for the end at 17:00:00Z; no page errors. W3: `openGone 0`, reload 0, both firm reads null. W4: the bar was gone on Tasks and the firm read was null; there was one end line. W5: the Support menu was Firms, Support, Integrations, Security settings, with no Banner entry.

## Score (each 0, half or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | W1 to W5 pass in my run; Owner publishes, firms see it, End now removes it |
| Next step obvious | 1 | Banner in the console menu; "Publish" opens one dialog; End now asks to confirm (W4) |
| Plain words | 1 | "No banner is showing. Firms see nothing."; refusal "Your roles do not include the permission this page needs." |
| Feedback and state | 1 | Owner page moves current to History after the end (W3); "No banner is showing" after End now |
| Correct data | 1 | one ALLOWED line per publish with before/after; one end line; REFUSED line; `plat_banner` count unchanged on refusal |
| Error recovery | 0.5 | Wrong role refused in words; overlap, stale edit and failed dismiss are not walked here (covered by `check_pf114_banner_browser.ts`, not re-walked) |
| Accessibility and screen sizes | 0.5 | `lang="en"`/`lang="fr"` on each message, `role="status"`; no axe, no 400/1024 px, no keyboard pass in this walk |
| Speed | 1 | bar shows within the 10 s wait on each firm page; it leaves at end + 1 s on an open page (component timer) |
| Visual quality | 1 | `w2-firm-fr-1440.png`: info icon, English bold then French muted, Dismiss at the right, team look |
| Trust and sources | 1 | No AI involved; every message labelled Sample; who published shown on the Owner's page |
| **Total** | **9 / 10** | Pass (8 or more, no 0) |

To raise it: walk Dismiss (journey 6), and add axe plus 400/1024 px and a keyboard pass to the walk, as j_115 does.

## Could not test
A real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); the end-time mutation (needs an app-code edit, forbidden by the brief; read from code instead); a GitHub-runner run (local only).
