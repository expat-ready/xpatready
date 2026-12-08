# B170d-1 "View form": review round 1

Reviewer: fresh Opus context (did not build it). Head `f26d762f1d9de9a5eab620731b1ea66b07253958`, branch `claude/screens-view-form-pages`, draft PR #6000, against `origin/main`. Rules: root `REVIEW.md` (wins on severity and rounds), `screen-review` and `journey-test` skills. Evidence: the code diff, the running copy at :4471 (switch on), the builder's screenshots, and my own Playwright walks as the case officer (`user-O`) at 1440, 1024 and 1024 at 200 % zoom. Journey score: **7/10** (`journey-test-reviewer-2026-12-08.md`).

**2 Important, 3 Nit, 0 Pre-existing**

**Verdict: Ship after fixes (Changes).** The engine boundary, access, the no-script frame, the clean-up and the fail-closed paths are sound. The "keyboard-only" Done when is not met, and the check does not prove it.

## Findings

1. **Important: focus is lost on Next and Previous.** Bug class: focus loss on re-render. `web/src/runtime/form-view.tsx:37`. `pages` is null while the new page loads (no previous data is kept for the new query key), so the Previous and Next buttons unmount. On my keyboard walk, Enter on "Next" put `document.activeElement` on `<body>`. It stayed there after page 2 drew (1.9 s), so a screen-reader user hears nothing. The test cannot see this: `tests/check_b170d1_view_form_browser.ts:118` `press()` calls `focus()` before every Enter, so line 168 "Next pages through the copy by keyboard" passes either way (test proves nothing). Fix: keep the bar mounted while the page loads, either with `placeholderData: keepPreviousData` on the `useApi` call or by holding the last known `pages` in state. When Next becomes disabled on the last page, move focus to Previous or to the heading. Add a check that presses Enter twice without calling `focus()` again and asserts that `activeElement` is still the Next button, or the heading on the last page.
2. **Important: keyboard users cannot reach or scroll the drawn page.** Bug class: content that scrolls but cannot take keyboard focus (WCAG 2.1.1, BIC-20). `web/src/runtime/form-view.tsx:56`. The `sandbox=""` frame holds no element that can take focus, so Chrome skips it. Tab goes from the panel's Close button straight to the next control on the page (seen: "and 5 more"). The frame is `h-[70vh]` and its page is 1056 × 816 pt.
   * At 1024 px the frame shows 558 of 1056 px of height.
   * At 1024 px and 200 % zoom it shows 278 × 392 of 1056 × 816 px (screenshot `panel-1024-z2.png`, my scratchpad).
   * PageDown and the arrow keys do not move it (`scrollY` stays 0).

   Only a mouse can read the lower half of each page, which includes the passport and contact sections. axe does not catch it because legacy mode does not enter the frame (`check_b170d1…:122`). Fix: give the frame (or a wrapper with `role="region"`, `aria-label` and `tabIndex={0}`) keyboard focus with a visible focus ring, and add a check: Tab into the frame, press PageDown, and the frame's `scrollY` grows. Another fix: size the frame to the page height from the page's own `.page` width and height, so the outer page scrolls instead.
3. **Nit: the refusal reason uses engine words.** Bug class: jargon on the main path (rule 99: business language; D10 language and guidance). `form-view.tsx:54`. The refusal reads "Our form engine cannot open it: the engine cannot read this form yet: Unsupported XFA feature: picture text pattern has an unsupported symbol "A" in "A9A 9A9" at IMM_5476.Page1.SectionB.question7.postalcode.#format.#picture." It meets "says why, never blank", and the engine's reason is what the brief asks for. Even so, it says the same thing twice and shows the form's internal box path. Suggestion: a plain first sentence ("Our form engine cannot draw this form yet (a postal-code box uses a pattern it does not read). Download the copy to read it in Adobe."), with the engine's text under "Details".
4. **Nit: wrong page numbers on disabled buttons.** Bug class: wrong accessible name. `form-view.tsx:46`: on page 1 the disabled Previous is named "Previous page (page 0 of 5)". On the last page Next is named "page 6 of 5". Name only "Previous page" or "Next page" when the button is disabled.
5. **Nit: the read-only note shows above a refusal.** Bug class: copy shown in the wrong state. `form-view.tsx:51`. "Read-only: the form as our form engine draws it… Adobe draws the barcodes" also shows above the refusal, where nothing is drawn. Show it only when a page is drawn.

## What was checked and held
* **Engine boundary (§4.2 (2)):** only `engine/xfa/` reaches the engine. `run-engine.mjs` imports `render-html.mjs` by `request.engine`. `api/src/form-view.ts` is the one file that uses the adapter. `check_b170c_xfa_adapter.ts` ran here: **44 passed, 0 failed**. `api/src/case-prepare.ts` and `fill-case.ts` are not in the diff. The engine is not patched.
* **Access:** the route reads the copy through `CaseForms.file` under `@CaseRead()`. Live answers for view and Download are the same for every person tried: client `user-P` 403/403, another firm `user-S` 404/404, author `user-A` 404/404, representative `user-R` 200/200, no person 401.
* **Frame claims:** the frame has `sandbox=""` (no `allow-scripts`, no `allow-same-origin`, so its origin is opaque). The page carries the engine's CSP `default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:`. In all 5 pages I fetched there is no `<script>`, no `<a>` and no `<nav>`, so there is nothing to navigate with. The HTML is sent as JSON text.
* **`forViewing` clean-up:** it removes the nav, the two debugging checkboxes, the field tooltips (0 `title=` attributes left) and the field-name tags (`.g`). Ticked boxes and radio buttons still draw: 22 are checked across the 5 pages and the ticks are visible in the page 2 screenshot. Filled values draw too: VIEWCHECKFAMILY, the date of birth and VF4471B1. No placeholder (engine reason box) is on any IMM 5257 page. The `data-som` attributes remain, but they are not visible.
* **Fail-closed paths:** time-out, no process, no answer and too long all go through the shared `runChild`, which never throws. `pageOf` turns an unexpected kind, an empty HTML string or a page out of range into `not_available` (pure tests). A missing engine gives `no_engine`, said in words. Page 0, "two" and `page=1&page=2` are refused with 400 and a reason. Page 6 gives `no_page` with 5 pages. A missing copy gives 404. With the switch off, the route answers 404 before the engine is asked (code, plus the builder's mutation run).
* `graph.mjs --check`: G1 0 · G2 0 · G4 0 · G5 0. No console or page error on any of my walks. No sideways page scroll at 1440 or 1024, or at 1024 and 200 % zoom.
* Speed: pages 1 to 5 drew in 1.6 to 1.8 s over the API. A skeleton with "Drawing page N…" shows while it loads.

## D1–D20 (this part of the screen)
D1 requirement fit: Partly (keyboard-only Done when not met: 1, 2) · D2 data: Met (read-only; SHA unchanged in the check) · D3, D4, D6, D7: N/A · D5 recovery: Met (Close, reload, refusal keeps Download) · D8 orientation: Met ("Copy of …, Page 2 of 5") · D9 flow: Met · D10 language: Partly (3) · D11 feedback: Met (skeleton, refusal, error notice) · D12 visual: Met (team buttons and Notice) · D13 accessibility: Not met (1, 2) · D14 team look: Met · D15 speed: Met for a 2 s engine draw with a skeleton (over the 1 s first-view line, as B170d expects) · D16 testability: Partly (the keyboard test proves nothing, 1) · D17, D20: simulated only · D18 provenance: Met ("as our form engine draws it from this copy") · D19: N/A.

## BIC scorecard (case-side; evidence: screenshots 2-page1, 3-page2 and 4-refused at 1440, my walk at 1024 and 200 %)
BIC-01 to BIC-10: N/A (no facts asked or edited) · BIC-11 one primary action: Met (no filled button added) · BIC-12, BIC-13, BIC-15, BIC-16, BIC-17: N/A · BIC-14 help: Met (labelled buttons, no icon-only control) · BIC-18 states: Met (skeleton, refusal says why, read-only says why) · BIC-19 layout: Met (one heading per panel; warn tone, not red, for a refusal) · BIC-20 keyboard-complete: **Not met** (findings 1, 2).

## Questions (left-out work, P-582)
* View runs the engine strict with `knownDefects: []` (`engine/xfa/index.ts` `viewXfaPage`). A form whose record lists a known defect of its own script is refused here, although `askXfaEngine` reads it. That is fail-closed, so not a finding; does the Lead want a row for it?
* There is no limit on concurrent engine processes. Each view starts a child process (about 1.7 s and up to 12 MB). Is a register row needed before the demo has many users?
* The side-by-side with Acrobat stays with B170d, not with this row.

## Could not check
A real screen reader. Safari and Firefox tab order into a sandboxed frame. An intended user's unaided walk (D17, D20: the founder's). I did not rerun the 10-minute browser check, to avoid load on the shared copy. My walks cover the same states.

Reviewer: Changes f26d762f1d9de9a5eab620731b1ea66b07253958
