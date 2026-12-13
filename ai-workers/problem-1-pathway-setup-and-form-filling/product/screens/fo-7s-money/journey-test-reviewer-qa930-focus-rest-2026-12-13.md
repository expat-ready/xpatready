# Journey test (reviewer): QA930-FOCUS-REST, card payments focus after Check again and Cancel

Reviewer, 13 Dec 2026, on commit `150cc924e2a0f7070a39123b8e12badc7e5e7e7a`.
* **Copy:** isolated copy rev930 on :4771, live AI off, `PLATFORM_IDENTITY=local`, stopped after each run.
* **Scope:** the two focus moments this PR changes, on Money › Settings › Getting paid › Card payments. The rest of FO-7s2's journeys are as in `journey-test-reviewer-fo7s2-p1-fresh-2026-12-04.md`.

## Journeys (the firm's Owner, keyboard only, 1024 px)
1. **Check again (main path).** Goal: "Ask Stripe again whether my account is ready, and hear the answer."
   * Steps: Pending, Tab to Check again, Enter.
   * Expected: the status line says it was checked, and focus is on the status words.
2. **Check again fails (error path).** The check is refused (502 or 503).
   * Expected: the read-failed words show, and the stored status and Check again stay.
   * This is covered by the scripted check's S7 lines, which passed 3/3.
3. **Cancel or Escape on "Confirm it's you" (recovery).** Goal: "I don't want to sign in again now."
   * Steps: Connect with Stripe, then "Confirm it's you" opens, then Cancel (or Escape).
   * Expected: the dialog closes, focus is back on Connect, and nothing is sent.
4. **Cancel while a slow sign-in runs (break round 2 m8).**
   * Expected: nothing is sent, and focus returns to Connect once the page settles.
   * This is covered by the scripted check, which passed 3/3.

## What held
* **Journey 1:** focus is on the words in the same render as the checked line, 20/20 at CPU 1x and 20/20 at CPU 4x. On the base commit it was 0/20 and 2-8/20, a frame late.
* **Journeys 2 and 4:** the scripted check passed 57/57 three runs in a row.
* **Data:** the account status read back from the database matches each line (S7 SQL reads).

## Findings
* **Major (review finding 1):** in journey 3, focus falls to `<body>` after Cancel or Escape. This happened 0/20 times correctly at CPU 1x and 0/20 at 4x, with and without reduced motion; the base commit got it right 20/20.
  * A keyboard user has to Tab from the top of the page again.
  * Cause: `section.tsx:85` moves focus while the dialog's focus trap is still mounted.
  * Walk script: `/tmp/claude-0/s/613448518487/scratchpad/walk/walk-final.mts`.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| task completed | 1 | All four journeys reach their end state |
| next step obvious | 1 | One button per state (unchanged) |
| plain words | 1 | "Checked with Stripe just now. …" |
| feedback and state | 1 | The status line and focus land together after Check again |
| correct data | 1 | S7 SQL reads |
| error recovery | 1 | The failed-check words keep Check again |
| accessibility and screen sizes | 0 | Journey 3: focus is lost on every Cancel or Escape |
| speed | 1 | Focus lands at once; no wait over 1 s |
| visual quality | ½ | Carried over; no visual change |
| trust and sources | 1 | No AI content; Stripe is named as the source |

**8.5 / 10, fail (a criterion at 0).** One fix raises it: return focus to Connect after the dialog has closed (review finding 1), with a Cancel and an Escape line in the check. That would score 9.5.

## Could not test
* A real screen reader.
* An intended user's unaided walk (D17 and D20 stay with the founder).

## Round 2 (13 Dec 2026, commit `6059e05968f4c80d836917f68f8aa0aafbbed293`, diff since `150cc924e2a0f7070a39123b8e12badc7e5e7e7a`)
* **Copy:** isolated copy rev930b on :4772, live AI off, `PLATFORM_IDENTITY=local`, stopped after use.
* **Journey 3 (Cancel or Escape):** focus is back on Connect 20/20 at CPU 1x and 20/20 at 4x, with and without reduced motion (same walk script as round 1). The Major above is fixed.
* **Journey 1 (Check again):** still 20/20 at 1x and 4x.
* **Journeys 2 and 4:** the scripted check passed 59/59 with exit 0, including the two new Cancel and Escape lines and the m8 line.
* **My mutation:** I removed `closeAsk`'s frame. Both new lines failed with focus on `<body style="">` (57/59). Then I restored it.

| Criterion | Score | Change |
|---|---|---|
| accessibility and screen sizes | 1 | Journey 3 now keeps the keyboard user's place |
| the other nine | 8.5 | Unchanged (visual quality ½, carried over) |

**9.5 / 10, pass.**
