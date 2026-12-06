# AS-2cs journey test (fresh reviewer, 6 Dec), head b580a3714b

Copy `fresh_as2cs` on :4579, PLATFORM_IDENTITY=local, live AI off, US$0, stopped after use. Walked through the builder's real-browser check
(Playwright, real routes, 47/47 with JOURNEY_STRICT=1) plus my own Playwright probe of three failure paths and a curl timing of the new reads.
No headed walk by eye of my own: screenshots are the check's set in `screenshots/` (git-ignored).

## Journeys
1. Consultant (Owner), engaged lead, setting on: Share with client → "Review first", Mark reviewed with a note → "Reviewed by … on …: note", preview
   re-read, Share → toast "… Nothing was sent.", copy on Documents, Open shows the stored PDF (verdict, reviewer, sources, disclaimer). Held.
2. Same, not-eligible profile: the stored copy names "Not eligible" and the failed rule "Not met". Held.
3. A colleague overrides after the preview: "This assessment changed since the preview.", nothing stored; Share again stores the new outcome. Held.
4. Neutral lead: no button, "Engage the lead to share an assessment"; after Engage the button shows. Held.
5. Case Officer (no share key): no button, no line, no preview request; sees Documents; preview 403; signed out: 401 on all three reads. Held.
6. Setting off, unreviewed: "Not reviewed…; the copy says so"; preview text = stored copy text. Held.
7. Recovery: preview 500 → Share held, Try again → enabled; newer run mid-dialog → dialog stays, "no longer the current one"; double click → 1 copy;
   Escape → focus back on Share with client. Held.
8. Keyboard only at 1024 and 1440 (open, Mark reviewed, Share, focus back); 375/1024/1440 no sideways scroll; no PDF frame below 640 px. Held.
9. Break it (my probe): the copies read answers 500 → button, line and Documents vanish silently (review-fresh I1); the stored file request cut off →
   a blank tab stays open, no message, page error "Failed to fetch" (I2); the preview request cut off → raw "Failed to fetch" in the dialog (I2).

## Score (QUALITY "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J2 |
| Next step obvious | 1 | held state names the action; Mark reviewed in place; "Close this and choose…" when gone |
| Plain words | ½ | raw "Failed to fetch" (I2); client copy "Reviewed by not reviewed (…)" (AS-2c template, pre-existing) |
| Feedback and state | ½ | dialog states complete; the copies read has no loading or error state (I1) |
| Correct data | 1 | preview = stored copy (J6); no outcome word in the dialog line (round 3 I1 closed) |
| Error recovery | ½ | Try again on the preview; none for the copies read (I1); Open on a network failure leaves a blank tab (I2) |
| Accessibility and screen sizes | 1 | axe clean on 8 states, keyboard path, three widths, focus back |
| Speed | 1 | preview 38-55 ms, copies read 22 ms (curl) |
| Visual quality | 1 | team look, right panel as Override, one filled button |
| Trust and sources | 1 | disclaimer, sources, rules version in the PDF; "Nothing is sent" in the title and toast |

**8.5 / 10, no 0: pass.** Raise it: fix I1 (feedback, recovery), fix I2 (plain words, recovery).

Not tested: a real screen reader, a real phone's PDF handling, the Word path, an intended user's unaided walk (D17/D20 stay with the founder).
