# B170d-1 "View form": journey test, reviewer role, 8 Dec 2026

Head `f26d762f1d9de9a5eab620731b1ea66b07253958`. Copy at :4471 (switch on, configured checkpoint). Case `58f648a1-…` with IMM 5257 and IMM 5476 copies. Acting as the case officer (`user-O`). Walked headless in Playwright (Chromium) by keyboard and by reading what a person sees. Live AI off, US$0.

## Journeys
1. **Main path.** The case officer, goal: "let me read the filled visitor visa form without downloading it". Steps: Forms › the IMM 5257 copy line › View form › page 1 › Next to page 5 › Previous › Close. Expected: the pages are drawn read-only and focus comes back to View form. **Held**, with one exception. The family name, date of birth, passport number and ticked Yes/No boxes are drawn. "Page N of 5" shows. Close returns focus. Each page took 1.6 to 1.9 s, behind a "Drawing page N…" skeleton.
2. **Keyboard only, same path.** **Failed twice:**
   * After Enter on Next, focus drops to `<body>` (the buttons unmount while the page loads).
   * Tab never enters the drawn page, and PageDown does not scroll it, so the lower half of each page cannot be read without a mouse (review findings 1 and 2).
3. **Error: a form the engine refuses (IMM 5476).** View form shows "This form cannot be shown here" with the engine's reason. There is no frame and Download stays on the line. **Held.** The wording is technical (review Nit 3).
4. **1024 px and 200 % zoom.** No sideways page scroll. The frame shows 278 × 392 of 1056 × 816 px. A mouse can scroll it, a keyboard cannot (same as journey 2).
5. **Wrong role by URL.** The view route gives the same answer as Download for each role:

   | Person | View and Download |
   |---|---|
   | Client | 403 / 403 |
   | Other firm | 404 / 404 |
   | Author | 404 / 404 |
   | No person | 401 |

   **Held.**
6. **Break it:**
   * `?page=0`, `?page=two` and `?page=1&page=2` each give 400 with a reason.
   * `?page=6` gives "no_page, 5 pages".
   * A copy that does not exist gives 404.
   * No console or page error.

   **Held.**
7. **Switch off.** Not walked live: the shared copy stays on. In the code, both routes give 404 before the engine is asked and the button is hidden. The builder's mutation run is in the PR body.
8. **Step across the screen boundary.** Download still sits beside View form on both lines. Nothing is written: the copy's SHA is unchanged in the builder's check, and the route only reads.

## Data underneath
The route only reads. It writes a temporary file in a 0700 temp folder and removes it in `finally`. No audit line is expected for a read.

## Score (out of 10)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | IMM 5257 pages read with the mouse; refusal explained |
| Next step obvious | 1 | Download kept; the refusal says "Download the copy to read it in Adobe" |
| Plain words | ½ | Refusal shows `#format.#picture` and the internal box path (Nit 3) |
| Feedback and state | 1 | Skeleton, "Page N of 5", refusal notice, error notice |
| Correct data | 1 | Facts and ticks drawn as on the case; copy unchanged |
| Error recovery | 1 | Page out of range, bad page and refused form each say why; Close and reload work |
| Accessibility and screen sizes | 0 | Focus lost on Next; drawn page not reachable by keyboard (findings 1, 2) |
| Speed | ½ | 1.6 to 1.9 s per page, over the 1 s first view; skeleton shown |
| Visual quality | 1 | Team buttons and Notice; clean page without the engine's debugging marks |
| Trust and sources | 1 | "as our form engine draws it from this copy… Adobe draws the barcodes" |

**Score 7/10 (pass needs 8 and no 0): not a pass.** Fixes in order of value:
1. Make the frame keyboard-reachable and scrollable, or size it to the page so the outer page scrolls (raises accessibility).
2. Keep Previous and Next mounted while the page loads (accessibility).
3. Put a plain first sentence on the refusal and move the engine's text under Details (plain words).

## Could not test
A real screen reader; Safari and Firefox; an intended user's unaided walk (D17 and D20 stay with the founder); the switch-off state live.

## Round 2 (head 7c9169eb4b, 8 Dec 2026, diff only)
I walked these as the case officer on :4471, case 58f648a1…, by keyboard, at 1440 and 512 px. Scripts and screenshots are in `/tmp/claude-0/s/504950123331/scratchpad/r2/`.
* **Main path:** Tab to Next once, then Enter ×5. The focus stayed on Next each time. "Drawing page N…" showed while page N+1 loaded, with page N still visible. On page 5, Enter did nothing and the button's name said "this is the last page". Shift+Tab, Enter on Previous went to page 4 and kept the focus.
* **Reading the page:** Tab reaches the page box, with a visible ring. PageDown takes it to its foot. At 512 px the arrow keys scroll it both ways, and the page has no sideways scroll. No console or page error.
* **Refused form:** IMM 5476 shows a plain first sentence, then the engine's reason once. IMM 5645 and IRM 0002 are refused as NOT_DRAWN, never drawn near-blank.
* **Busy (error):** with 8 page requests running, Enter on Next drops the page, the bar and the focus (to `<body>`). The panel says "Try again in a moment", but Close is the only control left (review round 2, finding 8).
* **Break:** 10 requests at once gave at most 2 engine processes and 2 answers of 503 that said why. 6 aborted requests left 0 processes and 0 temporary folders.

| Criterion | R1 | R2 | Evidence |
|---|---|---|---|
| Task completed | 1 | 1 | Pages read by keyboard alone |
| Next step obvious | 1 | 1 | Refusal says "Download the copy to read it in Adobe" |
| Plain words | ½ | 1 | Plain first sentence; engine's words labelled and smaller |
| Feedback and state | 1 | 1 | Kept page plus "Drawing page N…"; live page count |
| Correct data | 1 | 1 | Unchanged; copy SHA check in the builder's run |
| Error recovery | 1 | ½ | Busy on Next: page lost, no "Try again" (finding 8) |
| Accessibility and screen sizes | 0 | ½ | Main path keyboard-complete; busy path loses focus (8); an end button looks live (Nit 9) |
| Speed | ½ | ½ | About 2 s a page, unchanged |
| Visual quality | 1 | 1 | Focus ring; form's own buttons washed out |
| Trust and sources | 1 | 1 | As round 1 |

**Round 2 score: 8.5/10, no 0 (a pass on the score).** The review's verdict still blocks on three open Important findings (6, 7 and 8). To raise the score: keep the page and add "Try again" on a failed page (recovery, accessibility), then grey the buttons at an end.
