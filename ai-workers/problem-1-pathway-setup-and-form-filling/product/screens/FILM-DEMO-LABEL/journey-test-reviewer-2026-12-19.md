# Journey test, reviewer: FILM-DEMO-LABEL (QA-1392, P-1019 recording mode), 19 Dec 2026

Commit `09afb018be52571a410490713578fb197a047368`. Isolated copy on runtime port 4438 (never :4400), configured sample loaded,
case officer. Headless Playwright with a person's actions only (open, click, Tab/Enter, Escape, read); no visible display here.

## Journeys
1. **Main: film the case.** The case officer turns recording on (`?recording=on`) and opens the case on Release 1 with Release 7 out.
   Expected: no "Demo release" anywhere on the case, the release still named and linked, the notice and its panel readable. Held at
   1440, 1024, 1024 at 200 %, 390.
2. **Main, step across: add a person while filming.** From People and filings, Add child (travelling) by keyboard. Expected: the Name
   hint has no "Sample names only…", keeps the biometrics line, focus on Name. Held at every width.
3. **Alternate: recording off.** Same steps; "Demo release" beside the release, in the notice and in the panel ("(a Demo release)");
   the hint starts "Sample names only in the prototype." Held, unchanged from main.
4. **Recovery: the address.** After `?recording=on` the address loses the word at once (checked: no `recording=` in the URL).
5. **Keyboard.** "What changes for this case" opens with Enter and closes with Escape; focus returns to it.

## Data underneath
Read only; nothing is written by this change (the Add dialog was not submitted). The case's `release.demo` and `release-update.target.demo`
were both true, so the off side really is the Demo release state.

## Break it
Smallest width (390) and 200 % zoom: no sideways scroll, no gap where the pill was. Console and page errors: none in any run.
Not done: two tabs toggling recording at once (the storage listener in lib/demo-chrome.ts handles it by reading; not this diff).

## Findings
See review.md: Nit 1 (step (1) tests the attribute, not the words), Nit 2 (no-biometrics branch untested), Pre-existing 3 ("SAMPLE-VV-FAMILY-1" reference on film).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1–3 held at four sizes |
| Next step obvious | 1 | "What changes for this case" and Add buttons unchanged |
| Plain words | 1 | "Release 7 of Visitor visa is out (released 19 Dec)." |
| Feedback and state | 1 | Notice skeleton unchanged; dialog loads its list before the description |
| Correct data | 1 | Release names and link href right both ways |
| Error recovery | ½ | No error path in this change; reload with recording not walked |
| Accessibility and screen sizes | 1 | axe WCAG 2.2 AA 0 on both dialogs; keyboard; 390/1024/200 %/1440 |
| Speed | ½ | Not measured against the LCP budget (each full walk ~6 s incl. dialogs) |
| Visual quality | 1 | Screenshots 1440/390 on and off: clean, no hole |
| Trust and sources | 1 | Release still named and linked to its set-up |
| **Total** | **9 / 10** | pass (8+, no 0) |

Could not test: a real screen reader; an intended user's unaided walk (D17, D20 stay with the founder).
