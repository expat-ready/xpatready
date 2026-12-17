# PL-22-K5 journey test (reviewer role), 12 Dec 2026

**Build:** 7fa10e08a87a74c4373832b00fdbe623ccec171c. **Copy:** isolated `k5rev`, port 4472, golden demo loaded (PASS), now stopped. **Persona:** the case officer (user-O). **Browser:** Chromium (Playwright, headless, screenshot at each decision point). **Widths:** 1440×900, 1024×768, 720×450 (1440 at 200 % zoom), 375×800, 320×700.

## Journeys
1. **Main path:** "I open the family case and want to know where it stands and what to do." Open `/cases/<family>`. Expected: title, Open, the Next step and the people, and nothing else to read.
2. **Alternate:** "I need the case number and the team." Open Details with the mouse, then with the keyboard (Tab → Enter; Space closes it).
3. **Recovery, reload:** Details open → reload → still open. Another case starts closed.
4. **Recovery, back and forward:** case A open → in-app move to case B → Back to A.
5. **Across the boundary:** the hand-off "Hand to Client A (simulated)" is in the people row, and the index's first link follows it in Tab order.
6. **Sizes:** 1024, 200 % zoom, 375, 320.

## What held
* J1: 111 words in the first viewport at 1440 (260 before). Title + "Open", Details line, Readiness · Next step · Deadline, four people cards and the client card. One filled button ("Prepare the forms"). Found at a glance.
* J2: the summary is reached by Tab right after the frame, with a visible 3 px focus ring. Enter opens and Space closes. Every old header item shows inside, in order: case number, reference, release, client line, team chip with CICC, employer line, the 485-question line, notes. Case team and the client's cases link are reachable by Tab.
* J3: open survives a reload, and the other case starts closed (localStorage `xr-case-details:<id>`).
* J5: Tab order goes summary → ? → How this is worked out → Prepare the forms → Hand to Client A → Overview (index).
* J6: no sideways scroll at 1024, 200 % or 375. The builder's suite passes 21/21, including axe serious/critical 0 at 1440 (open and closed) and 375, and no console errors.

## Findings
* **Major (J4):** Back to case A shows the *other* case's Details state: stored open shows closed, and stored closed shows open. Cause: no `key` on `CaseDetails` (`web/src/runtime/cases.tsx:288`). Review finding 1.
* **Minor:** the summary reads "Details· IDs…" (no space; `case-overview.tsx:199-200`).
* **Minor:** at 1440×900 about 330 px of empty space sits under the people cards, so the page looks unfinished until you scroll. Without it the first viewport would hold 206 words.
* **Pre-existing:** 15 px sideways scroll at 320 px from the index links and the filings table.

## Break it (short)
Toggling Details several times while walking J2 and J3 caused no error. Long names should wrap in the cards (`overflow-wrap:anywhere`); I read this in the code and did not test it. Nothing on this screen writes data (layout only). The Details state lives only in this browser, as the concept says. Data check: the people cards equal the case's people (4) and the Details values equal the old header's. I did not run duplicates, two tabs or hostile input: this layout-only screen offers none of them.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J2 done; every moved item reachable |
| Next step obvious | 1 | One filled button in the Next step card |
| Plain words | 1 | "Details · IDs, client, team, questions"; values unchanged |
| Feedback and state | ½ | Stale fold state on Back (J4) |
| Correct data | 1 | People cards and Details values match the case |
| Error recovery | ½ | Reload holds; Back does not (J4); card error states not exercised |
| Accessibility and screen sizes | 1 | axe 0/0; keyboard complete; 375 / 1024 / 200 % clean (320 is pre-existing) |
| Speed | ½ | Settled in 2.9 s (UX-17, carried) |
| Visual quality | ½ | Calm home, but empty space under the cards and the missing space in the summary |
| Trust and sources | 1 | Sample band and simulated marks intact |
| **Total** | **8 / 10, pass** (no 0) | |

**To raise it:** key `CaseDetails` by case (feedback, recovery); fix the summary space and decide on the empty space with the Lead (visual).

**Not tested:** a real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); the wrong-role URL (the case page's client notice is unchanged by this diff).
