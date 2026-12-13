# Journey test (reviewer): SA1-COUNTRY focus race fix, 12 Dec 2026

Branch `claude/screens-sa1-race`, head `93cc9bf0842962708bb65ea71a63324a7d4b61ea`. This is the delta on
`journey-test-reviewer-2026-12-11.md`. The PR changes only where the keyboard focus goes after a dialog closes on our
console's Country settings page, so I walked only the journeys that touch it. Isolated copy `sa1r` on :4440 (never :4400),
live AI off, US$0, Sample staff. Each run started from a fresh copy and stopped it afterwards.

## Journeys (persona: the Platform Owner, keyboard and mouse, 1440 px)
1. **Main path, keyboard only:** Tab to Activate, Enter, Tab to the dialog's Activate, Enter. Result: "Canada is active", the
   page reads Active, the database says ACTIVE by our staff member, and the focus is on the heading `#countries-title`.
   (Suite B3.)
2. **Main path, slow machine:** the same steps with zero-delay timers 40 ms late and the read after activating 300 ms late
   (the order a busy CI runner hit). The focus still ends on the heading. (Suite "B3 again, the focus race".)
3. **Cancel:** open the dialog, press Cancel. The focus goes back to Activate. (My script, late timers on.)
4. **Escape:** open the dialog, press Esc. The focus goes back to Activate. (My script, late timers on.)
5. **Error, then recovery:** activate with no published pack release. The dialog shows "Canada cannot be activated yet: no
   pack release is published. Publish one in Review and release first. Nothing changed." Press Cancel: the focus is back on
   Activate and Canada is still DRAFT. (My script, late timers on.)
6. **Wrong role:** Support sees the settings and "Only the Platform Owner can activate a country", has no button, and the
   direct POST is 403. (Suite B4, unchanged.)

The suite ran 16 of 16 with exit 0. My script (`/tmp/claude-0/s/342293145935/scratchpad/walk.mts`, not committed) printed
`cancel -> ACTIVATE`, `escape -> ACTIVATE` and `refused then cancel -> ACTIVATE DRAFT`, and left Canada ACTIVE
(`seed:sa1_country`), which is how the migration left it.

## Score (0, ½ or 1)
Only accessibility is touched by this PR. The other rows are carried over from 11 Dec and were not re-walked.
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1 and 2: activated, data correct |
| Next step obvious | 1 | carried over |
| Plain words | ½ | carried over (11 Dec) |
| Feedback and state | 1 | done message and pill (journeys 1 and 2), reason in the dialog (journey 5) |
| Correct data | ½ | carried over (11 Dec), not re-checked here |
| Error recovery | ½ | carried over (11 Dec); journey 5 holds |
| Accessibility and sizes | 1 | the focus lands on the heading after activating, even with the slow-machine order forced; Cancel, Esc and a refusal return it to Activate; axe 0 at 1440, 1024, in the dialog and on Support's page |
| Speed | 1 | carried over |
| Visual quality | 1 | carried over |
| Trust and sources | ½ | carried over (11 Dec) |

**8/10, no 0: pass.** This PR keeps the accessibility row at 1, and that result no longer depends on timing. The fixes
listed on 11 Dec are what would raise the other rows.

Not tested: a visible-browser walk (I used headless Playwright only); a real screen reader; widths of 400 px and 200 % zoom
for this change (it does not touch layout); an intended user's unaided walk (D17 and D20 stay with the founder).
