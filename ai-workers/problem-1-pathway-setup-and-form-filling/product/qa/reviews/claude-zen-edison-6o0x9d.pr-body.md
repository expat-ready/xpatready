Title: qa: retry fix check_csd6_reads_browser.ts

**FLAKY-CSD6 (test-only fix; may merge ahead of the queue, P-214).** `check_csd6_reads_browser.ts` (CS-D6 part 1, R1.69) failed twice in merge batch run 47936422700, job 147040732621 (part 12, commit e8ff5163bf): `TimeoutError` at line 57, the click on `[data-action="file-details"]`, "element is outside of the viewport", retried 58 times. The batch's PR (#5715, back-end files only) merged later in another batch, so this is the test, not the product. Suite only: no app code, no route, no screen, no schema.

## Root cause (P-502)
* The line's ⋯ menu is a Radix dropdown in a portal (`web/src/runtime/checklist.tsx:239-256`, `MenuRoot modal={false}`). Radix's popper draws it `position: fixed` against the ⋯ (`node_modules/@radix-ui/react-popper/dist/index.mjs:128` `strategy: "fixed"`, `:103` `sticky = "partial"`) and follows the ⋯ wherever it goes. A fixed element cannot be scrolled into view: Playwright's "scrolling into view if needed" does nothing for it, so the click retries until the timeout. That is the log's 58 × "done scrolling - element is outside of the viewport".
* `details()` pressed the ⋯ as soon as the line showed (`row.waitFor` in `open()`). At that moment the case page is still loading the sections above the line. Measured here at 1440×900: the earlier-case facts card (`web/src/runtime/cases.tsx:490`, above Documents at `:493`; skeleton then card, `web/src/runtime/earlier-facts.tsx:43`) arrives after the line and moves it down by 78 px (⋯ at 1217 → 1295 px). The page height grows from 15511 to 16433 px over the first 250 ms.
* When the page is already scrolled, Chromium's scroll anchoring cancels that move: a 200 px block pushed in above Documents right after the menu opened left the item on screen. At scroll position 0, Chromium does not anchor, so the content that arrives late carries the ⋯ and its open menu below the fold. Reproduced with the old click (1440×1500 window, 400 px arriving above Documents after the ⋯ is pressed): the ⋯ ends at 1637 px, the item at 1564–1596 px in a 1500 px window, and the click fails with the same log as CI. The CI runner's exact page geometry is not visible from here: the run's screenshot and log artifacts could not be downloaded (the network proxy refused the artifact host).

## The fix (the test only)
`details()` now opens the menu where it fits, as a person does:
1. It waits until the page has stopped moving: no loading placeholder (`main [data-slot="skeleton"]`) and the ⋯ at the same place for 10 animation frames (a condition wait with `polling: "raf"`, bounded at 30 s; no fixed sleep).
2. It scrolls the ⋯ to the middle of the screen (`scrollIntoView({ block: "center" })`), so the menu has room on both sides and the scroll is no longer at 0.
3. It presses the item only once the menu has been still for 5 frames, inside the screen. If the menu settled off screen, the ⋯ (whose scroll container is the window) is scrolled back to the middle and the wait goes on, bounded at 15 s.
No assertion changed; the keyboard path (W3, quarantined under CS-D6-W3K) is untouched.

## Done when
* 20 runs in a row on the isolated copy (`zsh studio/tools/isolated.sh csd6_browser 4492 start PLATFORM_IDENTITY=local`, then `tsx studio/tests/check_csd6_reads_browser.ts 4492 xr_studio_csd6_browser` 20 times, the file as in 9df3fbe418): **20 of 20 PASS in a row, exit 0 each, 16/16 each** (runs 1-20, one copy, no retry).
* Before the fix, the same copy: the old test passed 10 of 10 (exit 0, 16/16 each). The flake did not show locally without the late content, including with the API reads held back 1.5–2 s and with the CPU slowed 6× and 12×.

Mutation: the old click put back, at 1440×1500 and at the small 1440×600 window, with 400 px arriving above Documents right after the ⋯ is pressed → exit 1, `TimeoutError` at `details`, "element is outside of the viewport" (the CI failure). The fixed `details()` in the same harness → exit 0, 16/16 at 1440×600, 1440×1500 and 1440×900. (A first version of the fix that only centred the ⋯ and checked the item once still failed at 1440×600: floating-ui moves the menu a frame after the check. Hence the 5-still-frames rule and the scroll-back in step 3.)

## Checks
* ESLint on the changed file: exit 0.
* `run-suites.sh --changed`: not run here (one test file changed; its own suite is above). The PR's checks run it.

## Review
* **Fresh reviewer on 9df3fbe418: Approve, 0 Important, 3 Nit, 1 Pre-existing** (staged in `claude-zen-edison-6o0x9d.pr-comments.md`). It checked the diagnosis against the code (popper strategy fixed and sticky partial, the portal under `MenuRoot modal={false}`, the card's place above Documents) and called the CI-runner geometry a hypothesis that was not reproduced on CI. It noted that the second wait covers any cause of the same kind. The Nits are left, because a push needs a new review: (1) `csd6Ys` is not reset between calls, so the W3 fallback's "still for 10 frames" passes after one frame (harmless: the second wait still guards the click); (2) `main [data-slot="skeleton"]` is page-wide, so a skeleton that stayed for good would become a bounded 30 s failure; (3) "+78 px" is this case's measured figure (a client with no earlier case moves the line up, not down). Pre-existing: the W3 fallback calls `details()` without reloading the page.

Duplicate check: `git grep "outside of the viewport"` on main: no other suite or record; BACKLOG row FLAKY-CSD6 is the Lead's order.
Docs read: Radix react-popper 1.3.3 source in node_modules (strategy fixed, sticky partial, translate(0,-200%) until positioned).
Breaker: no (a test file only).
Cost: US$0 (no model call; live AI off).
On the demo: nothing changes.
Card unchanged: a test's helper only; no entry point, table or test file added.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoxhsyW6DwqfmrrrsgY
