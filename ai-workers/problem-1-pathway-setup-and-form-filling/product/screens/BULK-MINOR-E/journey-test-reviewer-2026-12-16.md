# Journey test (reviewer role): BULK-MINOR-E, PR #7457, head 0166aaa4d7

Scored once for this check (the builder ran scripted journeys only). Evidence: the builder's suite walks and screenshots
(c83 at 1440 px, c616 at 390 px), the code at this head, and a pure probe. I did not start my own isolated copy; what that
leaves untested is listed at the end.

## Journeys (main path first)
1. **Representative** approves the last filing of a round and wants the next step. Expected: "Review done" and a way to Ready
   to file. Held on round 3 after re-approve (shot `11-reapproved`); **fails** on an approved round whose approval is withdrawn
   (the notice and "Re-approve 1 changed form" show together) and on any older round (probe, review finding 1).
2. **Representative** sees a withdrawal caused by a different validated copy. Expected: stamp line, tooltip and button say
   the file changed, not a fact. Held (`stampFileWords`, `withdrawnTooltip`, `reapproveWords`; qa's QA-378 check 2/2 per PR).
3. **Case officer** reads a new case's Timeline. Expected: "Case opened", "Client record made", not "Other change". Held
   (csnt1 suites per PR; code). Some other lines get a thin generic name ("Case: added" for a hand finding, Nit).
4. **Client's partner** uploads on the link page (Pixel 7 / 375 px). Expected: "Uploaded ✓" said once. Held (cp1 U1-U3).
5. **Case officer** presses Fill from documents with only an unread document on file. Expected: the document named, "Type the
   answers". Held (code and pure check).
6. **Case officer** reads a shared line where the principal has no birth date and the spouse is 17. Expected: one story with
   the Who provides dialog. Held (Lead's words on line, rule line and Now: line).
7. **Visitor** on /trust wants the front door. Expected: the logo links to it, by keyboard and screen reader. Link held;
   its name "Trust home" does not match the "ExpatReady" wordmark or the target (review finding 2).
8. **Client A** (390 px) presses Resend after the partner accepted. Expected: told first, asked, Keep the link sends nothing.
   Held (c616 new step, shot `10b`, axe clean per PR); focus returns via `Dialog`'s own opener.
9. Wrong role / recovery: a case officer reading the review gets the same notice (read-only); Escape on the Resend question
   sends nothing (onOpenChange closes). Not walked by me.

## Score (each 0, ½, 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | 9 rows each reach their fixed words (suites, 37/37 here) |
| Next step obvious | ½ | Journey 1: "Open Ready to file" offered when the next step is Re-approve; lands on #forms not the Ready to file heading |
| Plain words | 1 | Codes gone (QA-435); Lead's wording for QA-1212; one thin fallback (Nit) |
| Feedback and state | ½ | Journey 1: "Review done" on withdrawn and older rounds |
| Correct data | 1 | Round order by the case's filing order; nothing else moves in the API (type change only for bare-verb audit lines) |
| Error recovery | 1 | Keep the link sends nothing; cp1 refusal path unchanged |
| Accessibility and screen sizes | ½ | Journey 7: label-in-name mismatch; 390/1440 shots fine; axe clean per PR |
| Speed | ½ | Not measured by me (no live copy) |
| Visual quality | 1 | Notice and dialog use the team's components (shots) |
| Trust and sources | 1 | No AI, US$0; sample data marked |

**7.5 / 10, no 0: not a pass (below 8).** Raise it, most valuable first: (1) make "Review done" depend on latest and
no withdrawn forms (review 1), next step and state to 1; (2) name the /trust logo link "ExpatReady home" (review 2),
accessibility to 1; (3) point Open Ready to file at `#readiness-h` (Nit 3).

## Could not test
My own visible-browser walk on an isolated copy (4440-4449), timings against STANDARDS §9, a real screen reader, two-tab
races on Resend, and an intended user's unaided walk (D17/D20 stay with the founder).
